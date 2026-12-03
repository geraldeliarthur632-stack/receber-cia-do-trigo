import {MenuSectionMeta, PaymentCategory, StoreConfig} from '../types/store';

export const BRAND_LOGO_PATH = '/assets/aistudio/image_a8171955.png';
export const STORE_COVER_PATH = '/assets/aiqfome/cover.png';

export const REAL_SHOWCASE_IMAGES = {
  paoFrances: '/assets/aiqfome/542f3f10e04a6db1.png',
  tortaCookies: '/assets/aiqfome/ab59a243ff2a42419f6b982e7f2c3b2f5ec37582.png',
  croissant: '/assets/aiqfome/6e5452553013cc737317116cb6482492e5ac9139.png',
  lancheCapa: '/assets/aiqfome/cover.png',
  salgadinhosEncomenda: '/assets/aiqfome/d929ee9b60e319652b932.png',
} as const;

export const PAYMENT_CATEGORIES: Array<{
  id: PaymentCategory;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'Pix',
    title: 'Pix',
    subtitle: 'Transferência instantânea na entrega ou no balcão',
  },
  {
    id: 'Cartão',
    title: 'Cartão',
    subtitle: 'Pagamento no cartão na entrega ou no balcão',
  },
  {
    id: 'Dinheiro',
    title: 'Dinheiro',
    subtitle: 'Pagamento em espécie, com opção de troco',
  },
];

export const STORE_CONFIG: StoreConfig = {
  companyName: 'Panificadora e Confeitaria Cia do Trigo',
  shortName: 'Cia do Trigo',
  tagline: 'Sabores preparados com carinho para deixar o seu dia ainda melhor.',
  aboutText:
    'A Cia do Trigo reúne panificação, confeitaria, cafés, lanches e produtos para o dia a dia em um só lugar, oferecendo opções para diferentes momentos, desde aquele café até uma refeição rápida ou uma sobremesa especial.',
  address: {
    street: 'Avenida Presidente Kennedy',
    number: '1480',
    neighborhood: 'Centro',
    city: 'Palotina',
    state: 'PR',
    zip: '85950-005',
    fullFormatted: 'Avenida Presidente Kennedy, 1480, Centro, Palotina – PR · CEP 85950-005',
  },
  contact: {
    phoneDisplay: '(44) 3649-1338',
    phoneHref: 'tel:+554436491338',
    whatsappDisplay: '(44) 99947-1912',
    whatsappNumberE164: '5544999471912',
  },
  delivery: {
    minOrderValue: 20.0,
    estimatedTimeText: '90–120 minutos',
    fee: null,
    feeNote: 'A confirmar conforme endereço',
    disclaimer:
      'Pedido mínimo informado no AiqFome: R$ 20,00. Tempo de entrega indicado: 90–120 minutos. Valores, taxa, área de entrega e tempo podem variar conforme endereço e operação da loja.',
  },
  rating: {
    score: '4,8/5,0',
    count: 12,
    source: 'AiqFome',
  },
  paymentMethods: ['Pix', 'Cartão', 'Dinheiro'],
  openingHours: [
    {
      dayIndex: 1,
      label: 'Segunda-feira',
      periods: [
        {open: '07:00', close: '11:30'},
        {open: '12:40', close: '18:00'},
      ],
    },
    {
      dayIndex: 2,
      label: 'Terça-feira',
      periods: [
        {open: '07:00', close: '11:30'},
        {open: '12:40', close: '18:00'},
      ],
    },
    {
      dayIndex: 3,
      label: 'Quarta-feira',
      periods: [
        {open: '07:00', close: '11:30'},
        {open: '12:40', close: '18:00'},
      ],
    },
    {
      dayIndex: 4,
      label: 'Quinta-feira',
      periods: [
        {open: '07:00', close: '11:30'},
        {open: '12:40', close: '18:00'},
      ],
    },
    {
      dayIndex: 5,
      label: 'Sexta-feira',
      periods: [
        {open: '07:00', close: '11:30'},
        {open: '12:40', close: '18:00'},
      ],
    },
    {
      dayIndex: 6,
      label: 'Sábado',
      periods: [
        {open: '07:00', close: '11:30'},
        {open: '12:40', close: '18:00'},
      ],
    },
    {
      dayIndex: 0,
      label: 'Domingo',
      periods: [],
    },
  ],
  menuFooterNote: 'Preços e disponibilidade sujeitos a alteração. Consulte a loja para confirmar.',
};

export const MENU_SECTIONS: MenuSectionMeta[] = [
  {id: 'combos', title: 'Combos'},
  {id: 'lanches-chapa', title: 'Lanches Cia do Trigo na Chapa'},
  {id: 'cachorro-quente-prensado', title: 'Cachorro-quente Prensado'},
  {id: 'lanches-quentes', title: 'Lanches Quentes'},
  {id: 'salgados-fritos', title: 'Salgados Fritos'},
  {id: 'salgados-assados', title: 'Salgados Assados'},
  {id: 'sanduiches', title: 'Sanduíches'},
  {id: 'paes', title: 'Pães Cia do Trigo'},
  {id: 'doces-delicias', title: 'Doces e Delícias'},
  {id: 'cafes', title: 'Cafés'},
  {id: 'sucos', title: 'Sucos'},
  {id: 'refrigerantes-agua', title: 'Refrigerantes e Água'},
  {id: 'bebidas', title: 'Outras Bebidas'},
  {id: 'frios-fatiados', title: 'Frios Fatiados'},
  {id: 'mercearia', title: 'Mercearia'},
  {id: 'porcoes', title: 'Porções'},
];
