export type MenuFilterCategory =
  | 'Todos'
  | 'Combos'
  | 'Lanches'
  | 'Cachorro-quente'
  | 'Salgados'
  | 'Doces'
  | 'Pães'
  | 'Sanduíches'
  | 'Cafés'
  | 'Sucos'
  | 'Refrigerantes'
  | 'Bebidas'
  | 'Frios'
  | 'Mercearia'
  | 'Porções';

export type MenuSectionId =
  | 'combos'
  | 'lanches-chapa'
  | 'cachorro-quente-prensado'
  | 'lanches-quentes'
  | 'salgados-fritos'
  | 'salgados-assados'
  | 'sanduiches'
  | 'paes'
  | 'doces-delicias'
  | 'cafes'
  | 'sucos'
  | 'refrigerantes-agua'
  | 'bebidas'
  | 'frios-fatiados'
  | 'mercearia'
  | 'porcoes';

export type ImageAssetKey =
  | 'hero'
  | 'lanche'
  | 'salgado'
  | 'doce'
  | 'cafe'
  | 'encomenda'
  | 'svg_pao'
  | 'svg_sanduiche'
  | 'svg_suco'
  | 'svg_refrigerante'
  | 'svg_bebida'
  | 'svg_frios'
  | 'svg_mercearia'
  | 'svg_porcao'
  | 'svg_combo';

export interface MenuVariant {
  id: string;
  label: string;
  price: number;
  originalPrice?: number;
  available: boolean;
  note?: string;
}

export interface MenuOptionChoice {
  id: string;
  label: string;
  extraPrice: number;
}

export interface MenuOptionGroup {
  id: string;
  name: string;
  required: boolean;
  maxSelections?: number | null;
  options: MenuOptionChoice[];
}

export interface MenuAddon {
  id: string;
  label: string;
  price: number;
}

export interface MenuItem {
  id: string;
  name: string;
  description?: string;
  section: MenuSectionId;
  filterCategory: Exclude<MenuFilterCategory, 'Todos'>;
  price: number | null;
  originalPrice?: number;
  pricePrefix?: string;
  priceNote?: string;
  variants?: MenuVariant[];
  optionGroups?: MenuOptionGroup[];
  addons?: MenuAddon[];
  available: boolean;
  featured?: boolean;
  promoPrice?: number;
  promoLabel?: string;
  imageKey: ImageAssetKey;
  photoUrl?: string;
}

export interface MenuSectionMeta {
  id: MenuSectionId;
  title: string;
  subtitle?: string;
}

export interface OpeningHourDay {
  dayIndex: number; // 0 = Domingo ... 6 = Sábado
  label: string;
  periods: Array<{open: string; close: string}>;
}

export type PaymentCategory = 'Pix' | 'Cartão' | 'Dinheiro';

export interface StoreConfig {
  companyName: string;
  shortName: string;
  tagline: string;
  aboutText: string;
  address: {
    street: string;
    number: string;
    neighborhood: string;
    city: string;
    state: string;
    zip: string;
    fullFormatted: string;
  };
  contact: {
    phoneDisplay: string;
    phoneHref: string;
    whatsappDisplay: string;
    whatsappNumberE164: string;
  };
  delivery: {
    minOrderValue: number;
    estimatedTimeText: string;
    fee: number | null;
    feeNote: string;
    disclaimer: string;
  };
  rating: {
    score: string;
    count: number;
    source: string;
  };
  paymentMethods: string[];
  openingHours: OpeningHourDay[];
  menuFooterNote: string;
}

export interface CartItem {
  cartKey: string;
  itemId: string;
  name: string;
  variantId?: string;
  variantLabel?: string;
  selectedOptions?: string[];
  itemNotes?: string;
  unitPrice: number;
  quantity: number;
  imageKey: ImageAssetKey;
  photoUrl?: string;
}

export type DeliveryMode = 'retirada' | 'delivery';

export interface OrderCheckoutData {
  deliveryMode: DeliveryMode;
  customerName: string;
  customerPhone: string;
  street: string;
  number: string;
  neighborhood: string;
  complement: string;
  paymentCategory: PaymentCategory;
  paymentMethod: string;
  changeFor: string;
  notes: string;
}

export interface SavedCustomerProfile {
  customerName: string;
  customerPhone: string;
  street: string;
  number: string;
  neighborhood: string;
  complement: string;
}

export interface OrderWebhookPayload {
  createdAt: string;
  storeName: string;
  deliveryMode: DeliveryMode;
  customer: {
    name: string;
    phone: string;
  };
  address: {
    street: string;
    number: string;
    neighborhood: string;
    complement: string;
  } | null;
  items: Array<{
    itemId: string;
    name: string;
    variantLabel?: string;
    selectedOptions?: string[];
    notes?: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  payment: {
    category: PaymentCategory;
    method: string;
    changeFor?: string;
  };
  subtotal: number;
  deliveryFee: number | null;
  total: number;
  notes: string;
}

export type OrderStatus =
  | 'novo'
  | 'em_preparo'
  | 'pronto'
  | 'saiu_entrega'
  | 'concluido'
  | 'cancelado';

export type OrderChannel = 'app' | 'online' | 'balcao' | 'whatsapp' | 'telefone';

export interface OrderLineItem {
  itemId: string;
  name: string;
  variantLabel?: string;
  selectedOptions?: string[];
  notes?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderAddress {
  street: string;
  number: string;
  neighborhood: string;
  complement?: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: number;
  customerUid: string;
  customerEmail?: string;
  customerName: string;
  customerPhone: string;
  channel: OrderChannel;
  deliveryMode: DeliveryMode;
  address: OrderAddress | null;
  items: OrderLineItem[];
  paymentCategory: PaymentCategory;
  paymentMethod: string;
  changeFor?: string;
  subtotal: number;
  deliveryFee: number | null;
  total: number;
  notes: string;
  status: OrderStatus;
  cancelReason?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StoreSettings {
  acceptingOrders: boolean;
  manualStatusOverride: 'auto' | 'open' | 'closed';
  deliveryFee: number | null;
  minOrderValue: number;
  estimatedTimeText: string;
  dailyNotice: string;
}

export type MenuOverrideMode = 'override' | 'custom' | 'deleted';

export interface MenuOverride {
  itemId: string;
  mode: MenuOverrideMode;
  name?: string;
  description?: string;
  section?: MenuSectionId;
  filterCategory?: Exclude<MenuFilterCategory, 'Todos'>;
  price?: number | null;
  originalPrice?: number | null;
  photoUrl?: string;
  imageKey?: ImageAssetKey;
  available: boolean;
}

/**
 * Interface preparada para futura integração com painel administrativo ou backend CMS.
 * Permite atualizar preços, disponibilidade, fotos, descrições, promoções, horários,
 * taxas de entrega e dados de contato sem alterar os componentes da loja.
 */
export interface CatalogRepository {
  getStoreConfig(): Promise<StoreConfig>;
  getMenuItems(): Promise<MenuItem[]>;
}

