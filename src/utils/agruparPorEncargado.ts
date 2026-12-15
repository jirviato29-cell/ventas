// Acomoda las filas del Acumulado semanal en bloques por encargado (solo orden visual, no toca cálculos):
// cada encargado de módulos ATO con sus asesores primero y él al final; luego ATO sin encargado
// (ej. Bodega) y al final Cadenas. Los bloques salen del rol y los módulos de cada cuenta, así que
// si cambia un encargado o un módulo en el sistema, la tabla se reacomoda sola.

export interface FilaPorEncargado {
  key: string; // nombre_englobado, ej. "A48-ZURY" (A = ATO, C = Cadenas)
  ids: number[];
}

export interface BloqueEncargado<T> {
  id: string;
  titulo: string;
  filas: T[];
  encargadoKey: string | null;
}

export const agruparPorEncargado = <T extends FilaPorEncargado>(
  filas: T[],
  esEncargado: (usuarioId: number) => boolean,
  moduloDe: (usuarioId: number) => string | undefined,
): BloqueEncargado<T>[] => {
  const modulosDe = (f: T): string[] =>
    Array.from(new Set(f.ids.map(moduloDe).filter((m): m is string => !!m))).sort((a, b) => a.localeCompare(b));
  const porClave = (a: T, b: T) => a.key.localeCompare(b.key, undefined, { numeric: true, sensitivity: "base" });
  const porModulo = (a: T, b: T) =>
    modulosDe(a).join(" · ").localeCompare(modulosDe(b).join(" · ")) || porClave(a, b);

  const cadenas = filas.filter((f) => /^C\d/i.test(f.key));
  const ato = filas.filter((f) => !/^C\d/i.test(f.key));
  const encargados = ato.filter((f) => f.ids.some(esEncargado)).sort(porClave);
  const asesores = ato.filter((f) => !f.ids.some(esEncargado));

  // Cada asesor va con un solo encargado: el que comparte más módulos con él (empate → el primero)
  const asignado = new Map<string, T[]>(encargados.map((e) => [e.key, []]));
  const sueltos: T[] = [];
  for (const a of asesores) {
    const mods = modulosDe(a);
    let mejor: T | null = null;
    let max = 0;
    for (const e of encargados) {
      const comunes = modulosDe(e).filter((m) => mods.includes(m)).length;
      if (comunes > max) {
        max = comunes;
        mejor = e;
      }
    }
    if (mejor) asignado.get(mejor.key)!.push(a);
    else sueltos.push(a);
  }

  const bloques: BloqueEncargado<T>[] = encargados.map((e) => ({
    id: e.key,
    titulo: [e.key, modulosDe(e).join(" · ")].filter(Boolean).join(" — "),
    filas: [...asignado.get(e.key)!.sort(porModulo), e],
    encargadoKey: e.key,
  }));
  if (sueltos.length > 0) {
    const soloBodega = sueltos.every((f) => modulosDe(f).join() === "BO");
    bloques.push({
      id: "sin-encargado",
      titulo: soloBodega ? "BODEGA" : "SIN ENCARGADO",
      filas: sueltos.sort(porModulo),
      encargadoKey: null,
    });
  }
  if (cadenas.length > 0) {
    bloques.push({ id: "cadenas", titulo: "CADENAS", filas: [...cadenas].sort(porClave), encargadoKey: null });
  }
  return bloques;
};
