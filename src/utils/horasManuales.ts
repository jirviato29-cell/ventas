// Horas corregidas a mano en Acumulado semanal (se le olvidó checar, no hizo check-out, etc.).

export interface HoraManual {
  entrada: string; // "HH:MM"
  salida: string; // "HH:MM"
  minutos_comida: number;
  nota?: string | null;
}

const minutos = (h: string): number | null => {
  const m = h.match(/^(\d{2}):(\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

// Aguascalientes / CDMX: UTC−6 fijo (sin horario de verano desde 2022)
export const isoManual = (fecha: string, hora: string): string => `${fecha}T${hora}:00-06:00`;

// null = captura correcta; si no, el motivo
export const validarManual = (m: HoraManual): string | null => {
  const ini = minutos(m.entrada);
  const fin = minutos(m.salida);
  if (ini === null || fin === null) return "Pon la entrada y la salida";
  if (fin <= ini) return "La salida debe ser después de la entrada";
  if (!Number.isInteger(m.minutos_comida) || m.minutos_comida < 0 || m.minutos_comida >= fin - ini) {
    return "Los minutos de comida no son válidos";
  }
  return null;
};

// (salida − entrada) − comida, en horas
export const horasDeManual = (m: HoraManual): number =>
  validarManual(m) ? 0 : ((minutos(m.salida) ?? 0) - (minutos(m.entrada) ?? 0) - m.minutos_comida) / 60;
