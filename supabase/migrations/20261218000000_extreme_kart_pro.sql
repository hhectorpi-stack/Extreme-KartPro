-- Extreme Kart Pro: datos del negocio en Supabase.
--
-- Todo se lee y se escribe a través de la función `api` (supabase/functions/api), que aplica
-- las mismas reglas que la app (reductor y permisos de src/). Por eso todas las tablas tienen
-- RLS activado y NINGUNA política: con la clave pública (anon) no se puede leer ni escribir
-- nada directamente; solo la función, con la clave de servicio.

-- Estado del negocio: un documento JSON con versión (control de concurrencia optimista).
create table if not exists public.app_state (
  id text primary key,
  data jsonb not null,
  version bigint not null default 1,
  updated_at timestamptz not null default now()
);

-- Cada comando aplicado (o rechazado): quién, qué y cuándo. También evita aplicar dos veces
-- el mismo comando si el teléfono lo reenvía tras perder la conexión.
create table if not exists public.command_log (
  command_id text primary key,
  at timestamptz not null default now(),
  actor jsonb not null,
  name text not null,
  args jsonb not null,
  ok boolean not null,
  result jsonb
);
create index if not exists command_log_at_idx on public.command_log (at desc);

-- PIN del personal: hash SHA-256 con sal. Nunca sale del servidor.
create table if not exists public.staff_pins (
  role text primary key check (role in ('operador', 'gerente', 'admin', 'developer')),
  salt text not null,
  hash text not null,
  updated_at timestamptz not null default now()
);

-- Sesiones del personal (el teléfono guarda el token; aquí solo su hash).
create table if not exists public.staff_sessions (
  token_hash text primary key,
  role text not null check (role in ('operador', 'gerente', 'admin', 'developer')),
  name text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists staff_sessions_expires_idx on public.staff_sessions (expires_at);

-- Intentos fallidos de PIN (bloqueo de 60 s tras 5 fallos).
create table if not exists public.pin_attempts (
  key text primary key,
  failures integer not null default 0,
  locked_until timestamptz
);

-- Suscripciones push (Web Push con VAPID).
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  keys jsonb not null,
  role text not null,
  client_id text,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_client_idx on public.push_subscriptions (client_id);

alter table public.app_state enable row level security;
alter table public.command_log enable row level security;
alter table public.staff_pins enable row level security;
alter table public.staff_sessions enable row level security;
alter table public.pin_attempts enable row level security;
alter table public.push_subscriptions enable row level security;

-- Sin políticas a propósito: ni anon ni authenticated tienen acceso directo.
revoke all on public.app_state, public.command_log, public.staff_pins, public.staff_sessions,
  public.pin_attempts, public.push_subscriptions from anon, authenticated;
