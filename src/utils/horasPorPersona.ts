// Horas de UNA persona en UN día cuando tiene varias cuentas (nombre_englobado) y checó en más de una.
// Se cuenta el tiempo SIN repetir lo encimado: unión de los intervalos de todas sus cuentas.
//  - Intervalo de cada cuenta = [inicio efectivo, salida] menos su propia comida (si tiene ambas marcas).
//    Inicio efectivo = check-in recortado igual que en horas efectivas (llegó < 60 min antes de su entrada
//    → cuenta desde la entrada del horario). El recorte se recibe ya calculado (efectivas por cuenta).
//  - Si los intervalos NO se enciman, el resultado es la suma de siempre (mismos números de antes).
//  - Una cuenta sin entrada o sin salida no aporta tiempo (igual que antes: sus horas son 0).

export interface MarcasCuenta {
  entrada: string | null; // ISO
  salida: string | null; // ISO
  horas: number; // horas netas del backend: (salida − entrada) − comida
  efectivas: number; // horas efectivas de esa cuenta (horasEfectivas), ya con el recorte de llegada anticipada
  salida_comida?: string | null;
  regreso_comida?: string | null;
}

export interface ResultadoDia {
  horas: number; // horas reales del día (sin redondear)
  encimado: boolean; // true si hubo tiempo repetido entre cuentas (se descontó)
  entrada: string | null; // entrada más temprana
  salida: string | null; // salida más tarde
}

type Tramo = [number, number]; // [inicio, fin] en ms

const ms = (iso: string | null | undefined) => {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return isNaN(t) ? null : t;
};

// Une tramos encimados; devuelve la duración total en ms
const duracionUnion = (tramos: Tramo[]): number => {
  const orden = tramos.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  let total = 0;
  let actual: Tramo | null = null;
  for (const [a, b] of orden) {
    if (actual && a < actual[1]) {
      actual[1] = Math.max(actual[1], b);
    } else {
      if (actual) total += actual[1] - actual[0];
      actual = [a, b];
    }
  }
  if (actual) total += actual[1] - actual[0];
  return total;
};

// [inicio, fin] menos [c0, c1] → 0, 1 o 2 tramos
const restar = ([a, b]: Tramo, comida: Tramo | null): Tramo[] => {
  if (!comida) return [[a, b]];
  const [c0, c1] = comida;
  if (c1 <= a || c0 >= b) return [[a, b]];
  const out: Tramo[] = [];
  if (c0 > a) out.push([a, c0]);
  if (c1 < b) out.push([c1, b]);
  return out;
};

export const horasRealesDelDia = (cuentas: MarcasCuenta[]): ResultadoDia => {
  const suma = cuentas.reduce((s, c) => s + c.efectivas, 0);
  const entradas = cuentas.map((c) => c.entrada).filter((x): x is string => !!x);
  const salidas = cuentas.map((c) => c.salida).filter((x): x is string => !!x);
  const entrada = entradas.length ? entradas.reduce((a, b) => ((ms(a) ?? 0) <= (ms(b) ?? 0) ? a : b)) : null;
  const salida = salidas.length ? salidas.reduce((a, b) => ((ms(a) ?? 0) >= (ms(b) ?? 0) ? a : b)) : null;
  if (cuentas.length < 2) return { horas: suma, encimado: false, entrada, salida };

  const tramos: Tramo[] = [];
  for (const c of cuentas) {
    const ini = ms(c.entrada);
    const fin = ms(c.salida);
    if (ini === null || fin === null || fin <= ini || c.horas <= 0) continue;
    // Lo que horasEfectivas le quitó a esta cuenta (llegada anticipada) o le sumó (negativo: tolerancia de entrada)
    const recorte = (c.horas - c.efectivas) * 3600_000;
    const c0 = ms(c.salida_comida);
    const c1 = ms(c.regreso_comida);
    const comida: Tramo | null = c0 !== null && c1 !== null && c1 > c0 ? [c0, c1] : null;
    tramos.push(...restar([ini + recorte, fin], comida));
  }
  const sumaTramos = tramos.reduce((s, [a, b]) => s + Math.max(0, b - a), 0);
  const union = duracionUnion(tramos);
  // Sin tiempo repetido → la suma de siempre (mismos decimales que antes)
  if (sumaTramos - union < 60_000) return { horas: suma, encimado: false, entrada, salida };
  return { horas: union / 3600_000, encimado: true, entrada, salida };
};
