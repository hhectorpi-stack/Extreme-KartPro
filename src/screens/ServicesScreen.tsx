import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, Clock, Pencil, Plus, Search } from 'lucide-react';
import { PriceDisplay } from '../components/PriceDisplay';
import { FlashMessage } from '../components/ui';
import { useApp } from '../context/app-context';
import { useFlash } from '../hooks/useFlash';
import { ADDONS_CATALOG, SERVICE_CATEGORIES } from '../data/catalog';
import { convertFromBrl, formatBrl, formatUsd, formatVes } from '../services/currencyService';

export const ServicesScreen: React.FC = () => {
  const { data, updateServicePrice, can, goToBookingWithService, rates } = useApp();
  const services = data.services;
  const canEditServices = can('canEditServices');
  const { flash, report } = useFlash();
  const [category, setCategory] = useState<string>('todos');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(() => services.find((s) => s.popular)?.id ?? services[0]?.id ?? null);
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((s) => {
      const catOk = category === 'todos' || s.category === category;
      const qOk =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.includes.some((i) => i.toLowerCase().includes(q));
      return catOk && qOk;
    });
  }, [services, category, query]);

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      {/* Encabezado (sin exponer tasas/divisor públicamente) */}
      <div>
        <h1 className="font-display font-bold text-[20px] text-white leading-tight">
          Menú de Servicios
        </h1>
        <p className="text-[11px] text-zinc-400 mt-0.5">
          Precios de referencia en Reais, Dólares y Bolívares
        </p>
      </div>

      {/* Buscador */}
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar lavado, cera, motor, ozono..."
          className="w-full rounded-xl bg-zinc-900/90 border border-zinc-800 pl-9 pr-3 py-2.5 text-[12.5px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
        />
      </div>

      {/* Filtros de categoría */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {SERVICE_CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-all border ${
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

      {/* Tarjetas de servicios */}
      <div className="space-y-2.5">
        {filtered.map((service) => {
          const expanded = expandedId === service.id;
          return (
            <article
              key={service.id}
              className={`rounded-2xl border transition-all overflow-hidden ${
                service.popular
                  ? 'bg-[#141419] border-red-500/35'
                  : 'bg-[#121216] border-zinc-800'
              }`}
            >
              <div
                onClick={() => setExpandedId(expanded ? null : service.id)}
                className="p-3.5 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="font-display font-bold text-[15.5px] text-white leading-tight">
                        {service.name}
                      </h2>
                      {service.badge && (
                        <span className="px-1.5 py-0.5 rounded-md bg-red-600/20 border border-red-500/35 text-[10.5px] font-bold uppercase tracking-wider text-red-300">
                          {service.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                      {service.description}
                    </p>
                    <div className="flex items-center gap-3 mt-2 text-[10.5px] text-zinc-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-red-400" />
                        {service.durationMin} min
                      </span>
                      <span className="inline-flex items-center gap-1 text-zinc-500">
                        {expanded ? 'Ocultar detalles' : 'Ver incluye'}
                        <ChevronDown
                          className={`w-3 h-3 transition-transform ${expanded ? 'rotate-180' : ''}`}
                        />
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0">
                    <PriceDisplay priceBrl={service.priceBrl} />
                  </div>
                </div>
              </div>

              {expanded && (
                <div className="px-3.5 pb-3.5 pt-2.5 border-t border-zinc-800/80 space-y-3 bg-black/25">
                  <ul className="space-y-1.5">
                    {service.includes.map((item) => (
                      <li key={item} className="flex items-center gap-2 text-[11.5px] text-zinc-300">
                        <Check className="w-3.5 h-3.5 text-red-400 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {canEditServices ? (
                      editingPriceId === service.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            aria-label={`Nuevo precio de ${service.name} en R$`}
                            value={priceDraft}
                            onChange={(e) => setPriceDraft(e.target.value)}
                            className="w-20 rounded-lg bg-black/60 border border-red-500/50 px-2 py-1 text-[11.5px] text-white"
                          />
                          <button
                            onClick={() => {
                              const n = parseFloat(priceDraft.replace(',', '.'));
                              if (report(updateServicePrice(service.id, n), `Precio de ${service.name} actualizado.`)) {
                                setEditingPriceId(null);
                              }
                            }}
                            className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10.5px] font-bold"
                          >
                            OK
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setEditingPriceId(service.id);
                            setPriceDraft(String(service.priceBrl));
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-[10.5px] font-semibold text-zinc-200 flex items-center gap-1"
                        >
                          <Pencil className="w-3 h-3 text-red-400" />
                          Editar precio
                        </button>
                      )
                    ) : (
                      <div className="text-[11px] text-zinc-500">
                        * Precio base Sedán. SUV/Pick-up ajustan al reservar.
                      </div>
                    )}
                    <button
                      onClick={() => goToBookingWithService(service.id)}
                      className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 active:scale-95 text-white text-[11.5px] font-bold shrink-0 transition-all"
                    >
                      Reservar
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}

        <FlashMessage flash={flash} />

        {filtered.length === 0 && (
          <div className="rounded-2xl bg-zinc-900/50 border border-zinc-800 p-6 text-center text-[12px] text-zinc-400 space-y-1">
            <div className="font-semibold text-zinc-200">
              {services.length === 0
                ? 'Sin servicios cargados'
                : `No encontramos servicios con "${query}".`}
            </div>
            {services.length === 0 && (
              <p className="text-[11px] text-zinc-500">
                El administrador debe cargar el menú de servicios.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Adicionales */}
      <section className="pt-2 space-y-2.5">
        <div className="flex items-center gap-1.5">
          <Plus className="w-4 h-4 text-red-400" />
          <h2 className="font-display font-bold text-[15px] text-white">
            Servicios Adicionales
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {ADDONS_CATALOG.map((addon) => {
            const c = convertFromBrl(addon.priceBrl, rates);
            return (
              <div
                key={addon.id}
                className="rounded-2xl bg-[#121216] border border-zinc-800 p-2.5 flex flex-col justify-between gap-1.5"
              >
                <div>
                  <div className="text-[12px] font-bold text-white leading-tight">{addon.name}</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5 leading-snug">{addon.description}</div>
                </div>
                <div className="pt-1 border-t border-zinc-800/80">
                  <div className="text-[12px] font-display font-bold text-red-400">
                    +{formatBrl(c.brl)}
                  </div>
                  <div className="text-[10.5px] text-zinc-500">
                    {formatUsd(c.usd)} · {formatVes(c.ves)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
