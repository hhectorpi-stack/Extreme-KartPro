import { paymentLabel } from '../../data/catalog';
import { couponValueLabel } from '../../lib/coupons';
import { round2 } from '../../lib/pricing';
import { formatBrl } from '../../services/currencyService';
import type { CashClosure, PaymentMethod, StoreOrder, StoreProduct } from '../../types';
import type { ActionOf } from '../actions';
import {
  auditEntry,
  clientMessage,
  firstName,
  makeCashTx,
  prependAudit,
  prependMessages,
  staffMessage,
} from '../helpers';
import { MAX_CLOSURES, type AppData } from '../types';

function mapProduct(state: AppData, id: string, fn: (p: StoreProduct) => StoreProduct): StoreProduct[] {
  return state.products.map((p) => (p.id === id ? fn(p) : p));
}

function itemsSummary(order: StoreOrder): string {
  return order.items.map((i) => `${i.qty}× ${i.name}`).join(', ');
}

/** ¿Hay stock suficiente y el producto está publicado? */
export function stockProblem(products: StoreProduct[], items: StoreOrder['items']): string | null {
  for (const item of items) {
    const p = products.find((x) => x.id === item.productId);
    if (!p || !p.active) return `"${item.name}" ya no está disponible.`;
    if (!Number.isInteger(item.qty) || item.qty <= 0) return `Cantidad inválida para "${item.name}".`;
    if (item.qty > p.stock) {
      return p.stock === 0 ? `"${p.name}" está agotado.` : `Solo quedan ${p.stock} de "${p.name}".`;
    }
  }
  return null;
}

/**
 * Pedido de tienda. El stock se descuenta al pedir (queda reservado).
 * - Pedido de cliente: queda "pendiente" hasta que el personal cobra y entrega.
 * - Venta en mostrador del personal: llega con `payment` y entra a caja al momento.
 */
export function storeCheckout(state: AppData, a: ActionOf<'store/checkout'>): AppData {
  const { order } = a.payload;
  if (order.items.length === 0 || state.storeOrders.some((o) => o.id === order.id)) return state;
  if (stockProblem(state.products, order.items)) return state;

  const products = state.products.map((p) => {
    const qty = order.items.filter((i) => i.productId === p.id).reduce((s, i) => s + i.qty, 0);
    return qty > 0 ? { ...p, stock: p.stock - qty } : p;
  });

  const paid = !!order.payment;
  const saved: StoreOrder = { ...order, status: paid ? 'entregado' : 'pendiente' };
  const summary = itemsSummary(order);

  const cashTransactions = paid
    ? [
        makeCashTx(a.meta, '1', {
          concept: `Tienda: ${summary}`,
          clientName: order.customerName,
          paymentMethod: order.payment!.method,
          amountBrl: order.totalBrl,
          type: 'tienda',
          refId: order.id,
        }),
        ...state.cashTransactions,
      ]
    : state.cashTransactions;

  const messages = paid
    ? state.messages
    : prependMessages(state, [
        ...clientMessage(a.meta, 'c', order.clientId, {
          category: 'tienda',
          title: `Pedido ${order.id} recibido`,
          body: `${summary} · ${formatBrl(order.totalBrl)}. Paga y retira en recepción.`,
        }),
        staffMessage(a.meta, 's', {
          category: 'tienda',
          title: `Nuevo pedido ${order.id}`,
          body: `${order.customerName}: ${summary} · ${formatBrl(order.totalBrl)}. Pendiente de cobro.`,
        }),
      ]);

  return {
    ...state,
    products,
    storeOrders: [saved, ...state.storeOrders],
    cashTransactions,
    messages,
    auditLog: paid
      ? prependAudit(state, [
          auditEntry(a.meta, '1', {
            category: 'pago',
            action: 'Registró venta en mostrador',
            target: `${order.id} · ${order.customerName}`,
            newValue: `${formatBrl(order.totalBrl)} · ${paymentLabel(order.payment!.method)}`,
          }),
        ])
      : state.auditLog,
  };
}

export function storeCollect(state: AppData, a: ActionOf<'store/collect'>): AppData {
  const order = state.storeOrders.find((o) => o.id === a.payload.orderId);
  if (!order || order.status !== 'pendiente') return state;
  const method: PaymentMethod = a.payload.method;

  return {
    ...state,
    storeOrders: state.storeOrders.map((o) =>
      o.id === order.id
        ? { ...o, status: 'entregado', payment: { method, paidAt: a.meta.now, confirmedBy: a.meta.actor.name } }
        : o
    ),
    cashTransactions: [
      makeCashTx(a.meta, '1', {
        concept: `Tienda: ${itemsSummary(order)}`,
        clientName: order.customerName,
        paymentMethod: method,
        amountBrl: order.totalBrl,
        type: 'tienda',
        refId: order.id,
      }),
      ...state.cashTransactions,
    ],
    messages: prependMessages(
      state,
      clientMessage(a.meta, 'c', order.clientId, {
        category: 'tienda',
        title: `Pedido ${order.id} entregado`,
        body: `Gracias por tu compra, ${firstName(order.customerName)}. Pagaste ${formatBrl(order.totalBrl)} con ${paymentLabel(method)}.`,
      })
    ),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'pago',
        action: 'Cobró y entregó pedido de tienda',
        target: `${order.id} · ${order.customerName}`,
        newValue: `${formatBrl(order.totalBrl)} · ${paymentLabel(method)}`,
      }),
    ]),
  };
}

/** Cancela un pedido pendiente y devuelve el stock reservado. */
export function storeCancel(state: AppData, a: ActionOf<'store/cancel'>): AppData {
  const order = state.storeOrders.find((o) => o.id === a.payload.orderId);
  if (!order || order.status !== 'pendiente') return state;

  const products = state.products.map((p) => {
    const qty = order.items.filter((i) => i.productId === p.id).reduce((s, i) => s + i.qty, 0);
    return qty > 0 ? { ...p, stock: p.stock + qty } : p;
  });

  const byClient = a.meta.actor.role === 'cliente';
  return {
    ...state,
    products,
    storeOrders: state.storeOrders.map((o) => (o.id === order.id ? { ...o, status: 'cancelado' } : o)),
    messages: prependMessages(state, [
      ...(byClient
        ? []
        : clientMessage(a.meta, 'c', order.clientId, {
            category: 'tienda',
            title: `Pedido ${order.id} cancelado`,
            body: `Tu pedido (${itemsSummary(order)}) fue cancelado por el personal.`,
          })),
      staffMessage(a.meta, 's', {
        category: 'tienda',
        title: `Pedido ${order.id} cancelado`,
        body: `${order.customerName} · ${formatBrl(order.totalBrl)}${byClient ? ' (cancelado por el cliente)' : ''}.`,
      }),
    ]),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'sistema',
        action: 'Canceló pedido de tienda',
        target: `${order.id} · ${order.customerName}`,
        oldValue: formatBrl(order.totalBrl),
      }),
    ]),
  };
}

export function storeToggleActive(state: AppData, a: ActionOf<'store/toggleActive'>): AppData {
  const p = state.products.find((x) => x.id === a.payload.productId);
  if (!p) return state;
  return {
    ...state,
    products: mapProduct(state, p.id, (x) => ({ ...x, active: !x.active })),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'sistema',
        action: p.active ? 'Ocultó producto de la tienda' : 'Publicó producto en la tienda',
        target: p.name,
        oldValue: p.active ? 'Publicado' : 'Oculto',
        newValue: p.active ? 'Oculto' : 'Publicado',
      }),
    ]),
  };
}

export function storeSetStock(state: AppData, a: ActionOf<'store/setStock'>): AppData {
  const p = state.products.find((x) => x.id === a.payload.productId);
  const stock = Math.floor(a.payload.stock);
  if (!p || !Number.isFinite(stock) || stock < 0 || stock === p.stock) return state;
  return {
    ...state,
    products: mapProduct(state, p.id, (x) => ({ ...x, stock })),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'sistema',
        action: 'Ajustó stock de producto',
        target: p.name,
        oldValue: String(p.stock),
        newValue: String(stock),
      }),
    ]),
  };
}

export function storeUpdatePrice(state: AppData, a: ActionOf<'store/updatePrice'>): AppData {
  const p = state.products.find((x) => x.id === a.payload.productId);
  const priceBrl = round2(a.payload.priceBrl);
  if (!p || !(priceBrl > 0) || priceBrl === p.priceBrl) return state;
  return {
    ...state,
    products: mapProduct(state, p.id, (x) => ({ ...x, priceBrl })),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'precio',
        action: 'Editó precio de producto',
        target: p.name,
        oldValue: formatBrl(p.priceBrl),
        newValue: formatBrl(priceBrl),
      }),
    ]),
  };
}

export function updateServicePrice(state: AppData, a: ActionOf<'service/updatePrice'>): AppData {
  const s = state.services.find((x) => x.id === a.payload.serviceId);
  const priceBrl = round2(a.payload.priceBrl);
  if (!s || !(priceBrl > 0) || priceBrl === s.priceBrl) return state;
  return {
    ...state,
    services: state.services.map((x) => (x.id === s.id ? { ...x, priceBrl } : x)),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'precio',
        action: 'Editó precio de servicio',
        target: s.name,
        oldValue: formatBrl(s.priceBrl),
        newValue: formatBrl(priceBrl),
      }),
    ]),
  };
}

export function couponAdd(state: AppData, a: ActionOf<'coupon/add'>): AppData {
  const { coupon } = a.payload;
  if (!coupon.code || state.dynamicCoupons.some((c) => c.code === coupon.code || c.id === coupon.id)) return state;
  if (!(coupon.value > 0) || (coupon.discountType === 'percent' && coupon.value > 100)) return state;
  return {
    ...state,
    dynamicCoupons: [{ ...coupon, usedCount: 0 }, ...state.dynamicCoupons],
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'porcentaje',
        action: 'Creó cupón',
        target: coupon.code,
        newValue: `${couponValueLabel(coupon)} · vence ${coupon.expiresAt} · ${
          coupon.maxUses === null ? 'usos ilimitados' : `${coupon.maxUses} uso/s`
        }`,
      }),
    ]),
  };
}

export function couponToggle(state: AppData, a: ActionOf<'coupon/toggle'>): AppData {
  const c = state.dynamicCoupons.find((x) => x.id === a.payload.id);
  if (!c) return state;
  return {
    ...state,
    dynamicCoupons: state.dynamicCoupons.map((x) => (x.id === c.id ? { ...x, active: !x.active } : x)),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'porcentaje',
        action: c.active ? 'Pausó cupón' : 'Reactivó cupón',
        target: c.code,
        oldValue: c.active ? 'Activo' : 'Pausado',
        newValue: c.active ? 'Pausado' : 'Activo',
      }),
    ]),
  };
}

export function couponDelete(state: AppData, a: ActionOf<'coupon/delete'>): AppData {
  const c = state.dynamicCoupons.find((x) => x.id === a.payload.id);
  if (!c) return state;
  return {
    ...state,
    dynamicCoupons: state.dynamicCoupons.filter((x) => x.id !== c.id),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'porcentaje',
        action: 'Eliminó cupón',
        target: c.code,
        oldValue: `${couponValueLabel(c)} · ${c.usedCount} uso/s`,
      }),
    ]),
  };
}

/** Cierre de caja: archiva los movimientos abiertos en un cierre y deja la caja en cero. */
export function cashClose(state: AppData, a: ActionOf<'cash/close'>): AppData {
  const txs = state.cashTransactions;
  if (txs.length === 0) return state;
  const byMethod: CashClosure['byMethod'] = {};
  for (const t of txs) byMethod[t.paymentMethod] = round2((byMethod[t.paymentMethod] ?? 0) + t.amountBrl);
  const totalBrl = round2(txs.reduce((s, t) => s + t.amountBrl, 0));

  const closure: CashClosure = {
    id: `${a.meta.id}:close`,
    closedAt: a.meta.now,
    closedBy: a.meta.actor.name,
    totalBrl,
    count: txs.length,
    byMethod,
    transactions: txs,
  };

  return {
    ...state,
    cashTransactions: [],
    cashClosures: [closure, ...state.cashClosures].slice(0, MAX_CLOSURES),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'pago',
        action: 'Cerró caja',
        target: `${txs.length} movimiento/s`,
        newValue: formatBrl(totalBrl),
      }),
    ]),
  };
}
