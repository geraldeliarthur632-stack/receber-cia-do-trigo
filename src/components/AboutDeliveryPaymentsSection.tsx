import {Banknote, CreditCard, QrCode, Star, Truck} from 'lucide-react';
import {PAYMENT_CATEGORIES, STORE_CONFIG} from '../data/storeConfig';
import {formatBRL} from '../services/catalogService';
import {PaymentCategory} from '../types/store';

function PaymentCategoryIcon({category}: {category: PaymentCategory}) {
  switch (category) {
    case 'Pix':
      return <QrCode className="h-4 w-4 text-[#B4691E]" aria-hidden="true" />;
    case 'Cartão':
      return <CreditCard className="h-4 w-4 text-[#B4691E]" aria-hidden="true" />;
    default:
      return <Banknote className="h-4 w-4 text-[#B4691E]" aria-hidden="true" />;
  }
}

export function AboutDeliveryPaymentsSection() {
  return (
    <section id="sobre" className="border-b border-[#E5DDD0] bg-[#FAF7F2] py-12 sm:py-16">
      <div className="mx-auto max-w-6xl space-y-12 px-4 sm:px-6">
        {/* Sobre a Cia do Trigo + Avaliações */}
        <div className="grid grid-cols-1 gap-8 border-b border-[#E5DDD0] pb-12 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <p className="text-xs font-semibold tracking-wider text-[#B4691E] uppercase">
              Sobre a Cia do Trigo
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#2C1E16] sm:text-3xl">
              Tradição e sabor no centro de Palotina
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#5E4B3E]">
              {STORE_CONFIG.aboutText}
            </p>
          </div>

          <div className="flex flex-col justify-center rounded-xl border border-[#E5DDD0] bg-white p-6 lg:col-span-4">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#5E4B3E] uppercase">
              <Star className="h-4 w-4 fill-[#B4691E] text-[#B4691E]" aria-hidden="true" />
              <span>Avaliações</span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-3xl font-bold text-[#2C1E16] tabular-nums">
                {STORE_CONFIG.rating.score}
              </span>
              <span className="text-sm text-[#5E4B3E]">
                ({STORE_CONFIG.rating.count} avaliações)
              </span>
            </div>
            <p className="mt-2 text-xs text-[#5E4B3E]">
              Avaliação informada na página oficial da loja no {STORE_CONFIG.rating.source}.
            </p>
          </div>
        </div>

        {/* Delivery + Formas de Pagamento */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Delivery */}
          <div className="rounded-xl border border-[#E5DDD0] bg-white p-6 sm:p-8 lg:col-span-5">
            <div className="flex items-center gap-2.5">
              <Truck className="h-5 w-5 text-[#B4691E]" aria-hidden="true" />
              <p className="text-xs font-semibold tracking-wider text-[#B4691E] uppercase">
                Delivery
              </p>
            </div>
            <h3 className="font-display mt-2 text-xl font-bold text-[#2C1E16] sm:text-2xl">
              Receba suas delícias em casa
            </h3>

            <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-[#F2ECE1] pt-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-[#5E4B3E]">Pedido mínimo informado no AiqFome</dt>
                <dd className="mt-1 text-lg font-bold text-[#2C1E16] tabular-nums">
                  {formatBRL(STORE_CONFIG.delivery.minOrderValue)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5E4B3E]">Tempo de entrega indicado</dt>
                <dd className="mt-1 text-lg font-bold text-[#2C1E16] tabular-nums">
                  {STORE_CONFIG.delivery.estimatedTimeText}
                </dd>
              </div>
            </dl>

            <p className="mt-5 text-xs leading-relaxed text-[#5E4B3E]">
              Valores, área de entrega e tempo podem variar conforme endereço e operação da loja.
            </p>
          </div>

          {/* Formas de Pagamento */}
          <div className="rounded-xl border border-[#E5DDD0] bg-white p-6 sm:p-8 lg:col-span-7">
            <div className="flex items-center gap-2.5">
              <CreditCard className="h-5 w-5 text-[#B4691E]" aria-hidden="true" />
              <p className="text-xs font-semibold tracking-wider text-[#B4691E] uppercase">
                Pagamento
              </p>
            </div>
            <h3 className="font-display mt-2 text-xl font-bold text-[#2C1E16] sm:text-2xl">
              Pix, Cartão e Dinheiro
            </h3>
            <p className="mt-1.5 text-sm text-[#5E4B3E]">
              Escolha como prefere pagar na retirada no balcão ou na entrega.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#F2ECE1] pt-5 sm:grid-cols-3">
              {PAYMENT_CATEGORIES.map((group) => (
                <div
                  key={group.id}
                  className="rounded-lg border border-[#EFE7DA] bg-[#FAF7F2] p-4"
                >
                  <div className="flex items-center gap-2">
                    <PaymentCategoryIcon category={group.id} />
                    <span className="text-sm font-bold text-[#2C1E16]">{group.title}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5E4B3E]">{group.subtitle}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
