import React, { useMemo, useState } from 'react';
import { CheckCircle2, Minus, PackageCheck, Pencil, Plus, ShoppingBag, ShoppingCart, Sparkles, X } from 'lucide-react';
import { PaymentMethodPicker } from '../components/PaymentMethodPicker';
import { PriceDisplay } from '../components/PriceDisplay';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT, LABEL } from '../components/styles';
import { EmptyState, FlashMessage, Modal } from '../components/ui';
import { useApp } from '../context/app-context';
import { STORE_CATEGORIES, paymentLabel } from '../data/catalog';
import { useFlash } from '../hooks/useFlash';
import { formatDateTime } from '../lib/dates';
import { round2 } from '../lib/pricing';
import { convertFromBrl, formatBrl, formatUsd, formatVes } from '../services/currencyService';
import { ordersForViewer } from '../state/selectors';
import type { PaymentMethod, StoreOrder, StoreProduct } from '../types';

const STATUS_STYLE: Record<StoreOrder['status'], string> = {
  pendiente: 'text-amber-300',
  entregado: 'text-emerald-400',
  cancelado: 'text-zinc-500',
};
const STATUS_LABEL: Record<StoreOrder['status'], string> = {
  pendiente: 'Pendiente de pago',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};

/** Ajustes de un producto (gerente/admin): publicado, stock y precio. */
const ProductAdminModal: React.FC<{ product: StoreProduct; onClose: () => void }> = ({ product, onClose }) => {
  const { toggleProductActive, setProductStock, updateProductPrice } = useApp();
  const [stock, setStock] = useState(String(product.stock));
  const [price, setPrice] = useState(String(product.priceBrl));
  const { flash, report } = useFlash();

  return (
    <Modal open onClose={onClose} title={product.name} subtitle="Inventario y precio" icon={<Pencil className="w-4 h-4 text-red-400" />}>
      <div className="space-y-3">
        <button
          onClick={() => report(toggleProductActive(product.id), product.active ? 'Producto oculto de la tienda.' : 'Producto publicado.')}
          className={`${BTN_SECONDARY} w-full py-2 text-[13px]`}
        >
          {product.active ? 'Ocultar de la tienda' : 'Publicar en la tienda'}
        </button>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            report(setProductStock(product.id, Number(stock)), 'Stock actualizado.');
          }}
        >
          <div className="flex-1">
            <label htmlFor="pa-stock" className={LABEL}>Stock (unidades)</label>
            <input id="pa-stock" type="number" min="0" step="1" inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value)} className={INPUT} />
          </div>
          <button type="submit" className={`${BTN_PRIMARY} px-3 py-2 text-[12px]`}>
            Guardar
          </button>
        </form>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            report(updateProductPrice(product.id, Number(price.replace(',', '.'))), 'Precio actualizado.');
          }}
        >
          <div className="flex-1">
            <label htmlFor="pa-price" className={LABEL}>Precio (R$)</label>
            <input id="pa-price" type="number" min="0" step="0.5" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className={INPUT} />
          </div>
          <button type="submit" className={`${BTN_PRIMARY} px-3 py-2 text-[12px]`}>
            Guardar
          </button>
        </form>
        <p className="text-[11.5px] text-zinc-500">Cada cambio queda en la bitácora.</p>
        <FlashMessage flash={flash} />
      </div>
    </Modal>
  );
};

/** Cobrar un pedido pendiente con el método real. */
const CollectModal: React.FC<{ order: StoreOrder; onClose: () => void }> = ({ order, onClose }) => {
  const { collectOrder } = useApp();
  const [method, setMethod] = useState<PaymentMethod>('pix_brl');
  const { flash, report } = useFlash();
  return (
    <Modal
      open
      onClose={onClose}
      title={`Cobrar ${order.id}`}
      subtitle={order.customerName}
      icon={<PackageCheck className="w-4 h-4 text-emerald-400" />}
      footer={
        <button
          onClick={() => {
            if (report(collectOrder(order.id, method))) onClose();
          }}
          className={`${BTN_PRIMARY} w-full py-2.5 text-[13px]`}
        >
          Cobrar {formatBrl(order.totalBrl)} y entregar
        </button>
      }
    >
      <div className="space-y-3">
        <ul className="text-[12.5px] text-zinc-300 space-y-0.5">
          {order.items.map((i) => (
            <li key={i.productId} className="flex justify-between">
              <span>
                {i.qty}× {i.name}
              </span>
              <span>{formatBrl(round2(i.qty * i.priceBrl))}</span>
            </li>
          ))}
        </ul>
        <PaymentMethodPicker value={method} onChange={setMethod} label="¿Cómo pagó?" />
        <FlashMessage flash={flash} />
      </div>
    </Modal>
  );
};

const CartSheet: React.FC<{ onClose: () => void; onOrdered: (o: StoreOrder) => void }> = ({ onClose, onOrdered }) => {
  const { data, cart, updateCartQty, checkoutCart, rates, isStaff, session, setLoginOpen } = useApp();
  const [method, setMethod] = useState<PaymentMethod>('efectivo_brl');
  const [customerName, setCustomerName] = useState('');
  const { flash, report } = useFlash();

  const rows = cart
    .map((ci) => {
      const product = data.products.find((p) => p.id === ci.productId);
      return product ? { product, qty: ci.qty, lineBrl: round2(product.priceBrl * ci.qty) } : null;
    })
    .filter((r): r is { product: StoreProduct; qty: number; lineBrl: number } => r !== null);
  const totals = convertFromBrl(round2(rows.reduce((s, r) => s + r.lineBrl, 0)), rates);

  const checkout = () => {
    if (!isStaff && !session.loggedIn) {
      onClose();
      setLoginOpen(true);
      return;
    }
    const res = checkoutCart(isStaff ? { method, customerName } : {});
    if (report(res) && res.ok) onOrdered(res.order);
  };

  return (
    <Modal open onClose={onClose} title={isStaff ? 'Venta en mostrador' : 'Tu carrito'} icon={<ShoppingCart className="w-4 h-4 text-red-400" />}>
      {rows.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-zinc-400">El carrito está vacío.</p>
      ) : (
        <div className="space-y-3">
          {rows.map(({ product, qty, lineBrl }) => (
            <div key={product.id} className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-white truncate">{product.name}</div>
                <div className="text-[11.5px] text-zinc-400">
                  {formatBrl(lineBrl)} · quedan {product.stock}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => updateCartQty(product.id, -1)}
                  aria-label={`Quitar uno de ${product.name}`}
                  className="h-8 w-8 rounded-lg bg-zinc-800 flex items-center justify-center text-white"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-5 text-center text-[13px] font-bold text-white">{qty}</span>
                <button
                  onClick={() => updateCartQty(product.id, 1)}
                  disabled={qty >= product.stock}
                  aria-label={`Agregar uno de ${product.name}`}
                  className="h-8 w-8 rounded-lg bg-red-600 disabled:opacity-40 flex items-center justify-center text-white"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
          <div className="rounded-2xl bg-black/50 border border-zinc-800 p-3 grid grid-cols-3 gap-2 text-center">
            {[
              { l: 'Reais', v: formatBrl(totals.brl), c: 'text-white' },
              { l: 'Dólares', v: formatUsd(totals.usd), c: 'text-emerald-400' },
              { l: 'Bolívares', v: formatVes(totals.ves), c: 'text-red-400' },
            ].map((t) => (
              <div key={t.l}>
                <div className="text-[10.5px] text-zinc-500">{t.l}</div>
                <div className={`font-display font-bold text-[14px] ${t.c}`}>{t.v}</div>
              </div>
            ))}
          </div>
          {isStaff && (
            <>
              <div>
                <label htmlFor="pos-name" className={LABEL}>Cliente (opcional)</label>
                <input id="pos-name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Venta en mostrador" className={INPUT} />
              </div>
              <PaymentMethodPicker value={method} onChange={setMethod} label="¿Cómo pagó?" />
            </>
          )}
          <FlashMessage flash={flash} />
          <button onClick={checkout} className={`${BTN_PRIMARY} w-full py-3 font-display text-[14px] uppercase tracking-wide`}>
            {isStaff ? `Cobrar ${formatBrl(totals.brl)}` : session.loggedIn ? 'Pedir y pagar en caja' : 'Entrar para pedir'}
          </button>
        </div>
      )}
    </Modal>
  );
};

const OrderRow: React.FC<{ order: StoreOrder; staff: boolean; onCollect?: (o: StoreOrder) => void }> = ({ order, staff, onCollect }) => {
  const { cancelOrder } = useApp();
  const { flash, report } = useFlash();
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2.5 space-y-1.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[13px] font-bold text-white truncate">
            {order.id} {staff && <span className="text-zinc-400 font-medium">· {order.customerName}</span>}
          </div>
          <div className="text-[11.5px] text-zinc-400 truncate">{order.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</div>
          <div className="text-[11px] text-zinc-500">
            {formatDateTime(order.createdAt)}
            {order.payment ? ` · ${paymentLabel(order.payment.method)}` : ''}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-[13px] font-display font-bold text-white">{formatBrl(order.totalBrl)}</div>
          <div className={`text-[10.5px] uppercase font-bold ${STATUS_STYLE[order.status]}`}>{STATUS_LABEL[order.status]}</div>
        </div>
      </div>
      {order.status === 'pendiente' && (
        <div className="flex items-center gap-1.5">
          {staff && onCollect && (
            <button onClick={() => onCollect(order)} className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[12px] font-bold">
              Cobrar y entregar
            </button>
          )}
          {confirm ? (
            <>
              <button onClick={() => report(cancelOrder(order.id))} className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-[12px] font-bold">
                Sí, cancelar
              </button>
              <button onClick={() => setConfirm(false)} className="px-2.5 py-1.5 rounded-lg bg-zinc-800 text-zinc-200 text-[12px] font-bold">
                No
              </button>
            </>
          ) : (
            <button onClick={() => setConfirm(true)} className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 text-[12px] font-bold">
              Cancelar pedido
            </button>
          )}
        </div>
      )}
      <FlashMessage flash={flash} />
    </div>
  );
};

export const StoreScreen: React.FC = () => {
  const { data, cart, cartCount, addToCart, updateCartQty, can, isStaff, session } = useApp();
  const canManage = can('canManageStore');
  const canDispatch = can('canDispatchStore');
  const [tab, setTab] = useState<'catalogo' | 'pedidos'>('catalogo');
  const [category, setCategory] = useState<string>('todos');
  const [cartOpen, setCartOpen] = useState(false);
  const [lastOrder, setLastOrder] = useState<StoreOrder | null>(null);
  const [editing, setEditing] = useState<StoreProduct | null>(null);
  const [collecting, setCollecting] = useState<StoreOrder | null>(null);
  const { flash, report } = useFlash();

  const products = useMemo(
    () => data.products.filter((p) => (canManage || p.active) && (category === 'todos' || p.category === category)),
    [data.products, canManage, category]
  );
  const orders = useMemo(() => ordersForViewer(data.storeOrders, session), [data.storeOrders, session]);
  const pending = orders.filter((o) => o.status === 'pendiente');

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-[20px] text-white leading-tight">Tienda oficial</h1>
          <p className="text-[12px] text-zinc-400 mt-0.5">{isStaff ? 'Ventas, pedidos e inventario' : 'Pide aquí y retira en caja'}</p>
        </div>
        {(canDispatch || !isStaff) && (
          <button
            onClick={() => setCartOpen(true)}
            className="relative px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[12px] font-bold flex items-center gap-1.5 shrink-0"
            aria-label={`Carrito, ${cartCount} producto(s)`}
          >
            <ShoppingCart className="w-4 h-4" />
            {isStaff ? 'Venta' : 'Carrito'}
            {cartCount > 0 && <span className="px-1.5 rounded-full bg-black/35 text-[11px] font-bold">{cartCount}</span>}
          </button>
        )}
      </div>

      {lastOrder && (
        <div role="status" className="rounded-2xl bg-emerald-950/40 border border-emerald-500/45 p-3 text-[12px] text-emerald-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {lastOrder.payment ? (
                <>
                  Venta <strong>{lastOrder.id}</strong> cobrada ({formatBrl(lastOrder.totalBrl)}).
                </>
              ) : (
                <>
                  Pedido <strong>{lastOrder.id}</strong> recibido. Paga y retira en caja.
                </>
              )}
            </span>
          </div>
          <button onClick={() => setLastOrder(null)} aria-label="Cerrar aviso" className="text-emerald-300">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {(isStaff || orders.length > 0) && (
        <div className="grid grid-cols-2 gap-1.5 bg-zinc-900/90 border border-zinc-800 rounded-xl p-1" role="tablist">
          <button
            role="tab"
            aria-selected={tab === 'catalogo'}
            onClick={() => setTab('catalogo')}
            className={`py-2 rounded-lg text-[12.5px] font-bold ${tab === 'catalogo' ? 'bg-red-600 text-white' : 'text-zinc-400'}`}
          >
            Catálogo
          </button>
          <button
            role="tab"
            aria-selected={tab === 'pedidos'}
            onClick={() => setTab('pedidos')}
            className={`py-2 rounded-lg text-[12.5px] font-bold flex items-center justify-center gap-1.5 ${tab === 'pedidos' ? 'bg-red-600 text-white' : 'text-zinc-400'}`}
          >
            {isStaff ? 'Pedidos' : 'Mis pedidos'}
            {pending.length > 0 && <span className="px-1.5 rounded-full bg-black/30 text-[11px]">{pending.length}</span>}
          </button>
        </div>
      )}

      {tab === 'catalogo' ? (
        <>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {STORE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategory(cat.id)}
                aria-pressed={category === cat.id}
                className={`px-3 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap border transition-all ${
                  category === cat.id ? 'bg-red-600 border-red-500 text-white' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <FlashMessage flash={flash} />

          {products.length === 0 ? (
            <EmptyState icon={<ShoppingBag className="w-8 h-8" />} title="No hay productos en esta categoría" />
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {products.map((prod) => {
                const inCart = cart.find((c) => c.productId === prod.id);
                const soldOut = prod.stock === 0;
                const sellable = prod.active && !soldOut && (canDispatch || !isStaff);
                return (
                  <article
                    key={prod.id}
                    className={`rounded-2xl bg-[#121216] border overflow-hidden flex flex-col ${
                      prod.active && !soldOut ? 'border-zinc-800' : 'border-zinc-800/50 opacity-70'
                    }`}
                  >
                    {prod.image ? (
                      <div className="h-24 w-full bg-black relative overflow-hidden">
                        <img src={prod.image} alt="" className="w-full h-full object-cover" />
                        {prod.badge && (
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 border border-red-500/40 text-[10.5px] font-bold uppercase text-red-300">
                            {prod.badge}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="h-20 w-full carbon-surface border-b border-zinc-800/80 relative flex items-center justify-center">
                        <Sparkles className="w-6 h-6 text-red-400" />
                        {prod.badge && (
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-red-600/20 border border-red-500/35 text-[10.5px] font-bold uppercase text-red-300">
                            {prod.badge}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <h2 className="text-[12.5px] font-bold text-white leading-tight">{prod.name}</h2>
                        <p className="text-[11px] text-zinc-400 mt-0.5 line-clamp-2 leading-snug">{prod.description}</p>
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-end justify-between gap-1">
                          <PriceDisplay priceBrl={prod.priceBrl} align="left" size="sm" compact />
                          <span className={`text-[10.5px] ${soldOut ? 'text-red-400' : 'text-zinc-500'}`}>
                            {!prod.active ? 'Oculto' : soldOut ? 'Agotado' : canManage ? `Stock ${prod.stock}` : prod.stock <= 3 ? `Quedan ${prod.stock}` : 'Disponible'}
                          </span>
                        </div>
                        {inCart ? (
                          <div className="flex items-center justify-between bg-zinc-900 border border-red-500/40 rounded-lg p-0.5">
                            <button
                              onClick={() => updateCartQty(prod.id, -1)}
                              aria-label={`Quitar uno de ${prod.name}`}
                              className="h-7 w-7 rounded-md bg-zinc-800 flex items-center justify-center text-white"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-[12px] font-bold text-white">{inCart.qty}</span>
                            <button
                              onClick={() => report(addToCart(prod.id))}
                              aria-label={`Agregar uno de ${prod.name}`}
                              className="h-7 w-7 rounded-md bg-red-600 flex items-center justify-center text-white"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            disabled={!sellable}
                            onClick={() => report(addToCart(prod.id))}
                            className="w-full py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-[12px] font-bold transition-colors"
                          >
                            {soldOut ? 'Sin stock' : !prod.active ? 'Oculto' : isStaff ? '+ Venta' : 'Agregar'}
                          </button>
                        )}
                        {canManage && (
                          <button
                            onClick={() => setEditing(prod)}
                            className="w-full py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300 text-[11.5px] font-bold flex items-center justify-center gap-1"
                          >
                            <Pencil className="w-3 h-3" /> Gestionar
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <section className="space-y-2">
          {orders.length === 0 ? (
            <EmptyState icon={<ShoppingBag className="w-8 h-8" />} title="Sin pedidos todavía" />
          ) : (
            orders.slice(0, 40).map((o) => <OrderRow key={o.id} order={o} staff={isStaff} onCollect={canDispatch ? setCollecting : undefined} />)
          )}
        </section>
      )}

      {cartOpen && (
        <CartSheet
          onClose={() => setCartOpen(false)}
          onOrdered={(o) => {
            setLastOrder(o);
            setCartOpen(false);
          }}
        />
      )}
      {editing && <ProductAdminModal product={data.products.find((p) => p.id === editing.id) ?? editing} onClose={() => setEditing(null)} />}
      {collecting && <CollectModal order={collecting} onClose={() => setCollecting(null)} />}
    </div>
  );
};
