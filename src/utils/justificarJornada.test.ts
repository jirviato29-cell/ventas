import { describe, expect, test } from "@jest/globals";
import { acreditarHastaJornada } from "./justificarJornada";

// H. Extra como la calcula Acumulado semanal: Total h − jornada
const extra = (total: number, jornada: number) => Math.round((total - jornada) * 100) / 100;

describe("acreditarHastaJornada: vacaciones / día extra solo completan la jornada", () => {
  test("real 26 + acreditado 9 con jornada 35 → acreditado 9, extra 0", () => {
    const r = acreditarHastaJornada(26, 35, [{ fecha: "2026-11-23", horas: 9 }]);
    expect(r.efectivas["2026-11-23"]).toBe(9);
    expect(r.totalHoras).toBe(35);
    expect(extra(r.totalHoras, 35)).toBe(0);
  });

  test("real 30 + acreditado 10 con jornada 35 → acreditado efectivo 5, extra 0", () => {
    const r = acreditarHastaJornada(30, 35, [{ fecha: "2026-11-29", horas: 10 }]);
    expect(r.efectivas["2026-11-29"]).toBe(5);
    expect(r.totalHoras).toBe(35);
    expect(extra(r.totalHoras, 35)).toBe(0);
  });

  test("real 38 + acreditado 10 con jornada 35 → acreditado efectivo 0, extra +3", () => {
    const r = acreditarHastaJornada(38, 35, [{ fecha: "2026-11-28", horas: 10 }]);
    expect(r.efectivas["2026-11-28"]).toBe(0);
    expect(r.totalHoras).toBe(38);
    expect(extra(r.totalHoras, 35)).toBe(3);
  });

  test("le faltan horas aun con lo acreditado → acredita todo y la H. Extra sigue negativa", () => {
    const r = acreditarHastaJornada(20, 35, [{ fecha: "2026-11-23", horas: 9 }]);
    expect(r.efectivas["2026-11-23"]).toBe(9);
    expect(extra(r.totalHoras, 35)).toBe(-6);
  });

  test("varios días: el hueco se llena en orden de fecha", () => {
    const r = acreditarHastaJornada(20, 35, [
      { fecha: "2026-11-26", horas: 10 },
      { fecha: "2026-11-24", horas: 10 },
    ]);
    expect(r.efectivas["2026-11-24"]).toBe(10);
    expect(r.efectivas["2026-11-26"]).toBe(5);
    expect(r.totalHoras).toBe(35);
  });

  test("decimales: real 33.21 + 5 con jornada 33.2 → efectivo 0, extra +0.01", () => {
    const r = acreditarHastaJornada(33.21, 33.2, [{ fecha: "2026-11-26", horas: 5 }]);
    expect(r.efectivas["2026-11-26"]).toBe(0);
    expect(extra(r.totalHoras, 33.2)).toBe(0.01);
  });

  test("día de descanso (0 h) no acredita nada", () => {
    const r = acreditarHastaJornada(10, 35, [{ fecha: "2026-11-29", horas: 0 }]);
    expect(r.efectivas["2026-11-29"]).toBe(0);
    expect(r.totalHoras).toBe(10);
  });

  test("sin jornada → se acredita todo (no hay H. Extra ni $ Pago sin jornada)", () => {
    const r = acreditarHastaJornada(30, null, [{ fecha: "2026-11-29", horas: 10 }]);
    expect(r.efectivas["2026-11-29"]).toBe(10);
    expect(r.totalHoras).toBe(40);
  });
});
