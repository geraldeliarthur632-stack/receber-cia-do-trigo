import {MessageCircle, Phone} from 'lucide-react';
import {useMemo, useState} from 'react';
import {REAL_SHOWCASE_IMAGES, STORE_CONFIG} from '../data/storeConfig';
import {buildCateringWhatsAppUrl} from '../services/catalogService';

const CATERING_ITEMS = [
  'Bolos',
  'Doces',
  'Salgadinhos',
  'Tortas',
  'Produtos para festas',
  'Kits',
  'Quantidades maiores',
];

export function CateringSection() {
  const [selectedTopics, setSelectedTopics] = useState<string[]>(['Bolos', 'Salgadinhos']);
  const [details, setDetails] = useState('');

  const toggleTopic = (topic: string) => {
    setSelectedTopics((prev) =>
      prev.includes(topic) ? prev.filter((item) => item !== topic) : [...prev, topic]
    );
  };

  const whatsappCateringUrl = useMemo(
    () =>
      buildCateringWhatsAppUrl(
        STORE_CONFIG.contact.whatsappNumberE164,
        selectedTopics,
        details
      ),
    [selectedTopics, details]
  );

  return (
    <section id="encomendas" className="border-b border-[#E5DDD0] bg-white py-12 sm:py-16">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-stretch gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-6">
          <div className="h-64 overflow-hidden rounded-xl border border-[#E5DDD0] bg-[#F2ECE1] sm:h-80 lg:h-full lg:min-h-[380px]">
            <img
              src={REAL_SHOWCASE_IMAGES.salgadinhosEncomenda}
              alt="Salgadinhos sortidos preparados pela Panificadora e Confeitaria Cia do Trigo para encomendas"
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        <div className="flex flex-col justify-center lg:col-span-6">
          <p className="text-xs font-semibold tracking-wider text-[#B4691E] uppercase">
            Encomendas
          </p>
          <h2 className="font-display mt-1 text-balance text-2xl font-bold text-[#2C1E16] sm:text-3xl">
            Encomendas para festas, eventos e reuniões
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#5E4B3E]">
            As encomendas devem ser consultadas e combinadas diretamente pelo{' '}
            <strong className="text-[#2C1E16]">WhatsApp</strong> ou pelo{' '}
            <strong className="text-[#2C1E16]">telefone</strong> da loja para confirmar sabores,
            quantidades, valores e prazo de preparo.
          </p>

          <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Itens para encomenda">
            {CATERING_ITEMS.map((topic) => {
              const active = selectedTopics.includes(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  onClick={() => toggleTopic(topic)}
                  aria-pressed={active}
                  className={`min-h-10 rounded-lg border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors sm:text-sm ${
                    active
                      ? 'border-[#B4691E] bg-[#B4691E] text-white'
                      : 'border-[#E5DDD0] bg-[#FAF7F2] text-[#2C1E16] hover:bg-[#F2ECE1]'
                  }`}
                >
                  {topic}
                </button>
              );
            })}
          </div>

          <div className="mt-4">
            <label htmlFor="catering-details" className="block text-xs font-medium text-[#5E4B3E]">
              Observações ou data estimada (opcional)
            </label>
            <input
              id="catering-details"
              type="text"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Ex: Sábado à tarde, cerca de 100 salgados e 1 torta..."
              className="mt-1.5 min-h-11 w-full rounded-lg border border-[#D9CEBE] bg-[#FAF7F2] px-3.5 text-sm text-[#2C1E16] placeholder:text-[#7A6B60] focus:border-[#B4691E] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <a
              href={whatsappCateringUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#1E7E45] px-5 text-sm font-bold tracking-wide text-white transition-colors hover:bg-[#166235]"
            >
              <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Ver no WhatsApp ({STORE_CONFIG.contact.whatsappDisplay})</span>
            </a>

            <a
              href={STORE_CONFIG.contact.phoneHref}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[#D9CEBE] bg-[#FAF7F2] px-5 text-sm font-bold text-[#2C1E16] transition-colors hover:bg-[#F2ECE1]"
            >
              <Phone className="h-4 w-4 shrink-0 text-[#B4691E]" aria-hidden="true" />
              <span>Ligar ({STORE_CONFIG.contact.phoneDisplay})</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
