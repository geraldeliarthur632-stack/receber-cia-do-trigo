import {useCallback, useEffect, useMemo, useState} from 'react';
import {CatalogOperationsPanel} from './components/CatalogOperationsPanel';
import {OrderReceptionPanel} from './components/OrderReceptionPanel';
import {PrintableTicket} from './components/PrintableTicket';
import {BRAND_LOGO_PATH} from './data/storeConfig';
import {testFirestoreConnection} from './firebase';
import {
  DEFAULT_STORE_SETTINGS,
  subscribeAllOrders,
  subscribeStoreSettings,
} from './services/orderService';
import {OrderRecord, StoreSettings} from './types/store';

type AppTab = 'painel' | 'loja';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('painel');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [printingOrder, setPrintingOrder] = useState<OrderRecord | null>(null);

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
    setOrdersLoading(true);
    const unsub = subscribeAllOrders((list) => {
      setOrders(list);
      setOrdersLoading(false);
    });
    return () => unsub();
  }, []);

  const newOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'novo').length,
    [orders]
  );

  const handlePrintOrder = useCallback((order: OrderRecord) => {
    setPrintingOrder(order);
    window.setTimeout(() => {
      window.print();
    }, 80);
  }, []);

  return (
    <>
      <div className="no-print min-h-screen bg-[#FAF7F2] text-[#2C1E16]">
        {/* Top Bar: Pedidos and Loja only */}
        <header className="sticky top-0 z-40 border-b border-[#E5DDD0] bg-[#FAF7F2]/95 backdrop-blur-sm">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8">
            <button
              type="button"
              onClick={() => setActiveTab('painel')}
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

            <nav
              aria-label="Navegação principal"
              className="hidden items-center gap-6 text-sm font-medium text-[#5E4B3E] md:flex"
            >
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

              <button
                type="button"
                onClick={() => setActiveTab('loja')}
                className={`shrink-0 whitespace-nowrap py-1 transition-colors ${
                  activeTab === 'loja'
                    ? 'font-bold text-[#2C1E16] underline decoration-[#B4691E] decoration-2 underline-offset-8'
                    : 'hover:text-[#2C1E16]'
                }`}
              >
                Loja
              </button>
            </nav>

            <div className="flex shrink-0 items-center gap-2.5">
              {activeTab === 'loja' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('painel')}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#B4691E] px-4 text-xs font-bold whitespace-nowrap text-white hover:bg-[#935314]"
                >
                  <span>Ver pedidos{newOrdersCount > 0 ? ` (${newOrdersCount})` : ''}</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile secondary navigation */}
          <div className="flex items-center gap-1 overflow-x-auto border-t border-[#E5DDD0] bg-white px-4 py-1.5 md:hidden no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('painel')}
              className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                activeTab === 'painel' ? 'bg-[#2C1E16] text-white' : 'text-[#5E4B3E]'
              }`}
            >
              Pedidos{newOrdersCount > 0 ? ` (${newOrdersCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('loja')}
              className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                activeTab === 'loja' ? 'bg-[#2C1E16] text-white' : 'text-[#5E4B3E]'
              }`}
            >
              Loja
            </button>
          </div>
        </header>

        <main>
          {activeTab === 'painel' && (
            <OrderReceptionPanel
              orders={orders}
              loading={ordersLoading}
              onPrintOrder={handlePrintOrder}
            />
          )}

          {activeTab === 'loja' && <CatalogOperationsPanel storeSettings={storeSettings} />}
        </main>
      </div>

      <PrintableTicket order={printingOrder} />
    </>
  );
}
