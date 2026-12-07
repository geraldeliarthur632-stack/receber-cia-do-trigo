import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {STORE_CONFIG} from '../data/storeConfig';
import {db, handleFirestoreError, OperationType} from '../firebase';
import {
  CartItem,
  DeliveryMode,
  ImageAssetKey,
  MenuFilterCategory,
  MenuItem,
  MenuOverride,
  MenuOverrideMode,
  MenuSectionId,
  OrderAddress,
  OrderChannel,
  OrderCheckoutData,
  OrderLineItem,
  OrderRecord,
  OrderStatus,
  PaymentCategory,
  StoreSettings,
} from '../types/store';
import {buildWhatsAppUrl, formatBRL} from './catalogService';

const DEVICE_CLIENT_ID_KEY = 'cia_do_trigo_device_uid_v1';

export function getOrCreateDeviceClientId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_CLIENT_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) {
      return existing;
    }
    const generated = `cli-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage.setItem(DEVICE_CLIENT_ID_KEY, generated);
    return generated;
  } catch {
    return `cli-${Date.now().toString(36)}`;
  }
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  acceptingOrders: true,
  manualStatusOverride: 'auto',
  deliveryFee: STORE_CONFIG.delivery.fee,
  minOrderValue: STORE_CONFIG.delivery.minOrderValue,
  estimatedTimeText: STORE_CONFIG.delivery.estimatedTimeText,
  dailyNotice: '',
};

export const ORDER_STATUS_META: Record<
  OrderStatus,
  {label: string; shortLabel: string; badgeClass: string; textClass: string}
> = {
  novo: {
    label: 'Novo pedido',
    shortLabel: 'Novos',
    badgeClass: 'bg-[#FFF3E0] text-[#8A4609] border border-[#E8C28B]',
    textClass: 'text-[#8A4609]',
  },
  em_preparo: {
    label: 'Em preparo',
    shortLabel: 'Em preparo',
    badgeClass: 'bg-[#EEF4FF] text-[#1D4ED8] border border-[#BFDBFE]',
    textClass: 'text-[#1D4ED8]',
  },
  pronto: {
    label: 'Pronto p/ retirada',
    shortLabel: 'Prontos',
    badgeClass: 'bg-[#ECFDF5] text-[#166534] border border-[#BBF7D0]',
    textClass: 'text-[#166534]',
  },
  saiu_entrega: {
    label: 'Saiu p/ entrega',
    shortLabel: 'Em entrega',
    badgeClass: 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]',
    textClass: 'text-[#15803D]',
  },
  concluido: {
    label: 'Concluído',
    shortLabel: 'Concluídos',
    badgeClass: 'bg-[#F2ECE1] text-[#5E4B3E] border border-[#D9CEBE]',
    textClass: 'text-[#5E4B3E]',
  },
  cancelado: {
    label: 'Cancelado',
    shortLabel: 'Cancelados',
    badgeClass: 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]',
    textClass: 'text-[#991B1B]',
  },
};

export const CHANNEL_LABELS: Record<OrderChannel, string> = {
  app: 'App Cia do Trigo',
  online: 'Pedido online',
  balcao: 'Balcão',
  whatsapp: 'WhatsApp',
  telefone: 'Telefone',
};

function sanitizeStr(value: string | undefined | null, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

function sanitizeId(value: string): string {
  const cleaned = value.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || 'item-avulso';
}

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return Date.now();
}

function mapSnapshotToOrder(id: string, data: Record<string, unknown>): OrderRecord {
  const addressRaw = data.address as OrderAddress | null | undefined;
  const itemsRaw = Array.isArray(data.items) ? (data.items as OrderLineItem[]) : [];
  return {
    id,
    orderNumber: typeof data.orderNumber === 'number' ? data.orderNumber : 1000,
    customerUid: String(data.customerUid ?? ''),
    customerName: String(data.customerName ?? ''),
    customerPhone: String(data.customerPhone ?? ''),
    channel: (data.channel as OrderChannel) ?? 'online',
    deliveryMode: (data.deliveryMode as DeliveryMode) ?? 'retirada',
    address: addressRaw ?? null,
    items: itemsRaw,
    paymentCategory: (data.paymentCategory as PaymentCategory) ?? 'Pix',
    paymentMethod: String(data.paymentMethod ?? 'Pix'),
    changeFor: typeof data.changeFor === 'string' ? data.changeFor : undefined,
    subtotal: typeof data.subtotal === 'number' ? data.subtotal : 0,
    deliveryFee: typeof data.deliveryFee === 'number' ? data.deliveryFee : null,
    total: typeof data.total === 'number' ? data.total : 0,
    notes: String(data.notes ?? ''),
    status: (data.status as OrderStatus) ?? 'novo',
    cancelReason: typeof data.cancelReason === 'string' ? data.cancelReason : undefined,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export function subscribeAllOrders(
  onData: (orders: OrderRecord[]) => void,
  onPermissionError?: (err: Error) => void
): () => void {
  const path = 'orders';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        mapSnapshotToOrder(d.id, d.data() as Record<string, unknown>)
      );
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onPermissionError && wrapped instanceof Error) {
          onPermissionError(wrapped);
        }
      }
    }
  );
}

export function subscribeDeviceOrders(
  deviceId: string,
  onData: (orders: OrderRecord[]) => void
): () => void {
  const path = 'orders';
  const q = query(collection(db, path), where('customerUid', '==', deviceId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapSnapshotToOrder(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export interface CreateOrderInput {
  customerUid?: string;
  items: CartItem[];
  checkout: OrderCheckoutData;
  channel: OrderChannel;
  deliveryFee: number | null;
  initialStatus?: OrderStatus;
}

function generateOrderNumber(): number {
  const now = new Date();
  const base = (now.getHours() * 100 + now.getMinutes()) * 10 + (Math.floor(Math.random() * 9) + 1);
  return Math.max(100, Math.min(99999999, base));
}

export async function createOrderInFirestore(input: CreateOrderInput): Promise<{
  id: string;
  orderNumber: number;
}> {
  const {
    customerUid = getOrCreateDeviceClientId(),
    items,
    checkout,
    channel,
    deliveryFee,
    initialStatus = 'novo',
  } = input;

  const boundedItems: OrderLineItem[] = items.slice(0, 40).map((item) => {
    const qty = Math.max(1, Math.min(200, Math.round(item.quantity)));
    const unitPrice = Math.max(0, Math.min(50000, Number(item.unitPrice.toFixed(2))));
    const lineTotal = Math.max(0, Math.min(100000, Number((unitPrice * qty).toFixed(2))));
    return {
      itemId: sanitizeId(item.itemId),
      name: sanitizeStr(item.name, 160) || 'Item do cardápio',
      ...(item.variantLabel ? {variantLabel: sanitizeStr(item.variantLabel, 120)} : {}),
      ...(item.selectedOptions && item.selectedOptions.length > 0
        ? {
            selectedOptions: item.selectedOptions
              .slice(0, 20)
              .map((opt) => sanitizeStr(opt, 120))
              .filter(Boolean),
          }
        : {}),
      ...(item.itemNotes ? {notes: sanitizeStr(item.itemNotes, 240)} : {}),
      quantity: qty,
      unitPrice,
      lineTotal,
    };
  });

  if (boundedItems.length === 0) {
    throw new Error('Adicione ao menos um item antes de enviar o pedido.');
  }

  const subtotal = Number(
    boundedItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)
  );
  const isDelivery = checkout.deliveryMode === 'delivery';
  const normalizedFee =
    isDelivery && deliveryFee !== null && deliveryFee >= 0
      ? Number(deliveryFee.toFixed(2))
      : null;
  const total =
    isDelivery && normalizedFee !== null
      ? Number((subtotal + normalizedFee).toFixed(2))
      : subtotal;

  const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const orderNumber = generateOrderNumber();

  const address: OrderAddress | null = isDelivery
    ? {
        street: sanitizeStr(checkout.street, 120) || 'Endereço não informado',
        number: sanitizeStr(checkout.number, 30) || 'S/N',
        neighborhood: sanitizeStr(checkout.neighborhood, 120) || 'Centro',
        ...(sanitizeStr(checkout.complement, 120)
          ? {complement: sanitizeStr(checkout.complement, 120)}
          : {}),
      }
    : null;

  const payload: Record<string, unknown> = {
    orderNumber,
    customerUid: sanitizeId(customerUid),
    customerName: sanitizeStr(checkout.customerName, 120) || 'Cliente',
    customerPhone: sanitizeStr(checkout.customerPhone, 32),
    channel,
    deliveryMode: checkout.deliveryMode,
    address,
    items: boundedItems,
    paymentCategory: checkout.paymentCategory,
    paymentMethod: sanitizeStr(checkout.paymentMethod || checkout.paymentCategory, 60) || 'Pix',
    ...(checkout.paymentCategory === 'Dinheiro' && sanitizeStr(checkout.changeFor, 60)
      ? {changeFor: sanitizeStr(checkout.changeFor, 60)}
      : {}),
    subtotal,
    deliveryFee: normalizedFee,
    total,
    notes: sanitizeStr(checkout.notes, 500),
    status: initialStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const path = `orders/${orderId}`;
  try {
    await setDoc(doc(db, 'orders', orderId), payload);
    return {id: orderId, orderNumber};
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderInFirestore(
  orderId: string,
  updates: {
    status?: OrderStatus;
    cancelReason?: string;
    deliveryFee?: number | null;
    total?: number;
    notes?: string;
  }
): Promise<void> {
  const path = `orders/${orderId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.status !== undefined) {
    payload.status = updates.status;
  }
  if (updates.cancelReason !== undefined) {
    payload.cancelReason = sanitizeStr(updates.cancelReason, 240);
  }
  if (updates.deliveryFee !== undefined) {
    payload.deliveryFee =
      updates.deliveryFee === null
        ? null
        : Math.max(0, Math.min(500, Number(updates.deliveryFee.toFixed(2))));
  }
  if (updates.total !== undefined) {
    payload.total = Math.max(0, Math.min(100000, Number(updates.total.toFixed(2))));
  }
  if (updates.notes !== undefined) {
    payload.notes = sanitizeStr(updates.notes, 500);
  }

  try {
    await updateDoc(doc(db, 'orders', orderId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeStoreSettings(onData: (settings: StoreSettings) => void): () => void {
  const path = 'storeSettings/main';
  return onSnapshot(
    doc(db, 'storeSettings', 'main'),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(DEFAULT_STORE_SETTINGS);
        return;
      }
      const d = snapshot.data() as Record<string, unknown>;
      onData({
        acceptingOrders: typeof d.acceptingOrders === 'boolean' ? d.acceptingOrders : true,
        manualStatusOverride:
          d.manualStatusOverride === 'open' || d.manualStatusOverride === 'closed'
            ? d.manualStatusOverride
            : 'auto',
        deliveryFee: typeof d.deliveryFee === 'number' ? d.deliveryFee : null,
        minOrderValue:
          typeof d.minOrderValue === 'number' ? d.minOrderValue : STORE_CONFIG.delivery.minOrderValue,
        estimatedTimeText:
          typeof d.estimatedTimeText === 'string' && d.estimatedTimeText.trim()
            ? d.estimatedTimeText
            : STORE_CONFIG.delivery.estimatedTimeText,
        dailyNotice: typeof d.dailyNotice === 'string' ? d.dailyNotice : '',
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveStoreSettings(settings: StoreSettings): Promise<void> {
  const path = 'storeSettings/main';
  try {
    await setDoc(doc(db, 'storeSettings', 'main'), {
      acceptingOrders: Boolean(settings.acceptingOrders),
      manualStatusOverride: settings.manualStatusOverride,
      deliveryFee:
        settings.deliveryFee === null
          ? null
          : Math.max(0, Math.min(500, Number(settings.deliveryFee.toFixed(2)))),
      minOrderValue: Math.max(0, Math.min(1000, Number(settings.minOrderValue.toFixed(2)))),
      estimatedTimeText: sanitizeStr(settings.estimatedTimeText, 60) || '60–90 minutos',
      dailyNotice: sanitizeStr(settings.dailyNotice, 240),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeMenuOverrides(
  onData: (overrides: Record<string, MenuOverride>) => void
): () => void {
  const path = 'menuOverrides';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const map: Record<string, MenuOverride> = {};
      snapshot.docs.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const mode: MenuOverrideMode =
          d.mode === 'custom' || d.mode === 'deleted' ? d.mode : 'override';
        map[docSnap.id] = {
          itemId: String(d.itemId ?? docSnap.id),
          mode,
          ...(typeof d.name === 'string' ? {name: d.name} : {}),
          ...(typeof d.description === 'string' ? {description: d.description} : {}),
          ...(typeof d.section === 'string' ? {section: d.section as MenuSectionId} : {}),
          ...(typeof d.filterCategory === 'string'
            ? {filterCategory: d.filterCategory as Exclude<MenuFilterCategory, 'Todos'>}
            : {}),
          ...(d.price === null || typeof d.price === 'number' ? {price: d.price} : {}),
          ...(d.originalPrice === null || typeof d.originalPrice === 'number'
            ? {originalPrice: d.originalPrice}
            : {}),
          ...(typeof d.photoUrl === 'string' ? {photoUrl: d.photoUrl} : {}),
          ...(typeof d.imageKey === 'string' ? {imageKey: d.imageKey as ImageAssetKey} : {}),
          available: typeof d.available === 'boolean' ? d.available : true,
        };
      });
      onData(map);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function buildEffectiveMenuItems(
  baseItems: MenuItem[],
  overrides: Record<string, MenuOverride>
): MenuItem[] {
  const merged: MenuItem[] = [];

  for (const base of baseItems) {
    const ov = overrides[base.id];
    if (ov?.mode === 'deleted') continue;

    if (!ov) {
      merged.push(base);
      continue;
    }

    merged.push({
      ...base,
      name: ov.name ?? base.name,
      description: ov.description !== undefined ? ov.description : base.description,
      section: ov.section ?? base.section,
      filterCategory: ov.filterCategory ?? base.filterCategory,
      price: ov.price !== undefined ? ov.price : base.price,
      originalPrice:
        ov.originalPrice !== undefined
          ? ov.originalPrice ?? undefined
          : base.originalPrice,
      photoUrl: ov.photoUrl !== undefined ? ov.photoUrl || undefined : base.photoUrl,
      imageKey: ov.imageKey ?? base.imageKey,
      available: ov.available,
    });
  }

  for (const ov of Object.values(overrides)) {
    if (ov.mode !== 'custom') continue;
    merged.unshift({
      id: ov.itemId,
      name: ov.name || 'Novo produto',
      description: ov.description || '',
      section: ov.section ?? 'lanches-chapa',
      filterCategory: ov.filterCategory ?? 'Lanches',
      price: ov.price !== undefined ? ov.price : 0,
      originalPrice: ov.originalPrice ?? undefined,
      photoUrl: ov.photoUrl || undefined,
      imageKey: ov.imageKey ?? 'lanche',
      available: ov.available,
    });
  }

  return merged;
}

export async function saveCatalogProduct(input: {
  itemId?: string;
  isCustom: boolean;
  name: string;
  description: string;
  section: MenuSectionId;
  filterCategory: Exclude<MenuFilterCategory, 'Todos'>;
  price: number | null;
  originalPrice?: number | null;
  photoUrl?: string;
  imageKey: ImageAssetKey;
  available: boolean;
}): Promise<string> {
  const safeId = input.itemId
    ? sanitizeId(input.itemId)
    : `prod-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `menuOverrides/${safeId}`;
  const payload: Record<string, unknown> = {
    itemId: safeId,
    mode: input.isCustom ? 'custom' : 'override',
    name: sanitizeStr(input.name, 160) || 'Produto',
    description: sanitizeStr(input.description, 500),
    section: sanitizeStr(input.section, 60) || 'lanches-chapa',
    filterCategory: sanitizeStr(input.filterCategory, 60) || 'Lanches',
    price:
      input.price === null ? null : Math.max(0, Math.min(50000, Number(input.price.toFixed(2)))),
    originalPrice:
      input.originalPrice === undefined || input.originalPrice === null
        ? null
        : Math.max(0, Math.min(50000, Number(input.originalPrice.toFixed(2)))),
    photoUrl: sanitizeStr(input.photoUrl, 500),
    imageKey: sanitizeStr(input.imageKey, 40) || 'lanche',
    available: Boolean(input.available),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'menuOverrides', safeId), payload);
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCatalogProduct(itemId: string, isCustom: boolean): Promise<void> {
  const safeId = sanitizeId(itemId);
  const path = `menuOverrides/${safeId}`;
  try {
    if (isCustom) {
      await deleteDoc(doc(db, 'menuOverrides', safeId));
    } else {
      await setDoc(doc(db, 'menuOverrides', safeId), {
        itemId: safeId,
        mode: 'deleted',
        available: false,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function setMenuItemAvailability(
  itemId: string,
  available: boolean,
  existingOverride?: MenuOverride
): Promise<void> {
  const safeId = sanitizeId(itemId);
  const path = `menuOverrides/${safeId}`;
  try {
    await setDoc(doc(db, 'menuOverrides', safeId), {
      ...(existingOverride ? existingOverride : {}),
      itemId: safeId,
      mode: existingOverride?.mode ?? 'override',
      available,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function buildCustomerStatusWhatsAppUrl(order: OrderRecord): string | null {
  const digits = order.customerPhone.replace(/\D/g, '');
  if (digits.length < 10) return null;
  const e164 = digits.startsWith('55') ? digits : `55${digits}`;

  const statusMessages: Record<OrderStatus, string> = {
    novo: `Olá ${order.customerName}! Recebemos seu pedido #${order.orderNumber} na Cia do Trigo e vamos confirmar em instantes.`,
    em_preparo: `Olá ${order.customerName}! Seu pedido #${order.orderNumber} na Cia do Trigo foi aceito e já está em preparo!`,
    pronto: `Olá ${order.customerName}! Seu pedido #${order.orderNumber} na Cia do Trigo está pronto para retirada no balcão (Av. Presidente Kennedy, 1480).`,
    saiu_entrega: `Olá ${order.customerName}! Seu pedido #${order.orderNumber} da Cia do Trigo acabou de sair para entrega! Total: ${formatBRL(order.total)}.`,
    concluido: `Obrigado pela preferência, ${order.customerName}! Esperamos que aproveite seu pedido #${order.orderNumber} da Cia do Trigo.`,
    cancelado: `Olá ${order.customerName}. Infelizmente seu pedido #${order.orderNumber} precisou ser cancelado.${order.cancelReason ? ` Motivo: ${order.cancelReason}` : ''}`,
  };

  return buildWhatsAppUrl(e164, statusMessages[order.status]);
}

export interface ParsedWhatsAppOrder {
  customerName: string;
  customerPhone: string;
  deliveryMode: DeliveryMode;
  street: string;
  number: string;
  neighborhood: string;
  complement: string;
  paymentCategory: PaymentCategory;
  changeFor: string;
  notes: string;
  items: CartItem[];
}

export function parseWhatsAppOrderText(rawText: string): ParsedWhatsAppOrder {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim());
  const parsed: ParsedWhatsAppOrder = {
    customerName: '',
    customerPhone: '',
    deliveryMode: 'delivery',
    street: '',
    number: '',
    neighborhood: '',
    complement: '',
    paymentCategory: 'Pix',
    changeFor: '',
    notes: '',
    items: [],
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;

    const itemMatch = line.match(/^[-•*]?\s*(\d+)\s*x\s+(.+?)(?:\s+[—-]\s*R\$\s*([\d.,]+))?$/i);
    if (itemMatch) {
      const qty = Math.max(1, parseInt(itemMatch[1], 10) || 1);
      const rawTitle = itemMatch[2].trim();
      const totalStr = itemMatch[3];
      let unitPrice = 0;
      if (totalStr) {
        const numericTotal = parseFloat(totalStr.replace(/\./g, '').replace(',', '.'));
        if (!Number.isNaN(numericTotal) && numericTotal >= 0) {
          unitPrice = Number((numericTotal / qty).toFixed(2));
        }
      }
      let itemNotes: string | undefined;
      if (i + 1 < lines.length && /^obs\.?:/i.test(lines[i + 1])) {
        itemNotes = lines[i + 1].replace(/^obs\.?:\s*/i, '').trim();
        i++;
      }

      parsed.items.push({
        cartKey: `wa-${Date.now()}-${parsed.items.length}`,
        itemId: `wa-item-${parsed.items.length + 1}`,
        name: rawTitle,
        ...(itemNotes ? {itemNotes} : {}),
        unitPrice,
        quantity: qty,
        imageKey: 'lanche',
      });
      continue;
    }

    if (/^cliente:/i.test(line)) {
      parsed.customerName = line.replace(/^cliente:\s*/i, '').trim();
    } else if (/^telefone:/i.test(line)) {
      parsed.customerPhone = line.replace(/^telefone:\s*/i, '').trim();
    } else if (/^entrega:/i.test(line)) {
      const val = line.replace(/^entrega:\s*/i, '').toLowerCase();
      parsed.deliveryMode = val.includes('retirar') || val.includes('balc') ? 'retirada' : 'delivery';
    } else if (/^endere[cç]o:/i.test(line)) {
      const addr = line.replace(/^endere[cç]o:\s*/i, '').trim();
      if (addr.toLowerCase().includes('retirar no balc')) {
        parsed.deliveryMode = 'retirada';
      } else {
        const parts = addr.split(',').map((p) => p.trim());
        parsed.street = parts[0] ?? addr;
        const numPart = parts[1]?.replace(/^n[º°o]?\s*/i, '').trim() ?? '';
        parsed.number = numPart;
        if (parts[2]) {
          const [neigh, comp] = parts[2].split('—').map((s) => s.trim());
          parsed.neighborhood = neigh ?? '';
          parsed.complement = comp ?? '';
        }
      }
    } else if (/^pagamento:/i.test(line)) {
      const pay = line.replace(/^pagamento:\s*/i, '').trim();
      if (/dinheiro/i.test(pay)) {
        parsed.paymentCategory = 'Dinheiro';
        const trocoMatch = pay.match(/troco para\s+([^)]+)/i);
        if (trocoMatch) parsed.changeFor = trocoMatch[1].trim();
      } else if (/cart[aã]o|cr[eé]dito|d[eé]bito/i.test(pay)) {
        parsed.paymentCategory = 'Cartão';
      } else {
        parsed.paymentCategory = 'Pix';
      }
    } else if (/^observa[cç][oõ]es:/i.test(line)) {
      const noteText = line.replace(/^observa[cç][oõ]es:\s*/i, '').trim();
      if (noteText.toLowerCase() !== 'nenhuma') {
        parsed.notes = noteText;
      }
    }
  }

  return parsed;
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function unlockAudioChime(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  } catch {
    // Ignore audio context restriction
  }
}

function scheduleChimeNotes(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const playNote = (freq: number, startOffset: number, duration: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(0.22, now + startOffset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  playNote(659.25, 0, 0.22);
  playNote(880, 0.16, 0.24);
  playNote(1046.5, 0.34, 0.36);
}

export function playNewOrderChime(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          scheduleChimeNotes(ctx);
        })
        .catch(() => {});
      return;
    }
    scheduleChimeNotes(ctx);
  } catch {
    // Ignore autoplay restriction
  }
}

export function formatRelativeMinutes(createdAtMs: number, nowMs: number): string {
  const diffMin = Math.max(0, Math.floor((nowMs - createdAtMs) / 60000));
  if (diffMin === 0) return 'agora';
  if (diffMin === 1) return 'há 1 min';
  if (diffMin < 60) return `há ${diffMin} min`;
  const hours = Math.floor(diffMin / 60);
  const remMin = diffMin % 60;
  return remMin > 0 ? `há ${hours}h ${remMin}m` : `há ${hours}h`;
}

export function formatOrderTime(createdAtMs: number): string {
  return new Date(createdAtMs).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}
