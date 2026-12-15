import { expect, test } from "@jest/globals";
import { agruparPorEncargado } from "./agruparPorEncargado";

const MODULOS: Record<number, string> = { 1: "M1", 2: "VL", 3: "M1", 4: "VL", 5: "GI", 6: "PS", 7: "PS", 8: "GI", 9: "BO", 10: "Coppel Centro" };
const ENCARGADOS = new Set([1, 2, 5, 6]);
const filas = [
  { key: "A12-YESSENIA", ids: [4] },
  { key: "A14-LESLIE", ids: [3] },
  { key: "A23-EMILIO", ids: [7, 8] },
  { key: "A26-VERONICA", ids: [5, 6] },
  { key: "A48-ZURY", ids: [1, 2] },
  { key: "A57-ELI", ids: [9] },
  { key: "C12-VENUS", ids: [10] },
];
const armar = (f = filas) => agruparPorEncargado(f, (id) => ENCARGADOS.has(id), (id) => MODULOS[id]);

test("asesores primero y encargado al final; Bodega y Cadenas después", () => {
  expect(armar().map((b) => [b.titulo, b.filas.map((f) => f.key)])).toEqual([
    ["A26-VERONICA — GI · PS", ["A23-EMILIO", "A26-VERONICA"]],
    ["A48-ZURY — M1 · VL", ["A14-LESLIE", "A12-YESSENIA", "A48-ZURY"]],
    ["BODEGA", ["A57-ELI"]],
    ["CADENAS", ["C12-VENUS"]],
  ]);
});

test("nadie se pierde ni se repite, y no cambia el arreglo original", () => {
  const antes = filas.map((f) => f.key);
  expect(armar().flatMap((b) => b.filas.map((f) => f.key)).sort()).toEqual([...antes].sort());
  expect(filas.map((f) => f.key)).toEqual(antes);
});

test("asesor sin módulo de ningún encargado queda en SIN ENCARGADO", () => {
  const b = armar([...filas, { key: "A99-NUEVO", ids: [99] }]);
  expect(b.find((x) => x.id === "sin-encargado")?.titulo).toBe("SIN ENCARGADO");
});
