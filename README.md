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
npm test           # Vitest: lógica pura y flujos completos del reductor
```

## Qué hace la app

### Cliente

- **Tarjeta de miembro** en el inicio, con estilo de tarjeta prepago: nombre en relieve, ID de miembro (`ID: EKP2408K`) y 10 casillas de sellos. Cada sello nuevo cae de golpe, como un sello de tinta (solo se ve la tinta, no el sellador), con sonido y vibración. Al completar 10 se celebra y la tarjeta vuelve a 0 con 1 lavado gratis. Si el teléfono tiene activado «reducir movimiento», no hay animación.
- **Reservas** con precio en vivo (servicio × tipo de vehículo + extras), cupón, descuento de cumpleaños (solo el día del cumpleaños, una vez al año) y lavado gratis (cubre el servicio básico; los extras se cobran). Los horarios pasados o llenos no se pueden elegir.
- **Cola en vivo** con placas ocultas (el cliente ve «Tu vehículo»), **premios**, **tienda** (pide y paga en caja) y **mensajes** con un asistente automático.
- El cliente solo ve sus propias reservas, pedidos y mensajes.

### Personal (entra con PIN)

| Rol | Puede |
|---|---|
| Operador | Cola y bahías, ingresos sin cita, despacho de tienda, escáner, entrada y salida |
| Gerente | Lo anterior + clientes y deudas, caja, inventario, alertas, promo de cumpleaños |
| Admin | Todo, incluido **confirmar pagos** (lo único que suma sellos), cupones, tasas, PIN del personal, bitácora |
| Desarrollador | Como admin, **sin** confirmar pagos, + consola técnica |

- **Sellos:** solo el **administrador** los suma, y solo al **confirmar el pago** de un servicio. Ni el cliente ni el operador pueden sumar sellos. El reductor lo vuelve a comprobar aunque alguien salte la interfaz.
- **Caja:** solo suma dinero realmente cobrado (pago confirmado, venta de tienda, abono de deuda). El cierre archiva los movimientos y deja la caja en cero. Exporta a CSV.
- **PIN:** la primera vez, el administrador crea su PIN y luego asigna el PIN de cada rol. Los PIN se guardan como hash SHA-256 con sal. Tras 5 intentos fallidos se bloquea 60 s.

## Estructura

```text
src/
  state/        reductor puro por dominio + autorización central (reducer.ts), selectores, persistencia
  context/      AppProvider (estado, navegación, carrito) y createActions (validación de cada acción)
  lib/          lógica pura: precios, cupones, sellos, cola, fechas locales, IDs, CSV, SHA-256, PIN
  components/   UI compartida; card/ = tarjeta de miembro y sello de tinta
  screens/      una pantalla por sección
  hooks/        tasas, notificaciones, alertas automáticas, animación de sellos
  data/         catálogo, roles y datos de demostración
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
- Cada reserva congela las tasas del momento en que se hizo.

## Modo demostración

El administrador elige entre datos de ejemplo o negocio real en *Roles, PIN y datos* (siempre con confirmación). En modo real se empieza sin clientes y con la tienda en stock 0.

## Pendiente: lo que necesita servidor

1. **Backend y base de datos** (p. ej. Supabase o Firebase): datos compartidos entre dispositivos y respaldo.
2. **Inicio de sesión real del cliente con código por SMS/WhatsApp (OTP).** Hoy, cualquiera que conozca un teléfono registrado puede entrar como ese cliente.
3. **Permisos en el servidor.** Hoy el control de roles y PIN es local, así que alguien con acceso técnico al navegador puede saltarlo.
4. **Push en segundo plano** (FCM o Web Push VAPID). `public/sw.js` ya tiene el manejador `push`.
5. **Chat con una persona del equipo.** Hoy responde un asistente automático.
6. **Alertas programadas en el servidor (cron).** Hoy corren cada minuto solo mientras alguien del personal tiene la app abierta.
