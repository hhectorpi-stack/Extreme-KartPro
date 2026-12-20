# Extreme Kart Pro — App del autolavado

> **AUTOLAVADO · DE LA MANO DE DIOS**
> PWA en React 19 + TypeScript + Vite 6 + Tailwind CSS 4. Se instala en el teléfono desde el navegador.

> **Dos modos.** Sin configurar nada, todo se guarda en el navegador de cada dispositivo (localStorage), como en una demo. Con un proyecto de **Supabase** configurado (archivo `.env.local`), la app trabaja con servidor: datos compartidos entre teléfonos, permisos validados en el servidor, código por SMS para clientes, push con la app cerrada y alertas programadas. Ver «Servidor (Supabase)».

## Cómo ejecutar

```bash
npm install
npm run dev        # desarrollo en http://localhost:5173
npm run build      # typecheck + build de producción en dist/
npm run preview    # sirve dist/ (aquí sí se activa el Service Worker)
```

Calidad:

```bash
npm run typecheck  # TypeScript estricto
npm run lint       # ESLint (TS + reglas de hooks de React)
npm test           # Vitest: lógica pura, flujos del reductor y cada pantalla por rol
```

Herramientas (usan Chrome o Edge ya instalados; otra ruta con la variable `CHROME_PATH`):

```bash
npm run demo:sello   # abre la app con la tarjeta de Jhonatan y estampa un sello cada 3,5 s
                     # (Enter = sellar ya · Ctrl+C = salir · `npm run demo:sello -- 5` = cada 5 s)
npm run capturas     # con `npm run build` y `npm run preview` corriendo: rehace Capturas/
npm run video        # video promocional 9:16 con voz (VoiceStudio) y textos: ver Video/guion.md
npm run pages        # publica la demo en GitHub Pages (rama gh-pages)
```

**Demo pública:** <https://hhectorpi-stack.github.io/Extreme-KartPro/>. Va sin servidor: cada teléfono guarda sus propios datos de demostración, así que lo que hace una persona no lo ve otra. Una barra fuera de la app («Pasar a cuenta admin» / «Volver a cuenta cliente») cambia a una cuenta de administrador de prueba, sin PIN, y a los 4 minutos de uso un aviso también invita a verla. Nada de eso existe en la app real, y la barra tampoco sale con la demo instalada. El build usa rutas relativas y sirve igual en la raíz de un dominio o en una carpeta.

`Capturas/` tiene cuatro carpetas: `movil` (390×844), `web` (1440×900) y los 20 pasos de la presentación en `presentacion-web` y `presentacion-movil`. El script borra y rehace solo esas cuatro carpetas.

## Qué hace la app

### Cliente

- **Tarjeta de miembro** en el inicio, con estilo de tarjeta prepago: nombre, ID de miembro discreto (`ID EKP2408K`) y 10 casillas de sellos. Cada sello nuevo cae de golpe, como un sello de tinta (solo se ve la tinta, no el sellador), con sonido y vibración. Al completar 10 se celebra y la tarjeta vuelve a 0 con 1 lavado gratis. Si el teléfono tiene activado «reducir movimiento», no hay animación.
- **Puntos canjeables:** con Premios encendido, debajo de la tarjeta se ven los puntos y cuánto falta para el siguiente premio. Hoy está apagado.
- **Cumpleaños:** el día del cumpleaños el inicio muestra «Reserva hoy cualquier servicio con X % de descuento».
- **Reservas** con precio en vivo (servicio × tipo de vehículo + extras), cupón, descuento de cumpleaños (una vez al año) y lavado gratis (cubre el servicio básico; los extras se cobran). **No se pide método de pago:** se paga en caja al retirar el vehículo.
- **Cola en vivo:** el cliente ve cuántas bahías están ocupadas y su turno en palabras («Dos vehículos delante de ti»), nunca placas ni datos de otros vehículos.
- **Tienda** (pide y paga en caja) y **mensajes** con un asistente automático.
- El cliente solo ve sus propias reservas, pedidos y mensajes. El método de pago solo lo ve el personal (historial y caja).

### Navegación

- Todos entran al **inicio**. La barra de abajo cambia según el rol; el botón grande del centro es **Reservar** para el cliente y **Panel** para el personal.
- Iconos propios en SVG (`src/components/icons/PremiumIcons.tsx`): trazo fino con relleno degradado del color del texto.
- **Todos los precios se ven en reales (R$).** El monto en $ o Bs. aparece solo en caja, cuando se elige cómo paga el cliente, calculado con la tasa del día.

### Personal (entra con PIN)

| Rol | Puede |
|---|---|
| Operador | Cola y bahías, ingresos sin cita, despacho de tienda, escáner, entrada y salida |
| Gerente | Lo anterior + clientes y deudas, caja, inventario, alertas, promo de cumpleaños |
| Admin | Todo, incluido **confirmar pagos** (lo único que suma sellos), cupones, tasas, avisos, premios, PIN del personal, bitácora |
| Desarrollador | Como admin, **sin** confirmar pagos, + **ajustes manuales de tasas** + consola técnica |

- **Panel en el teléfono:** sencillo, con lo de todos los días. Tres pestañas (*Resumen*, *Cobros* y *Caja*, según el rol), números que llevan a su módulo y accesos rápidos. El menú ☰ solo muestra lo que no está en la barra de abajo. El botón atrás vuelve a la pantalla anterior.
- **Herramientas fuertes, solo en la web:** tasas, editar precios y productos, cupones, alertas, descuento de cumpleaños, avisos emergentes, activar premios, bitácora, roles y sistema. En una computadora (1024 px o más) el personal trabaja a lo ancho, con menú lateral por grupos. El reparto está en `src/data/navigation.ts`. En la demo, «Ver en teléfono» enseña el panel móvil desde la computadora.
- **Cobros:** el administrador elige ahí cómo pagó el cliente (Pix, efectivo, Zelle, Pago Móvil…) al confirmar; si es en $ o Bs., ve el monto a cobrar en esa moneda.
- **Clientes:** un solo listado; los filtros *Morosos* y *Al día* separan a quién debe.
- **Premios:** función **apagada por defecto**. Admin o desarrollador la encienden en la web, en *Activar premios*; mientras está apagada, los clientes no ven la pantalla de premios ni puntos (la tarjeta de sellos sigue igual).
- **Tasas:** se actualizan solas desde las APIs. Solo el desarrollador puede fijar valores a mano.
- **Avisos emergentes:** admin y desarrollador publican hasta 3 a la vez (imagen con enlace o texto). Entran animados y apilados; cada uno tiene su X dentro de la imagen y también se cierran tocando afuera. Un aviso cerrado no vuelve a salir en ese teléfono.

- **Sellos:** solo el **administrador** los suma, y solo al **confirmar el pago** de un servicio. Ni el cliente ni el operador pueden sumar sellos. El reductor lo vuelve a comprobar aunque alguien salte la interfaz.
- **Caja:** solo suma dinero realmente cobrado (pago confirmado, venta de tienda, abono de deuda). El cierre archiva los movimientos y deja la caja en cero. Exporta a CSV.
- **PIN:** la primera vez, el administrador crea su PIN y luego asigna el PIN de cada rol. Los PIN se guardan como hash SHA-256 con sal. Tras 5 intentos fallidos se bloquea 60 s.

### Presentación guiada

Recorrido de 20 pasos para mostrar la app al dueño y a los socios, con datos de ejemplo que **no tocan los datos reales** (al salir todo vuelve como estaba). Se abre con sesión iniciada desde el inicio del personal, el menú, o con el enlace `?presentacion=1`. En la web la explicación va al costado del teléfono; en el teléfono va arriba o abajo. Teclas: flechas para avanzar o volver, Esc para salir.

### Avisos del sistema (toasts)

- **Nueva versión:** cuando se publica una versión, la app muestra «Nueva versión disponible» con el botón **Actualizar** (o se pospone con la X). Cada build pone su propio identificador en `sw.js`, así el teléfono detecta el cambio; el Service Worker nuevo espera a que la persona toque Actualizar.
- **Activar notificaciones:** solo aparece en la app instalada (PWA o la app Android/AAB) y solo si aún no se dio ni negó el permiso. En Android, aceptar ahí cuenta como el permiso del sistema.

## Estructura

```text
src/
  state/        reductor puro por dominio + autorización central (reducer.ts), selectores, persistencia
  context/      AppProvider (estado, navegación, carrito) y createActions (validación de cada acción)
  lib/          lógica pura: precios, cupones, sellos, cola, fechas locales, IDs, CSV, SHA-256, PIN
  components/   UI compartida; card/ = tarjeta de miembro, icons/ = iconos SVG, overlays/ = avisos emergentes
  screens/      una pantalla por sección (panel/ = Panel del personal; operaciones/ = caja, cupones, asistencia y alertas)
  presentation/ pasos y guía de la presentación
  services/     tasas, notificaciones y actualización del Service Worker (swUpdate.ts)
  hooks/        tasas, notificaciones, alertas automáticas, animación de sellos
  data/         catálogo, roles y datos de demostración
  server/       núcleo del servidor (core.ts): sesión, permisos, comandos, push; sin HTTP ni base de datos
  services/server/  modo servidor de la app: conexión, cola de envíos, réplica optimista, push
supabase/       migración SQL, función `api` (Deno), tarea programada (setup/cron.sql) y config.jsonc
scripts/        capturas, demo del sello, video promocional (video.mjs, voz.mjs y musica.mjs), demo en GitHub Pages (pages.mjs), build-server.mjs (empaqueta el núcleo) y server-secrets.mjs
Video/          guion del video promocional (el MP4, la portada y las voces se generan y no se suben)
```

- Toda acción lleva quién la hace, la hora y la fecha **local** (nunca UTC).
- Los códigos `RSV-`, `TDA-` y `PRM-` y los ID `EKP####L` se generan con `crypto.getRandomValues` y nunca se repiten. La letra final del ID detecta un dígito mal escrito o dos dígitos invertidos.
- Al guardar se valida la forma de los datos. Si el almacenamiento falla, el encabezado muestra un aviso.
- Varias pestañas abiertas se mantienen sincronizadas.

## Servidor (Supabase)

### Cómo funciona

- **Un solo juego de reglas.** La función `api` (Supabase Edge Function, Deno) usa el mismo reductor y las mismas validaciones que la app (`src/state`, `src/context/createActions.ts`). `npm run server:build` empaqueta `src/server/core.ts` en `supabase/functions/_shared/core.js`.
- **El servidor decide quién es quién.** El personal entra con su PIN y recibe un token (12 h); el PIN se guarda con hash y sal solo en el servidor, con bloqueo de 60 s tras 5 fallos. El cliente entra con un código por SMS (Supabase Auth). Lo que diga el teléfono sobre su sesión no cuenta.
- **Cada uno ve lo suyo.** El cliente recibe solo su ficha, sus reservas y sus mensajes; de los demás, la cola sin nombres ni placas. El personal ve todo según su rol.
- **Rápida aunque falle la señal.** Cada cambio se ve al instante y entra en una cola guardada en el teléfono. Se envía en orden, con reintentos, y el servidor lo aplica una sola vez aunque llegue repetido. Si el servidor lo rechaza (por ejemplo, otro tomó ese horario), la app lo avisa y muestra lo real.
- **En vivo.** Cuando algo cambia, el servidor avisa por Supabase Realtime y cada teléfono pide lo que le toca. También revisa al volver a la app y cada minuto.
- **Push con la app cerrada** (Web Push con claves VAPID) para los mensajes de cada cliente, del personal y los generales.
- **Tarea programada** (pg_cron) cada minuto: alertas automáticas y tasas, aunque nadie tenga la app abierta.
- **Tablas** (`supabase/migrations`): estado del negocio con versión, bitácora de comandos, PIN, sesiones del personal, intentos de PIN y suscripciones push. Todas con RLS y sin políticas: solo la función entra.

### Puesta en marcha (proyecto en la nube)

1. Crea un proyecto en [supabase.com](https://supabase.com) y enlázalo: `npx supabase login` y `npx supabase link --project-ref <ref>`.
2. Tablas: `npx supabase db push`.
3. SMS para el código de los clientes: en *Authentication → Sign In / Providers → Phone*, activa el proveedor y conecta Twilio, MessageBird, Vonage o Textlocal (cuenta aparte, con costo por SMS).
4. Claves de la función: `npm run server:secrets` (crea `supabase/functions/.env`; revisa `VAPID_SUBJECT` y `EKP_ALLOWED_ORIGINS`) y súbelas con `npx supabase secrets set --env-file supabase/functions/.env`.
5. Publica la función: `npm run server:deploy`.
6. Tarea programada: ejecuta `supabase/setup/cron.sql` en el SQL Editor (con la URL de la función y tu `EKP_CRON_SECRET`).
7. App: copia `.env.example` como `.env.local`, pon la URL y la clave pública del proyecto, y `npm run build`. Publica `dist/` en un hosting con https (Netlify, Vercel, Cloudflare Pages…).
8. Primer uso: entra como *Personal → Admin* y crea el PIN del administrador; desde *Roles, PIN y datos* asigna los demás. Si un teléfono tenía datos del modo sin servidor, ahí mismo aparece «Subir datos de este teléfono».

La primera vez el servidor arranca con datos de ejemplo (`EKP_INITIAL_DATA=demo`) o vacío (`limpio`).

### Probar en tu computadora

Necesita Docker Desktop encendido.

```bash
npm run server:start     # Supabase local (base de datos con la migración, Auth, Realtime y funciones)
npm run server:secrets
npm run server:serve     # sirve la función api con las claves locales
```

Con `.env.local` apuntando a `http://127.0.0.1:54321` y la clave que muestra `server:start`, `npm run dev` usa el servidor local. Para entrar como cliente en local, el número `+58 414 000 0001` recibe siempre el código `123456` (no envía SMS; ver `supabase/config.jsonc`). `npm run server:stop` apaga todo.

### Pruebas

`src/server/core.test.ts` (reglas del servidor), `src/services/server/sync.test.ts` (cola, reintentos y réplica contra el núcleo real) y `src/App.server.test.tsx` (la app entera en modo servidor con la red simulada) corren con `npm test`, sin Supabase ni internet. `src/server/contract.ts` comprueba en el typecheck que la función y el núcleo sigan de acuerdo.

## Tasas y monedas

`src/services/currencyService.ts`. Se actualizan al abrir, cada 15 minutos y al volver a la app.

- Bolívares: `ve.dolarapi.com` (BCV oficial o paralelo).
- BRL/USDT: Binance, con CoinGecko de respaldo.
- Fórmula: `Bs. = (BRL ÷ divisor) × tasa VES` (divisor 4,25 por defecto) y `USD = BRL ÷ USDT/BRL`.
- La app muestra todo en R$. Las tasas se usan en caja (monto en $ o Bs. al elegir el método de pago) y en la calculadora de *Tasas del día*.

## Modo demostración

El administrador elige entre datos de ejemplo o negocio real en *Roles, PIN y datos* (siempre con confirmación). En modo real se empieza sin clientes y con la tienda en stock 0.

## Pendiente

1. **Cuentas de servicios:** proyecto de Supabase, proveedor de SMS (código de los clientes) y hosting con https. Sin ellas la app funciona en modo sin servidor.
2. **Chat con una persona del equipo.** Hoy responde un asistente automático.
3. **Imágenes de los avisos.** Hoy se usa una dirección `https://` o una imagen de `public/images/`; falta subir fotos a Supabase Storage.
4. **App Android (AAB).** Empaquetar la PWA como TWA (p. ej. con Bubblewrap) y publicar `assetlinks.json` en el dominio para que se reconozca como app instalada.
5. **Datos en tablas separadas** cuando el negocio crezca: hoy el estado es un documento JSON con versión, suficiente para un local.
