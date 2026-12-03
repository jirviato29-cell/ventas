// Pago mixto (efectivo + tarjeta): el backend guarda el producto en 2 renglones
// del mismo folio. El de efectivo lleva IMEI/comision/tipo_venta; el de tarjeta
// (es_pago_dividido=true) solo lleva su parte del dinero.
//
// Un renglon es "parte tarjeta" si es_pago_dividido=true o, si no viene ese
// campo, si metodo_pago='tarjeta' y en el MISMO folio hay otro renglon del
// mismo producto en efectivo. Se emparejan 1 a 1. Sin folio no se empareja.
//
// Solo para mostrar y contar piezas: el dinero se sigue sumando sobre los
// renglones reales, y los ids reales se conservan para imprimir/cancelar/devolver.

export interface RenglonPago {
  id: number;
  producto?: string | null;
  folio?: string | null;
  metodo_pago?: string | null;
  es_pago_dividido?: boolean | null;
}

export interface LineaPagoMixto<T> {
  item: T;      // renglon principal (efectivo en pago mixto)
  tarjeta?: T;  // parte en tarjeta del pago mixto
}

const esMetodo = (r: RenglonPago, m: string) => (r.metodo_pago ?? '').trim().toLowerCase() === m;

export function agruparPagoMixto<T extends RenglonPago>(items: T[]): LineaPagoMixto<T>[] {
  const usados = new Set<number>();
  const pareja = new Map<number, T>(); // id efectivo -> renglon tarjeta
  const tarjetas = items.filter((t) => t.folio && (t.es_pago_dividido === true || esMetodo(t, 'tarjeta')));
  for (const t of tarjetas) {
    const ef = items.find(
      (e) =>
        e.id !== t.id &&
        !usados.has(e.id) &&
        e.es_pago_dividido !== true &&
        e.folio === t.folio &&
        e.producto === t.producto &&
        esMetodo(e, 'efectivo'),
    );
    if (ef) {
      usados.add(ef.id);
      usados.add(t.id);
      pareja.set(ef.id, t);
    }
  }
  return items
    .filter((i) => !(usados.has(i.id) && !pareja.has(i.id)))
    .map((i) => ({ item: i, tarjeta: pareja.get(i.id) }));
}
