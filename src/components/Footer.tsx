import {MessageCircle, Phone} from 'lucide-react';
import {BRAND_LOGO_PATH, STORE_CONFIG} from '../data/storeConfig';
import {buildWhatsAppUrl} from '../services/catalogService';

export function Footer() {
  const whatsappUrl = buildWhatsAppUrl(
    STORE_CONFIG.contact.whatsappNumberE164,
    'Olá, Cia do Trigo!'
  );

  return (
    <footer className="bg-[#2C1E16] pb-24 text-[#F2ECE1] md:pb-12">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Brand & Address */}
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <img
                src={BRAND_LOGO_PATH}
                alt="Logotipo Panificadora e Confeitaria Cia do Trigo"
                className="h-12 w-12 shrink-0 rounded-full bg-white object-contain p-0.5"
              />
              <span className="font-display text-lg font-bold text-white">
                {STORE_CONFIG.companyName}
              </span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#D8CCC0]">
              Av. Presidente Kennedy, 1480
              <br />
              Centro – Palotina/PR · CEP 85950-005
            </p>

            <div className="mt-4 space-y-1 text-sm text-[#D8CCC0] tabular-nums">
              <p>Telefone: {STORE_CONFIG.contact.phoneDisplay}</p>
              <p>WhatsApp: {STORE_CONFIG.contact.whatsappDisplay}</p>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="md:col-span-3">
            <p className="text-xs font-semibold tracking-wider text-[#D9A166] uppercase">
              Navegação
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a href="#inicio" className="text-[#F2ECE1] hover:text-white hover:underline">
                  Início
                </a>
              </li>
              <li>
                <a href="#cardapio" className="text-[#F2ECE1] hover:text-white hover:underline">
                  Cardápio
                </a>
              </li>
              <li>
                <a href="#encomendas" className="text-[#F2ECE1] hover:text-white hover:underline">
                  Encomendas
                </a>
              </li>
              <li>
                <a href="#sobre" className="text-[#F2ECE1] hover:text-white hover:underline">
                  Sobre
                </a>
              </li>
              <li>
                <a href="#contato" className="text-[#F2ECE1] hover:text-white hover:underline">
                  Contato
                </a>
              </li>
            </ul>
          </div>

          {/* Contact Buttons */}
          <div className="md:col-span-4">
            <p className="text-xs font-semibold tracking-wider text-[#D9A166] uppercase">
              Atendimento direto
            </p>
            <div className="mt-3 flex flex-col gap-2.5 sm:flex-row md:flex-col">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#1E7E45] px-4 text-sm font-bold text-white transition-colors hover:bg-[#166235]"
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>WhatsApp {STORE_CONFIG.contact.whatsappDisplay}</span>
              </a>

              <a
                href={STORE_CONFIG.contact.phoneHref}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#5E4B3E] bg-[#3A281E] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#4B3427]"
              >
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Telefone {STORE_CONFIG.contact.phoneDisplay}</span>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-[#433024] pt-6 text-xs text-[#B9A99A]">
          <p>© {new Date().getFullYear()} {STORE_CONFIG.companyName}. Palotina – PR.</p>
        </div>
      </div>
    </footer>
  );
}
