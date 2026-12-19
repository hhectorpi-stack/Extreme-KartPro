# Video promocional · Extreme Kart Pro

Formato vertical **9:16 (1080 × 1920)**, 30 cuadros por segundo, unos **55 segundos** (cada escena dura lo que su frase). Para Reels, TikTok, Shorts y estados de WhatsApp.

El borrador se arma solo con la app real: `npm run video` (ver «Cómo se genera»). La locución se genera con [VoiceStudio](https://github.com/debpalash/VoiceStudio) y se mezcla sola.

## Idea

Un anuncio rápido y con energía. Primero lo que gana el cliente (tarjeta, reservas, turno en vivo). Después lo que gana el negocio (panel, caja en tres monedas, control). Cierra con la invitación a instalar la app.

## Estilo

- Fondo negro con brillo rojo, como la app. Títulos en Chakra Petch, mayúsculas. Textos en Inter.
- La app aparece dentro de un marco de teléfono, en el centro. Arriba el título de la escena; abajo una frase corta.
- Un círculo marca cada toque en la pantalla.
- Música: base electrónica propia de 126 BPM, con un golpe en cada corte, una pausa con subida en «¿Y para el negocio?» y un acorde final. La sintetiza `scripts/musica.mjs` nota por nota, sin muestras de terceros: no hay licencia que pagar.
- Voz de anuncio, rápida y sin huecos: cada escena dura lo que dura su frase, y la música baja sola mientras se habla.

## Escenas

| # | Tiempo aprox. | Pantalla | Título | Frase abajo | Locución sugerida |
|---|---|---|---|---|---|
| 1 | 0:00 | Portada con logo | EXTREME KART PRO | — | «¡Tu carro brillando, sin perder tiempo! ¡Ya está aquí, Extreme Kart Pro!» |
| 2 | 0:04 | Inicio del cliente: cae un sello en la tarjeta | Tu tarjeta de miembro | Cada lavado pagado suma un sello. 10 sellos = 1 lavado gratis | «¡Cada lavado suma un sello! Junta diez, ¡y el próximo lavado es gratis!» |
| 3 | 0:08 | Servicios, se desplaza la lista | Servicios y precios claros | Todo en reales. En caja pagas en R$, $ o Bs. | «¡Elige tu servicio, con precios claros y en reales!» |
| 4 | 0:11 | Reservar: tipo de vehículo, horario, confirmar, comprobante | Reserva en segundos | Elige servicio, día y hora. Tu código llega al instante | «¡Reserva en segundos! Elige tu vehículo, escoge la hora, confirma, ¡y listo! ¡Tu código llega al instante!» |
| 5 | 0:18 | Cola en vivo | Tu turno en vivo | Sabes cuántos vehículos hay delante de ti | «¡Mira tu turno en vivo, desde donde estés, y sin llamar!» |
| 6 | 0:20 | Tienda: agrega un producto | Tienda del autolavado | Productos profesionales, listos para retirar | «¿Algo más para tu carro? ¡Pídelo en la tienda, y retíralo en el local!» |
| 7 | 0:24 | Mensajes | Avisos al instante | Te avisamos cuando tu vehículo esté listo | «¿Tu carro ya está listo? ¡Te avisamos al momento!» |
| 8 | 0:27 | Aviso emergente con imagen | Promociones que se ven | Avisos con imagen, texto y enlace directo | «¡Y las promociones, te llegan directo al teléfono!» |
| 9 | 0:29 | Tarjeta de transición | Y para el negocio… | — | «¿Y para el negocio? ¡Todo en un solo panel!» |
| 10 | 0:31 | Panel del administrador por módulos | Panel por módulos | Cada rol ve solo lo que necesita | «¡Caja, reservas, tienda y clientes, organizados para cada rol!» |
| 11 | 0:35 | Cobros: confirmar pago con Pago Móvil en Bs. | Caja en tres monedas | Monto en Bs. o $ con la tasa del día. Al confirmar, cae el sello | «¡Cobra en reales, en dólares, o en bolívares! ¡Siempre con la tasa del día!» |
| 12 | 0:39 | Cola y bahías del operador | Cola y bahías | Cada etapa avanza con un toque | «¡Tu equipo mueve cada vehículo, con un solo toque!» |
| 13 | 0:41 | Clientes | Clientes y saldos | Quién está al día y quién debe, en un vistazo | «¡Mira quién está al día, y quién te debe, de un vistazo!» |
| 14 | 0:44 | Tasas del día | Tasas automáticas | Dólar VEN y Dólar BRL en vivo | «¿Las tasas del día? ¡Se actualizan solas!» |
| 15 | 0:46 | Caja, cupones y bitácora | Todo queda registrado | Caja, cupones y bitácora con quién y cuándo | «¡Y cada movimiento, queda registrado!» |
| 16 | 0:48 | Portada final con logo | EXTREME KART PRO | Reserva · Suma sellos · Gana lavados | «¡Extreme Kart Pro! Reserva, suma sellos, ¡y gana lavados gratis! ¡Instálala hoy!» |

## Cómo se genera

```bash
npm run video                                        # compila, genera la voz, graba cada escena y arma Video/extreme-kart-pro-9x16.mp4
npm run video -- --musica pista.mp3                  # con otra música en lugar de la base propia
npm run video -- --voz F3                            # otra voz (M1, M3, M4, M5, F3, F4, F5)
npm run video -- --ritmo 1.2                         # voz más lenta o más rápida (por defecto 1.3)
npm run video -- --voz F4 --ritmo 1.15 --salida extreme-kart-pro-9x16-voz-femenina   # versión femenina, en otro archivo
npm run video -- --sin-musica                        # solo la voz
npm run video -- --perfil "Mi voz"                   # una voz guardada o clonada en VoiceStudio
npm run video -- --sin-voz                           # solo imagen (borrador rápido)
npm run video -- --solo=2,4                          # graba solo esas escenas, para probar
```

- Usa Chrome o Edge ya instalados (`CHROME_PATH` para otro) y **ffmpeg** (en el PATH o en la variable `FFMPEG_PATH`).
- **Voz:** necesita VoiceStudio instalado y con su configuración inicial terminada (abrir la app una vez y completar el asistente) y con el motor **Supertonic 3** instalado y su licencia aceptada. El script lo arranca en segundo plano, genera una frase por escena (columna «Locución sugerida», campo `voz` en `SCENES`), y lo cierra al terminar si lo arrancó él. Si VoiceStudio ya está abierto, usa ese. Otra dirección con `VOICESTUDIO_URL`.
  - Voz por defecto: `M5` de Supertonic 3, en español. Masculinas: M1, M3, M4, M5. Femeninas: F3, F4, F5. Con mucha velocidad algunas se comen el final de las palabras (F3 y F5): F4 a 1.15 sale completa.
  - Las frases quedan en `Video/voz/<voz>/`, sin silencios sobrantes, y solo se regeneran si cambia el texto o la voz.
  - Si VoiceStudio no está listo, el video se arma igual, sin voz, y lo avisa.
  - **Licencia:** Supertonic 3 usa OpenRAIL-M, que no prohíbe el uso comercial pero exige avisar que el contenido es generado por máquina. Por eso la última escena dice «Voz generada con IA»: no lo quites, y repítelo en el texto de la publicación.
  - `--perfil` y las voces por atributos (`--voz "female, low pitch"`) usan el motor activo de VoiceStudio. Su motor por defecto, OmniVoice, es de uso **no comercial**: no sirve para publicar esta promo.
- Graba la app real con datos de demostración en un navegador aparte: no toca datos de nadie.
- Deja también `Video/portada.png` (miniatura 1080 × 1920).
- Para cambiar textos o tiempos, edita la lista `SCENES` en `scripts/video.mjs`.

## Para la versión final

1. Elegir la voz (`--voz`) y, si se quiere otra música, una con licencia (`--musica`). El volumen sale a -14 LUFS, el estándar de redes.
2. Revisar el MP4. Si hace falta un retoque fino (cortes, efectos), se puede montar sobre el resultado en CapCut, Premiere o DaVinci Resolve; los textos ya están en el video.
3. Sale en H.264, 1080 × 1920, 30 fps, con audio AAC. Para Instagram y TikTok, menos de 90 s.
