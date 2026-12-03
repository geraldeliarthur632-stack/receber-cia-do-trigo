import {Check, ChevronRight, MessageCircle, Minus, Plus, ShoppingBag, SlidersHorizontal} from 'lucide-react';
import {useState} from 'react';
import {STORE_CONFIG} from '../data/storeConfig';
import {buildWhatsAppUrl, formatBRL} from '../services/catalogService';
import {MenuItem} from '../types/store';
import {ProductVisual} from './ProductVisual';

interface ProductCardProps {
  item: MenuItem;
  onSelectItem: (item: MenuItem) => void;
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

export function ProductCard({item, onSelectItem, onAddToCart}: ProductCardProps) {
  const [quantity, setQuantity] = useState<number>(1);
  const [justAdded, setJustAdded] = useState<boolean>(false);

  const firstAvailableVariant =
    item.variants?.find((v) => v.available) ?? item.variants?.[0];
  const isAvailable = item.available && (firstAvailableVariant ? firstAvailableVariant.available : true);

  const basePrice = firstAvailableVariant ? firstAvailableVariant.price : item.price;
  const baseOriginalPrice = firstAvailableVariant?.originalPrice ?? item.originalPrice;

  const hasAddons = Boolean(item.addons && item.addons.length > 0);
  const hasOptions = Boolean(item.optionGroups && item.optionGroups.length > 0);
  const hasMultipleVariants = Boolean(item.variants && item.variants.length > 1);
  const requiresModalSelection = hasAddons || hasOptions || hasMultipleVariants;

  const customizationSummary = hasAddons && hasOptions
    ? 'Sabores, molhos e adicionais'
    : hasAddons
      ? 'Ingredientes adicionais disponíveis'
      : hasOptions
        ? 'Opções e sabores disponíveis'
        : hasMultipleVariants && item.variants
          ? `${item.variants.length} opções disponíveis`
          : null;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAvailable || basePrice === null) return;

    if (requiresModalSelection) {
      onSelectItem(item);
      return;
    }

    onAddToCart(
      item,
      quantity,
      firstAvailableVariant?.id,
      firstAvailableVariant?.label,
      basePrice
    );
    setQuantity(1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  const consultWhatsAppUrl = buildWhatsAppUrl(
    STORE_CONFIG.contact.whatsappNumberE164,
    `Olá, Cia do Trigo! Gostaria de consultar a disponibilidade e o valor de: ${item.name}.`
  );

  return (
    <article
      onClick={() => onSelectItem(item)}
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-xl border border-[#E5DDD0] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D4C5B0] hover:shadow-md"
    >
      <div className="relative overflow-hidden">
        <ProductVisual
          imageKey={item.imageKey}
          photoUrl={item.photoUrl}
          alt={item.name}
          className="aspect-[4/3] w-full shrink-0"
        />
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-[#5E4B3E]">
          <span>{item.filterCategory}</span>
          {!isAvailable ? (
            <span className="font-semibold text-[#9B2C2C]">Indisponível no momento</span>
          ) : (
            baseOriginalPrice !== undefined &&
            basePrice !== null &&
            baseOriginalPrice > basePrice && (
              <span className="font-semibold text-[#9B2C2C]">Promoção</span>
            )
          )}
        </div>

        <h3 className="mt-1.5 text-left font-sans text-base leading-snug font-semibold text-[#2C1E16] group-hover:text-[#B4691E]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectItem(item);
            }}
            className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B4691E]"
          >
            {item.name}
          </button>
        </h3>

        {item.description && (
          <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-[#5E4B3E]">
            {item.description}
          </p>
        )}

        {customizationSummary && (
          <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#8A3B12]">
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{customizationSummary}</span>
          </p>
        )}

        <div className="mt-auto pt-4">
          {/* Price Display */}
          <div className="flex items-baseline justify-between gap-2 border-t border-[#F2ECE1] pt-3">
            {basePrice !== null ? (
              <div className="flex flex-wrap items-baseline gap-1.5">
                {item.pricePrefix && (
                  <span className="text-xs font-normal text-[#5E4B3E]">{item.pricePrefix}</span>
                )}
                {baseOriginalPrice !== undefined && baseOriginalPrice > basePrice && (
                  <span className="text-xs text-[#7A6B60] line-through tabular-nums">
                    {formatBRL(baseOriginalPrice)}
                  </span>
                )}
                <span className="text-lg font-bold text-[#2C1E16] tabular-nums">
                  {formatBRL(basePrice)}
                </span>
              </div>
            ) : (
              <span className="text-sm font-medium text-[#5E4B3E]">
                {item.priceNote ?? 'Preço conforme disponibilidade'}
              </span>
            )}

            <span className="inline-flex items-center gap-0.5 text-xs font-medium text-[#5E4B3E] group-hover:text-[#B4691E]">
              <span>Detalhes</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>

          {/* Controls */}
          <div onClick={(e) => e.stopPropagation()}>
            {!isAvailable ? (
              <button
                type="button"
                disabled
                className="mt-3 flex min-h-11 w-full cursor-not-allowed items-center justify-center rounded-lg border border-[#E5DDD0] bg-[#F5F2EC] px-4 text-xs font-semibold text-[#7A6B60]"
              >
                Indisponível no momento
              </button>
            ) : basePrice === null ? (
              <a
                href={consultWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#B4691E] bg-white px-4 text-xs font-semibold text-[#B4691E] transition-colors hover:bg-[#FAF7F2]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Consultar no WhatsApp</span>
              </a>
            ) : requiresModalSelection ? (
              <button
                type="button"
                onClick={handleQuickAdd}
                className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#B4691E] px-4 text-xs font-bold whitespace-nowrap text-white transition-colors hover:bg-[#935314] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B4691E]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Escolher opções</span>
              </button>
            ) : (
              <div className="mt-3 flex items-center gap-2">
                <div
                  className="flex h-11 items-center rounded-lg border border-[#E5DDD0] bg-[#FAF7F2]"
                  aria-label="Quantidade"
                >
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Diminuir quantidade"
                    className="flex h-11 w-9 items-center justify-center text-[#2C1E16] transition-colors hover:bg-[#EFE6D8]"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-7 text-center text-sm font-semibold text-[#2C1E16] tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    aria-label="Aumentar quantidade"
                    className="flex h-11 w-9 items-center justify-center text-[#2C1E16] transition-colors hover:bg-[#EFE6D8]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleQuickAdd}
                  className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold whitespace-nowrap text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B4691E] ${
                    justAdded ? 'bg-[#1E6B3A]' : 'bg-[#B4691E] hover:bg-[#935314]'
                  }`}
                >
                  {justAdded ? (
                    <>
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Adicionado</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Adicionar ao pedido</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
