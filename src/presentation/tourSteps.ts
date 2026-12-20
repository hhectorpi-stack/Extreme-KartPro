import type { AppContextValue, PresentationView } from '../context/app-context';
import type { OverlayInput } from '../context/createActions';
import { DEMO_CLIENT_IDS } from '../data/demoData';
import { rememberPresentationSeen } from '../hooks/useStampTimeline';
import type { ScreenId } from '../types';

/**
 * Un paso de la presentación guiada. Todo corre sobre una copia demo de los
 * datos (ver `startPresentation`): nada de lo que hagan estos pasos llega a
 * los datos reales del negocio.
 */
export interface TourStep {
  id: string;
  /** Desde qué usuario se ve la app en este paso. */
  view: PresentationView;
  screen: ScreenId;
  /** Valor de `data-tour` del elemento a resaltar (sin él, el paso va centrado). */
  target?: string;
  title: string;
  /** Para qué sirve. */
  why: string;
  /** Qué hacer. */
  what: string;
  /** Dónde va la tarjeta en el teléfono si hay que elegir. */
  prefer?: 'top' | 'bottom';
  /** La app queda a la vista y se puede tocar (para probar los avisos emergentes). */
  passThrough?: boolean;
  enter?: (app: AppContextValue) => void;
  leave?: (app: AppContextValue) => void;
}

export const VIEW_LABELS: Record<PresentationView, string> = {
  invitado: 'Visitante',
  cliente: 'Cliente',
  operador: 'Operador',
  gerente: 'Gerente',
  admin: 'Administrador',
  developer: 'Desarrollador',
};

/** Reserva demo de Jhonatan que está lavándose y aún no se pagó. */
const JHONATAN_BOOKING = 'RSV-C7K2M9';

/** Ids de los avisos de ejemplo publicados en el paso de avisos, para quitarlos al salir. */
let demoOverlayIds: string[] = [];

const DEMO_OVERLAYS: OverlayInput[] = [
  // Se publican en este orden; el último publicado queda arriba de la pila.
  {
    kind: 'texto',
    title: 'Horario especial de fin de año',
    body: 'El 24 y el 31 de diciembre abrimos de 8:00 a 14:00. ¡Gracias por elegirnos este año!',
    imageSrc: '',
    linkType: 'ninguno',
    linkUrl: '',
    linkScreen: 'reservas',
    linkLabel: '',
    audience: 'clientes',
    animation: 'giro',
  },
  {
    kind: 'texto',
    title: 'Martes de cera: 20 % OFF',
    body: 'Todos los martes, el encerado premium con 20 % de descuento mostrando tu tarjeta de miembro.',
    imageSrc: '',
    linkType: 'pantalla',
    linkUrl: '',
    linkScreen: 'reservas',
    linkLabel: 'Reservar mi turno',
    audience: 'clientes',
    animation: 'deslizar',
  },
  {
    kind: 'imagen',
    title: 'Llavero oficial Extreme Kart Pro',
    body: 'Ya disponible en recepción y en la tienda de la app.',
    imageSrc: '/images/keychain.jpeg',
    linkType: 'pantalla',
    linkUrl: '',
    linkScreen: 'tienda',
    linkLabel: 'Ver en la tienda',
    audience: 'clientes',
    animation: 'zoom',
  },
];

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'bienvenida',
    view: 'invitado',
    screen: 'inicio',
    title: 'Extreme Kart Pro, en el bolsillo de cada cliente',
    why: 'Una sola app para clientes y personal: reservas, cola en vivo, tarjeta de sellos, tienda, caja y control del negocio. Funciona en el teléfono y en la computadora, y se instala como una app más.',
    what: 'Avanza con «Siguiente» o con las flechas del teclado. Todo lo que verás usa datos de ejemplo: nada de esta presentación toca los datos reales del negocio.',
  },
  {
    id: 'visitante',
    view: 'invitado',
    screen: 'inicio',
    target: 'hero',
    title: 'La puerta de entrada',
    why: 'Quien abre la app por primera vez ve la promoción de la tarjeta (10 sellos = 1 lavado gratis) y puede mirar servicios, precios y la cola sin registrarse.',
    what: `El cliente toca «Entrar», escribe su nombre y teléfono, y el sistema le crea su tarjeta con un ID único, por ejemplo ${DEMO_CLIENT_IDS.jhonatan}.`,
  },
  {
    id: 'tarjeta',
    view: 'cliente',
    screen: 'inicio',
    target: 'member-card',
    title: 'La tarjeta de miembro',
    why: 'Es la cara de la fidelidad: nombre, ID de miembro y 10 casillas de sellos, con el estilo de una tarjeta prepago. Da ganas de volver y se muestra fácil en caja.',
    what: 'El cliente solo la mira: no puede sumarse sellos. En caja, el personal escanea o dicta su ID para encontrarlo al instante.',
  },
  {
    id: 'seguimiento',
    view: 'cliente',
    screen: 'inicio',
    target: 'tracker',
    title: 'Su carro, en vivo',
    why: 'El cliente sabe en qué etapa va su vehículo (en espera, lavado, secado, listo) sin ir a preguntar a recepción.',
    what: 'No tiene que hacer nada: cada vez que el operador avanza una etapa, la app le avisa. Cuando queda listo, le llega una notificación.',
  },
  {
    id: 'reservas',
    view: 'cliente',
    screen: 'reservas',
    target: 'booking-summary',
    title: 'Reservar en segundos',
    why: 'Elige servicio, extras, tipo de vehículo y un horario libre. El precio se ve en reales; en caja paga en R$, $ o Bs.',
    what: 'Revisa el resumen y confirma. Los cupones y el descuento de cumpleaños se aplican solos. El pago se hace en caja: al cliente no se le pide método de pago.',
  },
  {
    id: 'cola',
    view: 'cliente',
    screen: 'cola',
    target: 'queue-order',
    title: 'Cola a la vista, sin datos ajenos',
    why: 'El cliente ve las bahías libres u ocupadas y cuántos vehículos tiene delante («Dos vehículos delante de ti»), sin ver placas ni datos de otros clientes.',
    what: 'Con esto decide cuándo llegar. Si ya está en la cola, ve su turno y la espera aproximada.',
  },
  {
    id: 'tienda',
    view: 'cliente',
    screen: 'tienda',
    target: 'store-grid',
    title: 'Tienda rápida',
    why: 'Ventas extra mientras espera: bebidas, aromatizantes y accesorios. El stock se descuenta solo con cada venta.',
    what: 'El cliente arma su carrito y hace el pedido; lo paga y lo retira en recepción, donde el personal lo ve al instante.',
  },
  {
    id: 'mensajes',
    view: 'cliente',
    screen: 'mensajes',
    target: 'messages',
    title: 'Todos los avisos, en un lugar',
    why: 'Estado del carro, sellos acreditados, pedidos, cumpleaños y recordatorios de cita llegan aquí, ordenados.',
    what: 'Lo nuevo aparece como aviso arriba de la pantalla y, con la app cerrada, como notificación del teléfono (si el cliente la permite).',
  },
  {
    id: 'operador',
    view: 'operador',
    screen: 'cola',
    target: 'queue-order',
    title: 'El operador mueve la cola',
    why: 'Ve la lista del día y las bahías: asigna bahía, avanza etapas y marca «Listo». Cada cambio le avisa al cliente.',
    what: 'Toca un carro para pasarlo a la siguiente etapa. Los clientes que llegan sin cita se registran en segundos.',
  },
  {
    id: 'roles',
    view: 'admin',
    screen: 'inicio',
    target: 'nav-center',
    title: 'Al entrar, cada rol tiene su Panel',
    why: 'Al iniciar sesión todos vuelven al inicio de la app. La barra de abajo cambia según el rol y el botón grande del centro abre el Panel con sus herramientas.',
    what: 'El personal entra con su PIN desde «Entrar». Toca «Panel» para abrir los módulos de tu rol.',
    prefer: 'top',
  },
  {
    id: 'panel',
    view: 'admin',
    screen: 'dashboard',
    target: 'panel-summary',
    title: 'Un panel sencillo',
    why: 'El panel del teléfono lleva lo de todos los días en tres pestañas: Resumen, Cobros y Caja. Las herramientas fuertes (precios, tasas, cupones, avisos, bitácora y roles) están en la web, desde una computadora.',
    what: 'Toca un número para ir directo a su módulo y «← Panel» para volver. Lo que no está en la barra de abajo está en el menú ☰.',
  },
  {
    id: 'cobros',
    view: 'admin',
    screen: 'dashboard',
    target: 'pending-payments',
    title: 'Cobros pendientes',
    why: 'Los servicios que faltan por cobrar aparecen en esta barra, con los nombres deslizándose. El método de pago se registra en caja, no se le pregunta al cliente.',
    what: 'Toca «Cobrar», elige cómo pagó (Pix, efectivo, Zelle, Pago Móvil…) y confirma. Solo el administrador puede hacerlo.',
  },
  {
    id: 'sello',
    view: 'cliente',
    screen: 'inicio',
    target: 'member-card',
    title: 'Pago confirmado = sello nuevo',
    why: 'Acabamos de confirmar, como administrador, el pago del lavado de Jhonatan. Es el único camino para sumar un sello: ni el cliente ni el operador pueden hacerlo, así no hay sellos regalados.',
    what: 'Mira la tarjeta: el sello nuevo cae de golpe en su casilla. Al llegar a 10, el cliente gana un lavado gratis automáticamente.',
    enter: (app) => {
      if (!app.presentation) return;
      const jhonatan = app.data.clients.find((c) => c.id === DEMO_CLIENT_IDS.jhonatan);
      const booking = app.data.bookings.find((b) => b.id === JHONATAN_BOOKING);
      if (!jhonatan || !booking) return;
      if (booking.payment) {
        // Ya se confirmó antes (se volvió a este paso): se repite la animación del último sello.
        rememberPresentationSeen(jhonatan.id, jhonatan.totalWashes - 1);
        return;
      }
      rememberPresentationSeen(jhonatan.id, jhonatan.totalWashes);
      app.presentAs('admin');
      app.confirmPayment(JHONATAN_BOOKING, 'pix_brl');
      app.presentAs('cliente');
    },
  },
  {
    id: 'caja',
    view: 'admin',
    screen: 'operaciones',
    target: 'cash-summary',
    title: 'Caja, cupones y turnos',
    why: 'Cierre de caja por método de pago y moneda, cupones con límite de usos, asistencia del personal y alertas automáticas.',
    what: 'Al final del día revisa el resumen y toca «Cerrar caja»: queda registrado quién la cerró y con cuánto.',
  },
  {
    id: 'clientes',
    view: 'admin',
    screen: 'clientes',
    target: 'clients-list',
    title: 'Clientes: morosos y al día',
    why: 'La ficha de cada cliente con vehículos, visitas, sellos y deuda. Cada uno lleva su estado: «Moroso» o «Al día».',
    what: 'Filtra por Morosos o Al día, busca por nombre, placa o ID, registra abonos y envía recordatorios o el estado de cuenta.',
  },
  {
    id: 'tasas',
    view: 'admin',
    screen: 'tasas',
    target: 'rates',
    title: 'Tasas del día',
    why: 'Toda la app muestra los precios en reales. Al cobrar, si el cliente paga en $ o Bs., caja ve el monto con la tasa del día, que llega sola de las APIs.',
    what: 'Solo en la web: el administrador consulta y convierte montos. Los ajustes manuales (divisor y tasas fijas) quedan solo para el desarrollador.',
  },
  {
    id: 'avisos',
    view: 'admin',
    screen: 'avisos',
    target: 'overlay-form',
    title: 'Avisos emergentes',
    why: 'Promociones o noticias que aparecen al abrir la app: una imagen (con enlace opcional) o un texto. Hasta 3 a la vez.',
    what: 'Solo en la web: elige imagen o texto, para quién es (clientes, personal o todos) y cómo entra (zoom, desde abajo o giro). Revisa la «Vista previa» y publica.',
  },
  {
    id: 'avisos-cliente',
    view: 'cliente',
    screen: 'inicio',
    title: 'Así los ve el cliente',
    why: 'Publicamos 3 avisos de ejemplo. Entran animados y se apilan; cada uno tiene su X dentro de la imagen y también se cierra tocando afuera.',
    what: 'Pruébalo: ciérralos con su X o tocando afuera. Un aviso cerrado no vuelve a salir en ese teléfono.',
    prefer: 'bottom',
    passThrough: true,
    enter: (app) => {
      if (!app.presentation) return;
      app.presentAs('admin');
      for (const id of demoOverlayIds) app.removeOverlay(id);
      demoOverlayIds = [];
      for (const input of DEMO_OVERLAYS) {
        const res = app.addOverlay(input);
        if (res.ok) demoOverlayIds.push(res.overlay.id);
      }
      app.presentAs('cliente');
    },
    leave: (app) => {
      if (!app.presentation) return;
      app.presentAs('admin');
      for (const id of demoOverlayIds) app.removeOverlay(id);
      demoOverlayIds = [];
    },
  },
  {
    id: 'bitacora',
    view: 'admin',
    screen: 'bitacora',
    target: 'audit',
    title: 'Todo queda registrado',
    why: 'Pagos, cambios de precio, cupones, avisos y cierres de caja quedan con fecha, hora, quién lo hizo y qué cambió.',
    what: 'Solo en la web: filtra la bitácora o expórtala a Excel (CSV). Arriba verás el pago y los avisos de esta misma presentación.',
  },
  {
    id: 'cierre',
    view: 'invitado',
    screen: 'inicio',
    title: 'Lo que sigue',
    why: 'Hoy la app funciona completa en cada dispositivo. Con un servidor, los datos se comparten al instante entre el teléfono del cliente, recepción y administración.',
    what: 'Próximos pasos: servidor y base de datos, acceso con código por SMS o WhatsApp, notificaciones con la app cerrada y respaldo en la nube. Toca «Terminar» para volver a la app.',
  },
];
