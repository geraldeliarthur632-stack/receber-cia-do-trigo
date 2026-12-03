import {Menu, ShoppingBag, X} from 'lucide-react';
import {useState} from 'react';
import {BRAND_LOGO_PATH} from '../data/storeConfig';

interface HeaderProps {
  cartCount: number;
  onOpenCart: () => void;
  onOrderNow: () => void;
}

const NAV_LINKS = [
  {href: '#inicio', label: 'Início'},
  {href: '#cardapio', label: 'Cardápio'},
  {href: '#sobre', label: 'Sobre nós'},
  {href: '#encomendas', label: 'Encomendas'},
  {href: '#contato', label: 'Contato'},
];

export function Header({cartCount, onOpenCart, onOrderNow}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5DDD0] bg-[#FAF7F2]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6 lg:gap-8">
        {/* Zone 1: Official Brand Logo + Wordmark */}
        <a
          href="#inicio"
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-[#2C1E16] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B4691E]"
        >
          <img
            src={BRAND_LOGO_PATH}
            alt="Logotipo Panificadora e Confeitaria Cia do Trigo"
            className="h-10 w-10 shrink-0 rounded-full border border-[#E5DDD0] bg-white object-contain p-0.5 sm:h-11 sm:w-11"
          />
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap sm:text-xl">
            Cia do Trigo
          </span>
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Navegação principal"
          className="hidden items-center gap-6 text-sm font-medium text-[#5E4B3E] md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="shrink-0 whitespace-nowrap py-1 underline-offset-4 transition-colors hover:text-[#2C1E16] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B4691E]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Primary CTA + Cart & Mobile Menu */}
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Abrir carrinho de pedidos (${cartCount} ${cartCount === 1 ? 'item' : 'itens'})`}
            className="relative inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg border border-[#E5DDD0] bg-white px-3 text-sm font-semibold text-[#2C1E16] transition-colors hover:bg-[#F2ECE1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B4691E]"
          >
            <ShoppingBag className="h-4 w-4 text-[#B4691E]" aria-hidden="true" />
            <span className="tabular-nums">{cartCount}</span>
          </button>

          <button
            type="button"
            onClick={onOrderNow}
            className="hidden h-10 shrink-0 items-center justify-center rounded-lg bg-[#B4691E] px-4 text-xs font-bold tracking-wide whitespace-nowrap text-white transition-colors hover:bg-[#935314] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B4691E] sm:inline-flex"
          >
            PEDIR AGORA
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E5DDD0] bg-white text-[#2C1E16] transition-colors hover:bg-[#F2ECE1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B4691E] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-[#E5DDD0] bg-[#FAF7F2] px-4 py-3 md:hidden">
          <nav aria-label="Menu móvel" className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center rounded-lg px-3 text-base font-medium text-[#2C1E16] hover:bg-[#F2ECE1]"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOrderNow();
              }}
              className="mt-2 flex min-h-11 w-full items-center justify-center rounded-lg bg-[#B4691E] px-4 text-sm font-bold tracking-wide text-white hover:bg-[#935314]"
            >
              PEDIR AGORA
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
