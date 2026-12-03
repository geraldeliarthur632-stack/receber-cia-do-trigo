import {ArrowRight, Clock, Star} from 'lucide-react';
import {REAL_SHOWCASE_IMAGES, STORE_CONFIG} from '../data/storeConfig';
import {StoreStatusInfo} from '../services/catalogService';

interface HeroSectionProps {
  storeStatus: StoreStatusInfo;
  onOrderNow: () => void;
}

const HIGHLIGHTS_TOPICS = ['Padaria', 'Confeitaria', 'Lanches', 'Café', 'Delivery'];

export function HeroSection({storeStatus, onOrderNow}: HeroSectionProps) {
  return (
    <section id="inicio" className="border-b border-[#E5DDD0] bg-[#FAF7F2]">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-stretch gap-8 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-12 lg:gap-10 lg:py-14">
        {/* Left Copy Column */}
        <div className="flex flex-col justify-center lg:col-span-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#5E4B3E]">
            <span>Centro · Palotina – PR</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#B4691E]" aria-hidden="true" />
              <span className={storeStatus.isOpen ? 'font-semibold text-[#1E6B3A]' : 'font-semibold text-[#8A3B12]'}>
                {storeStatus.statusLabel}
              </span>
              <span>({storeStatus.detailText})</span>
            </span>
          </div>

          <h1 className="font-display mt-4 text-balance text-3xl leading-[1.12] font-bold tracking-tight text-[#2C1E16] sm:text-4xl lg:text-5xl">
            Panificadora e Confeitaria Cia do Trigo
          </h1>

          <p className="mt-4 max-w-xl text-base leading-relaxed text-[#5E4B3E] sm:text-lg">
            {STORE_CONFIG.tagline}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOrderNow}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#B4691E] px-6 py-3 text-sm font-bold tracking-wide whitespace-nowrap text-white transition-colors hover:bg-[#935314] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B4691E]"
            >
              <span>PEDIR AGORA</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <a
              href="#cardapio"
              className="inline-flex min-h-12 items-center justify-center rounded-lg border border-[#D9CEBE] bg-white px-6 py-3 text-sm font-semibold whitespace-nowrap text-[#2C1E16] transition-colors hover:bg-[#F2ECE1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B4691E]"
            >
              Ver cardápio
            </a>
          </div>

          {/* Unboxed specialty strip + AiqFome score */}
          <div className="mt-8 border-t border-[#E5DDD0] pt-5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-medium text-[#2C1E16]">
              {HIGHLIGHTS_TOPICS.map((topic, index) => (
                <span key={topic} className="inline-flex items-center gap-2.5">
                  <span>{topic}</span>
                  {index < HIGHLIGHTS_TOPICS.length - 1 && (
                    <span className="text-[#B4691E]" aria-hidden="true">
                      ·
                    </span>
                  )}
                </span>
              ))}
            </div>

            <div className="mt-2.5 flex items-center gap-2 text-xs text-[#5E4B3E]">
              <Star className="h-3.5 w-3.5 fill-[#B4691E] text-[#B4691E]" aria-hidden="true" />
              <span className="font-semibold text-[#2C1E16] tabular-nums">{STORE_CONFIG.rating.score}</span>
              <span>
                ({STORE_CONFIG.rating.count} avaliações no {STORE_CONFIG.rating.source})
              </span>
              <span aria-hidden="true">·</span>
              <span>Av. Presidente Kennedy, 1480</span>
            </div>
          </div>
        </div>

        {/* Right Photography Column — 100% Real Store Product Photos */}
        <div className="lg:col-span-6">
          <div className="grid h-72 grid-cols-2 grid-rows-2 gap-2.5 sm:h-96 lg:h-full lg:min-h-[420px]">
            <div className="overflow-hidden rounded-xl border border-[#E5DDD0] bg-[#F2ECE1]">
              <img
                src={REAL_SHOWCASE_IMAGES.paoFrances}
                alt="Pão francês fresco da Panificadora e Confeitaria Cia do Trigo"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="overflow-hidden rounded-xl border border-[#E5DDD0] bg-[#F2ECE1]">
              <img
                src={REAL_SHOWCASE_IMAGES.tortaCookies}
                alt="Torta Cookies recheada com Nutella da Cia do Trigo"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="overflow-hidden rounded-xl border border-[#E5DDD0] bg-[#F2ECE1]">
              <img
                src={REAL_SHOWCASE_IMAGES.lancheCapa}
                alt="Lanche artesanal na chapa da Cia do Trigo"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="overflow-hidden rounded-xl border border-[#E5DDD0] bg-[#F2ECE1]">
              <img
                src={REAL_SHOWCASE_IMAGES.croissant}
                alt="Croissant artesanal assado da Cia do Trigo"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
