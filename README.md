# Extreme Kart Pro — App del autolavado

> **AUTOLAVADO · DE LA MANO DE DIOS**
> PWA en React 19 + TypeScript + Vite 6 + Tailwind CSS 4. Se instala en el teléfono desde el navegador.

> **Importante:** por ahora todo se guarda en el navegador de cada dispositivo (localStorage). No hay servidor: los datos no se comparten entre teléfonos y los permisos se validan solo en el dispositivo. Ver «Pendiente: lo que necesita servidor».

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
npm run demo:sello   # abre la app con la tarjeta de Carlos y estampa un sello cada 3,5 s
                     # (Enter = sellar ya · Ctrl+C = salir · `npm run demo:sello -- 5` = cada 5 s)
npm run capturas     # con `npm run build` y `npm run preview` corriendo: rehace Capturas/
```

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

- **Panel por módulos:** una cinta con los datos del día que se desliza, una barra de cobros pendientes y módulos agrupados en *Operación del día*, *Negocio*, *Marketing* y *Control*. Cada fila muestra su estado en una línea que se desliza si no cabe. Los módulos internos (Cobros, Premios) y las pantallas abiertas desde el Panel tienen «← Panel» para volver.
- **Cobros:** el administrador elige ahí cómo pagó el cliente (Pix, efectivo, Zelle, Pago Móvil…) al confirmar; si es en $ o Bs., ve el monto a cobrar en esa moneda.
- **Clientes:** un solo listado; los filtros *Morosos* y *Al día* separan a quién debe.
- **Premios:** función **apagada por defecto**. Admin o desarrollador la encienden en *Panel → Premios*; mientras está apagada, los clientes no ven la pantalla de premios ni puntos (la tarjeta de sellos sigue igual).
- **Tasas:** se actualizan solas desde las APIs. Solo el desarrollador puede fijar valores a mano.
- **Avisos emergentes:** admin y desarrollador publican hasta 3 a la vez (imagen con enlace o texto). Entran animados y apilados; cada uno tiene su X dentro de la imagen y también se cierran tocando afuera. Un aviso cerrado no vuelve a salir en ese teléfono.

- **Sellos:** solo el **administrador** los suma, y solo al **confirmar el pago** de un servicio. Ni el cliente ni el operador pueden sumar sellos. El reductor lo vuelve a comprobar aunque alguien salte la interfaz.
- **Caja:** solo suma dinero realmente cobrado (pago confirmado, venta de tienda, abono de deuda). El cierre archiva los movimientos y deja la caja en cero. Exporta a CSV.
- **PIN:** la primera vez, el administrador crea su PIN y luego asigna el PIN de cada rol. Los PIN se guardan como hash SHA-256 con sal. Tras 5 intentos fallidos se bloquea 60 s.

### Presentación guiada

Recorrido de 20 pasos para mostrar la app al dueño y a los socios, con datos de ejemplo que **no tocan los datos reales** (al salir todo vuelve como estaba). Se abre con sesión iniciada desde el inicio del personal, el menú lateral o *Panel → Presentación guiada*, o con el enlace `?presentacion=1`. En la web la explicación va al costado del teléfono; en el teléfono va arriba o abajo. Teclas: flechas para avanzar o volver, Esc para salir.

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
  screens/      una pantalla por sección (AdminDashboardScreen = Panel por módulos)
  presentation/ pasos y guía de la presentación
  services/     tasas, notificaciones y actualización del Service Worker (swUpdate.ts)
  hooks/        tasas, notificaciones, alertas automáticas, animación de sellos
  data/         catálogo, roles y datos de demostración
scripts/        capturas.mjs (capturas de pantalla) y sello.mjs (demo del sello)
```

- Toda acción lleva quién la hace, la hora y la fecha **local** (nunca UTC).
- Los códigos `RSV-`, `TDA-` y `PRM-` y los ID `EKP####L` se generan con `crypto.getRandomValues` y nunca se repiten. La letra final del ID detecta un dígito mal escrito o dos dígitos invertidos.
- Al guardar se valida la forma de los datos. Si el almacenamiento falla, el encabezado muestra un aviso.
- Varias pestañas abiertas se mantienen sincronizadas.

## Tasas y monedas

`src/services/currencyService.ts`. Se actualizan al abrir, cada 15 minutos y al volver a la app.

- Bolívares: `ve.dolarapi.com` (BCV oficial o paralelo).
- BRL/USDT: Binance, con CoinGecko de respaldo.
- Fórmula: `Bs. = (BRL ÷ divisor) × tasa VES` (divisor 4,25 por defecto) y `USD = BRL ÷ USDT/BRL`.
- La app muestra todo en R$. Las tasas se usan en caja (monto en $ o Bs. al elegir el método de pago) y en la calculadora de *Tasas del día*.

## Modo demostración

El administrador elige entre datos de ejemplo o negocio real en *Roles, PIN y datos* (siempre con confirmación). En modo real se empieza sin clientes y con la tienda en stock 0.

## Pendiente: lo que necesita servidor

1. **Backend y base de datos** (p. ej. Supabase o Firebase): datos compartidos entre dispositivos y respaldo.
2. **Inicio de sesión real del cliente con código por SMS/WhatsApp (OTP).** Hoy, cualquiera que conozca un teléfono registrado puede entrar como ese cliente.
3. **Permisos en el servidor.** Hoy el control de roles y PIN es local, así que alguien con acceso técnico al navegador puede saltarlo.
4. **Push en segundo plano** (FCM o Web Push VAPID). `public/sw.js` ya tiene el manejador `push`.
5. **Chat con una persona del equipo.** Hoy responde un asistente automático.
6. **Alertas programadas en el servidor (cron).** Hoy corren cada minuto solo mientras alguien del personal tiene la app abierta.
7. **Avisos emergentes y el interruptor de Premios para todos.** Hoy se guardan en el dispositivo de quien los publica; con servidor llegarían a todos los teléfonos.
8. **Imágenes de los avisos.** Hoy se usa una dirección `https://` o una imagen de `public/images/`; falta subir fotos a un almacenamiento.
9. **App Android (AAB).** Empaquetar la PWA como TWA (p. ej. con Bubblewrap) y publicar `assetlinks.json` en el dominio para que se reconozca como app instalada.
