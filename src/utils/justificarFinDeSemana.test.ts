import { describe, expect, test } from "@jest/globals";
import { decidirJustificadoFinDeSemana } from "./justificarFinDeSemana";

const otro = (p: Partial<{ trabajo: boolean; descansoRegistrado: boolean; justificado: boolean }> = {}) => ({
  trabajo: false, descansoRegistrado: false, justificado: false, ...p,
});

describe("decidirJustificadoFinDeSemana: día extra / vacaciones en sáb o dom con descanso rolado", () => {
  test("Susana: dom día extra, sáb DESCANSO registrado → vale su turno de fin de semana", () => {
    expect(decidirJustificadoFinDeSemana("domingo", true, otro({ descansoRegistrado: true }))).toBe("turno_fin_de_semana");
  });

  test("Angélica: sáb día extra, dom DESCANSO registrado → vale su turno (sin cambio)", () => {
    expect(decidirJustificadoFinDeSemana("sabado", true, otro({ descansoRegistrado: true }))).toBe("turno_fin_de_semana");
  });

  test("trabajó el otro día del fin de semana → el día extra cayó en su descanso: 0 h", () => {
    expect(decidirJustificadoFinDeSemana("domingo", true, otro({ trabajo: true }))).toBe("descanso");
    expect(decidirJustificadoFinDeSemana("sabado", true, otro({ trabajo: true }))).toBe("descanso");
  });

  test("trabajó el otro día aunque tenga descanso registrado → 0 h (manda la checada)", () => {
    expect(decidirJustificadoFinDeSemana("sabado", true, otro({ trabajo: true, descansoRegistrado: true }))).toBe("descanso");
  });

  test("no checó el otro día (descanso por rola) → vale su turno", () => {
    expect(decidirJustificadoFinDeSemana("domingo", true, otro())).toBe("turno_fin_de_semana");
    expect(decidirJustificadoFinDeSemana("sabado", true, otro())).toBe("turno_fin_de_semana");
  });

  test("los dos días justificados sin descanso registrado → sábado turno, domingo 0 h", () => {
    expect(decidirJustificadoFinDeSemana("sabado", true, otro({ justificado: true }))).toBe("turno_fin_de_semana");
    expect(decidirJustificadoFinDeSemana("domingo", true, otro({ justificado: true }))).toBe("descanso");
  });

  test("los dos justificados y el otro con descanso registrado → vale su turno", () => {
    expect(decidirJustificadoFinDeSemana("domingo", true, otro({ justificado: true, descansoRegistrado: true }))).toBe("turno_fin_de_semana");
  });

  test("entre semana (Lucía lunes, Bibiana jueves) → sin cambio: horario de ese día", () => {
    expect(decidirJustificadoFinDeSemana("lunes", true, otro())).toBeNull();
    expect(decidirJustificadoFinDeSemana("jueves", false, otro())).toBeNull();
  });

  test("quien descansa entre semana (no rola fin de semana) → horario de ese día", () => {
    expect(decidirJustificadoFinDeSemana("sabado", false, otro({ trabajo: true }))).toBeNull();
    expect(decidirJustificadoFinDeSemana("domingo", false, otro())).toBeNull();
  });
});
