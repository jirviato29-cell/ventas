import { ProductoEnVenta } from '../Types';

// Vista previa de promociones del Buen Fin. Replica la lógica del backend
// (ato-backend/app/routers/promociones.py: calcular_precios_promo). El backend
// recalcula todo al registrar; esto solo sirve para mostrar y bloquear antes.

export interface PromoActiva {
  codigo: string;
  nombre: string;
  claves: string[];
}

export interface RenglonPromo {
  idx: number;                    // índice del producto en el carrito
  cantidad: number;
  precio_unitario: number;        // ya con descuento
  precio_original: number | null; // null si el producto no lleva promo
  promocion: string | null;
}

export interface VistaPromo {
  renglones: RenglonPromo[];
  total: number;
  avisos: string[];
  bloquea: boolean;
}

const LIMITE_PIEZA_CARA = 1000;

export const ETIQUETA_PROMO: Record<string, string> = {
  '3X2': '3x2',
  '2DA30': '2.ª pieza al 30%',
  FUNDAS30: 'Fundas 30%',
  MICA_GRATIS: 'Mica gratis',
  REGALO_PAYJOY: 'Regalo PayJoy',
  REGALO_CONTADO: 'Regalo Contado',
  REGALO_HIDROGEL: 'Regalo por hidrogel',
};

// MICA_GRATIS: 1 mica de hidrogel en $0 por cada teléfono participante
// (clave en la promo) vendido de Contado y pagado en Efectivo.
export const MICA_GRATIS = 'MICA_GRATIS';
export const CLAVE_MICA_GRATIS = 'MICHIDRO199';
// Regalos que el cliente elige con su teléfono (1 por teléfono, en $0). Las
// opciones son las claves de cada promo en la base.
// REGALO_PAYJOY: teléfono vendido con PayJoy (hoy mica $149 o multicargador $99);
// Efectivo o Tarjeta, porque el cliente solo paga el enganche (a veces $0).
// REGALO_CONTADO: teléfono de Contado de $1,899 o más (hoy protector $299 o mica de hidrogel).
export const REGALO_PAYJOY = 'REGALO_PAYJOY';
export const REGALO_CONTADO = 'REGALO_CONTADO';
export const PRECIO_MIN_REGALO_CONTADO = 1899;
// REGALO_HIDROGEL: 1 regalo (hoy mica $149) por cada mica de hidrogel (clave
// MICHIDRO...) comprada sin otra promo; es de accesorios: Efectivo o Tarjeta.
export const REGALO_HIDROGEL = 'REGALO_HIDROGEL';
export const PREFIJO_CLAVE_HIDROGEL = 'MICHIDRO';
export const REGALOS_ELEGIDOS = [REGALO_PAYJOY, REGALO_CONTADO, REGALO_HIDROGEL];
// Solo en Efectivo: el regalo de Contado. PayJoy e hidrogel aceptan Efectivo o Tarjeta.
export const REGALOS_SOLO_EFECTIVO = [REGALO_CONTADO];
export const NOMBRE_REGALO: Record<string, string> = { [REGALO_PAYJOY]: 'PayJoy', [REGALO_CONTADO]: 'de Contado', [REGALO_HIDROGEL]: 'por mica de hidrogel' };
// ¿El pago elegido permite el regalo? '' = aún no se elige.
export const pagoPermiteRegaloDe = (codigo: string, metodoPago: string) =>
  REGALOS_SOLO_EFECTIVO.includes(codigo) ? (metodoPago === '' || metodoPago === 'efectivo') : metodoPago !== 'dividido';
// En el sistema el tipo de venta PayJoy se guarda como 'Pajoy'.
export const esTipoVentaPayjoy = (tv?: string | null) => ['pajoy', 'payjoy'].includes((tv ?? '').trim().toLowerCase());
export const esRegaloElegido = (p: { promocion?: string | null }) => REGALOS_ELEGIDOS.includes((p.promocion ?? '').toUpperCase());
export const esRegaloDe = (codigo: string) => (p: { promocion?: string | null }) => (p.promocion ?? '').toUpperCase() === codigo;
// ¿Este renglón gana el regalo de la promo `codigo`? (un teléfono que califica,
// o para REGALO_HIDROGEL una mica de hidrogel comprada sin otra promo).
// `lista` es el precio de lista (inventario general) del renglón:
// - REGALO_HIDROGEL: la mica de hidrogel cuenta solo si se cobra a su precio de lista.
// - REGALO_CONTADO: el teléfono debe tener precio de lista de $1,899 o más y
//   cobrarse a ese precio (con descuento no entra ninguna promoción); si no está
//   en el catálogo, se mide con el precio cobrado.
export const telefonoCalificaRegalo = (
  codigo: string,
  p: { tipo_producto?: string; tipo_venta?: string | null; precio_unitario: number; clave?: string | null; promocion?: string | null },
  lista?: number | null,
) => codigo === REGALO_HIDROGEL
  ? p.tipo_producto !== 'telefono' && !(p.promocion ?? '').trim()
    && (p.clave ?? '').trim().toUpperCase().startsWith(PREFIJO_CLAVE_HIDROGEL)
    && lista != null && p.precio_unitario + 0.01 >= lista
  : p.tipo_producto === 'telefono' && (
    codigo === REGALO_PAYJOY
      ? esTipoVentaPayjoy(p.tipo_venta)
      : codigo === REGALO_CONTADO
        ? (p.tipo_venta ?? '').trim().toLowerCase() === 'contado' && (lista == null
          ? p.precio_unitario >= PRECIO_MIN_REGALO_CONTADO
          : lista >= PRECIO_MIN_REGALO_CONTADO && p.precio_unitario + 0.01 >= lista)
        : false
  );
// Promos que se calculan aparte y no cuentan para 3X2 / 2DA30.
export const PROMOS_APARTE = ['FUNDAS30', MICA_GRATIS, ...REGALOS_ELEGIDOS];
export const esMicaGratis = (p: { promocion?: string | null }) => (p.promocion ?? '').toUpperCase() === MICA_GRATIS;

export const etiquetaPromo = (codigo?: string | null) =>
  codigo ? ETIQUETA_PROMO[codigo.toUpperCase()] ?? codigo : '';

const r2 = (n: number) => Math.round(n * 100) / 100;

export const normClave = (c?: string | null) => (c ?? '').trim().toUpperCase();

export function calcularPromos(carrito: ProductoEnVenta[]): VistaPromo {
  const avisos: string[] = [];
  const conPromo = carrito
    .map((p, idx) => ({ p, idx }))
    .filter(({ p }) => !!p.promocion);

  const codigos = Array.from(new Set(conPromo.map(({ p }) => p.promocion!.toUpperCase())));
  // FUNDAS30 es independiente (30% automático sobre sus propias piezas, no
  // acumula). 3X2 y 2DA30 sí se excluyen entre sí. Por eso permitimos que
  // FUNDAS30 conviva con 3X2 o 2DA30 en el mismo ticket.
  const codigosGrupo = codigos.filter((c) => !PROMOS_APARTE.includes(c));
  if (codigosGrupo.length > 1) {
    avisos.push('No se pueden combinar dos promociones distintas en la misma venta.');
  }
  const codigoGrupo = codigosGrupo.length === 1 ? codigosGrupo[0] : null;
  const tieneFundas30 = codigos.includes('FUNDAS30');

  // idx -> lista de [precio, piezas]
  const porIdx = new Map<number, Map<number, number>>();
  const sumar = (idx: number, precio: number, piezas: number) => {
    const m = porIdx.get(idx) ?? new Map<number, number>();
    m.set(precio, (m.get(precio) ?? 0) + piezas);
    porIdx.set(idx, m);
  };

  if (tieneFundas30) {
    conPromo
      .filter(({ p }) => p.promocion!.toUpperCase() === 'FUNDAS30')
      .forEach(({ p, idx }) => sumar(idx, r2(p.precio_unitario * 0.7), p.cantidad));
  }

  // Mica gratis y regalos elegidos: van en $0; sus reglas se validan en VentasPage y en el backend.
  conPromo
    .filter(({ p }) => esMicaGratis(p) || esRegaloElegido(p))
    .forEach(({ p, idx }) => sumar(idx, 0, p.cantidad));

  if (codigoGrupo === '3X2' || codigoGrupo === '2DA30') {
    const grupo = codigoGrupo === '3X2' ? 3 : 2;
    const factor = codigoGrupo === '3X2' ? 0 : 0.7;
    const piezas = conPromo
      .filter(({ p }) => p.promocion!.toUpperCase() === codigoGrupo)
      .flatMap(({ p, idx }) => Array.from({ length: p.cantidad }, () => ({ precio: p.precio_unitario, idx })))
      .sort((a, b) => a.precio - b.precio || a.idx - b.idx);
    const n = piezas.length;
    // El candado por promo en VentasPage impide dejar un grupo incompleto,
    // así que no empujamos "llevas X de GRUPO piezas" como aviso.
    const grupos = Math.ceil(n / grupo);
    const caras = piezas.filter((x) => x.precio > LIMITE_PIEZA_CARA).length;
    // 3X2: 1 sola pieza de más de $1,000 en toda la venta. 2DA30: 1 por cada par.
    if (codigoGrupo === '3X2' && caras > 1) {
      avisos.push(`${etiquetaPromo(codigoGrupo)}: solo se permite 1 pieza de más de $1,000 por venta (llevas ${caras}).`);
    } else if (caras > grupos) {
      avisos.push(`${etiquetaPromo(codigoGrupo)}: máximo 1 pieza de más de $1,000 por cada ${grupo} piezas (llevas ${caras}).`);
    }
    const conDescuento = Math.floor(n / grupo);
    piezas.forEach((x, i) => sumar(x.idx, i < conDescuento ? r2(x.precio * factor) : r2(x.precio), 1));
  } else if (codigoGrupo) {
    avisos.push(`La promoción ${codigoGrupo} no está soportada.`);
  }

  const renglones: RenglonPromo[] = [];
  carrito.forEach((p, idx) => {
    const precios = porIdx.get(idx);
    if (!precios) {
      renglones.push({ idx, cantidad: p.cantidad, precio_unitario: p.precio_unitario, precio_original: null, promocion: null });
      return;
    }
    Array.from(precios.entries())
      .sort((a, b) => b[0] - a[0])
      .forEach(([precio, cantidad]) =>
        renglones.push({ idx, cantidad, precio_unitario: precio, precio_original: p.precio_unitario, promocion: p.promocion! }),
      );
  });

  const total = r2(renglones.reduce((s, r) => s + r.cantidad * r.precio_unitario, 0));
  return { renglones, total, avisos, bloquea: avisos.length > 0 };
}
