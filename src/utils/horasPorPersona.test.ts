import { describe, expect, test } from "@jest/globals";
import { horasRealesDelDia, MarcasCuenta } from "./horasPorPersona";

const h = (n: number) => Math.round(n * 100) / 100;

// Cuenta con horas netas = salida − entrada − comida, y efectivas con un recorte opcional (en minutos)
const cuenta = (entrada: string, salida: string, recorteMin = 0, comida?: [string, string]): MarcasCuenta => {
  const comidaH = comida ? (new Date(comida[1]).getTime() - new Date(comida[0]).getTime()) / 3600_000 : 0;
  const horas = h((new Date(salida).getTime() - new Date(entrada).getTime()) / 3600_000 - comidaH);
  return {
    entrada, salida, horas, efectivas: horas - recorteMin / 60,
    salida_comida: comida?.[0] ?? null, regreso_comida: comida?.[1] ?? null,
  };
};

describe("horasRealesDelDia: unión de intervalos de las cuentas de una persona", () => {
  test("Susana 25/11 (prod): SA 09:50–15:17 (recorte 10 min) + WA 10:30–15:03 → 5.28 h, no 9.83", () => {
    const sa = cuenta("2026-11-25T15:50:16Z", "2026-11-25T21:17:18Z", 10); // 09:50 MX, horario 10:00
    const wa = cuenta("2026-11-25T16:30:56Z", "2026-11-25T21:03:47Z"); // 10:30 MX, llegó tarde
    expect(h(sa.efectivas + wa.efectivas)).toBe(9.83); // lo que se sumaba antes
    const r = horasRealesDelDia([sa, wa]);
    expect(r.encimado).toBe(true);
    expect(h(r.horas)).toBe(5.28);
    expect(r.entrada).toBe("2026-11-25T15:50:16Z"); // entrada más temprana
    expect(r.salida).toBe("2026-11-25T21:17:18Z"); // salida más tarde
  });

  test("sin encimarse (mañana en una cuenta, tarde en otra) → se suman igual que antes", () => {
    const a = cuenta("2026-11-25T16:00:00Z", "2026-11-25T19:00:00Z"); // 10–13
    const b = cuenta("2026-11-25T20:00:00Z", "2026-11-25T23:30:00Z"); // 14–17:30
    const r = horasRealesDelDia([a, b]);
    expect(r.encimado).toBe(false);
    expect(h(r.horas)).toBe(6.5);
  });

  test("pegados (una sale cuando la otra entra) → no es encime, se suman", () => {
    const a = cuenta("2026-11-25T16:00:00Z", "2026-11-25T19:00:00Z");
    const b = cuenta("2026-11-25T19:00:00Z", "2026-11-25T22:00:00Z");
    const r = horasRealesDelDia([a, b]);
    expect(r.encimado).toBe(false);
    expect(h(r.horas)).toBe(6);
  });

  test("una cuenta dentro de la otra → cuenta solo la más larga", () => {
    const a = cuenta("2026-11-25T16:00:00Z", "2026-11-26T02:00:00Z"); // 10–20
    const b = cuenta("2026-11-25T18:00:00Z", "2026-11-25T20:00:00Z"); // 12–14
    expect(h(horasRealesDelDia([a, b]).horas)).toBe(10);
  });

  test("comida de una cuenta: se descuenta solo si la otra cuenta no estaba trabajando", () => {
    // A 10–18 con comida 13–14; B 13–15 (cubre la comida de A) → 10–18 sin hueco = 8 h
    const a = cuenta("2026-11-25T16:00:00Z", "2026-11-26T00:00:00Z", 0, ["2026-11-25T19:00:00Z", "2026-11-25T20:00:00Z"]);
    const b = cuenta("2026-11-25T19:00:00Z", "2026-11-25T21:00:00Z");
    expect(h(horasRealesDelDia([a, b]).horas)).toBe(8);
    // B 15–16 (no cubre la comida) → 10–13 + 14–18 = 7 h
    const c = cuenta("2026-11-25T21:00:00Z", "2026-11-25T22:00:00Z");
    expect(h(horasRealesDelDia([a, c]).horas)).toBe(7);
  });

  test("Geraldin 27/11 (prod): dos entradas sin salida → 0 h, entrada más temprana", () => {
    const sa: MarcasCuenta = { entrada: "2026-11-27T21:01:00Z", salida: null, horas: 0, efectivas: 0 };
    const wa: MarcasCuenta = { entrada: "2026-11-27T21:20:00Z", salida: null, horas: 0, efectivas: 0 };
    const r = horasRealesDelDia([sa, wa]);
    expect(r.horas).toBe(0);
    expect(r.entrada).toBe("2026-11-27T21:01:00Z");
    expect(r.salida).toBeNull();
  });

  test("una cuenta abierta y otra completa encimadas → cuenta solo la completa (como antes)", () => {
    const abierta: MarcasCuenta = { entrada: "2026-11-25T16:00:00Z", salida: null, horas: 0, efectivas: 0 };
    const completa = cuenta("2026-11-25T17:00:00Z", "2026-11-25T22:00:00Z");
    const r = horasRealesDelDia([abierta, completa]);
    expect(r.encimado).toBe(false);
    expect(h(r.horas)).toBe(5);
  });

  test("una sola cuenta → exactamente sus horas efectivas", () => {
    const a = cuenta("2026-11-25T15:50:00Z", "2026-11-25T21:00:00Z", 10);
    expect(horasRealesDelDia([a]).horas).toBe(a.efectivas);
  });
});
