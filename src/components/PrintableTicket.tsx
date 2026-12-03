import {STORE_CONFIG} from '../data/storeConfig';
import {formatBRL} from '../services/catalogService';
import {CHANNEL_LABELS, formatOrderTime} from '../services/orderService';
import {OrderRecord} from '../types/store';

interface PrintableTicketProps {
  order: OrderRecord | null;
}

export function PrintableTicket({order}: PrintableTicketProps) {
  if (!order) return null;

  const isDelivery = order.deliveryMode === 'delivery';

  return (
    <div className="print-only hidden bg-white p-4 font-mono text-xs text-black">
      <div className="mx-auto max-w-[320px] border-b border-dashed border-black pb-3 text-center">
        <p className="text-sm font-bold uppercase">{STORE_CONFIG.shortName}</p>
        <p>{STORE_CONFIG.address.street}, {STORE_CONFIG.address.number}</p>
        <p>{STORE_CONFIG.address.city} - {STORE_CONFIG.address.state}</p>
        <p className="mt-2 text-base font-bold">COMANDA #{order.orderNumber}</p>
        <p>
          {new Date(order.createdAtMs).toLocaleDateString('pt-BR')} ·{' '}
          {formatOrderTime(order.createdAtMs)} · {CHANNEL_LABELS[order.channel]}
        </p>
      </div>

      <div className="mx-auto max-w-[320px] border-b border-dashed border-black py-3">
        <p className="font-bold">
          {isDelivery ? 'ENTREGA (DELIVERY)' : 'RETIRADA NO BALCÃO'}
        </p>
        <p className="mt-1">Cliente: {order.customerName}</p>
        {order.customerPhone && <p>Tel: {order.customerPhone}</p>}
        {isDelivery && order.address && (
          <p className="mt-1">
            End: {order.address.street}, nº {order.address.number} - {order.address.neighborhood}
            {order.address.complement ? ` (${order.address.complement})` : ''}
          </p>
        )}
      </div>

      <div className="mx-auto max-w-[320px] border-b border-dashed border-black py-3">
        <p className="mb-1.5 font-bold">ITENS</p>
        <div className="space-y-1.5">
          {order.items.map((item, idx) => (
            <div key={`${item.itemId}-${idx}`}>
              <div className="flex justify-between gap-2">
                <span>
                  {item.quantity}x {item.name}
                  {item.variantLabel ? ` (${item.variantLabel})` : ''}
                </span>
                <span className="shrink-0 tabular-nums">{formatBRL(item.lineTotal)}</span>
              </div>
              {item.selectedOptions && item.selectedOptions.length > 0 && (
                <p className="pl-3 text-[11px]">+ {item.selectedOptions.join(', ')}</p>
              )}
              {item.notes && <p className="pl-3 text-[11px]">Obs: {item.notes}</p>}
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-[320px] py-3">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span className="tabular-nums">{formatBRL(order.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span>Taxa entrega</span>
          <span className="tabular-nums">
            {isDelivery
              ? order.deliveryFee !== null
                ? formatBRL(order.deliveryFee)
                : 'A confirmar'
              : 'R$ 0,00'}
          </span>
        </div>
        <div className="mt-1 flex justify-between text-sm font-bold">
          <span>TOTAL</span>
          <span className="tabular-nums">{formatBRL(order.total)}</span>
        </div>
        <p className="mt-2">
          Pagamento: {order.paymentMethod}
          {order.changeFor ? ` (Troco p/ ${order.changeFor})` : ''}
        </p>
        {order.notes && <p className="mt-1">Obs gerais: {order.notes}</p>}
      </div>
    </div>
  );
}
