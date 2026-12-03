import {Check, MessageCircle, Minus, Plus, ShoppingBag, X} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {STORE_CONFIG} from '../data/storeConfig';
import {buildWhatsAppUrl, formatBRL} from '../services/catalogService';
import {MenuItem} from '../types/store';
import {ProductVisual} from './ProductVisual';

interface ProductModalProps {
  item: MenuItem | null;
  onClose: () => void;
  onAddToCart: (
    item: MenuItem,
    quantity: number,
    variantId?: string,
    variantLabel?: string,
    price?: number,
    selectedOptions?: string[],
    itemNotes?: string
  ) => void;
}

function isMultiGroup(maxSelections?: number | null): boolean {
  return maxSelections === null;
}

function isNoExtraOption(label: string, extraPrice: number): boolean {
  return extraPrice === 0 && /n[aã]o\s+precisa/i.test(label);
}

export function ProductModal({item, onClose, onAddToCart}: ProductModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(undefined);
  const [selectedGroupOptions, setSelectedGroupOptions] = useState<Record<string, string[]>>({});
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState<number>(1);
  const [itemNotes, setItemNotes] = useState<string>('');

  // Reset modal selections whenever a different item is opened
  useEffect(() => {
    if (!item) return;

    const firstAvailableVariant =
      item.variants?.find((v) => v.available) ?? item.variants?.[0];
    setSelectedVariantId(firstAvailableVariant?.id);

    const initialGroups: Record<string, string[]> = {};
    for (const grp of item.optionGroups ?? []) {
      if (grp.options.length > 0) {
        const defaultOpt =
          grp.options.find((o) => isNoExtraOption(o.label, o.extraPrice)) ?? grp.options[0];
        initialGroups[grp.id] = [defaultOpt.id];
      }
    }
    setSelectedGroupOptions(initialGroups);
    setSelectedAddonIds([]);
    setQuantity(1);
    setItemNotes('');
  }, [item]);

  // Close on Escape and lock background scroll while modal is open
  useEffect(() => {
    if (!item) return;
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
  }, [item, onClose]);

  const selectedVariant = useMemo(() => {
    if (!item?.variants?.length) return undefined;
    return item.variants.find((v) => v.id === selectedVariantId) ?? item.variants[0];
  }, [item, selectedVariantId]);

  const chosenOptionsList = useMemo(() => {
    if (!item?.optionGroups?.length) return [];
    const list: Array<{groupName: string; id: string; label: string; extraPrice: number}> = [];
    for (const grp of item.optionGroups) {
      const selectedIds = selectedGroupOptions[grp.id] ?? [];
      for (const opt of grp.options) {
        if (selectedIds.includes(opt.id)) {
          list.push({
            groupName: grp.name,
            id: opt.id,
            label: opt.label,
            extraPrice: opt.extraPrice,
          });
        }
      }
    }
    return list;
  }, [item, selectedGroupOptions]);

  const chosenAddonsList = useMemo(() => {
    if (!item?.addons?.length) return [];
    return item.addons.filter((addon) => selectedAddonIds.includes(addon.id));
  }, [item, selectedAddonIds]);

  if (!item) return null;

  const isAvailable = item.available && (selectedVariant ? selectedVariant.available : true);
  const optionsExtraPrice = chosenOptionsList.reduce((sum, opt) => sum + opt.extraPrice, 0);
  const addonsExtraPrice = chosenAddonsList.reduce((sum, addon) => sum + addon.price, 0);

  const basePrice = selectedVariant ? selectedVariant.price : item.price;
  const effectiveUnitPrice =
    basePrice !== null ? Number((basePrice + optionsExtraPrice + addonsExtraPrice).toFixed(2)) : null;

  const baseOriginalPrice = selectedVariant?.originalPrice ?? item.originalPrice;
  const effectiveOriginalPrice =
    baseOriginalPrice !== undefined
      ? Number((baseOriginalPrice + optionsExtraPrice + addonsExtraPrice).toFixed(2))
      : undefined;

  const handleSelectSingleOption = (groupId: string, optionId: string) => {
    setSelectedGroupOptions((prev) => ({
      ...prev,
      [groupId]: [optionId],
    }));
  };

  const handleToggleMultiOption = (
    groupId: string,
    optionId: string,
    allOptions: Array<{id: string; label: string; extraPrice: number}>
  ) => {
    const clickedOpt = allOptions.find((o) => o.id === optionId);
    if (!clickedOpt) return;

    const noExtraOpt = allOptions.find((o) => isNoExtraOption(o.label, o.extraPrice));

    setSelectedGroupOptions((prev) => {
      const current = prev[groupId] ?? [];

      // Clicking "Não precisa adicional..." clears paid sauces and keeps just that option
      if (isNoExtraOption(clickedOpt.label, clickedOpt.extraPrice)) {
        return {...prev, [groupId]: [optionId]};
      }

      const withoutNoExtra = noExtraOpt
        ? current.filter((id) => id !== noExtraOpt.id)
        : current;

      const exists = withoutNoExtra.includes(optionId);
      const next = exists
        ? withoutNoExtra.filter((id) => id !== optionId)
        : [...withoutNoExtra, optionId];

      if (next.length === 0 && noExtraOpt) {
        return {...prev, [groupId]: [noExtraOpt.id]};
      }
      return {...prev, [groupId]: next};
    });
  };

  const handleToggleAddon = (addonId: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId) ? prev.filter((id) => id !== addonId) : [...prev, addonId]
    );
  };

  const handleAdd = () => {
    if (!isAvailable || effectiveUnitPrice === null) return;

    // Exclude "Não precisa..." noise from cart option summary unless user selected a real choice
    const optionDetails = chosenOptionsList
      .filter((o) => !isNoExtraOption(o.label, o.extraPrice))
      .map((o) => (o.extraPrice > 0 ? `${o.label} (+${formatBRL(o.extraPrice)})` : o.label));

    const addonDetails = chosenAddonsList.map(
      (a) => `Adicional: ${a.label} (+${formatBRL(a.price)})`
    );

    const combinedOptions = [...optionDetails, ...addonDetails];
    const cleanNotes = itemNotes.trim();

    onAddToCart(
      item,
      quantity,
      selectedVariant?.id,
      selectedVariant?.label,
      effectiveUnitPrice,
      combinedOptions.length > 0 ? combinedOptions : undefined,
      cleanNotes || undefined
    );
    onClose();
  };

  const consultWhatsAppUrl = buildWhatsAppUrl(
    STORE_CONFIG.contact.whatsappNumberE164,
    `Olá, Cia do Trigo! Gostaria de consultar a disponibilidade e o valor de: ${item.name}.`
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-[#FAF7F2] shadow-2xl sm:rounded-2xl">
        {/* Sticky Top Photo + Close Button */}
        <div className="relative shrink-0 bg-[#EFE6D8]">
          <ProductVisual
            imageKey={item.imageKey}
            photoUrl={item.photoUrl}
            alt={item.name}
            className="aspect-[16/10] max-h-60 w-full"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes do produto"
            className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#2C1E16] shadow-md transition-colors hover:bg-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Details & Customization Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#5E4B3E]">
              <span className="font-semibold tracking-wider text-[#B4691E] uppercase">
                {item.filterCategory}
              </span>
              {!isAvailable ? (
                <span className="font-semibold text-[#9B2C2C]">Indisponível no momento</span>
              ) : (
                effectiveOriginalPrice !== undefined &&
                effectiveUnitPrice !== null &&
                effectiveOriginalPrice > effectiveUnitPrice && (
                  <span className="font-semibold text-[#9B2C2C]">Promoção</span>
                )
              )}
            </div>

            <h2
              id="product-modal-title"
              className="font-display mt-1 text-xl font-bold text-[#2C1E16] sm:text-2xl"
            >
              {item.name}
            </h2>

            {item.description && (
              <p className="mt-2 text-sm leading-relaxed text-[#5E4B3E]">{item.description}</p>
            )}

            <div className="mt-3 flex flex-wrap items-baseline gap-2">
              {effectiveUnitPrice !== null ? (
                <>
                  {item.pricePrefix && (
                    <span className="text-xs font-medium text-[#5E4B3E]">{item.pricePrefix}</span>
                  )}
                  {effectiveOriginalPrice !== undefined &&
                    effectiveOriginalPrice > effectiveUnitPrice && (
                      <span className="text-sm text-[#7A6B60] line-through tabular-nums">
                        {formatBRL(effectiveOriginalPrice)}
                      </span>
                    )}
                  <span className="text-xl font-bold text-[#2C1E16] tabular-nums">
                    {formatBRL(effectiveUnitPrice)}
                  </span>
                </>
              ) : (
                <span className="text-sm font-medium text-[#5E4B3E]">
                  {item.priceNote ?? 'Preço conforme disponibilidade'}
                </span>
              )}
            </div>
          </div>

          {/* Variants / Sizes */}
          {item.variants && item.variants.length > 0 && (
            <div className="rounded-xl border border-[#E5DDD0] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#2C1E16]">Tamanho / Opção</h3>
                <span className="text-xs font-medium text-[#5E4B3E]">Escolha 1 opção</span>
              </div>
              <div className="mt-3 space-y-2">
                {item.variants.map((variant) => {
                  const selected = variant.id === selectedVariant?.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={!variant.available}
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${
                        selected
                          ? 'border-[#B4691E] bg-[#FFF8EE] text-[#2C1E16]'
                          : 'border-[#E5DDD0] bg-white text-[#2C1E16] hover:bg-[#FAF7F2]'
                      } disabled:cursor-not-allowed disabled:opacity-45`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            selected
                              ? 'border-[#B4691E] bg-[#B4691E]'
                              : 'border-[#B8AA98] bg-white'
                          }`}
                        >
                          {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                        </span>
                        <div>
                          <span className="font-medium">{variant.label}</span>
                          {variant.note && (
                            <span className="block text-xs text-[#5E4B3E]">{variant.note}</span>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 font-semibold text-[#2C1E16] tabular-nums">
                        {formatBRL(variant.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Option Groups (Flavors, Preparation, Sauces) */}
          {item.optionGroups &&
            item.optionGroups.length > 0 &&
            item.optionGroups.map((group) => {
              const multi = isMultiGroup(group.maxSelections);
              const selectedIds = selectedGroupOptions[group.id] ?? [];

              return (
                <div key={group.id} className="rounded-xl border border-[#E5DDD0] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#2C1E16]">{group.name}</h3>
                    <span className="text-xs font-medium text-[#5E4B3E]">
                      {multi
                        ? 'Selecione se desejar'
                        : group.options.length === 1
                          ? 'Opção única'
                          : 'Escolha 1 opção'}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2">
                    {group.options.map((opt) => {
                      const selected = selectedIds.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            multi
                              ? handleToggleMultiOption(group.id, opt.id, group.options)
                              : handleSelectSingleOption(group.id, opt.id)
                          }
                          className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${
                            selected
                              ? 'border-[#B4691E] bg-[#FFF8EE] text-[#2C1E16]'
                              : 'border-[#E5DDD0] bg-white text-[#2C1E16] hover:bg-[#FAF7F2]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            {multi ? (
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                  selected
                                    ? 'border-[#B4691E] bg-[#B4691E] text-white'
                                    : 'border-[#B8AA98] bg-white'
                                }`}
                              >
                                {selected && <Check className="h-3 w-3 stroke-[3]" />}
                              </span>
                            ) : (
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                  selected
                                    ? 'border-[#B4691E] bg-[#B4691E]'
                                    : 'border-[#B8AA98] bg-white'
                                }`}
                              >
                                {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                              </span>
                            )}
                            <span className="font-medium">{opt.label}</span>
                          </div>

                          {opt.extraPrice > 0 && (
                            <span className="shrink-0 text-xs font-semibold text-[#8A3B12] tabular-nums">
                              + {formatBRL(opt.extraPrice)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

          {/* Additional Ingredients (e.g. Lanches na Chapa addons from AiqFome) */}
          {item.addons && item.addons.length > 0 && (
            <div className="rounded-xl border border-[#E5DDD0] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#2C1E16]">Ingredientes adicionais</h3>
                <span className="text-xs font-medium text-[#5E4B3E]">Opcional</span>
              </div>

              <div className="mt-3 space-y-2">
                {item.addons.map((addon) => {
                  const selected = selectedAddonIds.includes(addon.id);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => handleToggleAddon(addon.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${
                        selected
                          ? 'border-[#B4691E] bg-[#FFF8EE] text-[#2C1E16]'
                          : 'border-[#E5DDD0] bg-white text-[#2C1E16] hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            selected
                              ? 'border-[#B4691E] bg-[#B4691E] text-white'
                              : 'border-[#B8AA98] bg-white'
                          }`}
                        >
                          {selected && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span className="font-medium">{addon.label}</span>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-[#8A3B12] tabular-nums">
                        + {formatBRL(addon.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional Item Notes */}
          {isAvailable && effectiveUnitPrice !== null && (
            <div className="rounded-xl border border-[#E5DDD0] bg-white p-4">
              <label
                htmlFor="modal-item-notes"
                className="block text-sm font-bold text-[#2C1E16]"
              >
                Alguma observação para este item?
              </label>
              <textarea
                id="modal-item-notes"
                rows={2}
                value={itemNotes}
                onChange={(e) => setItemNotes(e.target.value)}
                placeholder="Ex: sem cebola, tirar tomate, pão bem passado..."
                className="mt-2 w-full rounded-lg border border-[#D9CEBE] px-3 py-2 text-sm text-[#2C1E16] placeholder:text-[#7A6B60] focus:border-[#B4691E] focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Sticky Footer CTA */}
        <div className="shrink-0 border-t border-[#E5DDD0] bg-white px-5 py-4 sm:px-6">
          {!isAvailable ? (
            <button
              type="button"
              disabled
              className="flex min-h-12 w-full cursor-not-allowed items-center justify-center rounded-xl border border-[#E5DDD0] bg-[#F5F2EC] px-4 text-sm font-semibold text-[#7A6B60]"
            >
              Indisponível no momento
            </button>
          ) : effectiveUnitPrice === null ? (
            <a
              href={consultWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1E7E45] px-4 text-sm font-bold text-white transition-colors hover:bg-[#166235]"
            >
              <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Consultar no WhatsApp</span>
            </a>
          ) : (
            <div className="flex items-center gap-3">
              <div
                className="flex h-12 items-center rounded-xl border border-[#E5DDD0] bg-[#FAF7F2]"
                aria-label="Quantidade"
              >
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Diminuir quantidade"
                  className="flex h-12 w-10 items-center justify-center text-[#2C1E16] transition-colors hover:bg-[#EFE6D8]"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-sm font-bold text-[#2C1E16] tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  aria-label="Aumentar quantidade"
                  className="flex h-12 w-10 items-center justify-center text-[#2C1E16] transition-colors hover:bg-[#EFE6D8]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                className="flex min-h-12 flex-1 items-center justify-between gap-2 rounded-xl bg-[#B4691E] px-4 text-sm font-bold text-white transition-colors hover:bg-[#935314] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B4691E]"
              >
                <span className="inline-flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Adicionar</span>
                </span>
                <span className="tabular-nums">{formatBRL(effectiveUnitPrice * quantity)}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
