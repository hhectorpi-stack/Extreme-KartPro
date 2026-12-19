# Video promocional · Extreme Kart Pro

Formato vertical **9:16 (1080 × 1920)**, 30 cuadros por segundo, unos **80 segundos** (algo más con voz: cada escena dura al menos lo que su frase). Para Reels, TikTok, Shorts y estados de WhatsApp.

El borrador se arma solo con la app real: `npm run video` (ver «Cómo se genera»). La locución se genera con [VoiceStudio](https://github.com/debpalash/VoiceStudio) y se mezcla sola.

## Idea

«Tu autolavado en el teléfono». Primero lo que gana el cliente (tarjeta, reservas, turno en vivo). Después lo que gana el negocio (panel, caja en tres monedas, control). Cierra con la invitación a instalar la app.

## Estilo

- Fondo negro con brillo rojo, como la app. Títulos en Chakra Petch, mayúsculas. Textos en Inter.
- La app aparece dentro de un marco de teléfono, en el centro. Arriba el título de la escena; abajo una frase corta.
- Un círculo marca cada toque en la pantalla.
- Música: electrónica o trap instrumental de 100 a 120 BPM, con un golpe en la entrada del sello (segundo 6 aprox.). Usar una pista con licencia libre o comprada.

## Escenas

| # | Tiempo aprox. | Pantalla | Título | Frase abajo | Locución sugerida |
|---|---|---|---|---|---|
| 1 | 0:00 | Portada con logo | EXTREME KART PRO | Tu autolavado en el teléfono | «¿Tu carro brillando sin perder tiempo? Extreme Kart Pro.» |
| 2 | 0:04 | Inicio del cliente: cae un sello en la tarjeta | Tu tarjeta de miembro | Cada lavado pagado suma un sello. 10 sellos = 1 lavado gratis | «Cada lavado suma un sello en tu tarjeta. Con diez, el próximo es gratis.» |
| 3 | 0:10 | Servicios, se desplaza la lista | Servicios y precios claros | Todo en reales. En caja pagas en R$, $ o Bs. | «Todos los servicios y precios, claros.» |
| 4 | 0:15 | Reservar: tipo de vehículo, horario, confirmar, comprobante | Reserva en segundos | Elige servicio, día y hora. Tu código llega al instante | «Reserva en segundos y recibe tu código al momento.» |
| 5 | 0:24 | Cola en vivo | Tu turno en vivo | Sabes cuántos vehículos hay delante de ti | «Mira tu turno en vivo, sin llamar.» |
| 6 | 0:29 | Tienda: agrega un producto | Tienda del autolavado | Productos profesionales, listos para retirar | «Y llévate los productos profesionales.» |
| 7 | 0:34 | Mensajes | Avisos al instante | Te avisamos cuando tu vehículo esté listo | «Te avisamos cuando tu carro esté listo.» |
| 8 | 0:38 | Aviso emergente con imagen | Promociones que se ven | Avisos con imagen, texto y enlace directo | «Las promociones te llegan directo a la app.» |
| 9 | 0:43 | Tarjeta de transición | Y para el negocio… | — | «Y para el negocio…» |
| 10 | 0:46 | Panel del administrador por módulos | Panel por módulos | Cada rol ve solo lo que necesita | «Un panel ordenado por módulos para cada rol.» |
| 11 | 0:51 | Cobros: confirmar pago con Pago Móvil en Bs. | Caja en tres monedas | Monto en Bs. o $ con la tasa del día. Al confirmar, cae el sello | «Cobra en reales, dólares o bolívares con la tasa del día.» |
| 12 | 0:58 | Cola y bahías del operador | Cola y bahías | Cada etapa avanza con un toque | «El equipo avanza cada vehículo con un toque.» |
| 13 | 1:02 | Clientes | Clientes y saldos | Quién está al día y quién debe, en un vistazo | «Tus clientes y sus saldos, en un vistazo.» |
| 14 | 1:06 | Tasas del día | Tasas automáticas | BCV o paralelo, y USDT/BRL en vivo | «Las tasas se actualizan solas.» |
| 15 | 1:10 | Caja, cupones y bitácora | Todo queda registrado | Caja, cupones y bitácora con quién y cuándo | «Y cada movimiento queda registrado.» |
| 16 | 1:14 | Portada final con logo | EXTREME KART PRO | Reserva · Suma sellos · Gana lavados | «Extreme Kart Pro. Instálala hoy desde tu navegador.» |

## Cómo se genera

```bash
npm run video                                        # compila, genera la voz, graba cada escena y arma Video/extreme-kart-pro-9x16.mp4
npm run video -- --musica pista.mp3                  # igual, con música debajo de la voz
npm run video -- --voz "female, young adult, moderate pitch"   # otra voz diseñada
npm run video -- --perfil "Mi voz"                   # una voz guardada o clonada en VoiceStudio
npm run video -- --sin-voz                           # solo imagen (borrador rápido)
npm run video -- --solo=2,4                          # graba solo esas escenas, para probar
```

- Usa Chrome o Edge ya instalados (`CHROME_PATH` para otro) y **ffmpeg** (en el PATH o en la variable `FFMPEG_PATH`).
- **Voz:** necesita VoiceStudio instalado y con su configuración inicial terminada (abrir la app una vez y completar el asistente, que descarga el modelo). El script lo arranca en segundo plano, genera una frase por escena (columna «Locución sugerida», campo `voz` en `SCENES`), y lo cierra al terminar si lo arrancó él. Si VoiceStudio ya está abierto, usa ese. Otra dirección con `VOICESTUDIO_URL`.
  - Voz por defecto: `male, young adult, low pitch`, en español. Atributos válidos: male/female; child, teenager, young adult, middle-aged, elderly; very low … very high pitch; whisper.
  - Las frases quedan en `Video/voz/` y solo se regeneran si cambia el texto o la voz.
  - Si VoiceStudio no está listo, el video se arma igual, sin voz, y lo avisa.
  - **Licencia:** VoiceStudio es AGPL-3.0, y el modelo que trae por defecto (OmniVoice) indica uso no comercial. Un video promocional es uso comercial: antes de publicarlo, revisa la licencia del modelo en el Model Manager de VoiceStudio, o usa una voz grabada o un modelo con licencia comercial.
- Graba la app real con datos de demostración en un navegador aparte: no toca datos de nadie.
- Deja también `Video/portada.png` (miniatura 1080 × 1920).
- Para cambiar textos o tiempos, edita la lista `SCENES` en `scripts/video.mjs`.

## Para la versión final

1. Elegir la voz (`--voz` o `--perfil`) y una música con licencia (`--musica`). La música queda baja debajo de la voz y se apaga al final.
2. Revisar el MP4. Si hace falta un retoque fino (cortes, efectos), se puede montar sobre el resultado en CapCut, Premiere o DaVinci Resolve; los textos ya están en el video.
3. Sale en H.264, 1080 × 1920, 30 fps, con audio AAC. Para Instagram y TikTok, menos de 90 s.
