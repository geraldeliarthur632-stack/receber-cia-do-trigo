import {FEATURED_PRODUCT_IDS} from '../data/menuData';
import {MenuItem} from '../types/store';
import {ProductCard} from './ProductCard';

interface FeaturedSectionProps {
  items: MenuItem[];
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

export function FeaturedSection({items, onSelectItem, onAddToCart}: FeaturedSectionProps) {
  const featuredItems = FEATURED_PRODUCT_IDS.map((id) =>
    items.find((item) => item.id === id)
  ).filter((item): item is MenuItem => Boolean(item));

  return (
    <section aria-labelledby="destaques-titulo" className="border-b border-[#E5DDD0] bg-white py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#B4691E] uppercase">
              Mais pedidos
            </p>
            <h2
              id="destaques-titulo"
              className="font-display mt-1 text-2xl font-bold text-[#2C1E16] sm:text-3xl"
            >
              Destaques da Cia do Trigo
            </h2>
          </div>

          <a
            href="#cardapio"
            className="text-sm font-semibold text-[#B4691E] underline-offset-4 hover:underline"
          >
            Ver cardápio completo
          </a>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {featuredItems.map((item) => (
            <ProductCard
              key={item.id}
              item={item}
              onSelectItem={onSelectItem}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
