// Acumulado semanal: día extra / vacaciones que cae en SÁBADO o DOMINGO.
// Regla de ATO: asesores y encargados ROLAN su descanso entre sábado y domingo; si descansan uno,
// el otro es día de trabajo. Por eso el horario capturado de ese día no basta:
//   - Descansó el OTRO día del fin de semana (descanso registrado, o sin check-in por la rola)
//       → el día justificado era de trabajo: vale las horas de su turno de fin de semana.
//   - Trabajó el otro día → el justificado cayó en su descanso: 0 h.
//   - Los dos días justificados y ninguno con descanso registrado → uno es su descanso:
//       el sábado vale el turno y el domingo 0 h (igual que la regla 'rola' cuando no trabajó ninguno).
// Solo aplica a quien descansa en fin de semana ('rola' o descanso fijo sáb/dom en su horario);
// entre semana o con descanso entre semana se sigue usando el horario de ese día (null).

export type DecisionFinDeSemana = "turno_fin_de_semana" | "descanso" | null;

export interface OtroDiaFinDeSemana {
  trabajo: boolean;             // tuvo check-in
  descansoRegistrado: boolean;  // descanso registrado en el sistema (dias_descanso)
  justificado: boolean;         // también tiene vacaciones / día extra
}

export const decidirJustificadoFinDeSemana = (
  dia: string, // "lunes" … "domingo"
  descansaEnFinDeSemana: boolean,
  otro: OtroDiaFinDeSemana,
): DecisionFinDeSemana => {
  if (dia !== "sabado" && dia !== "domingo") return null;
  if (!descansaEnFinDeSemana) return null;
  if (otro.trabajo) return "descanso";
  if (otro.descansoRegistrado) return "turno_fin_de_semana";
  if (otro.justificado) return dia === "sabado" ? "turno_fin_de_semana" : "descanso";
  return "turno_fin_de_semana"; // no trabajó el otro día: ese fue su descanso por la rola
};
