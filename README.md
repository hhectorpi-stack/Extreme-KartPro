# Extreme Kart Pro — App Móvil Autolavado

> **AUTOLAVADO · DE LA MANO DE DIOS**  
> Base móvil PWA (React + TypeScript + Vite + Tailwind CSS v4) lista para instalar en iOS/Android o empaquetar como app nativa con **Capacitor**.

## Módulos incluidos

- **Inicio**: Hero con identidad visual real de la marca, cinta de tasas en vivo (`BCV / USD-BRL / ÷ 4.25`), seguimiento en vivo del vehículo en bahía (`En espera → En lavado → Secado y detalles → ¡Listo para retirar!`), accesos rápidos y tarjeta de fidelidad.
- **Menú de Servicios**: Buscador, filtros por categoría (`Básicos`, `Premium`, `Detallado`, `Especiales`), lista de lo que incluye cada servicio, catálogo de adicionales y **precios simultáneos en Reais (R$), Dólares ($) y Bolívares (Bs.)**.
- **Reservas**: Selección de tipo de vehículo (con multiplicador automático), servicio principal, extras, fecha/horario, placa/modelo/color, método de pago (`PIX`, `Efectivo R$`, `USD Efectivo`, `Zelle`, `Pago Móvil`, `Punto Bs.`), total guardado con snapshot de tasa y vista **Mis Reservas**.
- **Fidelidad & Premios**: Réplica digital de la tarjeta oficial (**"ACUMULA 10 LAVADOS Y OBTÉN 1 GRATIS"**), sistema de puntos y niveles (`Piloto`, `Turbo`, `Campeón Pro`), catálogo de premios (incluyendo merch oficial) y generación de cupones con código único (`EKP-XXXX`).
- **Pantalla de Mensajes**: Bandeja unificada con filtros (`Todos`, `¡Listo!`, `Reservas`, `Premios`, `Chat`), badges de no leídos, estado de permisos Push y chat rápido con respuestas automáticas.
- **Push Notifications (`public/sw.js`)**: Service Worker PWA listo para Web Push real (VAPID / Firebase Cloud Messaging / OneSignal), alertas nativas del navegador + banner deslizante estilo móvil + vibración/sonido suave.

## Motor de monedas y APIs en vivo

Ubicado en `src/services/currencyService.ts`:

1. **Dólar API Venezuela (`ve.dolarapi.com`)**:
   - Oficial (BCV): `https://ve.dolarapi.com/v1/dolares/oficial`
   - Paralelo: `https://ve.dolarapi.com/v1/dolares/paralelo`
2. **API BRL (USD → BRL)** con respaldo automático en cadena:
   - `https://economia.awesomeapi.com.br/json/last/USD-BRL`
   - `https://api.frankfurter.dev/v1/latest?base=USD&symbols=BRL`
   - `https://open.er-api.com/v6/latest/USD`
3. **Fórmula exacta configurada para Bolívares**:
   ```text
   VES (Bs.) = (BRL ÷ 4.25) × Dólar API VEN
   USD ($)   = BRL ÷ Tasa USD-BRL (API)
   ```
   El divisor (`4.25`), el modo (`BCV Oficial` / `Paralelo`) y posibles tasas manuales se pueden ajustar en la calculadora de tasas dentro de la app.

## Cómo ejecutar

```bash
npm install
npm run dev
```

Compilar para producción:

```bash
npm run build
npm run preview
```

## Próximos pasos recomendados (Producción)

- **Backend & Base de datos**: Supabase o Firebase (Auth por teléfono/Google, Firestore/Postgres para clientes, reservas, sellos y cupones).
- **Push real en segundo plano**: Conectar **Firebase Cloud Messaging (FCM)** o **OneSignal** al Service Worker `public/sw.js` para disparar la notificación cuando el operador marque `¡Listo!` desde un panel admin.
- **App nativa Android/iOS**: Agregar `@capacitor/core`, `@capacitor/android`, `@capacitor/ios` y `@capacitor/push-notifications`.
- **Panel Operador / Staff**: Pantalla rápida para cambiar estados de lavado por placa, escanear el QR de sellos y validar cupones `EKP-XXXX`.

## Servicios y funciones adicionales recomendados

1. **Membresía Mensual Ilimitada** (ej. 4 lavados/mes o lavados express ilimitados).
2. **Garaje Multi-Vehículo** para clientes con varios carros/motos.
3. **Inspección de Entrada con Fotos** para registrar estado/rayones previos y dar confianza.
4. **Cámara / Estado en Vivo de Espera** ("2 carros delante · espera aprox. 25 min").
5. **Combo Familia / Empresas / Flotas** con facturación consolidada.
6. **Alerta de Clima Inteligente** (aviso en días lluviosos con descuento de reprogramación o encerado hidrofóbico).
7. **Programa de Referidos** ("Invita a un amigo y ambos ganan 1 sello o +50 pts").
8. **Tienda Rápida / Mini-Café en Caja** (bebidas, vasos térmicos, aromatizantes, kits de limpieza pagables junto al lavado).
9. **Recordatorio Automático de Mantenimiento** (encerado cada 30 días, ozono cada 60 días, lavado motor cada 3 meses).
10. **Propina Digital & Calificación 1–5 estrellas** al finalizar el lavado.
