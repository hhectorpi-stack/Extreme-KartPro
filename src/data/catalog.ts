import type {
  AddonItem,
  AutomatedAlertRule,
  BirthdayPromoConfig,
  PaymentMethod,
  RewardItem,
  ServiceItem,
  StoreProduct,
  VehicleType,
  WashStage,
} from '../types';

export const VEHICLE_TYPES: VehicleType[] = [
  { id: 'sedan', label: 'Sedán', multiplier: 1.0, icon: 'Car', example: 'Corolla, Civic, Onix' },
  { id: 'suv', label: 'SUV / 4x4', multiplier: 1.25, icon: 'CarFront', example: 'Fortuner, Rav4, Compass' },
  { id: 'pickup', label: 'Pick-up', multiplier: 1.35, icon: 'Truck', example: 'Hilux, S10, Ranger' },
  { id: 'moto', label: 'Moto', multiplier: 0.65, icon: 'Bike', example: 'Scooter, Touring, Enduro' },
  { id: 'kart', label: 'Kart / Sport', multiplier: 0.9, icon: 'Gauge', example: 'Kart, Coupé, Deportivo' },
];

export function vehicleMultiplier(id: VehicleType['id']): number {
  return VEHICLE_TYPES.find((v) => v.id === id)?.multiplier ?? 1;
}

export function vehicleLabel(id?: VehicleType['id']): string {
  return VEHICLE_TYPES.find((v) => v.id === id)?.label || 'No definido';
}

export const SERVICE_CATEGORIES = [
  { id: 'todos', label: 'Todos' },
  { id: 'basico', label: 'Básicos' },
  { id: 'premium', label: 'Premium' },
  { id: 'detallado', label: 'Detallado' },
  { id: 'especial', label: 'Especiales' },
] as const;

/**
 * Menú base (modo limpio). Precios internos en R$ para Sedán;
 * listo para reemplazar cuando el dueño indique su menú oficial.
 */
export const SERVICES_CATALOG: ServiceItem[] = [
  {
    id: 'lavado-express',
    name: 'Lavado Express',
    category: 'basico',
    priceBrl: 35,
    durationMin: 25,
    description: 'Limpieza exterior rápida con espuma activa pH neutro y secado con microfibra.',
    includes: ['Prelavado a presión', 'Espuma activa Snow Foam', 'Limpieza de rines y llantas', 'Secado sin rayones', 'Brillo de cauchos'],
  },
  {
    id: 'lavado-completo',
    name: 'Lavado Completo Pro',
    category: 'basico',
    priceBrl: 55,
    durationMin: 45,
    popular: true,
    badge: 'Más pedido',
    description: 'El favorito de Extreme Kart Pro: exterior brillante e interior aspirado e higienizado.',
    includes: ['Todo el Lavado Express', 'Aspirado profundo interior y maletero', 'Limpieza de tablero y puertas', 'Vidrios por dentro y fuera', 'Aromatizante de cabina'],
  },
  {
    id: 'lavado-premium-cera',
    name: 'Extreme Wax Premium',
    category: 'premium',
    priceBrl: 90,
    durationMin: 70,
    popular: true,
    badge: 'Brillo espejo',
    description: 'Protección UV con cera líquida de carnauba, sellador hidrofóbico y detalle de interiores.',
    includes: ['Lavado Completo Pro', 'Encerado carnauba de alto brillo', 'Repelente de agua en parabrisas', 'Hidratación de plásticos exteriores', 'Descontaminado de rines'],
  },
  {
    id: 'lavado-chasis-motor',
    name: 'Motor + Chasis Blindado',
    category: 'especial',
    priceBrl: 110,
    durationMin: 80,
    badge: 'Protección',
    description: 'Desengrase técnico seguro de motor y lavado inferior de chasis ideal para rutas y lluvia.',
    includes: ['Desengrase controlado de motor', 'Protección de componentes eléctricos', 'Lavado a presión de chasis y guardafangos', 'Acondicionado satinado de motor', 'Secado con aire a presión'],
  },
  {
    id: 'detallado-interior',
    name: 'Detallado Interior Total',
    category: 'detallado',
    priceBrl: 170,
    durationMin: 150,
    badge: 'Pro Detailing',
    description: 'Higienización profunda de tapicería, alfombras, techo, cueros y eliminación de olores.',
    includes: ['Lavado a vapor de tapicería', 'Limpieza de techo y alfombras', 'Limpieza e hidratación de cuero', 'Desinfección con ozono', 'Aromatización premium duradera'],
  },
  {
    id: 'lavado-moto-kart',
    name: 'Moto / Kart Detail',
    category: 'especial',
    priceBrl: 42.5,
    durationMin: 40,
    description: 'Atención de precisión para motos, scooters y karts con productos seguros para cadenas y frenos.',
    includes: ['Limpieza de carenado y chasis', 'Desengrase suave de cadena', 'Cera rápida protectora', 'Secado por aire en zonas críticas'],
  },
];

export const ADDONS_CATALOG: AddonItem[] = [
  {
    id: 'addon-ozono',
    name: 'Desinfección con Ozono',
    priceBrl: 30,
    durationMin: 15,
    description: 'Elimina bacterias, humo y malos olores del A/C.',
  },
  {
    id: 'addon-faros',
    name: 'Pulido de Faros (par)',
    priceBrl: 45,
    durationMin: 25,
    description: 'Recupera transparencia y visibilidad nocturna.',
  },
  {
    id: 'addon-cera',
    name: 'Cera Express Carnauba',
    priceBrl: 25,
    durationMin: 15,
    description: 'Capa extra hidrofóbica y efecto espejo.',
  },
  {
    id: 'addon-cuero',
    name: 'Hidratación de Cuero',
    priceBrl: 35,
    durationMin: 20,
    description: 'Nutre y protege asientos contra grietas y sol.',
  },
];

export function addonsTotal(addonIds: string[]): { brl: number; minutes: number } {
  return addonIds.reduce(
    (acc, id) => {
      const found = ADDONS_CATALOG.find((a) => a.id === id);
      return found ? { brl: acc.brl + found.priceBrl, minutes: acc.minutes + found.durationMin } : acc;
    },
    { brl: 0, minutes: 0 }
  );
}

export const TIME_SLOTS = [
  '08:00',
  '08:45',
  '09:30',
  '10:15',
  '11:00',
  '11:45',
  '13:30',
  '14:15',
  '15:00',
  '15:45',
  '16:30',
  '17:15',
];

export const PAYMENT_METHODS: Array<{ id: PaymentMethod; label: string; currency: 'BRL' | 'USD' | 'VES'; hint: string }> = [
  { id: 'pix_brl', label: 'PIX (Reais)', currency: 'BRL', hint: 'Instantáneo sin comisión' },
  { id: 'efectivo_brl', label: 'Efectivo R$', currency: 'BRL', hint: 'Pago en caja al retirar' },
  { id: 'usd_efectivo', label: 'Efectivo USD', currency: 'USD', hint: 'Billetes en buen estado' },
  { id: 'usd_zelle', label: 'Zelle / USDT', currency: 'USD', hint: 'Confirmación rápida' },
  { id: 'ves_pagomovil', label: 'Pago Móvil Bs.', currency: 'VES', hint: 'Confirmación en caja' },
  { id: 'ves_punto', label: 'Punto de Venta Bs.', currency: 'VES', hint: 'Débito / Crédito local' },
];

export function paymentLabel(id: PaymentMethod): string {
  return PAYMENT_METHODS.find((p) => p.id === id)?.label || id;
}

export const REWARDS_CATALOG: RewardItem[] = [
  {
    id: 'rw-aromatizante',
    title: 'Aromatizante Extreme Pro',
    subtitle: 'Fragancia premium de cabina. Retíralo en caja.',
    pointsCost: 80,
    category: 'producto',
    grant: 'pickup',
    tag: 'Popular',
  },
  {
    id: 'rw-cera',
    title: 'Encerado Carnauba Gratis',
    subtitle: 'Cupón personal de R$ 25 para tu próxima reserva.',
    pointsCost: 140,
    category: 'descuento',
    grant: 'coupon',
    couponValueBrl: 25,
    tag: 'Brillo extra',
  },
  {
    id: 'rw-llavero',
    title: 'Lanyard / Llavero Oficial',
    subtitle: 'Cinta tejida Extreme Kart Pro con mosquetón metálico',
    pointsCost: 220,
    category: 'merch',
    grant: 'pickup',
    image: '/images/keychain.jpeg',
    tag: 'Edición oficial',
  },
  {
    id: 'rw-vaso',
    title: 'Vaso Térmico Edición Black',
    subtitle: 'Vaso negro mate con logo oficial Extreme Kart Pro',
    pointsCost: 300,
    category: 'merch',
    grant: 'pickup',
    image: '/images/brand-mockup.jpeg',
    tag: 'Exclusivo',
  },
  {
    id: 'rw-lavado-completo',
    title: 'Lavado Gratis',
    subtitle: 'Suma 1 lavado gratis a tu tarjeta (servicios Básicos).',
    pointsCost: 420,
    category: 'lavado',
    grant: 'freeWash',
    tag: 'Premio mayor',
  },
];

export const STORE_CATEGORIES = [
  { id: 'todos', label: 'Todo' },
  { id: 'merch', label: 'Merch Oficial' },
  { id: 'cuidado', label: 'Cuidado Auto' },
  { id: 'accesorios', label: 'Accesorios' },
  { id: 'bebidas', label: 'Bebidas' },
] as const;

/** Productos base de la tienda. En modo limpio arrancan con stock 0 hasta que el gerente cargue inventario. */
export const BASE_STORE_PRODUCTS: StoreProduct[] = [
  {
    id: 'st-vaso-black',
    name: 'Vaso Térmico Extreme Kart',
    category: 'merch',
    priceBrl: 55,
    stock: 14,
    description: 'Negro mate con logo oficial Extreme Kart Pro. Mantiene tu bebida fría por horas.',
    image: '/images/brand-mockup.jpeg',
    badge: 'Oficial',
    active: true,
  },
  {
    id: 'st-lanyard',
    name: 'Lanyard / Llavero Pro',
    category: 'merch',
    priceBrl: 28,
    stock: 22,
    description: 'Cinta negra tejida con detalles racing rojos y broche metálico resistente.',
    image: '/images/keychain.jpeg',
    badge: 'Más vendido',
    active: true,
  },
  {
    id: 'st-aroma-black',
    name: 'Aromatizante Black Ice',
    category: 'accesorios',
    priceBrl: 18,
    stock: 30,
    description: 'Fragancia automotriz duradera con esencia fresca hasta por 30 días.',
    active: true,
  },
  {
    id: 'st-microfibra',
    name: 'Paño Microfibra 40×40',
    category: 'cuidado',
    priceBrl: 22,
    stock: 18,
    description: 'Tejido suave de alta densidad sin costuras para secado sin rayones.',
    active: true,
  },
  {
    id: 'st-cera-spray',
    name: 'Cera Rápida Spray 500ml',
    category: 'cuidado',
    priceBrl: 45,
    stock: 9,
    description: 'Brillo espejo e hidrofobicidad instantánea entre lavados.',
    badge: 'Pro',
    active: true,
  },
  {
    id: 'st-silicone-caucho',
    name: 'Brillo Gel para Cauchos',
    category: 'cuidado',
    priceBrl: 32,
    stock: 12,
    description: 'Acabado negro satinado no grasoso que protege contra grietas UV.',
    active: true,
  },
  {
    id: 'st-cafe-frio',
    name: 'Café Helado / Frappé',
    category: 'bebidas',
    priceBrl: 14,
    stock: 20,
    description: 'Ideal mientras esperas tu vehículo en el área de recepción.',
    active: true,
  },
  {
    id: 'st-agua-gas',
    name: 'Agua Mineral / Energética',
    category: 'bebidas',
    priceBrl: 10,
    stock: 35,
    description: 'Bebida fría disponible al instante en barra.',
    active: true,
  },
];

export const INITIAL_BIRTHDAY_PROMO: BirthdayPromoConfig = {
  enabled: true,
  discountPercent: 15,
  messageTemplate:
    '¡Feliz Cumpleaños, {nombre}! De parte de Extreme Kart Pro (de la mano de Dios), disfruta {descuento}% de descuento en tu servicio de hoy.',
};

export const DEFAULT_ALERT_RULES: AutomatedAlertRule[] = [
  {
    id: 'ar-1',
    title: 'Recordatorio 1 hora antes del turno',
    description: 'Avisa a los clientes con reserva de hoy cuando falta 1 hora o menos.',
    trigger: 'turno_1h',
    enabled: false,
  },
  {
    id: 'ar-2',
    title: 'Cobranza automática de morosos',
    description: 'Una vez al día notifica el saldo pendiente a cada cliente moroso.',
    trigger: 'morosos',
    enabled: false,
  },
  {
    id: 'ar-3',
    title: 'Reactivar clientes inactivos (+20 días)',
    description: 'Una vez al día invita a volver a quien no viene hace 20 días o más.',
    trigger: 'inactivos_20d',
    enabled: false,
  },
];

export const STAGE_ORDER: WashStage[] = ['en_espera', 'en_lavado', 'secado_detalles', 'listo', 'entregado'];

export const STAGE_LABELS: Record<WashStage, { label: string; short: string; desc: string }> = {
  en_espera: {
    label: 'En espera',
    short: 'Espera',
    desc: 'En cola de espera. Próximo turno para entrar a bahía.',
  },
  en_lavado: {
    label: 'En lavado',
    short: 'Lavado',
    desc: 'Espuma activa Snow Foam, limpieza de rines e interior.',
  },
  secado_detalles: {
    label: 'Secado y detalles',
    short: 'Detalles',
    desc: 'Microfibra, cera, vidrios y aromatizante final.',
  },
  listo: {
    label: '¡Listo para retirar!',
    short: 'Listo',
    desc: 'Tu vehículo quedó impecable. Pasa por caja.',
  },
  entregado: {
    label: 'Entregado',
    short: 'Finalizado',
    desc: '¡Gracias por tu preferencia!',
  },
};

export const QUICK_CHAT_QUESTIONS = [
  '¿Cuánto tiempo falta para mi carro?',
  '¿Cómo va la cola de espera?',
  '¿Aceptan PIX y Pago Móvil?',
  '¿Cuál es el horario de hoy?',
];
