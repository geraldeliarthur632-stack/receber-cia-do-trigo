import {Clock, ExternalLink, MapPin, MessageCircle, Navigation, Phone} from 'lucide-react';
import {STORE_CONFIG} from '../data/storeConfig';
import {StoreStatusInfo, buildWhatsAppUrl} from '../services/catalogService';

interface LocationHoursSectionProps {
  storeStatus: StoreStatusInfo;
}

const DIRECTIONS_URL =
  'https://www.google.com/maps/dir/?api=1&destination=Avenida+Presidente+Kennedy,+1480,+Centro,+Palotina+-+PR,+85950-005';

export function LocationHoursSection({storeStatus}: LocationHoursSectionProps) {
  const whatsappContactUrl = buildWhatsAppUrl(
    STORE_CONFIG.contact.whatsappNumberE164,
    'Olá, Cia do Trigo! Gostaria de falar com a loja.'
  );

  return (
    <section id="contato" className="border-b border-[#E5DDD0] bg-white py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Onde estamos + Card de localização */}
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold tracking-wider text-[#B4691E] uppercase">
              Onde estamos
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#2C1E16] sm:text-3xl">
              Visite a Cia do Trigo em Palotina
            </h2>

            <div className="mt-4 flex items-start gap-2.5 text-sm text-[#5E4B3E] sm:text-base">
              <MapPin className="mt-1 h-5 w-5 shrink-0 text-[#B4691E]" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#2C1E16]">
                  {STORE_CONFIG.address.street}, {STORE_CONFIG.address.number}
                </p>
                <p>
                  {STORE_CONFIG.address.neighborhood} · {STORE_CONFIG.address.city} –{' '}
                  {STORE_CONFIG.address.state} · CEP {STORE_CONFIG.address.zip}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <a
                href={DIRECTIONS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B4691E] px-4 text-xs font-bold text-white transition-colors hover:bg-[#935314] sm:text-sm"
              >
                <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Como chegar</span>
              </a>

              <a
                href={STORE_CONFIG.contact.phoneHref}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#D9CEBE] bg-[#FAF7F2] px-4 text-xs font-semibold text-[#2C1E16] transition-colors hover:bg-[#F2ECE1] sm:text-sm"
              >
                <Phone className="h-4 w-4 shrink-0 text-[#B4691E]" aria-hidden="true" />
                <span>Ligar ({STORE_CONFIG.contact.phoneDisplay})</span>
              </a>

              <a
                href={whatsappContactUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#1E7E45] bg-[#1E7E45] px-4 text-xs font-bold text-white transition-colors hover:bg-[#166235] sm:text-sm"
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Falar no WhatsApp</span>
              </a>
            </div>

            {/* Location Card */}
            <div className="mt-6 h-80 overflow-hidden rounded-xl border border-[#E5DDD0] bg-[#F2ECE1] sm:h-96">
              <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                <MapPin className="h-8 w-8 text-[#B4691E]" aria-hidden="true" />
                <p className="mt-3 text-base font-semibold text-[#2C1E16]">
                  {STORE_CONFIG.companyName}
                </p>
                <p className="mt-1 max-w-sm text-sm text-[#5E4B3E]">
                  {STORE_CONFIG.address.fullFormatted}
                </p>
                <a
                  href={DIRECTIONS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#B4691E] px-4 text-xs font-bold text-white transition-colors hover:bg-[#935314]"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ver no Google Maps</span>
                </a>
              </div>
            </div>
          </div>

          {/* Horário de funcionamento */}
          <div className="lg:col-span-5">
            <div className="h-full rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-[#B4691E]" aria-hidden="true" />
                  <h3 className="font-display text-xl font-bold text-[#2C1E16]">
                    Horário de funcionamento
                  </h3>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold ${
                    storeStatus.isOpen
                      ? 'border-[#B7DFC5] bg-[#EDF8F1] text-[#1E6B3A]'
                      : 'border-[#E6C7BA] bg-[#FDF1EC] text-[#8A3B12]'
                  }`}
                >
                  {storeStatus.statusLabel}
                </span>
              </div>

              <p className="mt-2 text-xs text-[#5E4B3E]">{storeStatus.detailText}</p>

              <dl className="mt-6 divide-y divide-[#E5DDD0] border-t border-[#E5DDD0]">
                {STORE_CONFIG.openingHours.map((day) => (
                  <div
                    key={day.dayIndex}
                    className="flex items-center justify-between gap-4 py-3 text-sm"
                  >
                    <dt className="font-medium text-[#2C1E16]">{day.label}</dt>
                    <dd className="text-right text-[#5E4B3E] tabular-nums">
                      {day.periods.length === 0
                        ? 'Fechado'
                        : day.periods.map((p) => `${p.open}–${p.close}`).join(' | ')}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-6 border-t border-[#E5DDD0] pt-5 text-sm text-[#5E4B3E]">
                <p>
                  <strong className="text-[#2C1E16]">Telefone fixo:</strong>{' '}
                  <a
                    href={STORE_CONFIG.contact.phoneHref}
                    className="hover:text-[#2C1E16] hover:underline tabular-nums"
                  >
                    {STORE_CONFIG.contact.phoneDisplay}
                  </a>
                </p>
                <p className="mt-1.5">
                  <strong className="text-[#2C1E16]">WhatsApp:</strong>{' '}
                  <a
                    href={whatsappContactUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#2C1E16] hover:underline tabular-nums"
                  >
                    {STORE_CONFIG.contact.whatsappDisplay}
                  </a>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
