// Acumulado semanal: horas acreditadas por vacaciones / día extra.
// Solo COMPLETAN la jornada: nunca generan horas extra ni pago extra.
//   acreditadas efectivas = min(acreditadas, max(0, jornada − horas reales))
//   Total h = horas reales + acreditadas efectivas
// Con varios días justificados, el hueco se va llenando en orden de fecha.
// Sin jornada (null) no hay contra qué topar: se acredita todo (igual no hay H. Extra ni $ Pago sin jornada).

const redondear2 = (n: number) => Math.round(n * 100) / 100;

export interface DiaAcreditado {
  fecha: string; // YYYY-MM-DD
  horas: number; // horas de su horario ese día (las de "Hor:"; 0 si descanso o sin horario)
}

export interface ResultadoJustificacion {
  efectivas: Record<string, number>; // fecha → horas acreditadas efectivas
  totalEfectivas: number;
  totalHoras: number; // horas reales + acreditadas efectivas
}

export const acreditarHastaJornada = (
  horasReales: number,
  jornada: number | null,
  dias: DiaAcreditado[],
): ResultadoJustificacion => {
  const efectivas: Record<string, number> = {};
  let hueco = jornada === null ? Infinity : Math.max(0, redondear2(jornada - horasReales));
  let totalEfectivas = 0;
  for (const d of [...dias].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const h = redondear2(Math.max(0, Math.min(d.horas, hueco)));
    efectivas[d.fecha] = h;
    totalEfectivas += h;
    hueco -= h;
  }
  totalEfectivas = redondear2(totalEfectivas);
  return { efectivas, totalEfectivas, totalHoras: redondear2(horasReales + totalEfectivas) };
};
