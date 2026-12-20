import React, { useRef } from 'react';

interface TabsProps<T extends string> {
  tabs: ReadonlyArray<{ id: T; label: string; count?: number }>;
  active: T;
  onChange: (id: T) => void;
  label: string;
  /** `main`: barra del panel, con píldora roja. `sub`: pestañas dentro de un módulo. */
  variant?: 'main' | 'sub';
  className?: string;
}

/** Pestañas con píldora deslizante. Parten una pantalla larga en secciones cortas. */
export function Tabs<T extends string>({ tabs, active, onChange, label, variant = 'main', className = '' }: TabsProps<T>) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const n = tabs.length;
  const index = Math.max(0, tabs.findIndex((t) => t.id === active));
  const main = variant === 'main';

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (index + step + n) % n;
    onChange(tabs[next].id);
    buttons.current[next]?.focus();
  };

  return (
    <div className={`overflow-x-auto no-scrollbar rounded-full border border-zinc-800 ${main ? 'bg-zinc-900' : 'bg-black/40'} ${className}`}>
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="relative grid p-1"
        style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, minWidth: `${n * 5}rem` }}
      >
        <span
          aria-hidden="true"
          className={`tab-pill absolute inset-y-1 left-1 rounded-full ${main ? 'bg-red-600 shadow-[0_6px_16px_-6px_rgba(220,38,38,0.9)]' : 'bg-zinc-800'}`}
          style={{ width: `calc((100% - 0.5rem) / ${n})`, transform: `translateX(${index * 100}%)` }}
        />
        {tabs.map((t, i) => {
          const selected = t.id === active;
          return (
            <button
              key={t.id}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(t.id)}
              className={`relative min-w-0 px-2 flex items-center justify-center gap-1.5 text-[13px] font-bold transition-colors ${main ? 'h-10' : 'h-9'} ${
                selected ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span className="truncate">{t.label}</span>
              {!!t.count && (
                <span
                  className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10.5px] leading-[18px] text-center text-white shrink-0 ${
                    selected && main ? 'bg-black/35' : 'bg-red-600'
                  }`}
                >
                  {t.count > 99 ? '99+' : t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
