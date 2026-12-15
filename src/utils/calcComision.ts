export interface VentaParaComision {
  producto?: string;
  tipo_producto?: string;
  precio_unitario?: number;
  cantidad?: number;
  tipo_venta?: string;
  // Comision que paga la nomina por esta venta de telefono; la calcula el
  // servidor con la misma regla (GET /ventas/ventas).
  comision_telefono?: number | null;
}


// Una sola comision por telefono: PayJoy 100, Paguitos 110, la de la lista
// o, en Contado sin lista, $10. Se usa la que manda el servidor; si no viene
// (servidor viejo), se calcula con la lista de comisiones de la base.
export const calcComisionTelefono = (
  v: VentaParaComision,
  catalogo: { producto: string; cantidad: number }[] = []
): number => {
  if (typeof v.comision_telefono === 'number') return v.comision_telefono;
  const nombre = (v.producto || '').toUpperCase();
  const tipo = (v.tipo_venta || '').toLowerCase();
  if (tipo === 'pajoy') return 100;
  if (tipo === 'paguitos') return 110;
  const item = catalogo.find((c) => c.producto.toUpperCase() === nombre);
  const base = item ? item.cantidad : 0;
  if (base > 0) return base;
  if (tipo === 'contado') return 10;
  return 0;
};

export const calcComision = (
  v: VentaParaComision,
  catalogo: { producto: string; cantidad: number }[]
): number => {
  if (v.tipo_producto !== 'telefono' && (v.precio_unitario ?? 0) < 30) return 0;
  const nombre = (v.producto || '').toUpperCase();
  if (v.tipo_producto === 'telefono') return calcComisionTelefono(v, catalogo);
  if (v.tipo_producto === 'accesorios') {
    const item = catalogo.find((c) => c.producto.toUpperCase() === nombre);
    return item ? item.cantidad * (v.cantidad ?? 1) : 0;
  }
  return 0;
};
