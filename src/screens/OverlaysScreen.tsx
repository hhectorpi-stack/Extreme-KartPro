import React, { useState } from 'react';
import { Eye, ImagePlus, Link2, Lock, Megaphone, Trash2, Type, Upload } from 'lucide-react';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT, LABEL, SELECT } from '../components/styles';
import { EmptyState, FlashMessage } from '../components/ui';
import { useApp } from '../context/app-context';
import { OVERLAY_SCREENS, buildOverlay, type OverlayInput } from '../context/createActions';
import { useFlash } from '../hooks/useFlash';
import { formatDateTime } from '../lib/dates';
import { compressImage } from '../lib/image';
import { markOverlayClosed, overlayViewerKey } from '../lib/overlaySeen';
import { MAX_OVERLAYS } from '../state/types';
import type { AppOverlay, OverlayAnimation, OverlayAudience } from '../types';
import { assetUrl } from '../lib/assetUrl';

const AUDIENCES: Array<{ id: OverlayAudience; label: string; hint: string }> = [
  { id: 'clientes', label: 'Clientes', hint: 'Clientes e invitados' },
  { id: 'todos', label: 'Todos', hint: 'Clientes y personal' },
  { id: 'personal', label: 'Personal', hint: 'Solo el equipo' },
];

const ANIMATIONS: Array<{ id: OverlayAnimation; label: string }> = [
  { id: 'zoom', label: 'Zoom' },
  { id: 'deslizar', label: 'Desde abajo' },
  { id: 'giro', label: 'Giro' },
];

const EMPTY: OverlayInput = {
  kind: 'imagen',
  title: '',
  body: '',
  imageSrc: '',
  linkType: 'ninguno',
  linkUrl: '',
  linkScreen: 'reservas',
  linkLabel: '',
  audience: 'clientes',
  animation: 'zoom',
};

const chip = (active: boolean) =>
  `py-2 rounded-lg text-[12px] font-bold border transition-colors ${
    active ? 'bg-red-600/25 border-red-500 text-white' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
  }`;

const OverlayForm: React.FC = () => {
  const { session, data, addOverlay, setOverlayPreview } = useApp();
  const [form, setForm] = useState<OverlayInput>(EMPTY);
  const [imageUrl, setImageUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const { flash, report, show } = useFlash();
  const set = <K extends keyof OverlayInput>(key: K, value: OverlayInput[K]) => setForm((f) => ({ ...f, [key]: value }));

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    const res = await compressImage(file);
    setBusy(false);
    if (!res.ok) {
      show(res.error, 'error');
      return;
    }
    setImageUrl('');
    set('imageSrc', res.dataUrl);
  };

  const preview = () => {
    const built = buildOverlay(form, { id: `preview-${Date.now()}`, now: new Date().toISOString(), by: session.name });
    if (report(built)) setOverlayPreview(built.ok ? built.overlay : null);
  };

  const publish = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addOverlay(form);
    if (!report(res, 'Aviso publicado. Aparece al abrir la app.')) return;
    if (res.ok) {
      // Quien lo publica ya lo vio en la vista previa: no se le vuelve a mostrar.
      markOverlayClosed(overlayViewerKey(session), res.overlay.id, [res.overlay.id, ...data.overlays.map((o) => o.id)]);
    }
    setForm(EMPTY);
    setImageUrl('');
  };

  return (
    <form onSubmit={publish} className="rounded-2xl bg-[#121216] border border-red-500/35 p-3.5 space-y-3" data-tour="overlay-form">
      <h2 className="text-[13.5px] font-bold text-white flex items-center gap-1.5">
        <Megaphone className="w-4 h-4 text-red-400" /> Nuevo aviso
      </h2>

      <fieldset className="space-y-1.5">
        <legend className={LABEL}>Tipo</legend>
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" aria-pressed={form.kind === 'imagen'} onClick={() => set('kind', 'imagen')} className={`${chip(form.kind === 'imagen')} flex items-center justify-center gap-1.5`}>
            <ImagePlus className="w-4 h-4" /> Imagen
          </button>
          <button type="button" aria-pressed={form.kind === 'texto'} onClick={() => set('kind', 'texto')} className={`${chip(form.kind === 'texto')} flex items-center justify-center gap-1.5`}>
            <Type className="w-4 h-4" /> Texto
          </button>
        </div>
      </fieldset>

      {form.kind === 'imagen' && (
        <div className="space-y-2">
          <label className="flex items-center justify-center gap-2 w-full py-3 rounded-xl border border-dashed border-zinc-600 bg-black/40 text-[12.5px] font-bold text-zinc-200 cursor-pointer hover:border-red-500/60">
            <Upload className="w-4 h-4 text-red-400" />
            {busy ? 'Procesando imagen…' : form.imageSrc.startsWith('data:') ? 'Cambiar imagen' : 'Subir imagen del teléfono'}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} disabled={busy} />
          </label>
          <div>
            <label htmlFor="ov-imgurl" className={LABEL}>…o pega el enlace de una imagen (https)</label>
            <input
              id="ov-imgurl"
              type="url"
              inputMode="url"
              value={imageUrl}
              placeholder="https://…/promo.jpg"
              onChange={(e) => {
                setImageUrl(e.target.value);
                set('imageSrc', e.target.value.trim());
              }}
              className={INPUT}
            />
          </div>
          {form.imageSrc && (
            <img src={assetUrl(form.imageSrc)} alt="Imagen elegida" className="w-full max-h-44 object-contain rounded-xl bg-black border border-zinc-800" />
          )}
        </div>
      )}

      <div>
        <label htmlFor="ov-title" className={LABEL}>
          {form.kind === 'texto' ? 'Título' : 'Describe la imagen en una frase'}
        </label>
        <input id="ov-title" value={form.title} maxLength={80} onChange={(e) => set('title', e.target.value)} className={INPUT} placeholder={form.kind === 'texto' ? '¡2x1 en encerado este sábado!' : 'Promo de encerado 2x1'} />
      </div>
      <div>
        <label htmlFor="ov-body" className={LABEL}>
          {form.kind === 'texto' ? 'Mensaje' : 'Texto bajo la imagen (opcional)'}
        </label>
        <textarea id="ov-body" rows={3} maxLength={280} value={form.body} onChange={(e) => set('body', e.target.value)} className={`${INPUT} resize-none`} />
        <div className="text-right text-[11px] text-zinc-500">{form.body.length}/280</div>
      </div>

      <fieldset className="space-y-1.5">
        <legend className={`${LABEL} flex items-center gap-1`}>
          <Link2 className="w-3.5 h-3.5" /> Botón o enlace
        </legend>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'ninguno', label: 'Ninguno' },
              { id: 'pantalla', label: 'Pantalla' },
              { id: 'web', label: 'Página web' },
            ] as const
          ).map((o) => (
            <button key={o.id} type="button" aria-pressed={form.linkType === o.id} onClick={() => set('linkType', o.id)} className={chip(form.linkType === o.id)}>
              {o.label}
            </button>
          ))}
        </div>
        {form.linkType === 'pantalla' && (
          <select aria-label="Pantalla de destino" value={form.linkScreen} onChange={(e) => set('linkScreen', e.target.value as OverlayInput['linkScreen'])} className={SELECT}>
            {OVERLAY_SCREENS.filter((s) => s.id !== 'fidelidad' || data.features.rewards).map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        )}
        {form.linkType === 'web' && (
          <input aria-label="Dirección web" type="url" inputMode="url" value={form.linkUrl} onChange={(e) => set('linkUrl', e.target.value)} placeholder="https://instagram.com/…" className={INPUT} />
        )}
        {form.linkType !== 'ninguno' && (
          <input aria-label="Texto del botón" value={form.linkLabel} maxLength={30} onChange={(e) => set('linkLabel', e.target.value)} placeholder="Texto del botón (Ver más)" className={INPUT} />
        )}
      </fieldset>

      <fieldset className="space-y-1.5">
        <legend className={LABEL}>Quién lo ve</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {AUDIENCES.map((a) => (
            <button key={a.id} type="button" title={a.hint} aria-pressed={form.audience === a.id} onClick={() => set('audience', a.id)} className={chip(form.audience === a.id)}>
              {a.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-1.5">
        <legend className={LABEL}>Cómo entra</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {ANIMATIONS.map((a) => (
            <button key={a.id} type="button" aria-pressed={form.animation === a.id} onClick={() => set('animation', a.id)} className={chip(form.animation === a.id)}>
              {a.label}
            </button>
          ))}
        </div>
      </fieldset>

      <FlashMessage flash={flash} />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={preview} disabled={busy} className={`${BTN_SECONDARY} py-2.5 text-[13px] flex items-center justify-center gap-1.5`}>
          <Eye className="w-4 h-4" /> Vista previa
        </button>
        <button type="submit" disabled={busy} className={`${BTN_PRIMARY} py-2.5 text-[13px]`}>
          Publicar
        </button>
      </div>
    </form>
  );
};

const OverlayRow: React.FC<{ overlay: AppOverlay }> = ({ overlay }) => {
  const { removeOverlay, setOverlayPreview } = useApp();
  const [confirm, setConfirm] = useState(false);
  const { flash, report } = useFlash();
  const audience = AUDIENCES.find((a) => a.id === overlay.audience)?.label;
  const animation = ANIMATIONS.find((a) => a.id === overlay.animation)?.label;
  return (
    <article className="rounded-2xl bg-[#121216] border border-zinc-800 p-3 space-y-2">
      <div className="flex items-start gap-3">
        <div className="h-16 w-16 rounded-xl overflow-hidden bg-black border border-zinc-800 shrink-0 flex items-center justify-center">
          {overlay.kind === 'imagen' && overlay.imageSrc ? (
            <img src={assetUrl(overlay.imageSrc)} alt="" className="w-full h-full object-cover" />
          ) : (
            <Megaphone className="w-6 h-6 text-red-400" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-bold text-white leading-snug line-clamp-2">{overlay.title}</div>
          <div className="text-[11.5px] text-zinc-400 mt-0.5">
            {overlay.kind === 'imagen' ? 'Imagen' : 'Texto'} · Para {audience} · {animation}
          </div>
          <div className="text-[11px] text-zinc-500">
            {formatDateTime(overlay.createdAt)} · {overlay.createdBy}
            {overlay.link ? ` · botón «${overlay.link.label}»` : ''}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button onClick={() => setOverlayPreview(overlay)} className="py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[12px] font-bold flex items-center justify-center gap-1">
          <Eye className="w-3.5 h-3.5" /> Ver
        </button>
        {confirm ? (
          <button onClick={() => report(removeOverlay(overlay.id), 'Aviso quitado.')} className="py-1.5 rounded-lg bg-red-600 text-white text-[12px] font-bold">
            Sí, quitar
          </button>
        ) : (
          <button onClick={() => setConfirm(true)} className="py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-red-300 text-[12px] font-bold flex items-center justify-center gap-1">
            <Trash2 className="w-3.5 h-3.5" /> Quitar
          </button>
        )}
      </div>
      <FlashMessage flash={flash} />
    </article>
  );
};

export const OverlaysScreen: React.FC = () => {
  const { data, can } = useApp();
  const count = data.overlays.length;

  if (!can('canManageOverlays')) {
    return (
      <div className="p-6 text-center space-y-2">
        <Lock className="w-8 h-8 text-red-400 mx-auto" />
        <h1 className="font-display font-bold text-[17px] text-white">Acceso restringido</h1>
        <p className="text-[12.5px] text-zinc-400">Los avisos emergentes los publica el administrador o el desarrollador.</p>
      </div>
    );
  }

  return (
    <div className="px-3.5 py-3.5 space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-[20px] text-white leading-tight">Avisos emergentes</h1>
          <p className="text-[12px] text-zinc-400 mt-0.5">Una imagen o un texto que aparece animado al abrir la app.</p>
        </div>
        <span
          className={`px-2.5 py-1 rounded-full text-[12px] font-bold border shrink-0 ${
            count >= MAX_OVERLAYS ? 'bg-amber-500/15 border-amber-500/40 text-amber-300' : 'bg-zinc-900 border-zinc-700 text-zinc-200'
          }`}
        >
          {count}/{MAX_OVERLAYS}
        </span>
      </div>

      {count < MAX_OVERLAYS ? (
        <OverlayForm />
      ) : (
        <div className="rounded-2xl bg-amber-950/25 border border-amber-500/35 p-3 text-[12.5px] text-amber-100">
          Ya hay {MAX_OVERLAYS} avisos publicados, el máximo. Quita uno para publicar otro.
        </div>
      )}

      <section className="space-y-2" aria-label="Avisos publicados">
        <h2 className="text-[12px] font-bold uppercase tracking-wider text-zinc-400">Publicados</h2>
        {count === 0 ? (
          <EmptyState icon={<Megaphone className="w-8 h-8" />} title="No hay avisos publicados" hint="Prepara uno arriba y míralo con «Vista previa» antes de publicar." />
        ) : (
          data.overlays.map((o) => <OverlayRow key={o.id} overlay={o} />)
        )}
      </section>

      <p className="text-[11.5px] text-zinc-500">
        Cada persona puede cerrar cada aviso con su X o tocando afuera; uno cerrado no le vuelve a salir. Por ahora llegan a quien abre la app en este
        dispositivo: para que lleguen a todos los teléfonos hace falta el servidor.
      </p>
    </div>
  );
};
