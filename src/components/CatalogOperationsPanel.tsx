import {Check} from 'lucide-react';
import {useEffect, useState} from 'react';
import {saveStoreSettings} from '../services/orderService';
import {StoreSettings} from '../types/store';

interface CatalogOperationsPanelProps {
  storeSettings: StoreSettings;
}

export function CatalogOperationsPanel({storeSettings}: CatalogOperationsPanelProps) {
  const [draft, setDraft] = useState<StoreSettings>(storeSettings);
  const [feeText, setFeeText] = useState(
    storeSettings.deliveryFee !== null ? String(storeSettings.deliveryFee) : ''
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(storeSettings);
    setFeeText(storeSettings.deliveryFee !== null ? String(storeSettings.deliveryFee) : '');
  }, [storeSettings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSaveError(null);
    try {
      const parsedFee = feeText.trim() ? parseFloat(feeText.replace(',', '.')) : null;
      await saveStoreSettings({
        ...draft,
        deliveryFee:
          parsedFee !== null && !Number.isNaN(parsedFee) && parsedFee >= 0
            ? Number(parsedFee.toFixed(2))
            : null,
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2500);
    } catch {
      setSaveError('Não foi possível salvar as configurações. Tente novamente.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <form
        onSubmit={handleSaveSettings}
        className="rounded-xl border border-[#E5DDD0] bg-white p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2ECE1] pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#2C1E16]">
              Configuração de recebimento e delivery
            </h2>
            <p className="text-xs text-[#5E4B3E]">
              Alterações entram em vigor imediatamente para os clientes.
            </p>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-lg border border-[#E5DDD0] bg-[#FAF7F2] px-3.5 py-2 text-xs font-semibold text-[#2C1E16]">
            <input
              type="checkbox"
              checked={draft.acceptingOrders}
              onChange={(e) => setDraft({...draft, acceptingOrders: e.target.checked})}
              className="h-4 w-4 accent-[#B4691E]"
            />
            <span>Recebendo pedidos</span>
          </label>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-[#2C1E16]">
              Status de atendimento
            </label>
            <select
              value={draft.manualStatusOverride}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  manualStatusOverride: e.target.value as StoreSettings['manualStatusOverride'],
                })
              }
              className="mt-1 h-10 w-full rounded-lg border border-[#D9CEBE] bg-white px-3 text-sm text-[#2C1E16]"
            >
              <option value="auto">Automático (horário da loja)</option>
              <option value="open">Forçar aberto agora</option>
              <option value="closed">Forçar fechado no momento</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C1E16]">
              Taxa de entrega padrão (R$)
            </label>
            <input
              type="text"
              value={feeText}
              onChange={(e) => setFeeText(e.target.value)}
              placeholder="Deixe vazio = A confirmar"
              className="mt-1 h-10 w-full rounded-lg border border-[#D9CEBE] bg-white px-3 text-sm text-[#2C1E16] tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C1E16]">
              Pedido mínimo delivery (R$)
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={draft.minOrderValue}
              onChange={(e) => setDraft({...draft, minOrderValue: Number(e.target.value) || 0})}
              className="mt-1 h-10 w-full rounded-lg border border-[#D9CEBE] bg-white px-3 text-sm text-[#2C1E16] tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2C1E16]">Tempo estimado</label>
            <input
              type="text"
              value={draft.estimatedTimeText}
              onChange={(e) => setDraft({...draft, estimatedTimeText: e.target.value})}
              placeholder="Ex: 40–60 minutos"
              className="mt-1 h-10 w-full rounded-lg border border-[#D9CEBE] bg-white px-3 text-sm text-[#2C1E16]"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="block text-xs font-medium text-[#2C1E16]">
              Aviso do dia para os clientes (opcional)
            </label>
            <input
              type="text"
              maxLength={240}
              value={draft.dailyNotice}
              onChange={(e) => setDraft({...draft, dailyNotice: e.target.value})}
              placeholder="Ex: Pão francês quentinho saindo às 16h!"
              className="mt-1 h-10 w-full rounded-lg border border-[#D9CEBE] bg-white px-3 text-sm text-[#2C1E16]"
            />
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#B4691E] px-5 text-xs font-bold text-white hover:bg-[#935314] disabled:opacity-60"
          >
            {savedNotice ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Salvo</span>
              </>
            ) : (
              <span>{savingSettings ? 'Salvando...' : 'Salvar configurações'}</span>
            )}
          </button>
        </div>

        {saveError && (
          <p className="mt-3 text-xs font-medium text-[#991B1B]" role="alert">
            {saveError}
          </p>
        )}
      </form>
    </div>
  );
}
