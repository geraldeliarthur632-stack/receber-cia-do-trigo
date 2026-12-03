import {Search, X} from 'lucide-react';
import {useMemo, useState} from 'react';
import {MENU_SECTIONS, STORE_CONFIG} from '../data/storeConfig';
import {normalizeSearchText} from '../services/catalogService';
import {MenuFilterCategory, MenuItem} from '../types/store';
import {ProductCard} from './ProductCard';

interface MenuCatalogProps {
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

const FILTER_CATEGORIES: MenuFilterCategory[] = [
  'Todos',
  'Combos',
  'Lanches',
  'Cachorro-quente',
  'Salgados',
  'Doces',
  'Pães',
  'Sanduíches',
  'Cafés',
  'Sucos',
  'Refrigerantes',
  'Bebidas',
  'Frios',
  'Mercearia',
  'Porções',
];

export function MenuCatalog({items, onSelectItem, onAddToCart}: MenuCatalogProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<MenuFilterCategory>('Todos');

  const filteredItems = useMemo(() => {
    const normalizedQuery = normalizeSearchText(searchQuery.trim());

    return items.filter((item) => {
      const matchesFilter =
        activeFilter === 'Todos' ||
        item.filterCategory === activeFilter ||
        (activeFilter === 'Cachorro-quente' && item.id === 'item-15232721');

      if (!matchesFilter) return false;
      if (!normalizedQuery) return true;

      const optionTexts = (item.optionGroups ?? []).flatMap((g) => [
        g.name,
        ...g.options.map((o) => o.label),
      ]);
      const addonTexts = (item.addons ?? []).map((a) => a.label);

      const haystack = normalizeSearchText(
        [
          item.name,
          item.description ?? '',
          item.filterCategory,
          ...(item.variants?.map((v) => v.label) ?? []),
          ...optionTexts,
          ...addonTexts,
        ].join(' ')
      );

      return haystack.includes(normalizedQuery);
    });
  }, [items, searchQuery, activeFilter]);

  const groupedSections = useMemo(() => {
    const groups: Array<{id: string; title: string; items: MenuItem[]}> = [];

    for (const section of MENU_SECTIONS) {
      const sectionItems = filteredItems.filter((item) => item.section === section.id);
      if (sectionItems.length > 0) {
        groups.push({
          id: section.id,
          title: section.title,
          items: sectionItems,
        });
      }
    }
    return groups;
  }, [filteredItems]);

  return (
    <section id="cardapio" className="border-b border-[#E5DDD0] bg-[#FAF7F2] py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#B4691E] uppercase">
              Cardápio Digital
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#2C1E16] sm:text-3xl">
              Escolha seus sabores favoritos
            </h2>
          </div>

          <p className="text-sm text-[#5E4B3E] tabular-nums">
            {filteredItems.length}{' '}
            {filteredItems.length === 1 ? 'produto encontrado' : 'produtos encontrados'}
          </p>
        </div>

        {/* Search Input */}
        <div className="mt-6">
          <label htmlFor="menu-search" className="sr-only">
            O que você está procurando?
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-[#5E4B3E]"
              aria-hidden="true"
            />
            <input
              id="menu-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="O que você está procurando? (pão, bolo, doce, café, lanche, salgado, bebida, frios...)"
              className="min-h-12 w-full rounded-xl border border-[#D9CEBE] bg-white pr-11 pl-12 text-sm text-[#2C1E16] placeholder:text-[#7A6B60] focus:border-[#B4691E] focus:outline-2 focus:outline-offset-0 focus:outline-[#B4691E]/30 sm:text-base"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
                className="absolute top-1/2 right-3 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[#5E4B3E] hover:bg-[#F2ECE1]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Horizontal Filter Tabs */}
        <div
          className="no-scrollbar mt-4 flex items-center gap-2 overflow-x-auto pb-2"
          role="tablist"
          aria-label="Filtrar cardápio por categoria"
        >
          {FILTER_CATEGORIES.map((category) => {
            const isActive = activeFilter === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveFilter(category)}
                className={`min-h-10 shrink-0 rounded-lg border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors sm:text-sm ${
                  isActive
                    ? 'border-[#B4691E] bg-[#B4691E] text-white'
                    : 'border-[#E5DDD0] bg-white text-[#2C1E16] hover:bg-[#F2ECE1]'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Menu Sections */}
        {groupedSections.length === 0 ? (
          <div className="mt-10 rounded-xl border border-[#E5DDD0] bg-white p-8 text-center">
            <p className="text-base font-semibold text-[#2C1E16]">
              Nenhum produto encontrado para "{searchQuery}".
            </p>
            <p className="mt-1 text-sm text-[#5E4B3E]">
              Tente outro termo ou selecione a categoria "Todos".
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveFilter('Todos');
              }}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg bg-[#B4691E] px-4 text-xs font-bold text-white hover:bg-[#935314]"
            >
              Mostrar todo o cardápio
            </button>
          </div>
        ) : (
          <div className="mt-8 space-y-12">
            {groupedSections.map((group) => (
              <div key={group.id}>
                <div className="flex items-baseline justify-between border-b border-[#E5DDD0] pb-2.5">
                  <h3 className="font-display text-xl font-bold text-[#2C1E16] sm:text-2xl">
                    {group.title}
                  </h3>
                  <span className="text-xs font-medium text-[#5E4B3E] tabular-nums">
                    {group.items.length} {group.items.length === 1 ? 'item' : 'itens'}
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((item) => (
                    <ProductCard
                      key={item.id}
                      item={item}
                      onSelectItem={onSelectItem}
                      onAddToCart={onAddToCart}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Required Menu Disclaimer */}
        <p className="mt-10 border-t border-[#E5DDD0] pt-5 text-center text-xs text-[#5E4B3E]">
          {STORE_CONFIG.menuFooterNote}
        </p>
      </div>
    </section>
  );
}
