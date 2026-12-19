import {
  ADDONS_CATALOG,
  BASE_STORE_PRODUCTS,
  DEFAULT_ALERT_RULES,
  INITIAL_BIRTHDAY_PROMO,
  SERVICES_CATALOG,
  TIME_SLOTS,
  vehicleMultiplier,
} from './catalog';
import { addDaysLocal, formatHHMM, minutesOfDay, timeToMinutes, todayLocal } from '../lib/dates';
import { makeClientId } from '../lib/ids';
import { computePrice, convertWithSnapshot, snapshotFromRates } from '../lib/pricing';
import { DEFAULT_RATES } from '../services/currencyService';
import type {
  AppMessage,
  AuditLogEntry,
  Booking,
  CashTransaction,
  ClientRecord,
  PaymentMethod,
  ServiceItem,
  StoreOrder,
  VehicleTypeId,
  WashStage,
} from '../types';
import { DATA_VERSION, DEFAULT_FEATURES, type AppData, type BusinessData } from '../state/types';

/**
 * 20 servicios de demostración que se activan/desactivan con "Modo demo"
 * (Admin y Developer). En modo limpio se usa el menú base del catálogo.
 */
export const DEMO_SERVICES_20: ServiceItem[] = [
  {
    id: 'srv-01',
    name: 'Lavado Express Exterior',
    category: 'basico',
    priceBrl: 30,
    durationMin: 20,
    description: 'Lavado exterior rápido con espuma activa pH neutro y secado con microfibra.',
    includes: ['Prelavado a presión', 'Espuma Snow Foam', 'Secado sin rayones', 'Brillo de cauchos'],
  },
  {
    id: 'srv-02',
    name: 'Lavado Completo Pro',
    category: 'basico',
    priceBrl: 55,
    durationMin: 45,
    popular: true,
    badge: 'Más pedido',
    description: 'Exterior brillante + aspirado profundo de cabina y maletero.',
    includes: ['Lavado Express', 'Aspirado interior', 'Limpieza de tablero', 'Vidrios por dentro y fuera', 'Aromatizante'],
  },
  {
    id: 'srv-03',
    name: 'Extreme Wax Premium',
    category: 'premium',
    priceBrl: 90,
    durationMin: 65,
    popular: true,
    badge: 'Brillo espejo',
    description: 'Protección UV con cera de carnauba y sellador hidrofóbico.',
    includes: ['Lavado Completo Pro', 'Encerado carnauba', 'Repelente de parabrisas', 'Hidratación de plásticos'],
  },
  {
    id: 'srv-04',
    name: 'Motor + Chasis Blindado',
    category: 'especial',
    priceBrl: 110,
    durationMin: 80,
    badge: 'Protección',
    description: 'Desengrase técnico seguro de motor y lavado inferior de chasis.',
    includes: ['Desengrase controlado', 'Protección eléctrica', 'Lavado de chasis', 'Acondicionado satinado'],
  },
  {
    id: 'srv-05',
    name: 'Detallado Interior Total',
    category: 'detallado',
    priceBrl: 170,
    durationMin: 150,
    badge: 'Pro Detailing',
    description: 'Higienización profunda de tapicería, alfombras, techo y cueros.',
    includes: ['Lavado a vapor', 'Limpieza de techo', 'Hidratación de cuero', 'Desinfección con ozono'],
  },
  {
    id: 'srv-06',
    name: 'Moto / Kart Detail',
    category: 'especial',
    priceBrl: 42.5,
    durationMin: 40,
    description: 'Limpieza de precisión para motos, scooters y karts.',
    includes: ['Carenado y chasis', 'Desengrase de cadena', 'Cera protectora', 'Secado por aire'],
  },
  {
    id: 'srv-07',
    name: 'Lavado SUV / 4x4 Lodo',
    category: 'especial',
    priceBrl: 85,
    durationMin: 60,
    description: 'Retiro intensivo de barro en guardafangos, estribos y chasis.',
    includes: ['Prelavado pesado', 'Desengrase inferior', 'Espuma activa doble', 'Aspirado completo'],
  },
  {
    id: 'srv-08',
    name: 'Descontaminado con Clay Bar',
    category: 'detallado',
    priceBrl: 120,
    durationMin: 90,
    description: 'Elimina resina, contaminación industrial y aspereza de la pintura.',
    includes: ['Lavado previo', 'Barra descontaminante', 'Lubricación segura', 'Sellador rápido'],
  },
  {
    id: 'srv-09',
    name: 'Corrección de Pintura 1 Paso',
    category: 'detallado',
    priceBrl: 260,
    durationMin: 180,
    badge: 'Brillo Pro',
    description: 'Reduce micro-rayas y devuelve profundidad al color original.',
    includes: ['Descontaminado', 'Pulido orbital 1 paso', 'Sellador sintético', 'Revisión LED'],
  },
  {
    id: 'srv-10',
    name: 'Sellado Cerámico 1 Año',
    category: 'detallado',
    priceBrl: 480,
    durationMin: 300,
    badge: 'VIP',
    description: 'Escudo cerámico hidrofóbico contra sol, lluvia ácida y polvo.',
    includes: ['Pulitura previa', 'Aplicación cerámica', 'Curado controlado', 'Garantía de brillo'],
  },
  {
    id: 'srv-11',
    name: 'Sanitización con Ozono',
    category: 'premium',
    priceBrl: 45,
    durationMin: 25,
    description: 'Elimina bacterias, humedad, humo y olores del aire acondicionado.',
    includes: ['Generador de ozono', 'Ciclo recirculado A/C', 'Ventilación de cabina'],
  },
  {
    id: 'srv-12',
    name: 'Restauración de Faros (Par)',
    category: 'especial',
    priceBrl: 65,
    durationMin: 40,
    description: 'Lijado fino, pulido y protección UV para faros opacos o amarillos.',
    includes: ['Enmascarado', 'Pulido óptico', 'Sellador UV'],
  },
  {
    id: 'srv-13',
    name: 'Hidratación de Asientos de Cuero',
    category: 'premium',
    priceBrl: 75,
    durationMin: 45,
    description: 'Limpieza suave y crema nutritiva mate para evitar grietas.',
    includes: ['Limpieza pH neutro', 'Acondicionador UV', 'Secado sin brillo graso'],
  },
  {
    id: 'srv-14',
    name: 'Limpieza de Motor al Vapor',
    category: 'especial',
    priceBrl: 80,
    durationMin: 50,
    description: 'Limpieza técnica seca con vapor ideal para motores modernos.',
    includes: ['Vapor alta temp', 'Brochado de mangueras', 'Acabado satinado'],
  },
  {
    id: 'srv-15',
    name: 'Tratamiento Anti-Lluvia Vidrios',
    category: 'premium',
    priceBrl: 40,
    durationMin: 20,
    description: 'Repelente hidrofóbico en parabrisas y ventanas laterales.',
    includes: ['Pulido de vidrio', 'Aplicación hidrofóbica', 'Prueba de repelencia'],
  },
  {
    id: 'srv-16',
    name: 'Limpieza de Techo y Pilares',
    category: 'detallado',
    priceBrl: 95,
    durationMin: 60,
    description: 'Remueve manchas, polvo y olores del cielo raso sin despegar la tela.',
    includes: ['Espuma seca', 'Microfibra controlada', 'Secado ventilado'],
  },
  {
    id: 'srv-17',
    name: 'Detallado de Rines y Pinzas',
    category: 'premium',
    priceBrl: 50,
    durationMin: 30,
    description: 'Descontaminante férrico para polvo de frenos y brillo de cauchos.',
    includes: ['Iron remover', 'Brochado de tuercas', 'Sellador de rines'],
  },
  {
    id: 'srv-18',
    name: 'Remoción de Pelo de Mascota',
    category: 'especial',
    priceBrl: 48,
    durationMin: 35,
    description: 'Extracción completa en alfombras, asientos y maletero.',
    includes: ['Cepillo electrostático', 'Aspirado turbo', 'Desodorizado'],
  },
  {
    id: 'srv-19',
    name: 'Restauración de Plásticos Negros',
    category: 'premium',
    priceBrl: 55,
    durationMin: 30,
    description: 'Devuelve el tono negro intenso a parachoques, molduras y espejos.',
    includes: ['Limpieza profunda', 'Recubrimiento cerámico plástico', 'Protección UV'],
  },
  {
    id: 'srv-20',
    name: 'Combo Flota / Corporativo',
    category: 'basico',
    priceBrl: 45,
    durationMin: 35,
    badge: 'Empresas',
    description: 'Tarifa especial por volumen para empresas, taxis y camionetas.',
    includes: ['Lavado exterior', 'Aspirado rápido', 'Registro de cuenta', 'Reporte mensual'],
  },
];

/** IDs de miembro de los clientes demo (con su letra de control). */
export const DEMO_CLIENT_IDS = {
  jhonatan: makeClientId('2408'),
  rafael: makeClientId('7315'),
  maria: makeClientId('5162'),
  diego: makeClientId('8840'),
  flota: makeClientId('3097'),
  ana: makeClientId('6629'),
} as const;

const SNAPSHOT = snapshotFromRates(DEFAULT_RATES);

interface DemoBookingInput {
  id: string;
  client: ClientRecord;
  serviceId: string;
  addonIds?: string[];
  vehicleType: VehicleTypeId;
  date: string;
  timeSlot: string;
  stage: WashStage;
  bay?: number;
  createdAt: string;
  isWalkIn?: boolean;
  paid?: { method: PaymentMethod; at: string };
}

function orderTotals(brl: number): Pick<StoreOrder, 'totalUsd' | 'totalVes'> {
  const c = convertWithSnapshot(brl, SNAPSHOT);
  return { totalUsd: c.usd, totalVes: c.ves };
}

function demoBooking(input: DemoBookingInput): Booking {
  const service = DEMO_SERVICES_20.find((s) => s.id === input.serviceId)!;
  const addonIds = input.addonIds ?? [];
  const addons = ADDONS_CATALOG.filter((a) => addonIds.includes(a.id));
  const pricing = computePrice({
    unitPriceBrl: service.priceBrl,
    multiplier: vehicleMultiplier(input.vehicleType),
    addonsBrl: addons.reduce((s, a) => s + a.priceBrl, 0),
    useFreeWash: false,
    birthdayPercent: 0,
    coupon: null,
  });
  const conv = convertWithSnapshot(pricing.totalBrl, SNAPSHOT);
  return {
    id: input.id,
    clientId: input.client.id,
    serviceId: service.id,
    serviceName: service.name,
    vehicleType: input.vehicleType,
    plate: input.client.plate,
    ownerName: input.client.name,
    vehicleModel: input.client.vehicleModel,
    vehicleColor: '',
    bay: input.bay,
    estimatedMin: service.durationMin + addons.reduce((s, a) => s + a.durationMin, 0),
    date: input.date,
    timeSlot: input.timeSlot,
    addonIds,
    pricing,
    totalBrl: pricing.totalBrl,
    totalUsd: conv.usd,
    totalVes: conv.ves,
    ratesSnapshot: SNAPSHOT,
    paymentMethod: input.paid?.method ?? 'pix_brl',
    stage: input.stage,
    createdAt: input.createdAt,
    isWalkIn: input.isWalkIn,
    payment: input.paid
      ? {
          method: input.paid.method,
          amountBrl: pricing.totalBrl,
          paidAt: input.paid.at,
          confirmedBy: 'Admin Principal',
          stampAwarded: true,
        }
      : undefined,
  };
}

/** Datos de demostración con fechas relativas a `now`: nunca quedan vencidos. */
export function createDemoData(now: Date = new Date()): BusinessData {
  const today = todayLocal(now);
  const ago = (min: number) => new Date(now.getTime() - min * 60_000).toISOString();
  const day = (offset: number) => addDaysLocal(today, offset);
  const birthdayToday = (year: number) => `${year}-${today.slice(5)}`;
  const createdAt = ago(60 * 24 * 200);
  const ids = DEMO_CLIENT_IDS;

  const clients: ClientRecord[] = [
    {
      id: ids.jhonatan,
      name: 'Jhonatan Gonzalez',
      phone: '+58 414 555 0101',
      plate: 'AB123CD',
      vehicleType: 'sedan',
      vehicleModel: 'Toyota Corolla Negro',
      birthday: birthdayToday(1994),
      stamps: 7,
      freeWashesAvailable: 0,
      totalWashes: 17,
      points: 260,
      tier: 'Turbo',
      savedPlates: ['AB123CD'],
      balanceOwedBrl: 0,
      lastVisit: day(-9),
      createdAt,
    },
    {
      id: ids.rafael,
      name: 'Rafael Silva',
      phone: '+55 95 99123 4455',
      plate: 'RRA4E21',
      vehicleType: 'pickup',
      vehicleModel: 'Toyota Hilux Blanca',
      birthday: '1989-07-04',
      stamps: 4,
      freeWashesAvailable: 1,
      totalWashes: 34,
      points: 510,
      tier: 'Campeón Pro',
      savedPlates: ['RRA4E21'],
      balanceOwedBrl: 145,
      dueDate: day(-1),
      lastVisit: day(-8),
      createdAt,
      notes: 'Saldo pendiente de 2 lavados corporativos.',
    },
    {
      id: ids.maria,
      name: 'María González',
      phone: '+58 412 888 2219',
      plate: 'MGP78KL',
      vehicleType: 'suv',
      vehicleModel: 'Jeep Compass Gris',
      birthday: birthdayToday(1996),
      stamps: 9,
      freeWashesAvailable: 0,
      totalWashes: 9,
      points: 315,
      tier: 'Piloto',
      savedPlates: ['MGP78KL'],
      balanceOwedBrl: 90,
      dueDate: day(3),
      lastVisit: today,
      createdAt,
      notes: 'Prometió pagar por PIX esta semana.',
    },
    {
      id: ids.diego,
      name: 'Diego Herrera',
      phone: '+58 424 771 9032',
      plate: 'DHT405X',
      vehicleType: 'sedan',
      vehicleModel: 'Honda Civic Rojo',
      birthday: '1992-03-21',
      stamps: 2,
      freeWashesAvailable: 0,
      totalWashes: 22,
      points: 340,
      tier: 'Turbo',
      savedPlates: ['DHT405X'],
      balanceOwedBrl: 0,
      lastVisit: day(-1),
      createdAt,
    },
    {
      id: ids.flota,
      name: 'Transporte El Llano',
      phone: '+58 414 300 7788',
      plate: 'FLT900A',
      vehicleType: 'pickup',
      vehicleModel: 'Ford Ranger (Flota x3)',
      stamps: 1,
      freeWashesAvailable: 0,
      totalWashes: 41,
      points: 620,
      tier: 'Campeón Pro',
      savedPlates: ['FLT900A', 'FLT901A', 'FLT902A'],
      balanceOwedBrl: 265,
      dueDate: day(-6),
      lastVisit: day(-22),
      createdAt,
      notes: 'Corte semanal vencido.',
    },
    {
      id: ids.ana,
      name: 'Ana Beatriz Costa',
      phone: '+55 95 98401 1122',
      plate: 'QWX2B88',
      vehicleType: 'sedan',
      vehicleModel: 'Chevrolet Onix Plata',
      birthday: '1998-09-12',
      stamps: 6,
      freeWashesAvailable: 0,
      totalWashes: 6,
      points: 210,
      tier: 'Piloto',
      savedPlates: ['QWX2B88'],
      balanceOwedBrl: 0,
      lastVisit: day(-15),
      createdAt,
    },
  ];
  const byId = (id: string) => clients.find((c) => c.id === id)!;

  // Próximo horario de hoy (para que el recordatorio de 1 hora tenga a quién avisar).
  const nowMin = minutesOfDay(now);
  const nextSlot = TIME_SLOTS.find((s) => timeToMinutes(s) > nowMin) ?? TIME_SLOTS[TIME_SLOTS.length - 1];

  const bookings: Booking[] = [
    demoBooking({
      id: 'RSV-C7K2M9',
      client: byId(ids.jhonatan),
      serviceId: 'srv-02',
      addonIds: ['addon-cera'],
      vehicleType: 'sedan',
      date: today,
      timeSlot: formatHHMM(new Date(now.getTime() - 50 * 60_000)),
      stage: 'en_lavado',
      bay: 1,
      createdAt: ago(50),
      isWalkIn: true,
    }),
    demoBooking({
      id: 'RSV-M3W8TQ',
      client: byId(ids.maria),
      serviceId: 'srv-03',
      vehicleType: 'suv',
      date: today,
      timeSlot: formatHHMM(new Date(now.getTime() - 75 * 60_000)),
      stage: 'secado_detalles',
      bay: 2,
      createdAt: ago(75),
      isWalkIn: true,
      paid: { method: 'usd_efectivo', at: ago(30) },
    }),
    demoBooking({
      id: 'RSV-A6P4LX',
      client: byId(ids.ana),
      serviceId: 'srv-01',
      vehicleType: 'sedan',
      date: today,
      timeSlot: formatHHMM(new Date(now.getTime() - 20 * 60_000)),
      stage: 'en_espera',
      createdAt: ago(20),
      isWalkIn: true,
    }),
    demoBooking({
      id: 'RSV-R9H2VB',
      client: byId(ids.rafael),
      serviceId: 'srv-04',
      vehicleType: 'pickup',
      date: today,
      timeSlot: nextSlot,
      stage: 'en_espera',
      createdAt: ago(60 * 26),
    }),
    demoBooking({
      id: 'RSV-D2N7KE',
      client: byId(ids.diego),
      serviceId: 'srv-05',
      vehicleType: 'sedan',
      date: day(1),
      timeSlot: '10:15',
      stage: 'en_espera',
      createdAt: ago(60 * 5),
    }),
  ];
  const maria = bookings[1];

  const products = BASE_STORE_PRODUCTS.map((p) => ({ ...p }));

  const storeOrders: StoreOrder[] = [
    {
      id: 'TDA-K8P2QX',
      clientId: ids.jhonatan,
      customerName: 'Jhonatan Gonzalez',
      items: [
        { productId: 'st-aroma-black', name: 'Aromatizante Black Ice', qty: 1, priceBrl: 18 },
        { productId: 'st-agua-gas', name: 'Agua Mineral / Energética', qty: 1, priceBrl: 10 },
      ],
      totalBrl: 28,
      ...orderTotals(28),
      createdAt: ago(12),
      status: 'pendiente',
    },
    {
      id: 'TDA-D4M7HN',
      clientId: ids.diego,
      customerName: 'Diego Herrera',
      items: [
        { productId: 'st-vaso-black', name: 'Vaso Térmico Extreme Kart', qty: 1, priceBrl: 55 },
        { productId: 'st-cafe-frio', name: 'Café Helado / Frappé', qty: 1, priceBrl: 14 },
      ],
      totalBrl: 69,
      ...orderTotals(69),
      createdAt: ago(95),
      status: 'entregado',
      payment: { method: 'efectivo_brl', paidAt: ago(95), confirmedBy: 'Luis Rivas' },
    },
  ];

  const cashTransactions: CashTransaction[] = [
    {
      id: 'demo-tx-1',
      timestamp: maria.payment!.paidAt,
      concept: `${maria.serviceName} (${maria.plate})`,
      clientName: maria.ownerName,
      paymentMethod: 'usd_efectivo',
      amountBrl: maria.totalBrl,
      operatorName: 'Admin Principal',
      type: 'servicio',
      refId: maria.id,
    },
    {
      id: 'demo-tx-2',
      timestamp: ago(95),
      concept: 'Tienda: 1× Vaso Térmico Extreme Kart, 1× Café Helado / Frappé',
      clientName: 'Diego Herrera',
      paymentMethod: 'efectivo_brl',
      amountBrl: 69,
      operatorName: 'Luis Rivas',
      type: 'tienda',
      refId: 'TDA-D4M7HN',
    },
    {
      id: 'demo-tx-3',
      timestamp: ago(210),
      concept: 'Abono de deuda (FLT900A)',
      clientName: 'Transporte El Llano',
      paymentMethod: 'ves_punto',
      amountBrl: 120,
      operatorName: 'Andrea Torres',
      type: 'abono',
      refId: ids.flota,
    },
  ];

  const yesterdayClose = new Date(now.getTime() - 24 * 60 * 60_000);
  yesterdayClose.setHours(18, 5, 0, 0);
  const closedTxs: CashTransaction[] = [
    {
      id: 'demo-tx-y1',
      timestamp: new Date(yesterdayClose.getTime() - 5 * 60 * 60_000).toISOString(),
      concept: 'Lavado Completo Pro (DHT405X)',
      clientName: 'Diego Herrera',
      paymentMethod: 'pix_brl',
      amountBrl: 55,
      operatorName: 'Admin Principal',
      type: 'servicio',
    },
    {
      id: 'demo-tx-y2',
      timestamp: new Date(yesterdayClose.getTime() - 3 * 60 * 60_000).toISOString(),
      concept: 'Extreme Wax Premium (QWX2B88)',
      clientName: 'Ana Beatriz Costa',
      paymentMethod: 'ves_pagomovil',
      amountBrl: 90,
      operatorName: 'Admin Principal',
      type: 'servicio',
    },
  ];

  const messages: AppMessage[] = [
    {
      id: 'demo-msg-1',
      category: 'reserva',
      title: 'Estado actualizado: En lavado',
      body: 'Toyota Corolla Negro (AB123CD) · Bahía 1: Espuma activa Snow Foam, limpieza de rines e interior.',
      timestamp: ago(10),
      read: false,
      sender: 'sistema',
      audience: 'client',
      clientId: ids.jhonatan,
      bookingId: 'RSV-C7K2M9',
    },
    {
      id: 'demo-msg-2',
      category: 'tienda',
      title: 'Pedido TDA-K8P2QX recibido',
      body: '1× Aromatizante Black Ice, 1× Agua Mineral / Energética · R$ 28,00. Paga y retira en recepción.',
      timestamp: ago(12),
      read: true,
      sender: 'sistema',
      audience: 'client',
      clientId: ids.jhonatan,
    },
    {
      id: 'demo-msg-3',
      category: 'premio',
      title: 'Sello 7/10 acreditado',
      body: 'Pago de Lavado Completo Pro confirmado. Te faltan 3 sello(s) para tu lavado gratis.',
      timestamp: ago(60 * 24 * 9),
      read: true,
      sender: 'sistema',
      audience: 'client',
      clientId: ids.jhonatan,
    },
    {
      id: 'demo-msg-4',
      category: 'premio',
      title: 'Sello 9/10 acreditado',
      body: `Pago de ${maria.serviceName} confirmado. Te falta 1 sello para tu lavado gratis.`,
      timestamp: ago(30),
      read: false,
      sender: 'sistema',
      audience: 'client',
      clientId: ids.maria,
      bookingId: maria.id,
    },
    {
      id: 'demo-msg-5',
      category: 'tienda',
      title: 'Nuevo pedido TDA-K8P2QX',
      body: 'Jhonatan Gonzalez: 1× Aromatizante Black Ice, 1× Agua Mineral / Energética · R$ 28,00. Pendiente de cobro.',
      timestamp: ago(12),
      read: false,
      sender: 'sistema',
      audience: 'staff',
    },
    {
      id: 'demo-msg-6',
      category: 'cobro',
      title: `Pago confirmado #${maria.id}`,
      body: `María González · R$ 112,50 · Efectivo USD · +1 sello (9/10).`,
      timestamp: ago(30),
      read: true,
      sender: 'sistema',
      audience: 'staff',
      bookingId: maria.id,
    },
    {
      id: 'demo-msg-7',
      category: 'promo',
      title: 'Semana del brillo ✨',
      body: 'Usa el cupón EXTREME10 y obtén 10% de descuento en cualquier servicio.',
      timestamp: ago(60 * 5),
      read: false,
      sender: 'staff',
      audience: 'all',
    },
  ];

  const auditLog: AuditLogEntry[] = [
    {
      id: 'demo-aud-1',
      timestamp: ago(30),
      actorName: 'Admin Principal',
      actorRole: 'admin',
      category: 'pago',
      action: 'Confirmó pago de servicio',
      target: `#${maria.id} · María González`,
      newValue: 'R$ 112,50 · Efectivo USD · +1 sello',
    },
    {
      id: 'demo-aud-2',
      timestamp: ago(210),
      actorName: 'Andrea Torres',
      actorRole: 'gerente',
      category: 'pago',
      action: 'Registró abono de deuda',
      target: 'Transporte El Llano',
      oldValue: 'R$ 385,00',
      newValue: 'R$ 265,00 (Punto de Venta Bs.)',
    },
    {
      id: 'demo-aud-3',
      timestamp: ago(60 * 24 * 2),
      actorName: 'Admin Principal',
      actorRole: 'admin',
      category: 'precio',
      action: 'Editó precio de servicio',
      target: 'Lavado Completo Pro',
      oldValue: 'R$ 50,00',
      newValue: 'R$ 55,00',
    },
  ];

  return {
    clients,
    services: DEMO_SERVICES_20.map((s) => ({ ...s, includes: [...s.includes] })),
    birthdayPromo: { ...INITIAL_BIRTHDAY_PROMO },
    auditLog,
    dynamicCoupons: [
      {
        id: 'demo-cp-1',
        code: 'EXTREME10',
        description: '10% de descuento en todos los servicios',
        discountType: 'percent',
        value: 10,
        serviceScope: 'all',
        maxUses: null,
        expiresAt: day(13),
        active: true,
        usedCount: 14,
        createdBy: 'Admin Principal',
      },
      {
        id: 'demo-cp-2',
        code: 'PIX15',
        description: 'R$ 15 de ahorro (máx. 10 usos)',
        discountType: 'fixed_brl',
        value: 15,
        serviceScope: 'all',
        maxUses: 10,
        expiresAt: day(10),
        active: true,
        usedCount: 7,
        createdBy: 'Admin Principal',
      },
      {
        id: 'demo-cp-3',
        code: 'INT20UNICO',
        description: '20% OFF en Detallado Interior Total (1 solo uso)',
        discountType: 'percent',
        value: 20,
        serviceScope: 'single',
        serviceId: 'srv-05',
        serviceName: 'Detallado Interior Total',
        maxUses: 1,
        expiresAt: day(7),
        active: true,
        usedCount: 0,
        createdBy: 'Admin Principal',
      },
    ],
    rewardCoupons: [
      {
        id: 'demo-rw-1',
        code: 'PRM-7Q4KZD',
        clientId: ids.jhonatan,
        rewardId: 'rw-aromatizante',
        rewardTitle: 'Aromatizante Extreme Pro',
        redeemedAt: ago(60 * 24),
        used: false,
      },
    ],
    cashTransactions,
    cashClosures: [
      {
        id: 'demo-close-1',
        closedAt: yesterdayClose.toISOString(),
        closedBy: 'Admin Principal',
        totalBrl: 145,
        count: closedTxs.length,
        byMethod: { pix_brl: 55, ves_pagomovil: 90 },
        transactions: closedTxs,
      },
    ],
    staffShifts: [
      { id: 'demo-sh-1', staffName: 'Luis Rivas', role: 'operador', bay: 1, checkIn: '08:02', checkOut: null, shiftDate: today, washesCompleted: 3, active: true },
      { id: 'demo-sh-2', staffName: 'Pedro Salas', role: 'operador', bay: 2, checkIn: '08:15', checkOut: null, shiftDate: today, washesCompleted: 2, active: true },
      { id: 'demo-sh-3', staffName: 'Andrea Torres', role: 'gerente', checkIn: '08:00', checkOut: null, shiftDate: today, washesCompleted: 0, active: true },
      { id: 'demo-sh-4', staffName: 'José Martínez', role: 'operador', bay: 3, checkIn: '08:30', checkOut: '13:05', shiftDate: day(-1), washesCompleted: 4, active: false },
    ],
    alertRules: DEFAULT_ALERT_RULES.map((r) => ({ ...r, enabled: r.trigger === 'turno_1h' })),
    bookings,
    messages,
    products,
    storeOrders,
    overlays: [],
    features: { ...DEFAULT_FEATURES },
  };
}

/** Modo limpio: menú base, tienda sin stock (el gerente lo carga) y nada de movimientos. */
export function createCleanBusinessData(): BusinessData {
  return {
    clients: [],
    services: SERVICES_CATALOG.map((s): ServiceItem => ({ ...s, includes: [...s.includes] })),
    birthdayPromo: { ...INITIAL_BIRTHDAY_PROMO },
    auditLog: [],
    dynamicCoupons: [],
    rewardCoupons: [],
    cashTransactions: [],
    cashClosures: [],
    staffShifts: [],
    alertRules: DEFAULT_ALERT_RULES.map((r) => ({ ...r })),
    bookings: [],
    messages: [],
    products: BASE_STORE_PRODUCTS.map((p) => ({ ...p, stock: 0 })),
    storeOrders: [],
    overlays: [],
    features: { ...DEFAULT_FEATURES },
  };
}

/** Primer arranque: modo demo con la sesión de Jhonatan para ver la tarjeta al abrir. */
export function createInitialAppData(now: Date = new Date()): AppData {
  return {
    version: DATA_VERSION,
    demoMode: true,
    session: {
      loggedIn: true,
      name: 'Jhonatan Gonzalez',
      contact: '+58 414 555 0101',
      role: 'cliente',
      clientId: DEMO_CLIENT_IDS.jhonatan,
    },
    displayCurrency: 'BRL',
    ...createDemoData(now),
  };
}
