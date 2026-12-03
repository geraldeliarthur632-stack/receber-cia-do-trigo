import {
  AlertCircle,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  MapPin,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  QrCode,
  Send,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {STORE_CONFIG} from '../data/storeConfig';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  formatBRL,
  loadSavedCustomerProfile,
  saveCustomerProfile,
} from '../services/catalogService';
import {createOrderInFirestore} from '../services/orderService';
import {
  CartItem,
  DeliveryMode,
  OrderCheckoutData,
  PaymentCategory,
  SavedCustomerProfile,
  StoreSettings,
} from '../types/store';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  storeSettings: StoreSettings;
  onOrderCreated: (orderNumber: number) => void;
  onUpdateQuantity: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
}

function hasSavedAddress(profile: SavedCustomerProfile | null): boolean {
  return Boolean(
    profile &&
      profile.street.trim() &&
      profile.number.trim() &&
      profile.neighborhood.trim()
  );
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  storeSettings,
  onOrderCreated,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
}: CartDrawerProps) {
  const [savedProfile, setSavedProfile] = useState<SavedCustomerProfile | null>(() =>
    loadSavedCustomerProfile()
  );
  const [isEditingAddress, setIsEditingAddress] = useState<boolean>(
    () => !hasSavedAddress(loadSavedCustomerProfile())
  );
  const [checkout, setCheckout] = useState<OrderCheckoutData>(() => {
    const saved = loadSavedCustomerProfile();
    return {
      deliveryMode: 'delivery',
      customerName: saved?.customerName ?? '',
      customerPhone: saved?.customerPhone ?? '',
      street: saved?.street ?? '',
      number: saved?.number ?? '',
      neighborhood: saved?.neighborhood ?? '',
      complement: saved?.complement ?? '',
      paymentCategory: 'Pix',
      paymentMethod: 'Pix',
      changeFor: '',
      notes: '',
    };
  });
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: number;
    whatsappHref: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const subtotal = useMemo(
    () => items.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0),
    [items]
  );

  const isDelivery = checkout.deliveryMode === 'delivery';
  const deliveryFee = isDelivery ? storeSettings.deliveryFee : 0;
  const total = isDelivery && deliveryFee !== null ? subtotal + deliveryFee : subtotal;
  const belowMinOrder =
    isDelivery && subtotal > 0 && subtotal < storeSettings.minOrderValue;

  const missingFields = useMemo(() => {
    const errors: string[] = [];
    if (!checkout.customerName.trim()) errors.push('Nome');
    if (isDelivery) {
      if (!checkout.customerPhone.trim()) errors.push('Telefone');
      if (!checkout.street.trim()) errors.push('Rua');
      if (!checkout.number.trim()) errors.push('Número');
      if (!checkout.neighborhood.trim()) errors.push('Bairro');
    }
    return errors;
  }, [checkout, isDelivery]);

  const isFormValid = items.length > 0 && missingFields.length === 0;

  const orderMessage = useMemo(
    () => buildWhatsAppOrderMessage(items, checkout, subtotal, storeSettings.deliveryFee),
    [items, checkout, subtotal, storeSettings.deliveryFee]
  );

  const whatsappHref = useMemo(
    () => buildWhatsAppUrl(STORE_CONFIG.contact.whatsappNumberE164, orderMessage),
    [orderMessage]
  );

  const setDeliveryMode = (mode: DeliveryMode) => {
    setCheckout((prev) => ({...prev, deliveryMode: mode}));
    setShowValidationErrors(false);
  };

  const setPaymentCategory = (category: PaymentCategory) => {
    setCheckout((prev) => ({
      ...prev,
      paymentCategory: category,
      paymentMethod: category,
      changeFor: category === 'Dinheiro' ? prev.changeFor : '',
    }));
  };

  const persistCustomerAddress = () => {
    const profile: SavedCustomerProfile = {
      customerName: checkout.customerName.trim(),
      customerPhone: checkout.customerPhone.trim(),
      street: checkout.street.trim(),
      number: checkout.number.trim(),
      neighborhood: checkout.neighborhood.trim(),
      complement: checkout.complement.trim(),
    };
    saveCustomerProfile(profile);
    setSavedProfile(profile);
    if (hasSavedAddress(profile)) {
      setIsEditingAddress(false);
    }
  };

  const handleConfirmDirectOrder = async () => {
    setSubmitError(null);
    if (!isFormValid) {
      setShowValidationErrors(true);
      return;
    }
    if (!storeSettings.acceptingOrders) {
      setSubmitError('O recebimento de pedidos online está pausado no momento.');
      return;
    }

    persistCustomerAddress();
    setSubmitting(true);
    try {
      const snapshotWaHref = whatsappHref;
      const result = await createOrderInFirestore({
        items,
        checkout,
        channel: 'online',
        deliveryFee: isDelivery ? storeSettings.deliveryFee : null,
        initialStatus: 'novo',
      });

      onClearCart();
      setConfirmedOrder({
        orderNumber: result.orderNumber,
        whatsappHref: snapshotWaHref,
      });
    } catch {
      setSubmitError('Não foi possível enviar o pedido agora. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestoreSavedAddress = () => {
    if (!savedProfile) return;
    setCheckout((prev) => ({
      ...prev,
      customerName: savedProfile.customerName || prev.customerName,
      customerPhone: savedProfile.customerPhone || prev.customerPhone,
      street: savedProfile.street,
      number: savedProfile.number,
      neighborhood: savedProfile.neighborhood,
      complement: savedProfile.complement,
    }));
    setIsEditingAddress(false);
    setShowValidationErrors(false);
  };

  const handleUseDifferentAddress = () => {
    setCheckout((prev) => ({
      ...prev,
      street: '',
      number: '',
      neighborhood: '',
      complement: '',
    }));
    setIsEditingAddress(true);
    setShowValidationErrors(false);
  };

  const handleCopySummary = async () => {
    if (isFormValid) {
      persistCustomerAddress();
    }
    try {
      await navigator.clipboard.writeText(orderMessage);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted context
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-lg flex-col bg-[#FAF7F2] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#E5DDD0] bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#B4691E]" aria-hidden="true" />
            <h2 id="cart-drawer-title" className="font-display text-lg font-bold text-[#2C1E16]">
              Seu Pedido
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label="Fechar carrinho"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5E4B3E] hover:bg-[#F2ECE1]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {confirmedOrder ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5] text-[#166534]">
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              </div>
              <p className="mt-4 font-display text-2xl font-bold text-[#2C1E16] tabular-nums">
                Pedido #{confirmedOrder.orderNumber} enviado!
              </p>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#5E4B3E]">
                A equipe da Cia do Trigo já recebeu seu pedido no painel da cozinha e balcão. Você pode acompanhar o andamento em tempo real.
              </p>
              <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const num = confirmedOrder.orderNumber;
                    setConfirmedOrder(null);
                    onClose();
                    onOrderCreated(num);
                  }}
                  className="flex min-h-11 w-full items-center justify-center rounded-lg bg-[#B4691E] px-4 text-sm font-bold text-white hover:bg-[#935314]"
                >
                  Acompanhar meu pedido ao vivo
                </button>
                <a
                  href={confirmedOrder.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#BCE3C9] bg-[#F2FBF5] px-4 text-xs font-semibold text-[#166235] hover:bg-[#E4F7EB]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Também enviar no WhatsApp</span>
                </a>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F2ECE1] text-[#B4691E]">
                <ShoppingBag className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-4 text-base font-semibold text-[#2C1E16]">
                Seu carrinho está vazio
              </p>
              <p className="mt-1 max-w-xs text-sm text-[#5E4B3E]">
                Escolha pães, doces, salgados, lanches ou cafés no cardápio para montar seu pedido.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#B4691E] px-5 text-sm font-bold text-white hover:bg-[#935314]"
              >
                Explorar cardápio
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Items List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-wider text-[#5E4B3E] uppercase">
                    Itens selecionados
                  </span>
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="text-xs font-medium text-[#8A3B12] hover:underline"
                  >
                    Limpar carrinho
                  </button>
                </div>

                {items.map((item) => (
                  <div
                    key={item.cartKey}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E5DDD0] bg-white p-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#2C1E16]">{item.name}</p>
                      {(item.variantLabel || (item.selectedOptions && item.selectedOptions.length > 0)) && (
                        <p className="mt-0.5 text-xs text-[#5E4B3E]">
                          {[item.variantLabel, ...(item.selectedOptions ?? [])]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                      {item.itemNotes && (
                        <p className="mt-0.5 text-xs text-[#8A3B12]">
                          Obs.: {item.itemNotes}
                        </p>
                      )}
                      <p className="mt-1 text-xs font-medium text-[#5E4B3E] tabular-nums">
                        {formatBRL(item.unitPrice)} cada · Subtotal:{' '}
                        <span className="font-bold text-[#2C1E16]">
                          {formatBRL(item.unitPrice * item.quantity)}
                        </span>
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <div className="flex h-9 items-center rounded-lg border border-[#E5DDD0] bg-[#FAF7F2]">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.cartKey, -1)}
                          aria-label={`Remover uma unidade de ${item.name}`}
                          className="flex h-9 w-8 items-center justify-center text-[#2C1E16] hover:bg-[#EFE6D8]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold text-[#2C1E16] tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.cartKey, 1)}
                          aria-label={`Adicionar uma unidade de ${item.name}`}
                          className="flex h-9 w-8 items-center justify-center text-[#2C1E16] hover:bg-[#EFE6D8]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.cartKey)}
                        aria-label={`Excluir ${item.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#7A6B60] hover:bg-[#F2ECE1] hover:text-[#9B2C2C]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Delivery Mode Toggle */}
              <div>
                <span className="block text-xs font-semibold tracking-wider text-[#5E4B3E] uppercase">
                  Como deseja receber?
                </span>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryMode('delivery')}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors sm:text-sm ${
                      isDelivery
                        ? 'border-[#B4691E] bg-[#B4691E] text-white'
                        : 'border-[#E5DDD0] bg-white text-[#2C1E16] hover:bg-[#F2ECE1]'
                    }`}
                  >
                    <Truck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Receber por delivery</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryMode('retirada')}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors sm:text-sm ${
                      !isDelivery
                        ? 'border-[#B4691E] bg-[#B4691E] text-white'
                        : 'border-[#E5DDD0] bg-white text-[#2C1E16] hover:bg-[#F2ECE1]'
                    }`}
                  >
                    <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Retirar no balcão</span>
                  </button>
                </div>

                {belowMinOrder && (
                  <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#E5C59F] bg-[#FFF8EE] p-3 text-xs text-[#7C4510]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Pedido mínimo sugerido para delivery:{' '}
                      <strong className="tabular-nums">
                        {formatBRL(storeSettings.minOrderValue)}
                      </strong>
                      . Você também pode optar por retirar no balcão.
                    </span>
                  </div>
                )}
              </div>

              {/* Customer & Delivery Form */}
              <div className="space-y-3 rounded-xl border border-[#E5DDD0] bg-white p-4">
                <span className="block text-xs font-semibold tracking-wider text-[#5E4B3E] uppercase">
                  {isDelivery ? 'Dados para entrega' : 'Dados para retirada'}
                </span>

                <div>
                  <label htmlFor="order-name" className="block text-xs font-medium text-[#2C1E16]">
                    Nome *
                  </label>
                  <input
                    id="order-name"
                    type="text"
                    value={checkout.customerName}
                    onChange={(e) => setCheckout({...checkout, customerName: e.target.value})}
                    placeholder="Seu nome completo"
                    className="mt-1 min-h-10 w-full rounded-lg border border-[#D9CEBE] px-3 text-sm text-[#2C1E16] focus:border-[#B4691E] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="order-phone" className="block text-xs font-medium text-[#2C1E16]">
                    Telefone / WhatsApp {isDelivery ? '*' : '(opcional)'}
                  </label>
                  <input
                    id="order-phone"
                    type="tel"
                    value={checkout.customerPhone}
                    onChange={(e) => setCheckout({...checkout, customerPhone: e.target.value})}
                    placeholder="(44) 99999-9999"
                    className="mt-1 min-h-10 w-full rounded-lg border border-[#D9CEBE] px-3 text-sm text-[#2C1E16] focus:border-[#B4691E] focus:outline-none"
                  />
                </div>

                {isDelivery && (
                  <>
                    {!isEditingAddress && hasSavedAddress(savedProfile) ? (
                      <div className="rounded-lg border border-[#E5DDD0] bg-[#FAF7F2] p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <MapPin
                              className="mt-0.5 h-4 w-4 shrink-0 text-[#B4691E]"
                              aria-hidden="true"
                            />
                            <div className="text-xs leading-relaxed text-[#2C1E16]">
                              <p className="font-semibold text-[#5E4B3E]">
                                Endereço salvo do pedido anterior
                              </p>
                              <p className="mt-0.5 font-medium">
                                {checkout.street}, nº {checkout.number}
                              </p>
                              <p className="text-[#5E4B3E]">
                                {checkout.neighborhood}
                                {checkout.complement ? ` · ${checkout.complement}` : ''}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setIsEditingAddress(true)}
                            className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-md border border-[#D9CEBE] bg-white px-2.5 text-xs font-semibold text-[#2C1E16] hover:bg-[#F2ECE1]"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>Alterar</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-[#5E4B3E]">
                            {hasSavedAddress(savedProfile)
                              ? 'Edite abaixo para atualizar ou usar outro endereço:'
                              : 'Seu endereço ficará salvo para os próximos pedidos.'}
                          </span>
                          <div className="flex items-center gap-2">
                            {hasSavedAddress(savedProfile) && (
                              <>
                                <button
                                  type="button"
                                  onClick={handleUseDifferentAddress}
                                  className="text-xs font-semibold text-[#B4691E] hover:underline"
                                >
                                  Limpar campos
                                </button>
                                <button
                                  type="button"
                                  onClick={handleRestoreSavedAddress}
                                  className="text-xs font-semibold text-[#5E4B3E] hover:underline"
                                >
                                  Usar salvo
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2.5">
                          <div className="col-span-2">
                            <label htmlFor="order-street" className="block text-xs font-medium text-[#2C1E16]">
                              Rua *
                            </label>
                            <input
                              id="order-street"
                              type="text"
                              value={checkout.street}
                              onChange={(e) => setCheckout({...checkout, street: e.target.value})}
                              placeholder="Nome da rua ou avenida"
                              className="mt-1 min-h-10 w-full rounded-lg border border-[#D9CEBE] px-3 text-sm text-[#2C1E16] focus:border-[#B4691E] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label htmlFor="order-number" className="block text-xs font-medium text-[#2C1E16]">
                              Número *
                            </label>
                            <input
                              id="order-number"
                              type="text"
                              value={checkout.number}
                              onChange={(e) => setCheckout({...checkout, number: e.target.value})}
                              placeholder="Nº"
                              className="mt-1 min-h-10 w-full rounded-lg border border-[#D9CEBE] px-3 text-sm text-[#2C1E16] focus:border-[#B4691E] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <div>
                            <label htmlFor="order-neighborhood" className="block text-xs font-medium text-[#2C1E16]">
                              Bairro *
                            </label>
                            <input
                              id="order-neighborhood"
                              type="text"
                              value={checkout.neighborhood}
                              onChange={(e) => setCheckout({...checkout, neighborhood: e.target.value})}
                              placeholder="Ex: Centro"
                              className="mt-1 min-h-10 w-full rounded-lg border border-[#D9CEBE] px-3 text-sm text-[#2C1E16] focus:border-[#B4691E] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label htmlFor="order-complement" className="block text-xs font-medium text-[#2C1E16]">
                              Complemento
                            </label>
                            <input
                              id="order-complement"
                              type="text"
                              value={checkout.complement}
                              onChange={(e) => setCheckout({...checkout, complement: e.target.value})}
                              placeholder="Casa, apto, referência"
                              className="mt-1 min-h-10 w-full rounded-lg border border-[#D9CEBE] px-3 text-sm text-[#2C1E16] focus:border-[#B4691E] focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div>
                  <span className="block text-xs font-medium text-[#2C1E16]">
                    Forma de pagamento
                  </span>
                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentCategory('Pix')}
                      className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                        checkout.paymentCategory === 'Pix'
                          ? 'border-[#B4691E] bg-[#B4691E] text-white'
                          : 'border-[#D9CEBE] bg-[#FAF7F2] text-[#2C1E16] hover:bg-[#F2ECE1]'
                      }`}
                    >
                      <QrCode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Pix</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentCategory('Cartão')}
                      className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                        checkout.paymentCategory === 'Cartão'
                          ? 'border-[#B4691E] bg-[#B4691E] text-white'
                          : 'border-[#D9CEBE] bg-[#FAF7F2] text-[#2C1E16] hover:bg-[#F2ECE1]'
                      }`}
                    >
                      <CreditCard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Cartão</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentCategory('Dinheiro')}
                      className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                        checkout.paymentCategory === 'Dinheiro'
                          ? 'border-[#B4691E] bg-[#B4691E] text-white'
                          : 'border-[#D9CEBE] bg-[#FAF7F2] text-[#2C1E16] hover:bg-[#F2ECE1]'
                      }`}
                    >
                      <Banknote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Dinheiro</span>
                    </button>
                  </div>

                  {checkout.paymentCategory === 'Dinheiro' && (
                    <div className="mt-2">
                      <label htmlFor="order-change-for" className="block text-xs text-[#5E4B3E]">
                        Troco para quanto? (opcional)
                      </label>
                      <input
                        id="order-change-for"
                        type="text"
                        value={checkout.changeFor}
                        onChange={(e) => setCheckout({...checkout, changeFor: e.target.value})}
                        placeholder="Ex: R$ 50,00 ou Não precisa"
                        className="mt-1 min-h-10 w-full rounded-lg border border-[#D9CEBE] px-3 text-sm text-[#2C1E16] focus:border-[#B4691E] focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="order-notes" className="block text-xs font-medium text-[#2C1E16]">
                    Observações do pedido
                  </label>
                  <textarea
                    id="order-notes"
                    rows={2}
                    value={checkout.notes}
                    onChange={(e) => setCheckout({...checkout, notes: e.target.value})}
                    placeholder="Ex: sem cebola, ponto do pão, deixar na portaria..."
                    className="mt-1 w-full rounded-lg border border-[#D9CEBE] px-3 py-2 text-sm text-[#2C1E16] focus:border-[#B4691E] focus:outline-none"
                  />
                </div>

                {showValidationErrors && missingFields.length > 0 && (
                  <p className="text-xs font-medium text-[#9B2C2C]" role="alert">
                    Por favor, preencha os campos obrigatórios: {missingFields.join(', ')}.
                  </p>
                )}

                {submitError && (
                  <p className="text-xs font-medium text-[#9B2C2C]" role="alert">
                    {submitError}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Totals & Direct Order Submit */}
        {items.length > 0 && !confirmedOrder && (
          <div className="border-t border-[#E5DDD0] bg-white px-5 py-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between text-[#5E4B3E]">
                <span>Subtotal</span>
                <span className="font-medium text-[#2C1E16] tabular-nums">
                  {formatBRL(subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#5E4B3E]">
                <span>Taxa de entrega</span>
                <span className="text-xs font-medium text-[#2C1E16] tabular-nums">
                  {isDelivery
                    ? storeSettings.deliveryFee !== null
                      ? formatBRL(storeSettings.deliveryFee)
                      : STORE_CONFIG.delivery.feeNote
                    : 'Sem taxa (retirada)'}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#F2ECE1] pt-2 text-base font-bold text-[#2C1E16]">
                <span>Total</span>
                <span className="tabular-nums">{formatBRL(total)}</span>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                disabled={submitting || !storeSettings.acceptingOrders}
                onClick={handleConfirmDirectOrder}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#B4691E] px-4 text-sm font-bold text-white transition-colors hover:bg-[#935314] disabled:opacity-60"
              >
                <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'Enviando pedido...'
                    : storeSettings.acceptingOrders
                      ? 'Confirmar e enviar pedido'
                      : 'Pedidos online pausados'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleCopySummary}
                className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-[#E5DDD0] bg-[#FAF7F2] px-4 text-xs font-semibold text-[#2C1E16] hover:bg-[#F2ECE1]"
              >
                {copiedSummary ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#1E6B3A]" aria-hidden="true" />
                    <span>Resumo copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copiar resumo do pedido</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
