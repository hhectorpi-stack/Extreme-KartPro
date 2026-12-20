export type UserRole = 'cliente' | 'operador' | 'gerente' | 'admin' | 'developer';
export type StaffRole = Exclude<UserRole, 'cliente'>;

export type ScreenId =
  | 'inicio'
  | 'servicios'
  | 'reservas'
  | 'fidelidad'
  | 'mensajes'
  | 'cola'
  | 'tienda'
  | 'dashboard'
  | 'clientes'
  | 'tasas'
  | 'roles'
  | 'sistema'
  | 'bitacora'
  | 'operaciones'
  | 'avisos'
  | 'premios';

export type CurrencyCode = 'BRL' | 'USD' | 'VES';

export type VenRateMode = 'oficial' | 'paralelo';

export type VehicleTypeId = 'sedan' | 'suv' | 'pickup' | 'moto' | 'kart';

export type WashStage = 'en_espera' | 'en_lavado' | 'secado_detalles' | 'listo' | 'entregado';

export type PaymentMethod = 'pix_brl' | 'efectivo_brl' | 'usd_efectivo' | 'usd_zelle' | 'ves_pagomovil' | 'ves_punto';

export type MessageCategory = 'vehiculo_listo' | 'reserva' | 'promo' | 'premio' | 'chat' | 'cobro' | 'tienda' | 'cumpleanos';

export type Tier = 'Piloto' | 'Turbo' | 'Campeón Pro';

export type ServiceCategory = 'basico' | 'premium' | 'detallado' | 'especial' | 'extra';

export interface VehicleType {
  id: VehicleTypeId;
  label: string;
  multiplier: number;
  icon: string;
  example: string;
}

export interface ServiceItem {
  id: string;
  name: string;
  category: ServiceCategory;
  priceBrl: number;
  durationMin: number;
  description: string;
  includes: string[];
  popular?: boolean;
  badge?: string;
}

export interface AddonItem {
  id: string;
  name: string;
  priceBrl: number;
  durationMin: number;
  description: string;
}

export interface ExchangeRates {
  vesOficial: number; // Dólar API VEN — BCV Oficial (Bs. / USD)
  vesParalelo: number; // Dólar API VEN — Paralelo (Bs. / USD)
  usdtToBrl: number; // R$ por 1 USDT
  vesSource: string;
  brlSource: string;
  vesUpdatedAt: string | null;
  brlUpdatedAt: string | null;
  fetchedAt: number;
  isLiveVes: boolean;
  isLiveBrl: boolean;
  divisor: number; // Divisor para cálculo de Bs. desde BRL (por defecto 4.25)
  venMode: VenRateMode;
  manualVesOverride: number | null;
  manualBrlOverride: number | null;
}

/** Tasas congeladas en el momento de reservar: el precio no cambia aunque cambie la tasa. */
export interface RatesSnapshot {
  vesRateUsed: number;
  usdtToBrlUsed: number;
  divisor: number;
  venMode: VenRateMode;
}

export interface AppliedCoupon {
  code: string;
  discountType: 'percent' | 'fixed_brl';
  value: number;
}

/** Desglose del precio de una reserva (todo en R$). */
export interface PriceBreakdown {
  unitPriceBrl: number; // precio base del servicio (sedán) al momento de reservar
  multiplier: number; // multiplicador por tipo de vehículo
  baseBrl: number; // unitPrice × multiplier
  addonsBrl: number;
  subtotalBrl: number;
  freeWashDiscountBrl: number;
  birthdayPercent: number; // 0 = no aplica
  birthdayDiscountBrl: number;
  coupon?: AppliedCoupon;
  couponDiscountBrl: number;
  totalBrl: number;
}

export interface PaymentRecord {
  method: PaymentMethod;
  amountBrl: number;
  paidAt: string;
  confirmedBy: string;
  stampAwarded: boolean;
}

export interface Booking {
  id: string;
  clientId: string;
  serviceId: string;
  serviceName: string;
  vehicleType: VehicleTypeId;
  plate: string;
  ownerName: string;
  vehicleModel: string;
  vehicleColor: string;
  bay?: number;
  estimatedMin: number;
  date: string; // YYYY-MM-DD (hora local)
  timeSlot: string; // HH:MM
  addonIds: string[];
  pricing: PriceBreakdown;
  totalBrl: number;
  totalUsd: number;
  totalVes: number;
  ratesSnapshot: RatesSnapshot;
  /** Método preferido si lo indicó el personal; el real queda en `payment` (al cliente no se le pregunta). */
  paymentMethod?: PaymentMethod;
  stage: WashStage;
  notes?: string;
  createdAt: string;
  isWalkIn?: boolean;
  usedFreeWash?: boolean;
  payment?: PaymentRecord;
  reminderSent?: boolean;
  deliveredAt?: string;
}

/** Qué recibe el cliente al canjear un premio. */
export type RewardGrant = 'freeWash' | 'coupon' | 'pickup';

export interface RewardItem {
  id: string;
  title: string;
  subtitle: string;
  pointsCost: number;
  category: 'lavado' | 'producto' | 'merch' | 'descuento';
  grant: RewardGrant;
  couponValueBrl?: number;
  image?: string;
  tag?: string;
}

/** Premio físico canjeado con puntos, se retira en caja (uso único). */
export interface RewardCoupon {
  id: string;
  code: string;
  clientId: string;
  rewardId: string;
  rewardTitle: string;
  redeemedAt: string;
  used: boolean;
  usedAt?: string;
}

export type MessageAudience = 'all' | 'staff' | 'client';

export interface AppMessage {
  id: string;
  category: MessageCategory;
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
  sender: 'sistema' | 'staff' | 'cliente';
  audience: MessageAudience;
  clientId?: string; // obligatorio cuando audience === 'client'
  bookingId?: string;
}

/** Aviso emergente (overlay) que el admin publica y aparece al abrir la app. */
export type OverlayKind = 'imagen' | 'texto';
export type OverlayAudience = 'todos' | 'clientes' | 'personal';
export type OverlayAnimation = 'zoom' | 'deslizar' | 'giro';
/** Pantallas de cliente a las que puede llevar el botón de un aviso. */
export type OverlayScreen = 'reservas' | 'servicios' | 'fidelidad' | 'tienda' | 'cola' | 'mensajes';

export interface AppOverlay {
  id: string;
  kind: OverlayKind;
  title: string; // texto: título; imagen: descripción (texto alternativo)
  body?: string; // texto: mensaje; imagen: pie opcional
  imageSrc?: string; // imagen subida (data:image/…) o enlace https
  link?: { type: 'web'; url: string; label: string } | { type: 'pantalla'; screen: OverlayScreen; label: string };
  audience: OverlayAudience;
  animation: OverlayAnimation;
  createdAt: string;
  createdBy: string;
}

export interface PushBannerPayload {
  id: string;
  title: string;
  body: string;
  category: MessageCategory;
  timestamp: string;
}

export interface ClientRecord {
  id: string; // ID de miembro: EKP + 4 dígitos + letra de control (ej. EKP2408K)
  name: string;
  phone: string;
  plate: string;
  vehicleType?: VehicleTypeId;
  vehicleModel: string;
  birthday?: string; // YYYY-MM-DD
  birthdayGreetedYear?: number;
  birthdayDiscountUsedYear?: number;
  stamps: number; // sellos en la tarjeta actual (0–9)
  freeWashesAvailable: number;
  totalWashes: number; // sellos acumulados históricos (nunca baja)
  points: number;
  tier: Tier;
  savedPlates: string[];
  balanceOwedBrl: number; // > 0 = cliente moroso
  dueDate?: string;
  lastVisit: string | null; // YYYY-MM-DD
  createdAt: string;
  notes?: string;
}

export interface BirthdayPromoConfig {
  enabled: boolean;
  discountPercent: number;
  messageTemplate: string;
}

export type AuditCategory =
  | 'precio'
  | 'porcentaje'
  | 'cliente'
  | 'vehiculo'
  | 'tasa'
  | 'cumpleanos'
  | 'sistema'
  | 'pago'
  | 'reserva';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  category: AuditCategory;
  action: string;
  target: string;
  oldValue?: string;
  newValue?: string;
}

export interface StoreProduct {
  id: string;
  name: string;
  category: 'merch' | 'cuidado' | 'accesorios' | 'bebidas';
  priceBrl: number;
  stock: number;
  description: string;
  image?: string;
  badge?: string;
  active: boolean; // publicado en la tienda (se vende solo si además hay stock)
}

export interface StoreCartItem {
  productId: string;
  qty: number;
}

export interface StoreOrder {
  id: string;
  clientId: string | null;
  customerName: string;
  items: Array<{ productId: string; name: string; qty: number; priceBrl: number }>;
  totalBrl: number;
  totalUsd: number;
  totalVes: number;
  createdAt: string;
  status: 'pendiente' | 'entregado' | 'cancelado';
  payment?: { method: PaymentMethod; paidAt: string; confirmedBy: string };
}

export interface DynamicCoupon {
  id: string;
  code: string;
  description: string;
  discountType: 'percent' | 'fixed_brl';
  value: number;
  serviceScope: 'all' | 'single';
  serviceId?: string;
  serviceName?: string;
  maxUses: number | null; // 1 = un solo uso, N = N usos, null = ilimitado
  expiresAt: string; // YYYY-MM-DD (inclusive)
  active: boolean; // interruptor manual; "agotado" se calcula con usedCount
  usedCount: number;
  createdBy?: string;
  ownerClientId?: string; // cupón personal (premio canjeado): solo lo usa ese cliente
}

export interface CashTransaction {
  id: string;
  timestamp: string;
  concept: string;
  clientName: string;
  paymentMethod: PaymentMethod;
  amountBrl: number;
  operatorName: string;
  type: 'servicio' | 'tienda' | 'abono';
  refId?: string;
}

export interface CashClosure {
  id: string;
  closedAt: string;
  closedBy: string;
  totalBrl: number;
  count: number;
  byMethod: Partial<Record<PaymentMethod, number>>;
  transactions: CashTransaction[];
}

export interface StaffShift {
  id: string;
  staffName: string;
  role: StaffRole;
  bay?: number;
  checkIn: string | null; // HH:MM
  checkOut: string | null; // HH:MM
  shiftDate?: string; // YYYY-MM-DD del último ingreso
  washesCompleted: number; // lavados entregados en el turno actual
  active: boolean;
}

export interface AutomatedAlertRule {
  id: string;
  title: string;
  description: string;
  trigger: 'turno_1h' | 'morosos' | 'inactivos_20d';
  enabled: boolean;
  lastRun?: string; // ISO
  lastRunDate?: string; // YYYY-MM-DD
}

export interface AuthSession {
  loggedIn: boolean;
  name: string;
  contact: string;
  role: UserRole;
  clientId: string | null;
}

/** Funciones que el admin o el desarrollador encienden o apagan para todo el negocio. */
export interface AppFeatures {
  /** Canje de puntos por premios (pantalla «Premios»). Los sellos funcionan siempre. */
  rewards: boolean;
}
