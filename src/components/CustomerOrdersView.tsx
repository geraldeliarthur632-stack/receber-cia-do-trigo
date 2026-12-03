import {Clock, MapPin, Store, Truck, XCircle} from 'lucide-react';
import {useState} from 'react';
import {formatBRL} from '../services/catalogService';
import {
  formatOrderTime,
  ORDER_STATUS_META,
  updateOrderInFirestore,
} from '../services/orderService';
import {OrderRecord, OrderStatus} from '../types/store';

interface CustomerOrdersViewProps {
  orders: OrderRecord[];
  loading: boolean;
  onGoToMenu: () => void;
}

const PROGRESS_STEPS: Array<{status: OrderStatus; label: string}> = [
  {status: 'novo', label: 'Recebido'},
  {status: 'em_preparo', label: 'Em preparo'},
  {status: 'pronto', label: 'Pronto / Saiu'},
  {status: 'concluido', label: 'Concluído'},
];

function stepIndex(status: OrderStatus): number {
  if (status === 'novo') return 0;
  if (status === 'em_preparo') return 1;
  if (status === 'pronto' || status === 'saiu_entrega') return 2;
  if (status === 'concluido') return 3;
  return -1;
}

export function CustomerOrdersView({
  orders,
  loading,
  onGoToMenu,
}: CustomerOrdersViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleCancelOrder = async (orderId: string) => {
    setBusyId(orderId);
    try {
      await updateOrderInFirestore(orderId, {
        status: 'cancelado',
        cancelReason: 'Cancelado pelo cliente antes do preparo',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#2C1E16]">Meus Pedidos</h2>
          <p className="text-xs text-[#5E4B3E]">
            Atualização automática em tempo real conforme o preparo na loja.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToMenu}
          className="inline-flex h-10 items-center justify-center rounded-lg border border-[#D9CEBE] bg-white px-4 text-xs font-bold text-[#2C1E16] hover:bg-[#F2ECE1]"
        >
          Fazer novo pedido
        </button>
      </div>

      {loading ? (
        <div className="mt-6 space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-xl border border-[#E5DDD0] bg-white" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-6 rounded-xl border border-[#E5DDD0] bg-white p-10 text-center">
          <p className="font-display text-lg font-bold text-[#2C1E16]">
            Nenhum pedido enviado ainda neste dispositivo
          </p>
          <p className="mt-1 text-sm text-[#5E4B3E]">
            Escolha seus itens na tela de pedido e acompanhe tudo por aqui.
          </p>
          <button
            type="button"
            onClick={onGoToMenu}
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-lg bg-[#B4691E] px-5 text-sm font-bold text-white hover:bg-[#935314]"
          >
            Ir para tela de pedido
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {orders.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            const currentStep = stepIndex(order.status);

            return (
              <div
                key={order.id}
                className="rounded-xl border border-[#E5DDD0] bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-display text-lg font-bold text-[#2C1E16] tabular-nums">
                        Pedido #{order.orderNumber}
                      </span>
                      <span className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-1 flex items-center gap-2 text-xs text-[#5E4B3E]">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {new Date(order.createdAtMs).toLocaleDateString('pt-BR')} ·{' '}
                        {formatOrderTime(order.createdAtMs)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        {order.deliveryMode === 'delivery' ? (
                          <>
                            <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                            Delivery
                          </>
                        ) : (
                          <>
                            <Store className="h-3.5 w-3.5" aria-hidden="true" />
                            Retirar no balcão
                          </>
                        )}
                      </span>
                    </p>
                  </div>

                  <p className="font-display text-lg font-bold text-[#2C1E16] tabular-nums">
                    {formatBRL(order.total)}
                  </p>
                </div>

                {order.status !== 'cancelado' ? (
                  <div className="mt-4 grid grid-cols-4 gap-2">
                    {PROGRESS_STEPS.map((step, idx) => {
                      const reached = currentStep >= idx;
                      return (
                        <div key={step.status} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full ${
                              reached ? 'bg-[#B4691E]' : 'bg-[#EFE6D8]'
                            }`}
                          />
                          <p
                            className={`text-[11px] font-semibold ${
                              reached ? 'text-[#2C1E16]' : 'text-[#8E7D70]'
                            }`}
                          >
                            {step.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  order.cancelReason && (
                    <p className="mt-3 rounded-lg bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                      Cancelado: {order.cancelReason}
                    </p>
                  )
                )}

                {order.deliveryMode === 'delivery' && order.address && (
                  <p className="mt-3 flex items-center gap-1.5 text-xs text-[#5E4B3E]">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {order.address.street}, nº {order.address.number} — {order.address.neighborhood}
                    </span>
                  </p>
                )}

                <div className="mt-3 border-t border-[#F2ECE1] pt-3 text-xs text-[#2C1E16]">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${item.itemId}-${idx}`}
                      className="flex justify-between gap-2 py-0.5"
                    >
                      <span>
                        <strong className="tabular-nums">{item.quantity}x</strong> {item.name}
                        {item.variantLabel ? ` (${item.variantLabel})` : ''}
                      </span>
                      <span className="tabular-nums text-[#5E4B3E]">
                        {formatBRL(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>

                {order.status === 'novo' && (
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => handleCancelOrder(order.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#FECACA] bg-white px-3 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Cancelar pedido</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
