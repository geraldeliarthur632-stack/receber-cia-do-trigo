import {Plug, ShoppingBag} from 'lucide-react';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {AppConnectionPanel} from './components/AppConnectionPanel';
import {CartDrawer} from './components/CartDrawer';
import {CatalogOperationsPanel} from './components/CatalogOperationsPanel';
import {CustomerOrdersView} from './components/CustomerOrdersView';
import {MenuCatalog} from './components/MenuCatalog';
import {OrderReceptionPanel} from './components/OrderReceptionPanel';
import {PrintableTicket} from './components/PrintableTicket';
import {ProductModal} from './components/ProductModal';
import {MENU_ITEMS} from './data/menuData';
import {BRAND_LOGO_PATH, STORE_CONFIG} from './data/storeConfig';
import {testFirestoreConnection} from './firebase';
import {formatBRL, getCurrentStoreStatus} from './services/catalogService';
import {
  DEFAULT_STORE_SETTINGS,
  getOrCreateDeviceClientId,
  subscribeAllOrders,
  subscribeDeviceOrders,
  subscribeStoreSettings,
} from './services/orderService';
import {CartItem, MenuItem, OrderRecord, StoreSettings} from './types/store';

const CART_STORAGE_KEY = 'cia_do_trigo_cart_v1';

type AppTab = 'painel' | 'conexao' | 'pedir' | 'meus_pedidos' | 'produtos';

function isCustomerOnlyLink(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('cliente') === '1' || params.get('modo') === 'cliente';
  } catch {
    return false;
  }
}

export default function App() {
  const customerOnly = useMemo(() => isCustomerOnlyLink(), []);
  const deviceClientId = useMemo(() => getOrCreateDeviceClientId(), []);

  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    customerOnly ? 'pedir' : 'painel'
  );

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [myOrders, setMyOrders] = useState<OrderRecord[]>([]);
  const [myOrdersLoading, setMyOrdersLoading] = useState(true);

  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [storeStatus, setStoreStatus] = useState(() => getCurrentStoreStatus(STORE_CONFIG));

  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<MenuItem | null>(null);
  const [printingOrder, setPrintingOrder] = useState<OrderRecord | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  useEffect(() => {
    const unsubSettings = subscribeStoreSettings(setStoreSettings);
    return () => {
      unsubSettings();
    };
  }, []);

  useEffect(() => {
    if (customerOnly) {
      setOrdersLoading(false);
      return;
    }
    setOrdersLoading(true);
    const unsub = subscribeAllOrders((list) => {
      setOrders(list);
      setOrdersLoading(false);
    });
    return () => unsub();
  }, [customerOnly]);

  useEffect(() => {
    setMyOrdersLoading(true);
    const unsub = subscribeDeviceOrders(deviceClientId, (list) => {
      setMyOrders(list);
      setMyOrdersLoading(false);
    });
    return () => unsub();
  }, [deviceClientId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage error
    }
  }, [cartItems]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStoreStatus(getCurrentStoreStatus(STORE_CONFIG));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timeout = window.setTimeout(() => setToastMsg(null), 3200);
    return () => window.clearTimeout(timeout);
  }, [toastMsg]);

  const effectiveOpenStatus = useMemo(() => {
    if (storeSettings.manualStatusOverride === 'open') {
      return {
        isOpen: true,
        statusLabel: 'Aberto agora' as const,
        detailText: 'Recebendo pedidos normalmente',
      };
    }
    if (storeSettings.manualStatusOverride === 'closed') {
      return {
        isOpen: false,
        statusLabel: 'Fechado no momento' as const,
        detailText: 'Atendimento pausado temporariamente',
      };
    }
    return storeStatus;
  }, [storeSettings.manualStatusOverride, storeStatus]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const cartSubtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cartItems]
  );

  const newOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'novo').length,
    [orders]
  );

  const handleAddToCart = useCallback(
    (
      item: MenuItem,
      quantity: number,
      variantId?: string,
      variantLabel?: string,
      price?: number,
      selectedOptions?: string[],
      itemNotes?: string
    ) => {
      const unitPrice = price ?? item.price;
      if (unitPrice === null) return;

      const optionsKey =
        selectedOptions && selectedOptions.length > 0 ? selectedOptions.join('|') : '';
      const notesKey = itemNotes?.trim() ? itemNotes.trim() : '';
      const cartKey = [item.id, variantId ?? '', optionsKey, notesKey]
        .filter(Boolean)
        .join('::');

      setCartItems((prev) => {
        const existingIndex = prev.findIndex((c) => c.cartKey === cartKey);
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            quantity: updated[existingIndex].quantity + quantity,
          };
          return updated;
        }
        return [
          ...prev,
          {
            cartKey,
            itemId: item.id,
            name: item.name,
            variantId,
            variantLabel,
            selectedOptions,
            ...(notesKey ? {itemNotes: notesKey} : {}),
            unitPrice,
            quantity,
            imageKey: item.imageKey,
            photoUrl: item.photoUrl,
          },
        ];
      });

      setToastMsg(`${quantity}x ${item.name} adicionado ao pedido`);
    },
    []
  );

  const handleUpdateQuantity = useCallback((cartKey: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey ? {...item, quantity: item.quantity + delta} : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const handleRemoveItem = useCallback((cartKey: string) => {
    setCartItems((prev) => prev.filter((item) => item.cartKey !== cartKey));
  }, []);

  const handleClearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const handlePrintOrder = useCallback((order: OrderRecord) => {
    setPrintingOrder(order);
    window.setTimeout(() => {
      window.print();
    }, 80);
  }, []);

  return (
    <>
      <div className="no-print min-h-screen bg-[#FAF7F2] text-[#2C1E16]">
        {/* Top Bar Contract: 3 zones, single line, zero login */}
        <header className="sticky top-0 z-40 border-b border-[#E5DDD0] bg-[#FAF7F2]/95 backdrop-blur-sm">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8">
            {/* Zone 1: Brand wordmark */}
            <button
              type="button"
              onClick={() => setActiveTab(customerOnly ? 'pedir' : 'painel')}
              className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-left text-[#2C1E16]"
            >
              <img
                src={BRAND_LOGO_PATH}
                alt="Logotipo Cia do Trigo"
                className="h-9 w-9 shrink-0 rounded-full border border-[#E5DDD0] bg-white object-contain p-0.5"
              />
              <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
                Cia do Trigo
              </span>
            </button>

            {/* Zone 2: Navigation */}
            <nav
              aria-label="Navegação principal"
              className="hidden items-center gap-6 text-sm font-medium text-[#5E4B3E] md:flex"
            >
              {!customerOnly && (
                <button
                  type="button"
                  onClick={() => setActiveTab('painel')}
                  className={`shrink-0 whitespace-nowrap py-1 transition-colors ${
                    activeTab === 'painel'
                      ? 'font-bold text-[#2C1E16] underline decoration-[#B4691E] decoration-2 underline-offset-8'
                      : 'hover:text-[#2C1E16]'
                  }`}
                >
                  Pedidos{newOrdersCount > 0 ? ` (${newOrdersCount})` : ''}
                </button>
              )}

              <button
                type="button"
                onClick={() => setActiveTab('pedir')}
                className={`shrink-0 whitespace-nowrap py-1 transition-colors ${
                  activeTab === 'pedir'
                    ? 'font-bold text-[#2C1E16] underline decoration-[#B4691E] decoration-2 underline-offset-8'
                    : 'hover:text-[#2C1E16]'
                }`}
              >
                Tela de Pedido
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('meus_pedidos')}
                className={`shrink-0 whitespace-nowrap py-1 transition-colors ${
                  activeTab === 'meus_pedidos'
                    ? 'font-bold text-[#2C1E16] underline decoration-[#B4691E] decoration-2 underline-offset-8'
                    : 'hover:text-[#2C1E16]'
                }`}
              >
                Acompanhar
              </button>

              {!customerOnly && (
                <button
                  type="button"
                  onClick={() => setActiveTab('conexao')}
                  className={`shrink-0 whitespace-nowrap py-1 transition-colors ${
                    activeTab === 'conexao'
                      ? 'font-bold text-[#2C1E16] underline decoration-[#B4691E] decoration-2 underline-offset-8'
                      : 'hover:text-[#2C1E16]'
                  }`}
                >
                  Conexão App
                </button>
              )}

              {!customerOnly && (
                <button
                  type="button"
                  onClick={() => setActiveTab('produtos')}
                  className={`shrink-0 whitespace-nowrap py-1 transition-colors ${
                    activeTab === 'produtos'
                      ? 'font-bold text-[#2C1E16] underline decoration-[#B4691E] decoration-2 underline-offset-8'
                      : 'hover:text-[#2C1E16]'
                  }`}
                >
                  Loja
                </button>
              )}
            </nav>

            {/* Zone 3: Primary Action */}
            <div className="flex shrink-0 items-center gap-2.5">
              {!customerOnly && activeTab === 'painel' ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('conexao')}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-[#E5DDD0] bg-white px-3.5 text-xs font-bold whitespace-nowrap text-[#2C1E16] hover:bg-[#F2ECE1]"
                >
                  <Plug className="h-4 w-4 text-[#B4691E]" aria-hidden="true" />
                  <span>Conexão App</span>
                </button>
              ) : !customerOnly && (activeTab === 'conexao' || activeTab === 'produtos') ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('painel')}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#B4691E] px-4 text-xs font-bold whitespace-nowrap text-white hover:bg-[#935314]"
                >
                  <span>Ver pedidos{newOrdersCount > 0 ? ` (${newOrdersCount})` : ''}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setCartOpen(true)}
                  className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[#B4691E] px-4 text-xs font-bold whitespace-nowrap text-white hover:bg-[#935314]"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  <span>Ver pedido</span>
                  <span className="tabular-nums">({cartCount})</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile secondary navigation */}
          <div className="flex items-center gap-1 overflow-x-auto border-t border-[#E5DDD0] bg-white px-4 py-1.5 md:hidden no-scrollbar">
            {!customerOnly && (
              <button
                type="button"
                onClick={() => setActiveTab('painel')}
                className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  activeTab === 'painel' ? 'bg-[#2C1E16] text-white' : 'text-[#5E4B3E]'
                }`}
              >
                Pedidos{newOrdersCount > 0 ? ` (${newOrdersCount})` : ''}
              </button>
            )}
            {!customerOnly && (
              <button
                type="button"
                onClick={() => setActiveTab('conexao')}
                className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  activeTab === 'conexao' ? 'bg-[#2C1E16] text-white' : 'text-[#5E4B3E]'
                }`}
              >
                Conexão App
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('pedir')}
              className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                activeTab === 'pedir' ? 'bg-[#2C1E16] text-white' : 'text-[#5E4B3E]'
              }`}
            >
              Tela de Pedido
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('meus_pedidos')}
              className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                activeTab === 'meus_pedidos' ? 'bg-[#2C1E16] text-white' : 'text-[#5E4B3E]'
              }`}
            >
              Acompanhar
            </button>
            {!customerOnly && (
              <button
                type="button"
                onClick={() => setActiveTab('produtos')}
                className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  activeTab === 'produtos' ? 'bg-[#2C1E16] text-white' : 'text-[#5E4B3E]'
                }`}
              >
                Loja
              </button>
            )}
          </div>
        </header>

        <main>
          {!customerOnly && activeTab === 'painel' && (
            <OrderReceptionPanel
              orders={orders}
              loading={ordersLoading}
              onPrintOrder={handlePrintOrder}
            />
          )}

          {!customerOnly && activeTab === 'conexao' && (
            <AppConnectionPanel onGoToOrders={() => setActiveTab('painel')} />
          )}

          {!customerOnly && activeTab === 'produtos' && (
            <CatalogOperationsPanel storeSettings={storeSettings} />
          )}

          {activeTab === 'pedir' && (
            <>
              <div className="border-b border-[#E5DDD0] bg-white">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E4B3E]">
                      <span
                        className={`font-bold ${
                          effectiveOpenStatus.isOpen ? 'text-[#166534]' : 'text-[#991B1B]'
                        }`}
                      >
                        {effectiveOpenStatus.statusLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{effectiveOpenStatus.detailText}</span>
                      <span aria-hidden="true">·</span>
                      <span>Tempo estimado: {storeSettings.estimatedTimeText}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        Entrega:{' '}
                        {storeSettings.deliveryFee !== null
                          ? formatBRL(storeSettings.deliveryFee)
                          : 'a confirmar'}
                      </span>
                    </div>
                    {storeSettings.dailyNotice && (
                      <p className="mt-1 text-xs font-medium text-[#8A4609]">
                        Aviso da loja: {storeSettings.dailyNotice}
                      </p>
                    )}
                  </div>

                  {!storeSettings.acceptingOrders && (
                    <span className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-semibold text-[#991B1B]">
                      Pedidos online pausados no momento
                    </span>
                  )}
                </div>
              </div>

              <MenuCatalog
                items={MENU_ITEMS}
                onSelectItem={setSelectedProduct}
                onAddToCart={handleAddToCart}
              />
            </>
          )}

          {activeTab === 'meus_pedidos' && (
            <CustomerOrdersView
              orders={myOrders}
              loading={myOrdersLoading}
              onGoToMenu={() => setActiveTab('pedir')}
            />
          )}
        </main>

        {/* Modals & Drawers */}
        <ProductModal
          item={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={handleAddToCart}
        />

        <CartDrawer
          isOpen={cartOpen}
          onClose={() => setCartOpen(false)}
          items={cartItems}
          storeSettings={storeSettings}
          onOrderCreated={(orderNumber) => {
            setActiveTab('meus_pedidos');
            setToastMsg(`Pedido #${orderNumber} recebido pela loja!`);
          }}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
          onClearCart={handleClearCart}
        />

        {/* Floating Cart Button on Ordering Screen */}
        {activeTab === 'pedir' && cartCount > 0 && !cartOpen && (
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="fixed right-4 bottom-4 z-40 inline-flex h-12 items-center gap-2.5 rounded-full bg-[#B4691E] px-5 text-xs font-bold text-white shadow-lg hover:bg-[#935314] sm:right-6 sm:bottom-6"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">{cartCount}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatBRL(cartSubtotal)}</span>
            <span>Finalizar pedido</span>
          </button>
        )}

        {/* Feedback Toast */}
        {toastMsg && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-4 left-4 z-40 rounded-xl border border-[#E5DDD0] bg-[#2C1E16] px-4 py-3 text-xs font-medium text-white shadow-lg sm:bottom-6 sm:left-6"
          >
            {toastMsg}
          </div>
        )}
      </div>

      <PrintableTicket order={printingOrder} />
    </>
  );
}
