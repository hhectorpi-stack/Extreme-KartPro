import { describe, expect, it } from 'vitest';
import { planStamps } from '../hooks/useStampTimeline';
import type { Booking, ClientRecord, DynamicCoupon } from '../types';
import { checkDynamicCoupon, isCouponUsable } from './coupons';
import { csvCell, toCsv } from './csv';
import { addDaysLocal, daysBetween, formatLastVisit, isBirthdayOn, todayLocal } from './dates';
import { clientCheckLetter, generateClientId, isValidClientId, makeClientId, uniqueCode } from './ids';
import { isSafeImageSrc, safeWebUrl } from './links';
import { applyStamp, canUseFreeWash, getTier } from './loyalty';
import { checkPin, createPinRecord } from './pins';
import { computePrice, round2 } from './pricing';
import { firstOpenSlot, freeBays, slotState, vehiclesAheadText } from './queue';
import { sha256Hex } from './sha256';
import { assetUrl } from './assetUrl';

describe('sha256', () => {
  it('coincide con los vectores oficiales', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'
    );
  });

  it('maneja acentos (UTF-8)', () => {
    expect(sha256Hex('ñ')).toHaveLength(64);
    expect(sha256Hex('ñ')).not.toBe(sha256Hex('n'));
  });
});

describe('PIN del personal', () => {
  it('verifica el PIN correcto y rechaza otro', () => {
    const rec = createPinRecord('4821');
    expect(checkPin(rec, '4821')).toBe(true);
    expect(checkPin(rec, '4822')).toBe(false);
    expect(checkPin(undefined, '4821')).toBe(false);
  });

  it('usa sal: el mismo PIN da hashes distintos', () => {
    expect(createPinRecord('1234').hash).not.toBe(createPinRecord('1234').hash);
  });

  it('exige de 4 a 8 dígitos', () => {
    expect(() => createPinRecord('12')).toThrow();
    expect(() => createPinRecord('12ab')).toThrow();
  });
});

describe('ID de miembro EKP####L', () => {
  it('tiene el formato EKP + 4 dígitos + letra', () => {
    expect(makeClientId('2408')).toMatch(/^EKP2408[A-Z]$/);
    expect(isValidClientId(makeClientId('0000'))).toBe(true);
    expect(isValidClientId(` ekp-${makeClientId('7315').slice(3).toLowerCase()} `)).toBe(true);
  });

  it('detecta cualquier dígito mal escrito y cualquier par vecino invertido', () => {
    const undetected: string[] = [];
    for (let n = 0; n < 10_000; n++) {
      const digits = String(n).padStart(4, '0');
      const letter = clientCheckLetter(digits);
      for (let i = 0; i < 4; i++) {
        for (let d = 0; d <= 9; d++) {
          if (String(d) === digits[i]) continue;
          const typo = digits.slice(0, i) + d + digits.slice(i + 1);
          if (clientCheckLetter(typo) === letter) undetected.push(`${digits}→${typo}`);
        }
        if (i < 3 && digits[i] !== digits[i + 1]) {
          const swapped = digits.slice(0, i) + digits[i + 1] + digits[i] + digits.slice(i + 2);
          if (clientCheckLetter(swapped) === letter) undetected.push(`${digits}→${swapped}`);
        }
      }
    }
    expect(undetected).toEqual([]);
  });

  it('nunca repite un ID existente', () => {
    const taken = new Set<string>();
    for (let i = 0; i < 300; i++) taken.add(generateClientId((id) => taken.has(id)));
    expect(taken.size).toBe(300);
  });

  it('los códigos visibles no chocan con los existentes', () => {
    const taken = new Set<string>();
    for (let i = 0; i < 200; i++) taken.add(uniqueCode('RSV', 6, (c) => taken.has(c)));
    expect(taken.size).toBe(200);
    for (const code of taken) expect(code).toMatch(/^RSV-[A-HJ-NP-Z2-9]{6}$/);
  });
});

describe('precio de una reserva', () => {
  const base = { unitPriceBrl: 40, multiplier: 1.5, addonsBrl: 10, useFreeWash: false, birthdayPercent: 0, coupon: null };

  it('servicio × vehículo + extras', () => {
    expect(computePrice(base).totalBrl).toBe(70);
  });

  it('el lavado gratis cubre el servicio, no los extras', () => {
    const p = computePrice({ ...base, useFreeWash: true });
    expect(p.freeWashDiscountBrl).toBe(60);
    expect(p.totalBrl).toBe(10);
  });

  it('cumpleaños y cupón se calculan sobre el mismo monto y nunca dan negativo', () => {
    const p = computePrice({ ...base, birthdayPercent: 15, coupon: { code: 'X', discountType: 'percent', value: 10 } });
    expect(p.birthdayDiscountBrl).toBe(10.5);
    expect(p.couponDiscountBrl).toBe(7);
    expect(p.totalBrl).toBe(52.5);
    expect(computePrice({ ...base, coupon: { code: 'Y', discountType: 'fixed_brl', value: 999 } }).totalBrl).toBe(0);
  });

  it('redondea sin errores de coma flotante', () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(0.1 + 0.2)).toBe(0.3);
  });
});

describe('cupones', () => {
  const coupon = (patch: Partial<DynamicCoupon> = {}): DynamicCoupon => ({
    id: 'c1',
    code: 'PROMO10',
    description: '',
    discountType: 'percent',
    value: 10,
    serviceScope: 'all',
    maxUses: 2,
    expiresAt: '2026-06-30',
    active: true,
    usedCount: 0,
    ...patch,
  });
  const ctx = { today: '2026-06-15', serviceId: 'srv-01', clientId: 'EKP0000A' };

  it('acepta un cupón válido sin importar mayúsculas', () => {
    expect(checkDynamicCoupon([coupon()], ' promo10 ', ctx).ok).toBe(true);
  });

  it('rechaza agotado, vencido, pausado, de otro servicio o personal de otro cliente', () => {
    expect(checkDynamicCoupon([coupon({ usedCount: 2 })], 'PROMO10', ctx).ok).toBe(false);
    expect(checkDynamicCoupon([coupon({ expiresAt: '2026-06-14' })], 'PROMO10', ctx).ok).toBe(false);
    expect(checkDynamicCoupon([coupon({ active: false })], 'PROMO10', ctx).ok).toBe(false);
    expect(checkDynamicCoupon([coupon({ serviceScope: 'single', serviceId: 'srv-09' })], 'PROMO10', ctx).ok).toBe(false);
    expect(checkDynamicCoupon([coupon({ ownerClientId: 'EKP9999Z' })], 'PROMO10', ctx).ok).toBe(false);
    expect(checkDynamicCoupon([coupon()], 'NOEXISTE', ctx).ok).toBe(false);
  });

  it('vale hasta el día de vencimiento inclusive', () => {
    expect(isCouponUsable(coupon({ expiresAt: '2026-06-15' }), '2026-06-15')).toBe(true);
  });
});

describe('sellos y niveles', () => {
  const client = (patch: Partial<ClientRecord> = {}): ClientRecord => ({
    id: 'EKP0000A',
    name: 'Prueba',
    phone: '',
    plate: '',
    vehicleModel: '',
    stamps: 0,
    freeWashesAvailable: 0,
    totalWashes: 0,
    points: 0,
    tier: 'Piloto',
    savedPlates: [],
    balanceOwedBrl: 0,
    lastVisit: null,
    createdAt: '',
    ...patch,
  });

  it('un sello suma 1, puntos y total histórico', () => {
    const { client: c, completedCard } = applyStamp(client({ stamps: 3, totalWashes: 3 }));
    expect(completedCard).toBe(false);
    expect(c.stamps).toBe(4);
    expect(c.totalWashes).toBe(4);
    expect(c.points).toBe(35);
  });

  it('el décimo sello completa la tarjeta: vuelve a 0 y da un lavado gratis', () => {
    const { client: c, completedCard } = applyStamp(client({ stamps: 9, totalWashes: 9 }));
    expect(completedCard).toBe(true);
    expect(c.stamps).toBe(0);
    expect(c.freeWashesAvailable).toBe(1);
    expect(c.tier).toBe('Turbo');
  });

  it('niveles por lavados totales', () => {
    expect(getTier(9)).toBe('Piloto');
    expect(getTier(10)).toBe('Turbo');
    expect(getTier(30)).toBe('Campeón Pro');
  });

  it('el lavado gratis solo aplica a servicios básicos', () => {
    const c = client({ freeWashesAvailable: 1 });
    const svc = { id: 's', name: 'Básico', category: 'basico' } as Parameters<typeof canUseFreeWash>[1];
    expect(canUseFreeWash(c, svc)).toBe(true);
    expect(canUseFreeWash(c, { ...svc!, category: 'premium' })).toBe(false);
    expect(canUseFreeWash(client(), svc)).toBe(false);
  });
});

describe('animación de la tarjeta', () => {
  it('estampa solo los sellos nuevos', () => {
    expect(planStamps(5, 2)).toEqual({
      from: 3,
      steps: [
        { kind: 'stamp', cell: 4, sound: true },
        { kind: 'stamp', cell: 5, sound: true },
      ],
    });
  });

  it('al completar la tarjeta estampa la casilla 10, celebra y sigue en una nueva', () => {
    expect(planStamps(1, 3)).toEqual({
      from: 8,
      steps: [
        { kind: 'stamp', cell: 9, sound: true },
        { kind: 'stamp', cell: 10, sound: true },
        { kind: 'complete' },
        { kind: 'stamp', cell: 1, sound: true },
      ],
    });
  });

  it('sin sellos nuevos no anima nada', () => {
    expect(planStamps(4, 0)).toEqual({ from: 4, steps: [] });
  });
});

describe('cola y horarios', () => {
  const bk = (patch: Partial<Booking>): Booking => ({ id: 'b', date: '2026-06-15', timeSlot: '10:15', stage: 'en_espera', ...patch }) as Booking;

  it('un horario de hoy que ya pasó no se puede reservar', () => {
    expect(slotState([], '2026-06-15', '09:30', '2026-06-15', 9 * 60 + 30)).toBe('past');
    expect(slotState([], '2026-06-15', '10:15', '2026-06-15', 9 * 60 + 30)).toBe('free');
    expect(slotState([], '2026-06-14', '17:15', '2026-06-15', 0)).toBe('past');
  });

  it('cada horario admite una reserva por bahía; los ingresos sin cita no cuentan', () => {
    const three = [bk({ id: '1' }), bk({ id: '2' }), bk({ id: '3' })];
    expect(slotState(three, '2026-06-15', '10:15', '2026-06-15', 0)).toBe('full');
    expect(slotState([...three.slice(0, 2), bk({ id: '3', isWalkIn: true })], '2026-06-15', '10:15', '2026-06-15', 0)).toBe('free');
    expect(firstOpenSlot(three, ['10:15', '11:00'], '2026-06-15', '2026-06-15', 0)).toBe('11:00');
  });

  it('las bahías ocupadas no se ofrecen', () => {
    const inBay = [bk({ id: '1', stage: 'en_lavado', bay: 1 }), bk({ id: '2', stage: 'secado_detalles', bay: 3 }), bk({ id: '3', stage: 'listo', bay: 2 })];
    expect(freeBays(inBay)).toEqual([2]);
    expect(freeBays(inBay, '1')).toEqual([1, 2]);
  });
});

describe('CSV', () => {
  it('escapa comillas y neutraliza fórmulas', () => {
    expect(csvCell('Hola "mundo"')).toBe('"Hola ""mundo"""');
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell(-5)).toBe('-5');
    expect(csvCell(null)).toBe('');
  });

  it('incluye BOM y saltos CRLF', () => {
    const csv = toCsv(['a', 'b'], [[1, 'x']]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toBe('\uFEFF"a","b"\r\n1,"x"\r\n');
  });
});

describe('fechas locales', () => {
  it('"hoy" usa la hora local, no UTC', () => {
    expect(todayLocal(new Date(2026, 0, 31, 23, 30))).toBe('2026-01-31');
  });

  it('suma días cruzando meses y años', () => {
    expect(addDaysLocal('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysLocal('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetween('2026-06-01', '2026-06-15')).toBe(14);
  });

  it('cumpleaños, incluido el 29 de febrero en años no bisiestos', () => {
    expect(isBirthdayOn('1994-06-15', '2026-06-15')).toBe(true);
    expect(isBirthdayOn('1994-06-16', '2026-06-15')).toBe(false);
    expect(isBirthdayOn('2000-02-29', '2026-02-28')).toBe(true);
    expect(isBirthdayOn('2000-02-29', '2028-02-28')).toBe(false);
    expect(isBirthdayOn(undefined, '2026-06-15')).toBe(false);
  });

  it('última visita legible', () => {
    expect(formatLastVisit(null, '2026-06-15')).toBe('Sin visitas');
    expect(formatLastVisit('2026-06-15', '2026-06-15')).toBe('Hoy');
    expect(formatLastVisit('2026-06-14', '2026-06-15')).toBe('Ayer');
    expect(formatLastVisit('2026-06-10', '2026-06-15')).toBe('Hace 5 días');
  });
});

describe('enlaces e imágenes de los avisos', () => {
  it('solo acepta páginas http(s) con dominio', () => {
    expect(safeWebUrl('https://extremekart.com')).toBe('https://extremekart.com/');
    expect(safeWebUrl('instagram.com/extremekart')).toBe('https://instagram.com/extremekart');
    expect(safeWebUrl('javascript:alert(1)')).toBeNull();
    expect(safeWebUrl('data:text/html,hola')).toBeNull();
    expect(safeWebUrl('localhost')).toBeNull();
    expect(safeWebUrl('')).toBeNull();
  });

  it('imágenes: subidas, https o de la propia app; nunca otra cosa', () => {
    expect(isSafeImageSrc('data:image/jpeg;base64,/9j/4AAQ')).toBe(true);
    expect(isSafeImageSrc('https://cdn.ejemplo.com/promo.png')).toBe(true);
    expect(isSafeImageSrc('/images/keychain.jpeg')).toBe(true);
    expect(isSafeImageSrc('/images/../index.html')).toBe(false);
    expect(isSafeImageSrc('http://ejemplo.com/a.png')).toBe(false);
    expect(isSafeImageSrc('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isSafeImageSrc('javascript:alert(1)')).toBe(false);
  });
});

describe('vehículos delante en la cola', () => {
  it('lo dice en palabras, sin datos de los vehículos', () => {
    expect(vehiclesAheadText(0)).toBe('No hay vehículos delante de ti');
    expect(vehiclesAheadText(1)).toBe('Un vehículo delante de ti');
    expect(vehiclesAheadText(2)).toBe('Dos vehículos delante de ti');
    expect(vehiclesAheadText(10)).toBe('Diez vehículos delante de ti');
    expect(vehiclesAheadText(14)).toBe('14 vehículos delante de ti');
  });
});

describe('assetUrl', () => {
  it('ubica los archivos de la app en la raíz o en la carpeta de GitHub Pages', () => {
    expect(assetUrl('/images/a.jpeg', '/')).toBe('/images/a.jpeg');
    expect(assetUrl('/images/a.jpeg', './')).toBe('./images/a.jpeg');
    expect(assetUrl('/images/a.jpeg', '/Extreme-KartPro/')).toBe('/Extreme-KartPro/images/a.jpeg');
  });

  it('no toca imágenes subidas ni enlaces', () => {
    for (const src of ['data:image/png;base64,AA==', 'https://x.com/a.png', '//x.com/a.png', '']) expect(assetUrl(src, './')).toBe(src);
  });
});
