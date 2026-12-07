import {
  Bell,
  BellOff,
  CheckCircle2,
  ChefHat,
  Clock,
  MapPin,
  MessageCircle,
  PackageCheck,
  Phone,
  Printer,
  Search,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {formatBRL, normalizeSearchText} from '../services/catalogService';
import {
  buildCustomerStatusWhatsAppUrl,
  CHANNEL_LABELS,
  formatOrderTime,
  formatRelativeMinutes,
  ORDER_STATUS_META,
  playNewOrderChime,
  unlockAudioChime,
  updateOrderInFirestore,
} from '../services/orderService';
import {OrderRecord, OrderStatus} from '../types/store';

type QueueFilter = 'ativos' | 'novo' | 'em_preparo' | 'prontos' | 'concluido' | 'cancelado';

interface OrderReceptionPanelProps {
  orders: OrderRecord[];
  loading: boolean;
  onPrintOrder: (order: OrderRecord) => void;
}

export function OrderReceptionPanel({
  orders,
  loading,
  onPrintOrder,
}: OrderReceptionPanelProps) {
  const [filter, setFilter] = useState<QueueFilter>('ativos');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [cancelDraftOrderId, setCancelDraftOrderId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [feeInput, setFeeInput] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [latestArrivedOrder, setLatestArrivedOrder] = useState<OrderRecord | null>(null);

  const knownOrderIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleUnlock = () => unlockAudioChime();
    window.addEventListener('pointerdown', handleUnlock, {passive: true});
    window.addEventListener('keydown', handleUnlock, {passive: true});
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  // Sound + visual alert when a genuinely new order arrives after initial load
  useEffect(() => {
    if (loading) return;
    if (knownOrderIdsRef.current === null) {
      knownOrderIdsRef.current = new Set(orders.map((o) => o.id));
      return;
    }
    const newlyArrived = orders.filter(
      (o) => o.status === 'novo' && !knownOrderIdsRef.current!.has(o.id)
    );
    orders.forEach((o) => knownOrderIdsRef.current!.add(o.id));
    if (newlyArrived.length > 0) {
      setLatestArrivedOrder(newlyArrived[0]);
      if (soundEnabled) {
        playNewOrderChime();
      }
    }
  }, [orders, loading, soundEnabled]);

  const counts = useMemo(() => {
    let novos = 0;
    let preparo = 0;
    let prontos = 0;
    let concluidos = 0;
    let cancelados = 0;
    let todayRevenue = 0;
    let todayCompleted = 0;

    const todayStr = new Date().toDateString();

    orders.forEach((o) => {
      if (o.status === 'novo') novos++;
      else if (o.status === 'em_preparo') preparo++;
      else if (o.status === 'pronto' || o.status === 'saiu_entrega') prontos++;
      else if (o.status === 'concluido') concluidos++;
      else if (o.status === 'cancelado') cancelados++;

      const isToday = new Date(o.createdAtMs).toDateString() === todayStr;
      if (isToday && o.status !== 'cancelado') {
        todayRevenue += o.total;
      }
      if (isToday && o.status === 'concluido') {
        todayCompleted++;
      }
    });

    return {
      ativos: novos + preparo + prontos,
      novos,
      preparo,
      prontos,
      concluidos,
      cancelados,
      todayRevenue,
      todayCompleted,
    };
  }, [orders]);

  useEffect(() => {
    const baseTitle = 'Receber Pedidos | Cia do Trigo - Palotina/PR';
    document.title =
      counts.novos > 0 ? `(${counts.novos}) Novo pedido! · Cia do Trigo` : baseTitle;
    return () => {
      document.title = baseTitle;
    };
  }, [counts.novos]);

  const filteredOrders = useMemo(() => {
    const q = normalizeSearchText(searchTerm.trim());
    return orders.filter((order) => {
      const matchesTab =
        filter === 'ativos'
          ? order.status === 'novo' ||
            order.status === 'em_preparo' ||
            order.status === 'pronto' ||
            order.status === 'saiu_entrega'
          : filter === 'prontos'
            ? order.status === 'pronto' || order.status === 'saiu_entrega'
            : order.status === filter;

      if (!matchesTab) return false;
      if (!q) return true;

      const haystack = normalizeSearchText(
        [
          String(order.orderNumber),
          order.customerName,
          order.customerPhone,
          order.address?.street ?? '',
          order.address?.neighborhood ?? '',
          ...order.items.map((i) => i.name),
        ].join(' ')
      );
      return haystack.includes(q);
    });
  }, [orders, filter, searchTerm]);

  const activeOrder = useMemo(() => {
    if (filteredOrders.length === 0) return null;
    if (selectedOrderId) {
      const found = filteredOrders.find((o) => o.id === selectedOrderId);
      if (found) return found;
    }
    return filteredOrders[0];
  }, [filteredOrders, selectedOrderId]);

  useEffect(() => {
    if (!activeOrder) {
      setFeeInput('');
      return;
    }
    setFeeInput(activeOrder.deliveryFee !== null ? String(activeOrder.deliveryFee) : '');
    setCancelDraftOrderId(null);
    setCancelReason('');
    setActionError(null);
  }, [activeOrder?.id]);

  const handleStatusChange = async (order: OrderRecord, nextStatus: OrderStatus) => {
    setActionError(null);
    setCancelDraftOrderId(null);
    setBusyOrderId(order.id);
    try {
      await updateOrderInFirestore(order.id, {status: nextStatus});
      setLatestArrivedOrder((prev) => (prev?.id === order.id ? null : prev));
    } catch {
      setActionError('Não foi possível atualizar o status do pedido. Tente novamente.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleConfirmCancel = async (order: OrderRecord) => {
    setActionError(null);
    setBusyOrderId(order.id);
    try {
      await updateOrderInFirestore(order.id, {
        status: 'cancelado',
        cancelReason: cancelReason.trim() || 'Cancelado pelo atendimento',
      });
      setCancelDraftOrderId(null);
      setCancelReason('');
      setLatestArrivedOrder((prev) => (prev?.id === order.id ? null : prev));
    } catch {
      setActionError('Não foi possível cancelar o pedido.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleSaveDeliveryFee = async (order: OrderRecord) => {
    const parsed = parseFloat(feeInput.replace(',', '.'));
    if (Number.isNaN(parsed) || parsed < 0) {
      setActionError('Informe um valor válido para a taxa de entrega.');
      return;
    }
    setActionError(null);
    setBusyOrderId(order.id);
    try {
      const newFee = Number(parsed.toFixed(2));
      const newTotal = Number((order.subtotal + newFee).toFixed(2));
      await updateOrderInFirestore(order.id, {
        deliveryFee: newFee,
        total: newTotal,
      });
    } catch {
      setActionError('Não foi possível salvar a taxa de entrega.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const filterTabs: Array<{id: QueueFilter; label: string; count: number}> = [
    {id: 'ativos', label: 'Em andamento', count: counts.ativos},
    {id: 'novo', label: 'Novos', count: counts.novos},
    {id: 'em_preparo', label: 'Em preparo', count: counts.preparo},
    {id: 'prontos', label: 'Prontos / Entrega', count: counts.prontos},
    {id: 'concluido', label: 'Concluídos', count: counts.concluidos},
    {id: 'cancelado', label: 'Cancelados', count: counts.cancelados},
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {latestArrivedOrder && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8C28B] bg-[#FFF8EB] px-4 py-3 text-sm text-[#2C1E16]"
        >
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 shrink-0 text-[#B4691E]" aria-hidden="true" />
            <span>
              <strong className="font-bold">Novo pedido recebido!</strong>{' '}
              <span className="tabular-nums font-semibold">#{latestArrivedOrder.orderNumber}</span>{' '}
              — {latestArrivedOrder.customerName} ({formatBRL(latestArrivedOrder.total)})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFilter('ativos');
                setSearchTerm('');
                setSelectedOrderId(latestArrivedOrder.id);
                setLatestArrivedOrder(null);
              }}
              className="h-9 rounded-lg bg-[#B4691E] px-3.5 text-xs font-bold text-white hover:bg-[#935314]"
            >
              Ver pedido
            </button>
            <button
              type="button"
              onClick={() => setLatestArrivedOrder(null)}
              className="h-9 rounded-lg border border-[#D9CEBE] bg-white px-3 text-xs font-semibold text-[#5E4B3E] hover:bg-[#F2ECE1]"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* Operational Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E5DDD0] bg-white px-4 py-3.5">
          <p className="text-xs font-medium text-[#5E4B3E]">Aguardando aceite</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#2C1E16] tabular-nums">
            {counts.novos}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5DDD0] bg-white px-4 py-3.5">
          <p className="text-xs font-medium text-[#5E4B3E]">Em preparo / Entrega</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#2C1E16] tabular-nums">
            {counts.preparo + counts.prontos}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5DDD0] bg-white px-4 py-3.5">
          <p className="text-xs font-medium text-[#5E4B3E]">Concluídos hoje</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#2C1E16] tabular-nums">
            {counts.todayCompleted}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5DDD0] bg-white px-4 py-3.5">
          <p className="text-xs font-medium text-[#5E4B3E]">Recebido hoje</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#2C1E16] tabular-nums">
            {formatBRL(counts.todayRevenue)}
          </p>
        </div>
      </div>

      {/* Controls Toolbar */}
      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[#E5DDD0] bg-[#F2ECE1] p-1 no-scrollbar">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                filter === tab.id
                  ? 'bg-white text-[#2C1E16] shadow-xs'
                  : 'text-[#5E4B3E] hover:text-[#2C1E16]'
              }`}
            >
              <span>{tab.label}</span>
              <span className="tabular-nums opacity-75">({tab.count})</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[210px] flex-1 sm:w-60 sm:flex-none">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7A6B60]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar #pedido, cliente ou item"
              className="h-10 w-full rounded-lg border border-[#D9CEBE] bg-white pr-3 pl-9 text-sm text-[#2C1E16] focus:border-[#B4691E] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              unlockAudioChime();
              setSoundEnabled((prev) => {
                const next = !prev;
                if (next) playNewOrderChime();
                return next;
              });
            }}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-[#E5DDD0] bg-white px-3 text-xs font-semibold whitespace-nowrap text-[#2C1E16] hover:bg-[#F2ECE1]"
          >
            {soundEnabled ? (
              <>
                <Bell className="h-4 w-4 text-[#B4691E]" aria-hidden="true" />
                <span>Som ativo</span>
              </>
            ) : (
              <>
                <BellOff className="h-4 w-4 text-[#7A6B60]" aria-hidden="true" />
                <span>Silenciado</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Master-Detail Order Queue */}
      {loading ? (
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {[1, 2, 3].map((k) => (
              <div
                key={k}
                className="h-24 animate-pulse rounded-xl border border-[#E5DDD0] bg-white"
              />
            ))}
          </div>
          <div className="h-96 animate-pulse rounded-xl border border-[#E5DDD0] bg-white lg:col-span-7" />
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="mt-6 rounded-xl border border-[#E5DDD0] bg-white px-6 py-16 text-center">
          <p className="font-display text-lg font-bold text-[#2C1E16]">
            Nenhum pedido nesta visualização
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#5E4B3E]">
            Os pedidos enviados pelo app Cia do Trigo aparecerão aqui automaticamente em tempo real com alerta sonoro.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* Left Queue List */}
          <div className="space-y-2.5 lg:col-span-5">
            {filteredOrders.map((order) => {
              const meta = ORDER_STATUS_META[order.status];
              const isSelected = activeOrder?.id === order.id;
              const isNew = order.status === 'novo';
              const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);

              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => {
                    setSelectedOrderId(order.id);
                    setLatestArrivedOrder((prev) => (prev?.id === order.id ? null : prev));
                  }}
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-[#B4691E] bg-white ring-1 ring-[#B4691E]'
                      : isNew
                        ? 'border-[#E8C28B] bg-[#FFFBF5] hover:border-[#B4691E]'
                        : 'border-[#E5DDD0] bg-white hover:border-[#CBBFA8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#2C1E16]">
                      <span className="tabular-nums">#{order.orderNumber}</span>
                      <span className="text-[#8E7D70]" aria-hidden="true">·</span>
                      <span className="truncate">{order.customerName}</span>
                    </div>
                    <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold ${meta.badgeClass}`}>
                      {meta.label}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E4B3E]">
                    <div className="flex items-center gap-2">
                      <span>{order.deliveryMode === 'delivery' ? 'Delivery' : 'Balcão'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{CHANNEL_LABELS[order.channel]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatOrderTime(order.createdAtMs)} ({formatRelativeMinutes(order.createdAtMs, nowMs)})
                      </span>
                    </div>
                    <span className="font-bold text-[#2C1E16] tabular-nums">
                      {totalUnits} {totalUnits === 1 ? 'item' : 'itens'} · {formatBRL(order.total)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Ticket Detail */}
          {activeOrder && (
            <div className="rounded-xl border border-[#E5DDD0] bg-white lg:sticky lg:top-20 lg:col-span-7">
              {/* Ticket Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5DDD0] p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-display text-2xl font-bold text-[#2C1E16] tabular-nums">
                      Pedido #{activeOrder.orderNumber}
                    </h2>
                    <span
                      className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${ORDER_STATUS_META[activeOrder.status].badgeClass}`}
                    >
                      {ORDER_STATUS_META[activeOrder.status].label}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#5E4B3E]">
                    <span>{CHANNEL_LABELS[activeOrder.channel]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatOrderTime(activeOrder.createdAtMs)} ({formatRelativeMinutes(activeOrder.createdAtMs, nowMs)})
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPrintOrder(activeOrder)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D9CEBE] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#2C1E16] hover:bg-[#F2ECE1]"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Imprimir comanda</span>
                  </button>

                  {(() => {
                    const waUrl = buildCustomerStatusWhatsAppUrl(activeOrder);
                    if (!waUrl) return null;
                    return (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#BCE3C9] bg-[#F2FBF5] px-3 text-xs font-semibold text-[#166235] hover:bg-[#E4F7EB]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Avisar no WhatsApp</span>
                      </a>
                    );
                  })()}
                </div>
              </div>

              {/* Workflow Action Bar — Separate Buttons for Every Status */}
              <div className="border-b border-[#E5DDD0] bg-[#FAF7F2] px-5 py-3.5">
                <p className="mb-2 text-[11px] font-semibold tracking-wide text-[#5E4B3E] uppercase">
                  Alterar status do pedido
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={
                      busyOrderId === activeOrder.id || activeOrder.status === 'em_preparo'
                    }
                    onClick={() => handleStatusChange(activeOrder, 'em_preparo')}
                    className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
                      activeOrder.status === 'em_preparo'
                        ? 'bg-[#1D4ED8] text-white'
                        : 'border border-[#D9CEBE] bg-white text-[#2C1E16] hover:bg-[#EEF4FF] hover:border-[#BFDBFE]'
                    }`}
                  >
                    <ChefHat className="h-4 w-4" aria-hidden="true" />
                    <span>Em preparo</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyOrderId === activeOrder.id || activeOrder.status === 'pronto'}
                    onClick={() => handleStatusChange(activeOrder, 'pronto')}
                    className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
                      activeOrder.status === 'pronto'
                        ? 'bg-[#166534] text-white'
                        : 'border border-[#D9CEBE] bg-white text-[#2C1E16] hover:bg-[#ECFDF5] hover:border-[#BBF7D0]'
                    }`}
                  >
                    <PackageCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Pronto p/ retirada</span>
                  </button>

                  <button
                    type="button"
                    disabled={
                      busyOrderId === activeOrder.id || activeOrder.status === 'saiu_entrega'
                    }
                    onClick={() => handleStatusChange(activeOrder, 'saiu_entrega')}
                    className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
                      activeOrder.status === 'saiu_entrega'
                        ? 'bg-[#15803D] text-white'
                        : 'border border-[#D9CEBE] bg-white text-[#2C1E16] hover:bg-[#F0FDF4] hover:border-[#BBF7D0]'
                    }`}
                  >
                    <Truck className="h-4 w-4" aria-hidden="true" />
                    <span>Saiu p/ entrega</span>
                  </button>

                  <button
                    type="button"
                    disabled={
                      busyOrderId === activeOrder.id || activeOrder.status === 'concluido'
                    }
                    onClick={() => handleStatusChange(activeOrder, 'concluido')}
                    className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
                      activeOrder.status === 'concluido'
                        ? 'bg-[#1E7E45] text-white'
                        : 'border border-[#BCE3C9] bg-[#F2FBF5] text-[#166235] hover:bg-[#1E7E45] hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Já entregue</span>
                  </button>

                  <button
                    type="button"
                    disabled={
                      busyOrderId === activeOrder.id || activeOrder.status === 'cancelado'
                    }
                    onClick={() =>
                      setCancelDraftOrderId(
                        cancelDraftOrderId === activeOrder.id ? null : activeOrder.id
                      )
                    }
                    className={`ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-60 ${
                      activeOrder.status === 'cancelado'
                        ? 'bg-[#991B1B] text-white'
                        : 'border border-[#FECACA] bg-white text-[#991B1B] hover:bg-[#FEF2F2]'
                    }`}
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    <span>{activeOrder.status === 'cancelado' ? 'Cancelado' : 'Cancelar'}</span>
                  </button>
                </div>

                {cancelDraftOrderId === activeOrder.id && (
                  <div className="mt-3 flex flex-col gap-2 rounded-lg border border-[#FECACA] bg-white p-3 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Motivo do cancelamento (opcional)"
                      className="h-9 flex-1 rounded-md border border-[#D9CEBE] px-3 text-xs text-[#2C1E16] focus:border-[#991B1B] focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleConfirmCancel(activeOrder)}
                        className="h-9 rounded-md bg-[#991B1B] px-3 text-xs font-bold text-white hover:bg-[#7F1D1D]"
                      >
                        Confirmar cancelamento
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancelDraftOrderId(null)}
                        className="h-9 rounded-md px-2.5 text-xs font-medium text-[#5E4B3E] hover:bg-[#F2ECE1]"
                      >
                        Voltar
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {actionError && (
                <p className="border-b border-[#FECACA] bg-[#FEF2F2] px-5 py-2.5 text-xs font-medium text-[#991B1B]">
                  {actionError}
                </p>
              )}

              {/* Customer & Delivery Details */}
              <div className="grid grid-cols-1 gap-4 border-b border-[#E5DDD0] p-5 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold text-[#5E4B3E]">Cliente</p>
                  <p className="mt-1 text-sm font-bold text-[#2C1E16]">
                    {activeOrder.customerName}
                  </p>
                  {activeOrder.customerPhone && (
                    <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#5E4B3E] tabular-nums">
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      {activeOrder.customerPhone}
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#5E4B3E]">Entrega / Retirada</p>
                  {activeOrder.deliveryMode === 'delivery' ? (
                    <div className="mt-1 text-xs leading-relaxed text-[#2C1E16]">
                      <p className="inline-flex items-center gap-1.5 font-bold">
                        <Truck className="h-3.5 w-3.5 text-[#B4691E]" aria-hidden="true" />
                        Receber por delivery
                      </p>
                      {activeOrder.address && (
                        <p className="mt-0.5 flex items-start gap-1 text-[#5E4B3E]">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {activeOrder.address.street}, nº {activeOrder.address.number} —{' '}
                            {activeOrder.address.neighborhood}
                            {activeOrder.address.complement
                              ? ` (${activeOrder.address.complement})`
                              : ''}
                          </span>
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-[#2C1E16]">
                      <Store className="h-4 w-4 text-[#B4691E]" aria-hidden="true" />
                      Retirar no balcão
                    </p>
                  )}
                </div>
              </div>

              {/* Order Items */}
              <div className="border-b border-[#E5DDD0] p-5">
                <p className="text-xs font-semibold text-[#5E4B3E]">Itens do pedido</p>
                <div className="mt-3 divide-y divide-[#F2ECE1]">
                  {activeOrder.items.map((item, idx) => (
                    <div
                      key={`${item.itemId}-${idx}`}
                      className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#2C1E16]">
                          <span className="mr-1.5 font-bold text-[#B4691E] tabular-nums">
                            {item.quantity}x
                          </span>
                          {item.name}
                          {item.variantLabel ? ` (${item.variantLabel})` : ''}
                        </p>
                        {item.selectedOptions && item.selectedOptions.length > 0 && (
                          <p className="mt-0.5 text-xs text-[#5E4B3E]">
                            {item.selectedOptions.join(' · ')}
                          </p>
                        )}
                        {item.notes && (
                          <p className="mt-0.5 text-xs font-medium text-[#8A3B12]">
                            Obs.: {item.notes}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-[#2C1E16] tabular-nums">
                        {formatBRL(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totals & Payment */}
              <div className="space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="text-[#5E4B3E]">Pagamento</span>
                  <span className="font-semibold text-[#2C1E16]">
                    {activeOrder.paymentMethod}
                    {activeOrder.changeFor ? ` · Troco para ${activeOrder.changeFor}` : ''}
                  </span>
                </div>

                {activeOrder.notes && (
                  <div className="rounded-lg border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 py-2.5 text-xs text-[#2C1E16]">
                    <span className="font-semibold text-[#5E4B3E]">Observações gerais: </span>
                    {activeOrder.notes}
                  </div>
                )}

                {activeOrder.cancelReason && activeOrder.status === 'cancelado' && (
                  <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
                    <span className="font-semibold">Motivo do cancelamento: </span>
                    {activeOrder.cancelReason}
                  </div>
                )}

                <div className="space-y-1.5 border-t border-[#F2ECE1] pt-3 text-sm">
                  <div className="flex items-center justify-between text-[#5E4B3E]">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{formatBRL(activeOrder.subtotal)}</span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[#5E4B3E]">
                    <span>Taxa de entrega</span>
                    {activeOrder.deliveryMode === 'delivery' &&
                    activeOrder.status !== 'concluido' &&
                    activeOrder.status !== 'cancelado' ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs">R$</span>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={feeInput}
                          onChange={(e) => setFeeInput(e.target.value)}
                          placeholder="0,00"
                          className="h-8 w-20 rounded-md border border-[#D9CEBE] px-2 text-right text-xs font-semibold text-[#2C1E16] tabular-nums focus:border-[#B4691E] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveDeliveryFee(activeOrder)}
                          className="h-8 rounded-md border border-[#D9CEBE] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#2C1E16] hover:bg-[#F2ECE1]"
                        >
                          Aplicar
                        </button>
                      </div>
                    ) : (
                      <span className="tabular-nums">
                        {activeOrder.deliveryMode === 'delivery'
                          ? activeOrder.deliveryFee !== null
                            ? formatBRL(activeOrder.deliveryFee)
                            : 'A confirmar'
                          : 'Sem taxa (retirada)'}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E5DDD0] pt-2 text-base font-bold text-[#2C1E16]">
                    <span>Total do pedido</span>
                    <span className="tabular-nums">{formatBRL(activeOrder.total)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
