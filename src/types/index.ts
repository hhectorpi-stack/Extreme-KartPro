export type UserRole = 'cliente' | 'operador' | 'gerente' | 'admin' | 'developer';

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
  | 'operaciones';

export type CurrencyCode = 'BRL' | 'USD' | 'VES';

export type VenRateMode = 'oficial' | 'paralelo';

export type VehicleTypeId = 'sedan' | 'suv' | 'pickup' | 'moto' | 'kart';

export type WashStage = 'en_espera' | 'en_lavado' | 'secado_detalles' | 'listo' | 'entregado';

export type PaymentMethod = 'pix_brl' | 'efectivo_brl' | 'usd_efectivo' | 'usd_zelle' | 'ves_pagomovil' | 'ves_punto';

export type MessageCategory = 'vehiculo_listo' | 'reserva' | 'promo' | 'premio' | 'chat' | 'cobro' | 'tienda' | 'cumpleanos';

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
  category: 'basico' | 'premium' | 'detallado' | 'especial' | 'extra';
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
  usdtToBrl: number; // API BRL/USDT (R$ por 1 USDT)
  vesSource: string;
  brlSource: string;
  vesUpdatedAt: string | null;
  brlUpdatedAt: string | null;
  fetchedAt: number;
  isLiveVes: boolean;
  isLiveBrl: boolean;
  divisor: number; // Divisor para cálculo de Bs. desde BRL (default: 4.25)
  venMode: VenRateMode;
  manualVesOverride: number | null;
  manualBrlOverride: number | null;
}

export interface Booking {
  id: string;
  serviceId: string;
  serviceName: string;
  vehicleType: VehicleTypeId;
  plate: string;
  ownerName?: string;
  vehicleModel: string;
  vehicleColor: string;
  bay?: number; // Bahía asignada (1, 2, 3)
  estimatedMin?: number;
  date: string; // YYYY-MM-DD
  timeSlot: string;
  addonIds: string[];
  totalBrl: number;
  totalUsd: number;
  totalVes: number;
  ratesSnapshot: {
    vesRateUsed: number;
    usdtToBrlUsed: number;
    divisor: number;
    venMode: VenRateMode;
  };
  paymentMethod: PaymentMethod;
  stage: WashStage;
  notes?: string;
  createdAt: string;
  notifiedReady?: boolean;
  isWalkIn?: boolean;
}

export interface RewardItem {
  id: string;
  title: string;
  subtitle: string;
  pointsCost: number;
  category: 'lavado' | 'producto' | 'merch' | 'descuento';
  image?: string;
  tag?: string;
}

export interface RedeemedCoupon {
  id: string;
  code: string;
  rewardId: string;
  rewardTitle: string;
  redeemedAt: string;
  used: boolean;
}

export interface AppMessage {
  id: string;
  category: MessageCategory;
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
  sender?: 'sistema' | 'staff' | 'cliente';
  bookingId?: string;
  meta?: string;
}

export interface PushBannerPayload {
  id: string;
  title: string;
  body: string;
  category: MessageCategory;
  timestamp: string;
}

export interface CustomerProfile {
  name: string;
  phone: string;
  stamps: number;
  totalWashes: number;
  freeWashesAvailable: number;
  points: number;
  tier: 'Piloto' | 'Turbo' | 'Campeón Pro';
  savedPlates: string[];
  birthday?: string; // YYYY-MM-DD
}

export interface BirthdayPromoConfig {
  enabled: boolean;
  discountPercent: number;
  messageTemplate: string;
}

export type AuditCategory = 'precio' | 'porcentaje' | 'cliente' | 'vehiculo' | 'tasa' | 'cumpleanos' | 'sistema';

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

export interface ClientRecord {
  id: string;
  name: string;
  phone: string;
  plate: string;
  vehicleType?: VehicleTypeId;
  vehicleModel: string;
  birthday?: string; // YYYY-MM-DD
  birthdayGreetedYear?: number;
  totalWashes: number;
  points: number;
  tier: 'Piloto' | 'Turbo' | 'Campeón Pro';
  balanceOwedBrl: number; // > 0 = cliente moroso
  dueDate?: string;
  lastVisit: string;
  notes?: string;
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
  inStock: boolean;
}

export interface StoreCartItem {
  productId: string;
  qty: number;
}

export interface StoreOrder {
  id: string;
  items: Array<{ productId: string; name: string; qty: number; priceBrl: number }>;
  totalBrl: number;
  totalUsd: number;
  totalVes: number;
  createdAt: string;
  status: 'pendiente' | 'entregado';
  customerName: string;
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
  expiresAt: string; // YYYY-MM-DD
  active: boolean;
  usedCount: number;
  createdBy?: string;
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
}

export interface StaffShift {
  id: string;
  staffName: string;
  role: UserRole;
  bay?: number;
  checkIn: string | null;
  checkOut: string | null;
  washesCompleted: number;
  active: boolean;
}

export interface AutomatedAlertRule {
  id: string;
  title: string;
  description: string;
  trigger: 'turno_1h' | 'morosos' | 'inactivos_20d';
  enabled: boolean;
  lastRun?: string;
}

export interface AuthSession {
  loggedIn: boolean;
  name: string;
  contact: string;
  role: UserRole;
  provider: 'local-demo' | 'supabase-ready';
  tokenPreview: string;
}
