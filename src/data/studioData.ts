import type { ImageSourcePropType } from 'react-native';

export type ServiceCategory = 'rental' | 'podcast';

export type SpacePhotoTag = 'all' | 'ciclorama' | 'estudio' | 'podcast' | 'lounge';

export interface StudioPhoto {
  id: string;
  title: string;
  area: string;
  tag: SpacePhotoTag;
  description: string;
  source: ImageSourcePropType;
  aspectRatio: number;
}

export interface StudioPlan {
  id: string;
  category: ServiceCategory;
  name: string;
  tagline: string;
  priceRD: number;
  originalPriceRD?: number;
  billingUnit: 'hour' | 'month';
  minHours: number;
  maxHours: number;
  weeklySessions?: number;
  includes: string[];
  badge?: string;
  accentColor: string;
  accentSoft: string;
  accentText: string;
  requiresCyclorama?: boolean;
}

export interface StudioAddon {
  id: string;
  name: string;
  priceRD: number;
  originalPriceRD?: number;
  chargeType: 'hourly' | 'flat';
  note?: string;
  category: 'lighting' | 'cyclorama';
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const STUDIO_INFO = {
  brandName: 'Quarto Studio',
  wordmark: 'quarto®',
  submark: '_studio',
  services: [
    'Renta de estudio',
    'Producción de podcast',
    'Producción audiovisual',
  ],
  address: 'Av. John F. Kennedy, Plaza Metropolitana, local 226A',
  city: 'Santo Domingo, República Dominicana',
  whatsappDisplay: '+1 (809) 660-9774',
  whatsappDigits: '18096609774',
  email: 'elquartostudio@gmail.com',
  instagramHandle: '@elquartostudio',
  instagramUrl: 'https://www.instagram.com/elquartostudio/',
  mapsQuery: 'Plaza Metropolitana Av. John F Kennedy Santo Domingo',
  scheduleText: {
    weekdays: 'Lunes a Viernes: 8:30 am – 8:00 pm',
    saturday: 'Sábados: 9:00 am – 5:00 pm',
    sunday: 'Domingos: Cerrado',
  },
  // Horarios en minutos desde medianoche para el motor del calendario
  hoursByDay: {
    weekday: { openMinute: 8 * 60 + 30, closeMinute: 20 * 60 }, // 8:30 - 20:00
    saturday: { openMinute: 9 * 60, closeMinute: 17 * 60 }, // 9:00 - 17:00
  },
} as const;

export const STUDIO_PHOTOS: StudioPhoto[] = [
  {
    id: 'ciclorama',
    title: 'Ciclorama Blanco Infinito',
    area: 'Ciclorama',
    tag: 'ciclorama',
    description:
      'Ciclorama curvo blanco de pared a piso listo para campañas comerciales, moda, producto y producciones cinematográficas.',
    source: require('../../assets/images/studio/espacio-completo-2.jpg'),
    aspectRatio: 16 / 9,
  },
  {
    id: 'set-principal',
    title: 'Estudio Principal y Portafondos',
    area: 'Set Principal',
    tag: 'estudio',
    description:
      'Espacio amplio con sistema de fondos de papel, techo negro para control de luz, espejo de cuerpo completo y mesa de trabajo.',
    source: require('../../assets/images/studio/espacio-completo-1.jpg'),
    aspectRatio: 16 / 9,
  },
  {
    id: 'podcast',
    title: 'Espacio de Podcast',
    area: 'Podcast',
    tag: 'podcast',
    description:
      'Set acústico con tratamiento de sonido, mesa de conversación y capacidad hasta 4 micrófonos y 3 cámaras.',
    source: require('../../assets/images/studio/podcast.jpg'),
    aspectRatio: 16 / 9,
  },
  {
    id: 'lounge',
    title: 'Área Lounge y Recepción',
    area: 'Lounge',
    tag: 'lounge',
    description:
      'Pasillo iluminado con luz natural y sofá de espera para que tus clientes, talentos e invitados se sientan cómodos antes y durante la sesión.',
    source: require('../../assets/images/studio/pasillo.jpg'),
    aspectRatio: 3 / 2,
  },
  {
    id: 'entrada',
    title: 'Entrada del Estudio',
    area: 'Acceso',
    tag: 'lounge',
    description:
      'Acceso cómodo y privado al estudio, con facilidad para entrar y cargar tu equipo de producción.',
    source: require('../../assets/images/studio/entrada.jpg'),
    aspectRatio: 9 / 16,
  },
];

export interface InstagramPreviewPost {
  id: string;
  tag: string;
  caption: string;
  source: ImageSourcePropType;
  url: string;
}

export const INSTAGRAM_PREVIEW_POSTS: InstagramPreviewPost[] = [
  {
    id: 'ig-ciclorama',
    tag: 'CICLORAMA',
    caption: 'Rodajes comerciales y moda sobre ciclorama blanco infinito.',
    source: require('../../assets/images/studio/espacio-completo-2.jpg'),
    url: 'https://www.instagram.com/elquartostudio/',
  },
  {
    id: 'ig-podcast',
    tag: 'PODCAST',
    caption: 'Espacio acústico multicámara listo para tu próximo episodio.',
    source: require('../../assets/images/studio/podcast.jpg'),
    url: 'https://www.instagram.com/elquartostudio/',
  },
  {
    id: 'ig-set',
    tag: 'ESTUDIO',
    caption: 'Iluminación controlada, fondos de papel y asistencia en set.',
    source: require('../../assets/images/studio/espacio-completo-1.jpg'),
    url: 'https://www.instagram.com/elquartostudio/',
  },
  {
    id: 'ig-lounge',
    tag: 'DETRÁS DE CÁMARAS',
    caption: 'Espacio cómodo para recibir clientes, talentos e invitados.',
    source: require('../../assets/images/studio/pasillo.jpg'),
    url: 'https://www.instagram.com/elquartostudio/',
  },
];

export const RENTAL_PLANS: StudioPlan[] = [
  {
    id: 'lo-esencial',
    category: 'rental',
    name: 'Lo Esencial',
    tagline: 'Ideal si solo necesitas el espacio o traes tus equipos',
    priceRD: 1000,
    billingUnit: 'hour',
    minHours: 1,
    maxHours: 8,
    includes: [
      'Fondo de papel',
      '2x paneles LED',
      'Stands, C-stands, modificadores básicos, extensiones y pinzas',
      'Asistente de estudio (montaje básico)',
    ],
    accentColor: '#45b6a4',
    accentSoft: '#E9F7F4',
    accentText: '#267D6F',
  },
  {
    id: 'el-fotografo',
    category: 'rental',
    name: 'El Fotógrafo',
    tagline: 'Recomendado para sesiones de foto con flash',
    priceRD: 1200,
    billingUnit: 'hour',
    minHours: 1,
    maxHours: 8,
    includes: [
      'Fondo de papel',
      '2 flashes de estudio',
      'Stands, C-stands, modificadores básicos, extensiones y pinzas',
      'Asistente de estudio (montaje básico)',
    ],
    accentColor: '#45b6a4',
    accentSoft: '#E9F7F4',
    accentText: '#267D6F',
  },
  {
    id: 'creador-contenido',
    category: 'rental',
    name: 'Creador de Contenido',
    tagline: 'Ideal para reels, contenido digital y entrevistas simples',
    priceRD: 1500,
    billingUnit: 'hour',
    minHours: 1,
    maxHours: 8,
    includes: [
      'Fondo de papel',
      'Luces continuas (100W / 300W)',
      'Stands, C-stands, modificadores básicos, extensiones y pinzas',
      'Asistente de estudio (montaje básico)',
    ],
    badge: 'Popular',
    accentColor: '#45b6a4',
    accentSoft: '#E9F7F4',
    accentText: '#267D6F',
  },
  {
    id: 'el-filmmaker',
    category: 'rental',
    name: 'El Filmmaker',
    tagline: 'Ideal para videos pro y look cinematográfico',
    priceRD: 1850,
    billingUnit: 'hour',
    minHours: 1,
    maxHours: 8,
    includes: [
      'Fondo de papel',
      'Luces continuas (300W / 500W / 2x tubos)',
      'Stands, C-stands, modificadores básicos, extensiones y pinzas',
      'Asistente de estudio (montaje básico)',
    ],
    accentColor: '#161455',
    accentSoft: '#EEF0FA',
    accentText: '#161455',
  },
  {
    id: 'ciclorama-basico',
    category: 'rental',
    name: 'Ciclorama Básico',
    tagline: 'Ideal si solo necesitas el ciclorama o traes tus equipos',
    priceRD: 1500,
    billingUnit: 'hour',
    minHours: 2,
    maxHours: 8,
    includes: [
      'Acceso exclusivo al ciclorama blanco',
      'Stands, C-stands, modificadores básicos, extensiones y pinzas',
      'Asistente de estudio (montaje básico)',
    ],
    badge: 'Mín. 2 horas',
    accentColor: '#fec959',
    accentSoft: '#FFF7E3',
    accentText: '#996A08',
    requiresCyclorama: true,
  },
  {
    id: 'ciclorama-pro',
    category: 'rental',
    name: 'Ciclorama Pro',
    tagline: 'Nuestro plan más pro para campañas y producciones top',
    priceRD: 2500,
    billingUnit: 'hour',
    minHours: 2,
    maxHours: 8,
    includes: [
      'Acceso exclusivo al ciclorama blanco',
      '4x luces continuas incluidas',
      'Stands, C-stands, modificadores básicos, extensiones y pinzas',
      'Asistente de estudio (montaje básico)',
    ],
    badge: 'Más Pro · Mín. 2 h',
    accentColor: '#fec959',
    accentSoft: '#FFF7E3',
    accentText: '#996A08',
    requiresCyclorama: true,
  },
];

export const PODCAST_PLANS: StudioPlan[] = [
  {
    id: 'podcast-audio',
    category: 'podcast',
    name: 'Plan Audio',
    tagline: 'Grabación profesional solo audio en espacio tratado',
    priceRD: 1200,
    billingUnit: 'hour',
    minHours: 1,
    maxHours: 6,
    includes: [
      'Micrófonos x4',
      'Asistencia técnica durante la grabación',
      'Limpieza de audio incluida',
    ],
    accentColor: '#ee95fb',
    accentSoft: '#FDF0FF',
    accentText: '#9A38A8',
  },
  {
    id: 'podcast-audio-video',
    category: 'podcast',
    name: 'Plan Audio y Video',
    tagline: 'Podcast con 1 cámara fija y edición básica',
    priceRD: 2000,
    billingUnit: 'hour',
    minHours: 1,
    maxHours: 6,
    includes: [
      'Micrófonos x4',
      'Cámara x1',
      'Asistencia técnica y limpieza de audio',
      'Edición básica incluida',
    ],
    accentColor: '#ee95fb',
    accentSoft: '#FDF0FF',
    accentText: '#9A38A8',
  },
  {
    id: 'podcast-pro',
    category: 'podcast',
    name: 'Plan Audio y Video PRO',
    tagline: 'Producción multicámara con 3 ángulos profesionales',
    priceRD: 3000,
    billingUnit: 'hour',
    minHours: 1,
    maxHours: 6,
    includes: [
      'Micrófonos x4',
      'Cámaras x3 (multicámara)',
      'Asistencia técnica y limpieza de audio',
      'Edición básica incluida',
    ],
    badge: 'Recomendado',
    accentColor: '#ee95fb',
    accentSoft: '#FDF0FF',
    accentText: '#9A38A8',
  },
  {
    id: 'podcaster-mensual',
    category: 'podcast',
    name: 'Plan Podcaster',
    tagline: 'Membresía mensual con 1 hora semanal (4 horas en total)',
    priceRD: 10800,
    billingUnit: 'month',
    minHours: 1,
    maxHours: 1,
    weeklySessions: 4,
    includes: [
      'Todo el Plan Audio y Video PRO (3 cámaras + 4 mics)',
      'Grabación de 1 hora semanal (4 sesiones al mes)',
      'Asistencia técnica, limpieza de audio y edición básica',
      'Ahorra RD$1,200 frente a la tarifa por hora',
    ],
    badge: 'Mensual · 4 sesiones',
    accentColor: '#161455',
    accentSoft: '#EEF0FA',
    accentText: '#161455',
  },
  {
    id: 'podcaster-pro-mensual',
    category: 'podcast',
    name: 'Plan Podcaster PRO',
    tagline: 'Membresía mensual completa + 3 reels listos para redes',
    priceRD: 13200,
    billingUnit: 'month',
    minHours: 1,
    maxHours: 1,
    weeklySessions: 4,
    includes: [
      'Todo el Plan Audio y Video PRO (3 cámaras + 4 mics)',
      'Grabación de 1 hora semanal (4 sesiones al mes)',
      '3 Reels editados para Instagram / TikTok / Shorts',
      'Asistencia técnica, limpieza de audio y edición básica',
    ],
    badge: 'Mensual + 3 Reels',
    accentColor: '#161455',
    accentSoft: '#EEF0FA',
    accentText: '#161455',
  },
];

export const ALL_PLANS: StudioPlan[] = [...RENTAL_PLANS, ...PODCAST_PLANS];

export const STUDIO_ADDONS: StudioAddon[] = [
  {
    id: 'amaran-100x',
    name: 'Amaran 100X',
    priceRD: 250,
    chargeType: 'hourly',
    category: 'lighting',
  },
  {
    id: 'gvm-800d-rgb',
    name: 'GVM 800D RGB',
    priceRD: 100,
    chargeType: 'hourly',
    category: 'lighting',
  },
  {
    id: 'amaran-f21x',
    name: 'Amaran F21x',
    priceRD: 250,
    chargeType: 'hourly',
    category: 'lighting',
  },
  {
    id: 'neewer-tl120c',
    name: 'Neewer TL120C (tubo)',
    priceRD: 150,
    chargeType: 'hourly',
    note: 'Precio por unidad / hora',
    category: 'lighting',
  },
  {
    id: 'nanlite-pavotube-30c',
    name: 'Nanlite Pavotube 30C (tubo)',
    priceRD: 150,
    chargeType: 'hourly',
    note: 'Precio por unidad / hora',
    category: 'lighting',
  },
  {
    id: 'nanlite-fc-500b',
    name: 'Nanlite FC-500B',
    priceRD: 450,
    chargeType: 'hourly',
    category: 'lighting',
  },
  {
    id: 'amaran-300c',
    name: 'Amaran 300c',
    priceRD: 450,
    chargeType: 'hourly',
    category: 'lighting',
  },
  {
    id: 'cyc-fresh-white',
    name: 'Pintura cyc "fresh white"',
    priceRD: 1500,
    chargeType: 'flat',
    note: 'Solicitar en pre-reserva · cargo único',
    category: 'cyclorama',
  },
];

export const INCLUDED_IN_ALL_RENTALS: string[] = [
  'Stands y C-stands',
  'Modificadores básicos de luz',
  'Extensiones eléctricas y pinzas',
  'Asistente de estudio (montaje básico y ajustes operativos)',
];

export const STUDIO_POLICIES: { title: string; detail: string }[] = [
  {
    title: 'Anticipación para reservar',
    detail:
      'Las sesiones se reservan con al menos 24 horas de anticipación, según disponibilidad en el calendario.',
  },
  {
    title: 'Depósito para confirmar',
    detail:
      'La reserva se confirma únicamente con un depósito no reembolsable, el cual se aplica al total del servicio. Los precios mostrados no incluyen impuestos.',
  },
  {
    title: 'Cambios de fecha',
    detail:
      'Pueden solicitarse con al menos 24 horas de anticipación y están sujetos a disponibilidad en calendario.',
  },
  {
    title: 'Puntualidad y tiempo reservado',
    detail: 'Tu hora contratada empieza a correr desde la hora pautada.',
  },
  {
    title: 'Asistente de estudio incluido',
    detail:
      'Brinda apoyo con montaje básico y ajustes operativos. No incluye dirección de iluminación, decisiones creativas ni asesoría técnica/artística sobre el set.',
  },
  {
    title: 'Elección de equipo',
    detail:
      'Cuando un plan indica opciones con "/", el equipo se asigna según disponibilidad y lo que mejor se ajuste a tu sesión.',
  },
  {
    title: 'Cuidado del ciclorama',
    detail:
      'No arrastres stands o equipo, evita cinta directa, utiliza calzado limpio o cubre zapatos y no pises la curva. Marcas o daños pueden generar un cargo de RD$1,000–3,000 según limpieza o repintado.',
  },
  {
    title: 'Pintura "fresh white" y props pesados',
    detail:
      'Si necesitas el ciclorama recién pintado en blanco, solicítalo al reservar (+RD$1,500). Si entrarás muebles o props pesados, avísanos previamente en las notas de tu reserva.',
  },
];

export const STUDIO_FAQS: FaqItem[] = [
  {
    question: '¿Con cuánta anticipación debo reservar?',
    answer:
      'Las sesiones se reservan con al menos 24 horas de anticipación. El calendario solo muestra los horarios que cumplen ese margen.',
  },
  {
    question: '¿Cómo se confirma mi reserva?',
    answer:
      'Al enviar tu solicitud bloqueamos temporalmente tu bloque en el calendario y recibimos tus datos al instante por correo. La reserva queda confirmada una vez realizado el depósito no reembolsable (aplicado al total del servicio) coordinado por WhatsApp.',
  },
  {
    question: '¿Los precios incluyen impuestos?',
    answer:
      'No, todas las tarifas mostradas en los planes de renta, podcast y adicionales son antes de impuestos. Puedes solicitar factura con comprobante fiscal',
  },
  {
    question: '¿Qué equipo viene incluido sin costo extra en la renta de estudio?',
    answer:
      'Todos los planes de renta incluyen stands, C-stands, modificadores básicos, extensiones, pinzas y un asistente de estudio para montaje básico y ajustes operativos.',
  },
  {
    question: '¿Puedo cambiar la fecha de mi sesión?',
    answer:
      'Sí, puedes solicitar un cambio de fecha con al menos 24 horas de anticipación, sujeto a disponibilidad en el calendario.',
  },
  {
    question: '¿Cómo funcionan los planes mensuales de Podcast?',
    answer:
      'Plan Podcaster (RD$10,800/mes) y Plan Podcaster PRO (RD$13,200/mes) incluyen 4 sesiones de 1 hora (1 hora semanal) con nuestro set Audio y Video PRO de 3 cámaras y 4 micrófonos. Al reservar en el calendario apartas automáticamente tus 4 bloques semanales.',
  },
];
