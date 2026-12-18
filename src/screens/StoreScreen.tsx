import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  X,
} from 'lucide-react';
import { PriceDisplay } from '../components/PriceDisplay';
import { useApp } from '../context/AppContext';
import { STORE_CATEGORIES } from '../data/catalog';
import { convertFromBrl, formatBrl, formatUsd, formatVes } from '../services/currencyService';

export const StoreScreen: React.FC = () => {
  const {
    products,
    cart,
    cartCount,
    addToCart,
    updateCartQty,
    checkoutCart,
    toggleProductStock,
    storeOrders,
    rates,
    roleConfig,
  } = useApp();

  const canManageStore = roleConfig.permissions.canManageStore;
  const [category, setCategory] = useState<string>('todos');
  const [cartOpen, setCartOpen] = useState(false);
  const [lastOrderId, setLastOrderId] = useState<string | null>(null);

  const filtered = useMemo(
    () => products.filter((p) => category === 'todos' || p.category === category),
    [products, category]
  );

  const cartDetails = useMemo(() => {
    const rows = cart
      .map((ci) => {
        const product = products.find((p) => p.id === ci.productId);
        if (!product) return null;
        return { product, qty: ci.qty, lineBrl: product.priceBrl * ci.qty };
      })
      .filter(Boolean) as Array<{ product: (typeof products)[number]; qty: number; lineBrl: number }>;

    const totalBrl = Number(rows.reduce((sum, r) => sum + r.lineBrl, 0).toFixed(2));
    return { rows, totals: convertFromBrl(totalBrl, rates) };
  }, [cart, products, rates]);

  const handleCheckout = () => {
    const order = checkoutCart();
    if (order) {
      setLastOrderId(order.id);
      setCartOpen(false);
    }
  };

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-[20px] text-white leading-tight">
            Tienda Oficial
          </h1>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Merch, cuidado automotriz y bebidas en caja
          </p>
        </div>

        <button
          onClick={() => setCartOpen(true)}
          className="relative px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11.5px] font-bold flex items-center gap-1.5 shrink-0"
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          Carrito
          {cartCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-black/35 text-[9.5px] font-bold">
              {cartCount}
            </span>
          )}
        </button>
      </div>

      {lastOrderId && (
        <div className="rounded-2xl bg-emerald-950/40 border border-emerald-500/45 p-3 text-[11.5px] text-emerald-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Pedido <strong>#{lastOrderId}</strong> reservado para retirar en caja.
            </span>
          </div>
          <button onClick={() => setLastOrderId(null)} className="text-emerald-300">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Categorías */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {STORE_CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-all ${
                active
                  ? 'bg-red-600 border-red-500 text-white'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Catálogo */}
      <div className="grid grid-cols-2 gap-2.5">
        {filtered.map((prod) => {
          const inCart = cart.find((c) => c.productId === prod.id);
          return (
            <article
              key={prod.id}
              className={`rounded-2xl bg-[#121216] border overflow-hidden flex flex-col ${
                prod.inStock ? 'border-zinc-800' : 'border-zinc-800/50 opacity-65'
              }`}
            >
              {prod.image ? (
                <div className="h-24 w-full bg-black relative overflow-hidden">
                  <img src={prod.image} alt={prod.name} className="w-full h-full object-cover" />
                  {prod.badge && (
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 border border-red-500/40 text-[8.5px] font-bold uppercase text-red-300">
                      {prod.badge}
                    </span>
                  )}
                </div>
              ) : (
                <div className="h-20 w-full carbon-surface border-b border-zinc-800/80 relative flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-red-400" />
                  {prod.badge && (
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-red-600/20 border border-red-500/35 text-[8.5px] font-bold uppercase text-red-300">
                      {prod.badge}
                    </span>
                  )}
                </div>
              )}

              <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <h2 className="text-[12px] font-bold text-white leading-tight">{prod.name}</h2>
                  <p className="text-[9.5px] text-zinc-400 mt-0.5 line-clamp-2 leading-snug">
                    {prod.description}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-end justify-between gap-1">
                    <PriceDisplay priceBrl={prod.priceBrl} align="left" size="sm" compact />
                    <span className="text-[9px] text-zinc-500">
                      {prod.inStock ? `Stock: ${prod.stock}` : 'Agotado'}
                    </span>
                  </div>

                  {canManageStore ? (
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        onClick={() => toggleProductStock(prod.id)}
                        className={`py-1.5 rounded-lg text-[9.5px] font-bold border ${
                          prod.inStock
                            ? 'bg-zinc-900 border-zinc-700 text-zinc-300'
                            : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                        }`}
                      >
                        {prod.inStock ? 'Pausar' : 'Activar'}
                      </button>
                      <button
                        disabled={!prod.inStock}
                        onClick={() => addToCart(prod.id)}
                        className="py-1.5 rounded-lg bg-red-600 disabled:opacity-40 text-white text-[9.5px] font-bold"
                      >
                        + Venta
                      </button>
                    </div>
                  ) : inCart ? (
                    <div className="flex items-center justify-between bg-zinc-900 border border-red-500/40 rounded-lg p-0.5">
                      <button
                        onClick={() => updateCartQty(prod.id, -1)}
                        className="h-6 w-6 rounded-md bg-zinc-800 flex items-center justify-center text-white"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-[11px] font-bold text-white">{inCart.qty}</span>
                      <button
                        onClick={() => updateCartQty(prod.id, 1)}
                        className="h-6 w-6 rounded-md bg-red-600 flex items-center justify-center text-white"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      disabled={!prod.inStock}
                      onClick={() => addToCart(prod.id)}
                      className="w-full py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-[10.5px] font-bold transition-colors"
                    >
                      {prod.inStock ? 'Agregar' : 'Sin stock'}
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Pedidos recientes */}
      {storeOrders.length > 0 && (
        <section className="space-y-2 pt-1">
          <div className="flex items-center gap-1.5">
            <ShoppingBag className="w-4 h-4 text-red-400" />
            <h2 className="font-display font-bold text-[14.5px] text-white">Pedidos recientes</h2>
          </div>
          {storeOrders.slice(0, 3).map((ord) => (
            <div
              key={ord.id}
              className="rounded-xl bg-[#121216] border border-zinc-800 px-3 py-2.5 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-[12px] font-bold text-white truncate">
                  #{ord.id} · {ord.items.reduce((s, i) => s + i.qty, 0)} producto(s)
                </div>
                <div className="text-[10px] text-zinc-400 truncate">
                  {ord.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[12px] font-display font-bold text-white">
                  {formatBrl(ord.totalBrl)}
                </div>
                <div className="text-[9.5px] text-emerald-400 uppercase font-bold">En caja</div>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Sheet de carrito */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-[420px] max-h-[82dvh] overflow-y-auto no-scrollbar rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h2 className="font-display font-bold text-[16px] text-white">Tu Carrito</h2>
              <button
                onClick={() => setCartOpen(false)}
                className="h-8 w-8 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {cartDetails.rows.length === 0 ? (
              <div className="py-8 text-center text-[12px] text-zinc-400">
                Tu carrito está vacío. Agrega merch, productos o bebidas.
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  {cartDetails.rows.map(({ product, qty, lineBrl }) => (
                    <div
                      key={product.id}
                      className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[12px] font-bold text-white truncate">{product.name}</div>
                        <div className="text-[10.5px] text-zinc-400">{formatBrl(lineBrl)}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => updateCartQty(product.id, -1)}
                          className="h-7 w-7 rounded-lg bg-zinc-800 flex items-center justify-center text-white"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-5 text-center text-[12px] font-bold text-white">{qty}</span>
                        <button
                          onClick={() => updateCartQty(product.id, 1)}
                          className="h-7 w-7 rounded-lg bg-red-600 flex items-center justify-center text-white"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl bg-black/50 border border-zinc-800 p-3 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-[9.5px] text-zinc-500">Reais</div>
                    <div className="font-display font-bold text-[13px] text-white">
                      {formatBrl(cartDetails.totals.brl)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9.5px] text-zinc-500">Dólares</div>
                    <div className="font-display font-bold text-[13px] text-emerald-400">
                      {formatUsd(cartDetails.totals.usd)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9.5px] text-zinc-500">Bolívares</div>
                    <div className="font-display font-bold text-[13px] text-red-400">
                      {formatVes(cartDetails.totals.ves)}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleCheckout}
                  className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-display font-bold text-[14px] uppercase tracking-wide"
                >
                  Confirmar pedido para caja
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
