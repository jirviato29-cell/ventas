import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
  Divider,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import CloseIcon from "@mui/icons-material/Close";
import PhotoCameraIcon from "@mui/icons-material/PhotoCamera";
import SaveIcon from "@mui/icons-material/Save";
import RestaurantIcon from "@mui/icons-material/Restaurant";
import axios from "axios";
import * as XLSX from "xlsx";
import { DiaTrabajo } from "../Types";
import { acreditarHastaJornada } from "../utils/justificarJornada";
import { decidirJustificadoFinDeSemana } from "../utils/justificarFinDeSemana";
import { horasRealesDelDia } from "../utils/horasPorPersona";
import { agruparPorEncargado } from "../utils/agruparPorEncargado";
import { HoraManual, horasDeManual, isoManual, validarManual } from "../utils/horasManuales";

const API = "/api";

// Filtro de módulos en Registros: Cadenas vs ATO
const MODULO_CADENAS_ID = 7;
const MODULO_ATO = "ATO";
const MODULOS_OCULTOS = ["V2", "MI2", "BO", "prueba"];
const token = () => localStorage.getItem("token") ?? "";
const authH = () => ({ Authorization: `Bearer ${token()}` });

function isMobileDevice(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  const mobileRegex = /Android|iPhone|iPad|iPod|Mobile|Tablet|Opera Mini|IEMobile/i;
  if (mobileRegex.test(ua)) return true;
  if (navigator.maxTouchPoints && navigator.maxTouchPoints > 1) return true;
  if (window.screen && window.screen.width < 1024) return true;
  if ("ontouchstart" in window) return true;
  return false;
}

// ── Tipos ─────────────────────────────────────────────────────────────────────

interface AsistenciaResumen {
  fecha: string;
  entrada: string | null;
  salida: string | null;
  horas_trabajadas: number;
  foto_entrada_url: string | null;
  foto_salida_url: string | null;
  dentro_de_zona_entrada: boolean | null;
  dentro_de_zona_salida: boolean | null;
  distancia_metros_entrada: number | null;
  distancia_metros_salida: number | null;
  username?: string;
  modulo_id?: number;
  modulo_nombre?: string;
  lugar_trabajo?: string | null;
  // Comida (solo encargados). horas_trabajadas ya viene NETA (comida restada).
  salida_comida?: string | null;
  regreso_comida?: string | null;
  minutos_comida?: number;
  puede_registrar_comida?: boolean;
  foto_salida_comida_url?: string | null;
  foto_regreso_comida_url?: string | null;
}

type TipoCheck = "entrada" | "salida" | "salida_comida" | "regreso_comida";

const MSG_CHECK_OK: Record<TipoCheck, string> = {
  entrada: "CHECK-IN registrado ✓",
  salida: "CHECK-OUT registrado ✓",
  salida_comida: "Salida a comer registrada ✓",
  regreso_comida: "Regreso de comer registrado ✓",
};

interface CheckResponse {
  id: number;
  dentro_de_zona: boolean;
  distancia_metros: number | null;
  tipo: string;
}

interface Notificacion {
  id: number;
  usuario_id: number;
  username: string;
  modulo_id: number | null;
  mensaje: string;
  distancia_metros: number | null;
  leida: boolean;
  creada_at: string;
}

interface ModuloConUbicacion {
  id: number;
  nombre: string;
  latitud: number | null;
  longitud: number | null;
  radio_metros: number;
}

interface PromotorConUbicacion {
  id: number;
  username: string;
  lugar_trabajo: string | null;
  latitud_promotor: number | null;
  longitud_promotor: number | null;
  radio_metros_promotor: number;
}

interface TiendaConUbicacion {
  id: number;
  nombre: string;
  activo: boolean;
  latitud: number | null;
  longitud: number | null;
  radio_metros: number | null;
}

type CampoUbicacionTienda = "latitud" | "longitud" | "radio_metros";

// Respuesta de GET /registro/garantizados (solo lo que usa TabTiendas)
interface GarantizadoTienda {
  tienda_id: number;
  promotores: { username: string; asegurado: boolean }[];
}

interface UsuarioBasico {
  id: number;
  username: string;
  modulo: { id: number; nombre: string } | null;
}

interface AnomaliaItem {
  usuario_id: number;
  username: string;
  nombre_completo: string;
  modulo_id: number | null;
  modulo_nombre: string | null;
  entrada?: string | null;
  salida?: string | null;
  horas_trabajadas?: number;
}

interface AnomaliasResp {
  fecha: string;
  sin_movimiento: AnomaliaItem[];
  falta_checkin: AnomaliaItem[];
  falta_checkout: AnomaliaItem[];
  menos_de_una_hora: AnomaliaItem[];
  justificaciones?: Record<number, { estado: string; nota: string | null }>;
}

interface CicloSemana {
  inicio: string;
  fin: string;
  label: string;
}

interface DiaResumen {
  entrada: string | null;
  salida: string | null;
  horas: number;
  minutos_comida?: number;
  salida_comida?: string | null;
  regreso_comida?: string | null;
  dentro_de_zona_entrada?: boolean | null;
  dentro_de_zona_salida?: boolean | null;
  dentro_de_zona_salida_comida?: boolean | null;
  dentro_de_zona_regreso_comida?: boolean | null;
}

interface EmpleadoAcumuladoSemanal {
  usuario_id: number;
  username: string;
  nombre_completo: string;
  nombre_englobado?: string | null;
  dias: Record<string, DiaResumen | null>;
  total_horas: number;
  jornada: number | null;
  horas_extra: number | null;
  jornada_fija?: number | null;
  sueldo_base?: number | null;
  descansos?: string[];
  rol?: string | null;
  // Días del ciclo con vacaciones o día extra (tomada/autorizada) de su nombre_englobado
  vacaciones?: Record<string, TipoJustificado>;
  // Horas corregidas a mano (vigentes) por fecha; solo las aplica Acumulado semanal
  manuales?: Record<string, HoraManual>;
}

type TipoJustificado = "vacaciones" | "dia_extra";

interface EstadoCandado {
  aplica_candado: boolean;
  puede_usar: boolean;
  hizo_checkin: boolean;
  es_descanso: boolean;
  englobado: string | null;
  ruta_checkin: string | null;
  fecha: string;
}

interface DiaCelda {
  horas: number;
  entrada: string | null;
  salida: string | null;
  multiple: boolean;
  minutos_comida: number; // suma de todas las cuentas del grupo (informativo; horas ya vienen netas)
  // Comida de la cuenta del grupo que la tenga (varias cuentas el mismo día → la primera con salida_comida)
  salida_comida: string | null;
  regreso_comida: string | null;
  minutos_comida_cuenta: number;
  zona_salida_comida: boolean | null;
  zona_regreso_comida: boolean | null;
}

interface GrupoAcumulado {
  key: string;
  ids: number[];
  nombre_completo: string;
  dias: Record<string, DiaCelda | null>;
  total_horas: number;
  jornada: number | null;
  horas_extra: number | null;
  sueldo_base: number;
  descansos: string[];
  modulos: string; // módulos (o tienda si es Cadenas) de sus cuentas, separados por " · "
  horarios: Record<string, HorarioDelDia | null>; // horario aplicado a cada día (incluye la regla 'rola')
  // Solo Acumulado semanal (justificarVacaciones): días SIN check-in cubiertos por vacaciones / día extra,
  // con las horas acreditadas EFECTIVAS: las de su horario de ese día (0 si descanso o sin horario) topadas a lo que
  // le falte para su jornada (acreditarHastaJornada)
  // hor = horario con el que se acreditó (el capturado para ese día de la semana); es el que muestra la celda
  justificados: Record<string, { tipo: TipoJustificado; horas: number; hor: HorarioDelDia | null }>;
  // Días CON check-in que además tenían vacaciones / día extra (solo aviso, no se acreditan horas)
  avisosVacacion: Record<string, TipoJustificado>;
  // Solo Acumulado semanal: días con horas corregidas a mano (sustituyen a las checadas de ese día)
  manuales: Record<string, HoraManual>;
  // Marcas reales de los días corregidos (null = no checó), para mostrarlas al editar
  originales: Record<string, { entrada: string | null; salida: string | null } | null>;
  horarioSemanal: DiaTrabajo[] | undefined; // horario capturado, para el detalle de Jornada
  rola: boolean;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const redondearHorasExtra = (horas: number): number => {
  const enteros = Math.floor(horas);
  const decimal = horas - enteros;
  const minutos = Math.round(decimal * 60);
  if (minutos <= 29) return enteros;
  if (minutos <= 50) return enteros + 0.5;
  return enteros + 1;
};

// H. Extra negativa: misma regla sobre el valor absoluto, con signo negativo (sin "-0")
const redondearHorasNegativas = (horas: number): number => {
  const r = redondearHorasExtra(Math.abs(horas));
  return r === 0 ? 0 : -r;
};

// ── Horario programado (Acumulado semanal) ───────────────────────────────────

const DIAS_HORARIO = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];

// "Miércoles" / "miercoles" / "SÁBADO" → "miercoles" / "sabado"
const normalizarDia = (v: string) =>
  v.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

// "YYYY-MM-DD" → "lunes" … "domingo" (fecha local, sin desfase de zona)
const diaSemanaDeFecha = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return DIAS_HORARIO[new Date(y, m - 1, d).getDay()];
};

// "HH:MM" o "HH:MM:SS" → minutos desde medianoche
const horaAMinutos = (h: string): number | null => {
  const m = h.match(/^(\d{1,2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

type HorarioDelDia =
  | { tipo: "descanso"; rola?: boolean }
  | { tipo: "turno"; entrada: string; salida: string; programadas: number };

const horarioDelDia = (horario: DiaTrabajo[] | undefined, fechaISO: string): HorarioDelDia | null => {
  if (!horario) return null;
  const nombre = diaSemanaDeFecha(fechaISO);
  const dia = horario.find((d) => normalizarDia(d.dia ?? "") === nombre);
  if (!dia) return null;
  if (dia.descanso) return { tipo: "descanso" };
  if (!dia.entrada || !dia.salida) return null;
  const ini = horaAMinutos(dia.entrada);
  const fin = horaAMinutos(dia.salida);
  if (ini === null || fin === null) return null;
  const minutos = fin >= ini ? fin - ini : fin + 24 * 60 - ini; // turno que cruza medianoche
  return { tipo: "turno", entrada: dia.entrada.slice(0, 5), salida: dia.salida.slice(0, 5), programadas: minutos / 60 };
};

// dia_descanso = 'rola': descansa sábado O domingo (rotando). Resuelve el horario de esos dos días.
//  - Horario de fin de semana = el del sábado si tiene turno; si no, el del domingo.
//  - Trabajó solo uno → ese día es turno normal; el otro es descanso (rola).
//  - Trabajó los dos  → sábado turno normal; domingo trabajado en descanso (horas completas, azul).
//  - No trabajó ninguno → sábado turno (Falta); domingo descanso (rola).
//    Si el sábado tiene DESCANSO registrado en el sistema, se respeta y el domingo queda como turno (Falta).
const resolverFinDeSemanaRola = (
  horario: DiaTrabajo[] | undefined,
  sabado: string | undefined,
  domingo: string | undefined,
  trabajo: (dk: string) => boolean,
  descansoRegistrado: (dk: string) => boolean,
): Record<string, HorarioDelDia | null> | null => {
  if (!horario || !sabado || !domingo) return null;
  const hSab = horarioDelDia(horario, sabado);
  const hDom = horarioDelDia(horario, domingo);
  const turnoFin = hSab?.tipo === "turno" ? hSab : hDom?.tipo === "turno" ? hDom : null;
  if (!turnoFin) return null; // sin turno de fin de semana en su horario → como hoy
  const descansoRola: HorarioDelDia = { tipo: "descanso", rola: true };
  const tSab = trabajo(sabado);
  const tDom = trabajo(domingo);
  if (tSab && !tDom) return { [sabado]: turnoFin, [domingo]: descansoRola };
  if (!tSab && tDom) return { [sabado]: descansoRola, [domingo]: turnoFin };
  if (tSab && tDom) return { [sabado]: turnoFin, [domingo]: descansoRola };
  if (descansoRegistrado(sabado)) return { [sabado]: hSab, [domingo]: turnoFin };
  return { [sabado]: turnoFin, [domingo]: descansoRola };
};

// Estilo de las horas trabajadas vs. programadas (undefined = sin horario → como siempre).
// Se compara en centésimas (2 decimales) para evitar errores de redondeo (5.00 vs 5).
const estiloHorasVsHorario = (horas: number, hor: HorarioDelDia | null): Record<string, string> | undefined => {
  if (!hor) return undefined;
  if (hor.tipo === "descanso") return { color: "#1565c0" }; // trabajó en su día de descanso
  const h = Math.round(horas * 100);
  const p = Math.round(hor.programadas * 100);
  if (h < p) return { color: "#c62828" };        // rojo: menos de programadas (cualquier cantidad)
  if (h <= p + 50) return { color: "#2e7d32" };  // verde: programadas a programadas + 0.5
  return { color: "#1565c0" };                    // azul: más de programadas + 0.5
};

// Minutos desde medianoche (hora de México) de un timestamp ISO del check-in
const minutosMX = (iso: string): number | null => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Mexico_City", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(d);
  const h = Number(partes.find((x) => x.type === "hour")?.value);
  const m = Number(partes.find((x) => x.type === "minute")?.value);
  return isNaN(h) || isNaN(m) ? null : (h % 24) * 60 + m;
};

// Si llegó 60 min o más antes de su entrada, cubrió turno: se cuenta desde el check-in.
const MIN_ANTICIPO_CUBRE_TURNO = 60;

// Tolerancia de entrada: hasta 10 min tarde no se descuenta nada; desde 11 se descuentan todos los minutos.
const MIN_TOLERANCIA_ENTRADA = 10;

// Horas efectivas cuando el día tiene horario (turno):
//  - llegó hasta 10 min tarde            → desde la entrada del horario (tolerancia)
//  - llegó 11 min o más tarde            → desde el check-in (se descuentan todos los minutos)
//  - llegó < 60 min antes de la entrada  → desde la entrada del horario (no se pagan esos minutos)
//  - llegó ≥ 60 min antes de la entrada  → desde el check-in (cubrió turno, se paga completo)
// Descanso / sin horario → horas completas. La salida no se recorta. Sin check-out (horas = 0) queda igual.
const horasEfectivas = (horas: number, entradaISO: string | null, hor: HorarioDelDia | null): number => {
  if (!hor || hor.tipo !== "turno" || !entradaISO || horas <= 0) return horas;
  const llegada = minutosMX(entradaISO);
  const inicio = horaAMinutos(hor.entrada);
  if (llegada === null || inicio === null) return horas;
  if (llegada >= inicio) {
    if (llegada - inicio > MIN_TOLERANCIA_ENTRADA) return horas;
    // Se suman también los segundos del check-in para que cuente exacto desde su hora de entrada
    return horas + (llegada - inicio) / 60 + new Date(entradaISO).getSeconds() / 3600;
  }
  const anticipo = inicio - llegada;
  if (anticipo >= MIN_ANTICIPO_CUBRE_TURNO) return horas;
  return Math.max(0, horas - anticipo / 60);
};

// Acumulado semanal: días justificados por vacaciones / día extra (mismos colores que Vacaciones)
const ESTILO_JUSTIFICADO: Record<TipoJustificado, { texto: string; aviso: string; color: string; fondo: string }> = {
  dia_extra: { texto: "DÍA EXTRA", aviso: "día extra", color: "#EF6C00", fondo: "#FFF3E0" },
  vacaciones: { texto: "VACACIONES", aviso: "vacaciones", color: "#6A1B9A", fondo: "#F3E5F5" },
};

const LineaHorario: React.FC<{ hor: HorarioDelDia | null }> = ({ hor }) => {
  if (!hor) return null;
  return (
    <Box sx={{ fontSize: 12, color: "#94a3b8", whiteSpace: "nowrap", mt: 0.25 }}>
      {hor.tipo === "descanso"
        ? `Hor: descanso${hor.rola ? " (rola)" : ""}`
        : `Hor: ${hor.entrada}–${hor.salida}`}
    </Box>
  );
};

const formatHora = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" });
};

const formatFecha = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};

const formatHora24 = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleTimeString("es-MX", {
    hour: "2-digit", minute: "2-digit",
    hour12: false, timeZone: "America/Mexico_City",
  });
};

// ── FotoAsistencia: <img> con lazy-load + reintentos ─────────────────────────

const MAX_REINTENTOS = 2;
const RETRASO_MS = 1500;

const conIntento = (url: string, intento: number) =>
  intento === 0 ? url : `${url}${url.includes("?") ? "&" : "?"}r=${intento}`;

const FotoAsistencia: React.FC<{ url: string; size: number; onClick?: () => void }> = ({ url, size, onClick }) => {
  // Hooks SIEMPRE arriba, sin condicionales
  const [intento, setIntento] = useState(0);
  const [fallo, setFallo] = useState(false);
  const timerRef = useRef<number | null>(null);

  // Si cambia la URL (nueva búsqueda), reiniciar estado
  useEffect(() => {
    setIntento(0);
    setFallo(false);
  }, [url]);

  // Limpiar timer al desmontar
  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const handleError = useCallback(() => {
    if (intento < MAX_REINTENTOS) {
      timerRef.current = window.setTimeout(() => setIntento((n) => n + 1), RETRASO_MS * (intento + 1));
    } else {
      setFallo(true);
    }
  }, [intento]);

  const reintentarManual = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setFallo(false);
    setIntento((n) => n + 1); // nueva ?r=N para saltar caché del error
  }, []);

  if (fallo) {
    return (
      <IconButton
        size="small"
        onClick={reintentarManual}
        title="No cargó la foto. Click para reintentar"
        sx={{ width: size, height: size, bgcolor: "#f1f5f9", borderRadius: 1, color: "#94a3b8" }}
      >
        <PhotoCameraIcon fontSize="small" />
      </IconButton>
    );
  }

  return (
    <img
      key={intento}
      src={conIntento(url, intento)}
      alt=""
      loading="lazy"
      decoding="async"
      onError={handleError}
      onClick={onClick}
      style={{ width: size, height: size, objectFit: "cover", borderRadius: 4, cursor: "pointer", background: "#f1f5f9" }}
    />
  );
};

// ── FotoThumb: miniatura con click para ampliar ───────────────────────────────

const FotoThumb: React.FC<{ url: string | null; size?: number }> = ({ url, size = 40 }) => {
  const [open, setOpen] = useState(false);
  if (!url) return <span style={{ color: "#94a3b8" }}>—</span>;
  return (
    <>
      <FotoAsistencia url={url} size={size} onClick={() => setOpen(true)} />
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md">
        <IconButton
          onClick={() => setOpen(false)}
          aria-label="Cerrar foto"
          sx={{ position: "absolute", top: 8, right: 8, bgcolor: "rgba(0,0,0,0.5)", color: "#fff", "&:hover": { bgcolor: "rgba(0,0,0,0.7)" } }}
        >
          <CloseIcon />
        </IconButton>
        <DialogContent sx={{ p: 1 }}>
          <img src={url} alt="foto grande" decoding="async" style={{ maxWidth: "80vw", maxHeight: "80vh" }} />
        </DialogContent>
      </Dialog>
    </>
  );
};

// ── Línea de tiempo del día (empleado con comida) ────────────────────────────

// Minutos desde medianoche → "3:15 p.m." (12 h, a.m./p.m.)
const minutosA12h = (min: number): string => {
  const m = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "a.m." : "p.m."}`;
};

// ISO → "3:15 p.m." en hora de México
const hora12 = (iso: string | null | undefined): string => {
  const min = iso ? minutosMX(iso) : null;
  return min === null ? "—" : minutosA12h(min);
};

// 75 → "1 h 15 min"; 45 → "45 min"
const textoDuracion = (minutos: number): string => {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
};

const COLOR_MARCA = {
  verde: { bg: "#f0fdf4", borde: "#16a34a", texto: "#15803d" },
  amarillo: { bg: "#fefce8", borde: "#eab308", texto: "#a16207" },
  naranja: { bg: "#fff7ed", borde: "#FF6600", texto: "#c2410c" },
};

const FilaMarca: React.FC<{
  color: keyof typeof COLOR_MARCA; texto: string; foto: string | null | undefined; extra?: string;
}> = ({ color, texto, foto, extra }) => {
  const c = COLOR_MARCA[color];
  return (
    <Box sx={{
      display: "flex", alignItems: "center", gap: 1.5, p: 1, mb: 1,
      bgcolor: c.bg, borderLeft: `5px solid ${c.borde}`, borderRadius: 1,
    }}>
      <FotoThumb url={foto ?? null} size={56} />
      <Box>
        <Typography variant="body2" fontWeight={700} sx={{ color: c.texto }}>{texto}</Typography>
        {extra && <Typography variant="body2" sx={{ color: c.texto }}>{extra}</Typography>}
      </Box>
    </Box>
  );
};

// Una fila por cada marca que exista, en orden: entrada, salida a comer, regreso, salida.
const LineaTiempoDia: React.FC<{ r: AsistenciaResumen }> = ({ r }) => (
  <Box>
    {r.entrada && (
      <FilaMarca color="verde" texto={`Hiciste CHECK-IN a las ${hora12(r.entrada)}`} foto={r.foto_entrada_url} />
    )}
    {r.salida_comida && (
      <FilaMarca color="amarillo" texto={`Saliste a comer a las ${hora12(r.salida_comida)}`} foto={r.foto_salida_comida_url} />
    )}
    {r.regreso_comida && (
      <FilaMarca
        color="amarillo"
        texto={`Regresaste de comer a las ${hora12(r.regreso_comida)}`}
        foto={r.foto_regreso_comida_url}
        extra={`Comida: ${textoDuracion(r.minutos_comida ?? 0)}`}
      />
    )}
    {r.salida && (
      <FilaMarca color="naranja" texto={`Hiciste CHECK-OUT a las ${hora12(r.salida)}`} foto={r.foto_salida_url} />
    )}
  </Box>
);

// "YYYY-MM-DD" de hoy en México menos N días
const fechaMXMenosDias = (dias: number): string => {
  const [y, m, d] = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" }).split("-").map(Number);
  const dt = new Date(y, m - 1, d - dias);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
};

// ── ZonaChip ─────────────────────────────────────────────────────────────────

const ZonaChip: React.FC<{ dentro: boolean | null }> = ({ dentro }) => {
  if (dentro === null) return <span style={{ color: "#94a3b8" }}>—</span>;
  return dentro ? (
    <Chip icon={<CheckCircleIcon />} label="En zona" color="success" size="small" />
  ) : (
    <Chip icon={<WarningAmberIcon />} label="Fuera" color="warning" size="small" />
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// VISTA ASESOR / ENCARGADO
// ═════════════════════════════════════════════════════════════════════════════

const VistaEmpleado: React.FC = () => {
  const [ahora, setAhora] = useState(new Date());
  const [cargando, setCargando] = useState(false);
  const [snack, setSnack] = useState<{ msg: string; sev: "success" | "error" | "warning"; autoHide?: boolean } | null>(null);
  const [camaraAbierta, setCamaraAbierta] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [estadoHoy, setEstadoHoy] = useState<AsistenciaResumen | null>(null);
  const [cargandoEstado, setCargandoEstado] = useState(true);
  const [candado, setCandado] = useState<EstadoCandado | null>(null);
  const [cargandoCandado, setCargandoCandado] = useState(true);
  const [cancelandoDescanso, setCancelandoDescanso] = useState(false);
  // Mis registros (historial con línea de tiempo; solo se muestra a quien puede registrar comida)
  const [misDesde, setMisDesde] = useState(() => fechaMXMenosDias(6));
  const [misHasta, setMisHasta] = useState(() => fechaMXMenosDias(0));
  const [misRegistros, setMisRegistros] = useState<AsistenciaResumen[]>([]);
  const [cargandoMis, setCargandoMis] = useState(false);
  const [misBuscado, setMisBuscado] = useState(false);
  // Encargado antes de las 18:00 sin comida: preguntar si sale a comer o termina jornada
  const [confirmarCheckout, setConfirmarCheckout] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pendingRef = useRef<{ tipo: TipoCheck; lat: number; lng: number } | null>(null);

  const esMovil = isMobileDevice();
  const bloquearCheckIn = !esMovil;

  const yaEntro = !!estadoHoy?.entrada;
  const yaSalio = !!estadoHoy?.salida;

  // Comida: solo si el backend dice que este usuario puede (rol encargado).
  // Para cualquier otro rol todo esto queda en false y la pantalla no cambia.
  const puedeComida = !!estadoHoy?.puede_registrar_comida;
  const salioAComer = puedeComida && !!estadoHoy?.salida_comida;
  const regresoDeComer = puedeComida && !!estadoHoy?.regreso_comida;
  const enComida = salioAComer && !regresoDeComer;
  const mostrarSalidaComida = puedeComida && yaEntro && !yaSalio && !salioAComer;
  // Hora límite de regreso = salida a comer + 2 h exactas
  const minSalidaComida = estadoHoy?.salida_comida ? minutosMX(estadoHoy.salida_comida) : null;
  const horaRegresoLimite = minSalidaComida !== null ? minutosA12h(minSalidaComida + 120) : "—";
  // "Mis registros" solo para encargado. Se decide con el rol de la sesión (login);
  // puede_registrar_comida solo como respaldo si el rol de la sesión no está disponible.
  const rolSesion = (localStorage.getItem("rol") ?? "").trim().toLowerCase();
  const verMisRegistros = rolSesion ? rolSesion === "encargado" : puedeComida;
  // Encargado = el backend le permite registrar comida (y la sesión no dice otro rol)
  const esEncargado = puedeComida && (!rolSesion || rolSesion === "encargado");

  // Hasta no tener las dos respuestas no se pinta nada: evita que aparezca
  // el CHECK-IN y un instante despues lo tape el aviso de descanso.
  const cargandoInicial = cargandoEstado || cargandoCandado;
  // Si estado-hoy falla, candado queda en null y los botones salen normales.
  const mostrarAvisoDescanso = !!candado?.es_descanso && !yaEntro;

  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const cargarEstadoHoy = useCallback(async () => {
    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
    try {
      const { data } = await axios.get<AsistenciaResumen[]>(
        `${API}/asistencia/mi-historial?desde=${hoy}&hasta=${hoy}`,
        { headers: authH() }
      );
      setEstadoHoy(data[0] ?? null);
    } catch {
      setEstadoHoy(null);
    } finally {
      setCargandoEstado(false);
    }
  }, []);

  useEffect(() => { cargarEstadoHoy(); }, [cargarEstadoHoy]);

  const buscarMisRegistros = useCallback(async (desde: string, hasta: string) => {
    if (!desde || !hasta) return;
    setCargandoMis(true);
    try {
      const { data } = await axios.get<AsistenciaResumen[]>(
        `${API}/asistencia/mi-historial?desde=${desde}&hasta=${hasta}`,
        { headers: authH() }
      );
      setMisRegistros([...data].sort((a, b) => b.fecha.localeCompare(a.fecha)));
    } catch {
      setMisRegistros([]);
    } finally {
      setCargandoMis(false);
      setMisBuscado(true);
    }
  }, []);

  // Carga inicial: últimos 7 días, solo para encargado (asesores y demás roles no hacen esta petición).
  // Luego se usa el botón BUSCAR.
  useEffect(() => {
    if (!verMisRegistros) return;
    buscarMisRegistros(fechaMXMenosDias(6), fechaMXMenosDias(0));
  }, [verMisRegistros, buscarMisRegistros]);

  const cargarCandado = useCallback(async () => {
    try {
      const { data } = await axios.get<EstadoCandado>(
        `${API}/asistencia/estado-hoy`,
        { headers: authH() }
      );
      setCandado(data);
    } catch {
      setCandado(null);
    } finally {
      setCargandoCandado(false);
    }
  }, []);

  useEffect(() => { cargarCandado(); }, [cargarCandado]);

  const cancelarDescanso = async () => {
    setCancelandoDescanso(true);
    try {
      const { data } = await axios.post<EstadoCandado>(
        `${API}/asistencia/dia-descanso/cancelar`,
        {},
        { headers: authH() }
      );
      setCandado(data);
      setSnack({ msg: "Listo, ya puedes registrar tu entrada", sev: "success" });
    } catch {
      setSnack({ msg: "No se pudo cancelar el día de descanso", sev: "error" });
    } finally {
      setCancelandoDescanso(false);
    }
  };

  const cerrarCamara = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamaraAbierta(false);
    setCameraReady(false);
  };

  const handleCheck = (tipo: TipoCheck) => {
    if (!navigator.geolocation) {
      setSnack({ msg: "Tu navegador no soporta geolocalización", sev: "error" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        pendingRef.current = { tipo, lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCamaraAbierta(true);
      },
      () => setSnack({ msg: "Necesitas permitir ubicación para registrar asistencia", sev: "error" })
    );
  };

  // CHECK-OUT: si es encargado, antes de las 18:00 (hora MX) y hoy no ha salido a comer,
  // primero pregunta (se equivocan y lo usan en lugar de SALIDA A COMER). Si no, igual que siempre.
  const handleCheckOut = () => {
    const minAhora = minutosMX(new Date().toISOString());
    if (esEncargado && !salioAComer && minAhora !== null && minAhora < 18 * 60) {
      setConfirmarCheckout(true);
      return;
    }
    handleCheck("salida");
  };

  const iniciarStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        const vid = videoRef.current;
        vid.srcObject = stream;
        vid.addEventListener(
          "playing",
          () => { if (vid.videoWidth > 0 && vid.videoHeight > 0) setCameraReady(true); },
          { once: true }
        );
        await vid.play();
      }
    } catch (err: any) {
      cerrarCamara();
      if (err.name === "NotAllowedError") {
        setSnack({
          msg: "Cámara bloqueada. Ve a Configuración → Chrome → Cámara y activa el permiso",
          sev: "error",
        });
      } else {
        setSnack({ msg: "No se pudo acceder a la cámara", sev: "error" });
      }
    }
  };

  const tomarFoto = async () => {
    if (!videoRef.current || !pendingRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    ctx?.drawImage(video, 0, 0);

    // Detect all-black frame before uploading
    const imageData = ctx?.getImageData(0, 0, canvas.width, canvas.height);
    if (imageData) {
      const { data } = imageData;
      let darkPixels = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] < 20 && data[i + 1] < 20 && data[i + 2] < 20) darkPixels++;
      }
      if (darkPixels / (data.length / 4) > 0.95) {
        setSnack({ msg: "No se capturó bien la foto, intenta de nuevo", sev: "error" });
        return;
      }
    }

    const b64 = canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
    const blobSizeBytes = Math.round((b64.length * 3) / 4);
    console.log("[Asistencia] videoWidth:", video.videoWidth, "videoHeight:", video.videoHeight, "blobSize:", blobSizeBytes, "bytes");

    if (blobSizeBytes < 3072) {
      setSnack({ msg: "No se capturó bien la foto, intenta de nuevo", sev: "error" });
      return;
    }

    cerrarCamara();
    setCargando(true);
    try {
      const { tipo, lat, lng } = pendingRef.current;
      const { data } = await axios.post<CheckResponse>(
        `${API}/asistencia/check`,
        { tipo, latitud: lat, longitud: lng, foto_base64: b64 },
        { headers: authH() }
      );

      if (!data.dentro_de_zona) {
        setSnack({
          msg: `Registrado, pero FUERA DE ZONA — a ${Math.round(data.distancia_metros ?? 0)} metros del módulo`,
          sev: "warning",
        });
      } else {
        setSnack({ msg: MSG_CHECK_OK[tipo], sev: "success" });
      }
      cargarEstadoHoy();
      if (verMisRegistros) buscarMisRegistros(misDesde, misHasta);
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      if (detail && typeof detail === "object" && detail.codigo) {
        const sev = detail.codigo === "SIN_CHECKIN" ? "error" : "warning";
        setSnack({ msg: detail.mensaje, sev, autoHide: false });
      } else {
        setSnack({
          msg: typeof detail === "string" ? detail : "Error al registrar asistencia. Intenta de nuevo.",
          sev: "error",
          autoHide: true,
        });
      }
    } finally {
      setCargando(false);
      pendingRef.current = null;
    }
  };

  return (
    <Box sx={{ maxWidth: 900, mx: "auto", p: 3 }}>
      <Typography variant="h4" fontWeight={700} color="primary" gutterBottom>
        REGISTRO DE ASISTENCIA
      </Typography>
      <Typography variant="h5" sx={{ mb: 3, color: "#64748b", fontFamily: "monospace" }}>
        {ahora.toLocaleDateString("es-MX", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
        &nbsp;—&nbsp;
        {ahora.toLocaleTimeString("es-MX")}
      </Typography>

      {!bloquearCheckIn ? (
        cargandoInicial ? null : mostrarAvisoDescanso ? (
        <Paper elevation={2} sx={{ p: 4, mb: 4, bgcolor: "#e0f2fe", border: "2px solid #0284c7", textAlign: "center" }}>
          <Typography variant="h5" fontWeight={700} sx={{ color: "#0284c7", mb: 1 }}>
            Hoy marcaste día de descanso
          </Typography>
          <Typography variant="body2" sx={{ mb: 3, color: "text.secondary" }}>
            Si al final sí vas a trabajar, dale al botón para poder registrar tu entrada.
          </Typography>
          <Button
            variant="contained"
            size="large"
            disabled={cancelandoDescanso}
            onClick={cancelarDescanso}
            startIcon={cancelandoDescanso ? <CircularProgress size={18} color="inherit" /> : <AccessTimeIcon />}
            sx={{
              py: 2, px: 4, fontSize: 16, fontWeight: 700,
              bgcolor: "#0284c7", "&:hover": { bgcolor: "#0369a1" },
            }}
          >
            SÍ VOY A TRABAJAR
          </Button>
        </Paper>
        ) : (
        <Box display="flex" gap={2} mb={4} flexWrap={puedeComida ? "wrap" : undefined}>
          <Button
            variant="contained"
            size="large"
            disabled={cargando || cargandoEstado || yaEntro}
            onClick={() => handleCheck("entrada")}
            startIcon={<AccessTimeIcon />}
            sx={{
              flex: 1, py: 3, fontSize: 18, fontWeight: 700,
              bgcolor: "#16a34a", "&:hover": { bgcolor: "#15803d" },
            }}
          >
            CHECK-IN (ENTRADA)
          </Button>
          <Button
            variant="contained"
            size="large"
            disabled={cargando || cargandoEstado || !yaEntro || yaSalio || enComida}
            onClick={handleCheckOut}
            startIcon={<AccessTimeIcon />}
            sx={{
              flex: 1, py: 3, fontSize: 18, fontWeight: 700,
              bgcolor: "#FF6600", "&:hover": { bgcolor: "#ea5c00" },
            }}
          >
            CHECK-OUT (SALIDA)
          </Button>
          {mostrarSalidaComida && (
            <Button
              variant="contained"
              size="large"
              disabled={cargando || cargandoEstado}
              onClick={() => handleCheck("salida_comida")}
              startIcon={<RestaurantIcon />}
              sx={{
                flexBasis: "100%", py: 2.5, fontSize: 18, fontWeight: 700,
                bgcolor: "#d97706", "&:hover": { bgcolor: "#b45309" },
              }}
            >
              SALIDA A COMER
            </Button>
          )}
          {enComida && (
            <Button
              variant="contained"
              size="large"
              disabled={cargando || cargandoEstado}
              onClick={() => handleCheck("regreso_comida")}
              startIcon={<RestaurantIcon />}
              sx={{
                flexBasis: "100%", py: 2.5, fontSize: 18, fontWeight: 700,
                bgcolor: "#0284c7", "&:hover": { bgcolor: "#0369a1" },
              }}
            >
              REGRESO DE COMER
            </Button>
          )}
        </Box>
        )
      ) : (
        <Paper elevation={2} sx={{ p: 4, mb: 3, bgcolor: "#FFF3E0", border: "2px solid #FF6600", textAlign: "center" }}>
          <Box sx={{ fontSize: 64, mb: 2 }}>📱</Box>
          <Typography variant="h5" fontWeight={700} color="#FF6600" gutterBottom>
            Solo desde tu celular
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            El registro de asistencia solo está disponible desde tu teléfono o tablet.
          </Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Por favor entra desde tu celular a:
          </Typography>
          <Typography variant="h6" fontWeight={700}>
            https://atosistema-omega.vercel.app
          </Typography>
          <Typography variant="caption" display="block" sx={{ mt: 2, color: "text.secondary" }}>
            Esto es para validar que estés físicamente en tu módulo con tu propia cámara y GPS.
          </Typography>
        </Paper>
      )}

      {cargandoEstado && (
        <Box display="flex" alignItems="center" gap={1} mb={3} sx={{ color: "text.secondary" }}>
          <CircularProgress size={18} />
          <Typography variant="body2">Consultando tu registro de hoy...</Typography>
        </Box>
      )}

      {/* Encargado en su hora de comida: aviso grande con la hora límite de regreso */}
      {enComida && (
        <Alert
          severity="warning"
          icon={<RestaurantIcon sx={{ fontSize: 32 }} />}
          sx={{
            mb: 3, py: 2, alignItems: "center",
            bgcolor: "#fef08a", border: "2px solid #eab308", color: "#713f12",
            "& .MuiAlert-message": { fontSize: 20, fontWeight: 700 },
          }}
        >
          Saliste a comer a las {hora12(estadoHoy?.salida_comida)}. Debes regresar a las {horaRegresoLimite}
        </Alert>
      )}

      {/* Encargado: MI REGISTRO DE HOY como línea de tiempo */}
      {yaEntro && puedeComida && estadoHoy && (
        <Paper elevation={1} sx={{ p: 2, mb: 3 }}>
          <Typography fontWeight={700} sx={{ color: "#1e293b", mb: 1.5 }}>
            MI REGISTRO DE HOY
          </Typography>
          <LineaTiempoDia r={estadoHoy} />
          {yaSalio && (
            <>
              <Typography variant="body2" sx={{ mt: 1 }}>
                Horas trabajadas: {(estadoHoy.horas_trabajadas ?? 0).toFixed(2)} h
              </Typography>
              <Typography fontWeight={700} sx={{ color: "#16a34a", mt: 1 }}>
                Día completo
              </Typography>
            </>
          )}
          {!yaSalio && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              No olvides hacer tu CHECK-OUT al terminar tu turno. Si no lo haces,
              no se cuenta tu asistencia del día y no se te puede pagar.
            </Alert>
          )}
        </Paper>
      )}

      {/* Asesores y demás roles: tarjeta de siempre, sin cambios */}
      {yaEntro && !puedeComida && (
        <Paper elevation={1} sx={{ p: 2, mb: 3, bgcolor: "#f0fdf4", border: "1px solid #bbf7d0" }}>
          <Typography fontWeight={700} sx={{ color: "#16a34a", mb: 1 }}>
            Ya hiciste tu CHECK-IN
          </Typography>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "120px auto",
              columnGap: 2,
              rowGap: 1.5,
              alignItems: "center",
            }}
          >
            <Typography variant="body2">Entrada: {formatHora(estadoHoy?.entrada ?? null)}</Typography>
            <FotoThumb url={estadoHoy?.foto_entrada_url ?? null} size={72} />

            {yaSalio && (
              <>
                <Typography variant="body2">Salida: {formatHora(estadoHoy?.salida ?? null)}</Typography>
                <FotoThumb url={estadoHoy?.foto_salida_url ?? null} size={72} />

                <Typography variant="body2" sx={{ gridColumn: "1 / -1" }}>
                  Horas trabajadas: {(estadoHoy?.horas_trabajadas ?? 0).toFixed(2)} h
                </Typography>
              </>
            )}
          </Box>

          {yaSalio && (
            <Typography fontWeight={700} sx={{ color: "#16a34a", mt: 2 }}>
              Día completo
            </Typography>
          )}

          {!yaSalio && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              No olvides hacer tu CHECK-OUT al terminar tu turno. Si no lo haces,
              no se cuenta tu asistencia del día y no se te puede pagar.
            </Alert>
          )}
        </Paper>
      )}

      {cargando && <Box textAlign="center" mb={2}><CircularProgress /></Box>}

      {/* Encargado: confirmar si el CHECK-OUT era en realidad la salida a comer */}
      <Dialog open={confirmarCheckout} onClose={() => setConfirmarCheckout(false)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 700, textAlign: "center" }}>
          ¿Vas a salir a comer o terminas tu jornada?
        </DialogTitle>
        <DialogContent>
          <Box display="flex" flexDirection="column" gap={2} pt={1}>
            <Button
              variant="contained"
              size="large"
              startIcon={<RestaurantIcon />}
              onClick={() => { setConfirmarCheckout(false); handleCheck("salida_comida"); }}
              sx={{
                py: 3, fontSize: 20, fontWeight: 700, color: "#422006",
                bgcolor: "#facc15", "&:hover": { bgcolor: "#eab308" },
              }}
            >
              SALGO A COMER
            </Button>
            <Button
              variant="contained"
              size="large"
              startIcon={<AccessTimeIcon />}
              onClick={() => { setConfirmarCheckout(false); handleCheck("salida"); }}
              sx={{
                py: 1.5, fontSize: 16, fontWeight: 700,
                bgcolor: "#dc2626", "&:hover": { bgcolor: "#b91c1c" },
              }}
            >
              TERMINO MI JORNADA
            </Button>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmarCheckout(false)}>Cancelar</Button>
        </DialogActions>
      </Dialog>

      {/* Encargado: MIS REGISTROS (historial por rango de fechas) */}
      {verMisRegistros && (
        <Paper elevation={1} sx={{ p: 2, mb: 3 }}>
          <Typography fontWeight={700} sx={{ color: "#1e293b", mb: 1.5 }}>
            MIS REGISTROS
          </Typography>
          <Box display="flex" flexWrap="wrap" gap={1.5} mb={2} alignItems="center">
            <TextField
              size="small" type="date" label="Desde" InputLabelProps={{ shrink: true }}
              value={misDesde}
              onChange={(e) => setMisDesde(e.target.value)}
            />
            <TextField
              size="small" type="date" label="Hasta" InputLabelProps={{ shrink: true }}
              value={misHasta}
              onChange={(e) => setMisHasta(e.target.value)}
            />
            <Button
              variant="contained"
              disabled={cargandoMis || !misDesde || !misHasta}
              onClick={() => buscarMisRegistros(misDesde, misHasta)}
              sx={{ bgcolor: "#FF6600", "&:hover": { bgcolor: "#ea5c00" } }}
            >
              BUSCAR
            </Button>
          </Box>

          {cargandoMis ? (
            <Box textAlign="center" py={2}><CircularProgress size={28} /></Box>
          ) : misBuscado && misRegistros.length === 0 ? (
            <Typography variant="body2" sx={{ color: "#94a3b8" }}>Sin registros en esas fechas</Typography>
          ) : (
            misRegistros.map((r) => (
              <Box key={r.fecha} sx={{ mb: 2, pb: 1.5, borderBottom: "1px solid #e2e8f0" }}>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                  {formatFecha(r.fecha)}
                </Typography>
                <LineaTiempoDia r={r} />
                <Typography variant="body2" sx={{ color: "#475569" }}>
                  Horas trabajadas: {(r.horas_trabajadas ?? 0).toFixed(2)} h
                </Typography>
              </Box>
            ))
          )}
        </Paper>
      )}

      {/* Dialog de cámara fullscreen */}
      <Dialog
        fullScreen
        open={camaraAbierta}
        onClose={cerrarCamara}
        TransitionProps={{ onEntered: iniciarStream }}
      >
        <Box
          sx={{
            bgcolor: "#000",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 2,
            p: 2,
            position: "relative",
          }}
        >
          <Box sx={{ position: "absolute", top: 16, right: 16 }}>
            <IconButton onClick={cerrarCamara} sx={{ color: "#fff" }}>
              <CloseIcon />
            </IconButton>
          </Box>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{ width: "100%", maxWidth: 480, borderRadius: 8, background: "#111" }}
          />
          <Button
            variant="contained"
            size="large"
            onClick={tomarFoto}
            disabled={!cameraReady}
            sx={{
              bgcolor: "#FF6600", "&:hover": { bgcolor: "#ea5c00" },
              fontSize: 18, fontWeight: 700, px: 6, py: 2,
            }}
          >
            {cameraReady ? "TOMAR FOTO" : "Iniciando cámara…"}
          </Button>
        </Box>
      </Dialog>

      <Snackbar open={!!snack} autoHideDuration={snack?.autoHide === false ? null : 5000} onClose={() => setSnack(null)}>
        <Alert severity={snack?.sev} variant="filled" onClose={() => setSnack(null)} sx={{ width: "100%", fontSize: 15 }}>
          {snack?.msg}
        </Alert>
      </Snackbar>
    </Box>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// TAB REGISTROS (admin)
// ═════════════════════════════════════════════════════════════════════════════

// "HH:MM – HH:MM" de la comida; "HH:MM – …" si sigue abierta; "" si no hubo comida.
const textoComida = (r: AsistenciaResumen): string => {
  if (!r.salida_comida) return "";
  return `${formatHora24(r.salida_comida)} – ${r.regreso_comida ? formatHora24(r.regreso_comida) : "…"}`;
};

// Minutos de comida solo si se cerró (hay regreso); vacío en otro caso.
const textoMinComida = (r: AsistenciaResumen): string =>
  r.salida_comida && r.regreso_comida ? String(r.minutos_comida ?? 0) : "";

const TabRegistros: React.FC = () => {
  const [registros, setRegistros] = useState<AsistenciaResumen[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioBasico[]>([]);
  const [modulos, setModulos] = useState<ModuloConUbicacion[]>([]);
  const [filtros, setFiltros] = useState({
    usuario_id: "", modulo_id: "", desde: "", hasta: "",
  });
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    axios.get<UsuarioBasico[]>(`${API}/registro/usuarios`, { headers: authH() })
      .then(({ data }) => setUsuarios(data)).catch(() => {});
    axios.get<ModuloConUbicacion[]>(`${API}/modulos/con-ubicacion`, { headers: authH() })
      .then(({ data }) => setModulos(data)).catch(() => {});
  }, []);

  const buscar = async () => {
    setCargando(true);
    const params = new URLSearchParams();
    if (filtros.usuario_id) params.set("usuario_id", filtros.usuario_id);
    // "ATO" = todos los módulos menos Cadenas: se trae todo y se filtra aquí
    if (filtros.modulo_id && filtros.modulo_id !== MODULO_ATO) params.set("modulo_id", filtros.modulo_id);
    if (filtros.desde) params.set("desde", filtros.desde);
    if (filtros.hasta) params.set("hasta", filtros.hasta);
    try {
      const { data: crudo } = await axios.get<AsistenciaResumen[]>(
        `${API}/asistencia/admin?${params}`,
        { headers: authH() }
      );
      const data = filtros.modulo_id === MODULO_ATO
        ? crudo.filter((r) => r.modulo_id !== MODULO_CADENAS_ID)
        : crudo;
      const ordenarRegistros = (arr: AsistenciaResumen[]) =>
        [...arr].sort((a, b) => {
          const entA = a.entrada ? new Date(a.entrada).getTime() : -Infinity;
          const entB = b.entrada ? new Date(b.entrada).getTime() : -Infinity;
          if (entA !== entB) return entB - entA;
          return (a.username ?? "").localeCompare(b.username ?? "");
        });
      setRegistros(ordenarRegistros(data));
    } finally {
      setCargando(false);
    }
  };

  const exportarExcel = () => {
    const filas = registros.map((r) => ({
      Usuario: r.username ?? "",
      Módulo: r.modulo_nombre ?? "",
      Fecha: formatFecha(r.fecha),
      Entrada: formatHora(r.entrada),
      Salida: formatHora(r.salida),
      Comida: textoComida(r),
      "Min comida": textoMinComida(r),
      "Horas trabajadas": r.horas_trabajadas.toFixed(2),
      Estado:
        r.dentro_de_zona_entrada === false || r.dentro_de_zona_salida === false
          ? "Fuera de zona"
          : "En zona",
    }));
    const ws = XLSX.utils.json_to_sheet(filas);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Asistencia");
    XLSX.writeFile(wb, `asistencia_${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  const totalHoras = registros.reduce((s, r) => s + r.horas_trabajadas, 0);

  return (
    <Box>
      {/* Filtros */}
      <Box display="flex" flexWrap="wrap" gap={2} mb={2}>
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel>Usuario</InputLabel>
          <Select
            label="Usuario"
            value={filtros.usuario_id}
            onChange={(e) => setFiltros((p) => ({ ...p, usuario_id: e.target.value as string }))}
          >
            <MenuItem value="">Todos</MenuItem>
            {usuarios.map((u) => <MenuItem key={u.id} value={String(u.id)}>{u.username}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel>Módulo</InputLabel>
          <Select
            label="Módulo"
            value={filtros.modulo_id}
            onChange={(e) => setFiltros((p) => ({ ...p, modulo_id: e.target.value as string }))}
          >
            <MenuItem value="">Todos</MenuItem>
            <MenuItem value={String(MODULO_CADENAS_ID)} sx={{ fontWeight: 700 }}>Cadenas</MenuItem>
            <MenuItem value={MODULO_ATO} sx={{ fontWeight: 700 }}>ATO (todos los módulos)</MenuItem>
            <Divider />
            {modulos
              .filter((m) => m.id !== MODULO_CADENAS_ID && !MODULOS_OCULTOS.includes(m.nombre))
              .map((m) => <MenuItem key={m.id} value={String(m.id)}>{m.nombre}</MenuItem>)}
          </Select>
        </FormControl>
        <TextField
          size="small" type="date" label="Desde" InputLabelProps={{ shrink: true }}
          value={filtros.desde}
          onChange={(e) => setFiltros((p) => ({ ...p, desde: e.target.value }))}
        />
        <TextField
          size="small" type="date" label="Hasta" InputLabelProps={{ shrink: true }}
          value={filtros.hasta}
          onChange={(e) => setFiltros((p) => ({ ...p, hasta: e.target.value }))}
        />
        <Button variant="contained" onClick={buscar} disabled={cargando}
          sx={{ bgcolor: "#FF6600", "&:hover": { bgcolor: "#ea5c00" } }}>
          BUSCAR
        </Button>
        {registros.length > 0 && (
          <Button variant="outlined" onClick={exportarExcel}>Descargar Excel</Button>
        )}
      </Box>

      {cargando ? (
        <Box textAlign="center" py={4}><CircularProgress /></Box>
      ) : (
        <TableContainer component={Paper} elevation={1}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: "#f8fafc" }}>
                {["Usuario","Módulo","Lugar","Fecha","Entrada","Foto E","Salida","Foto S","Comida","Min comida","Horas","Estado E","Estado S"].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, color: "#FF6600" }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {registros.length === 0 && (
                <TableRow>
                  <TableCell colSpan={13} align="center" sx={{ color: "#94a3b8", py: 3 }}>
                    Usa los filtros y presiona BUSCAR
                  </TableCell>
                </TableRow>
              )}
              {registros.map((r, i) => {
                const fuera = r.dentro_de_zona_entrada === false || r.dentro_de_zona_salida === false;
                return (
                  <TableRow key={i} sx={{ bgcolor: fuera ? "#fff7ed" : undefined }}>
                    <TableCell>{r.username}</TableCell>
                    <TableCell>{r.modulo_nombre}</TableCell>
                    <TableCell sx={{ color: r.lugar_trabajo ? undefined : "#94a3b8" }}>
                      {r.lugar_trabajo ?? "—"}
                    </TableCell>
                    <TableCell>{formatFecha(r.fecha)}</TableCell>
                    <TableCell>{formatHora(r.entrada)}</TableCell>
                    <TableCell><FotoThumb url={r.foto_entrada_url} /></TableCell>
                    <TableCell>{formatHora(r.salida)}</TableCell>
                    <TableCell><FotoThumb url={r.foto_salida_url} /></TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {textoComida(r)}
                      {(r.foto_salida_comida_url || r.foto_regreso_comida_url) && (
                        <Box display="flex" gap={0.5} mt={0.5}>
                          {r.foto_salida_comida_url && <FotoThumb url={r.foto_salida_comida_url} />}
                          {r.foto_regreso_comida_url && <FotoThumb url={r.foto_regreso_comida_url} />}
                        </Box>
                      )}
                    </TableCell>
                    <TableCell>{textoMinComida(r)}</TableCell>
                    <TableCell>{r.horas_trabajadas.toFixed(2)} h</TableCell>
                    <TableCell><ZonaChip dentro={r.dentro_de_zona_entrada ?? null} /></TableCell>
                    <TableCell><ZonaChip dentro={r.dentro_de_zona_salida ?? null} /></TableCell>
                  </TableRow>
                );
              })}
              {registros.length > 0 && (
                <TableRow sx={{ bgcolor: "#f1f5f9" }}>
                  <TableCell colSpan={10} sx={{ fontWeight: 700 }}>Total general</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>{totalHoras.toFixed(2)} h</TableCell>
                  <TableCell /><TableCell />
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// TAB ANOMALÍAS / "QUIÉN FALTÓ" (admin)
// ═════════════════════════════════════════════════════════════════════════════

const hoyISOmx = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" }); // YYYY-MM-DD

type FilaAnom = AnomaliaItem & { tipo: string };

type EstadoJust = "falta" | "justificada" | "vacaciones";
const ESTADOS: { val: EstadoJust; label: string }[] = [
  { val: "falta", label: "Falta" },
  { val: "justificada", label: "Justificada" },
  { val: "vacaciones", label: "Vacaciones" },
];

const TabAnomalias: React.FC = () => {
  const [modulos, setModulos] = useState<ModuloConUbicacion[]>([]);
  const [fecha, setFecha] = useState<string>(hoyISOmx());
  const [moduloId, setModuloId] = useState<string>("");
  const [data, setData] = useState<AnomaliasResp | null>(null);
  const [cargando, setCargando] = useState(false);
  // estado local por usuario: lo del backend + cambios sin recargar todo
  const [justifs, setJustifs] = useState<Record<number, { estado: string; nota: string }>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    axios.get<ModuloConUbicacion[]>(`${API}/modulos/con-ubicacion`, { headers: authH() })
      .then(({ data }) => setModulos(data)).catch(() => {});
  }, []);

  const buscar = async () => {
    if (!fecha) return;
    setCargando(true);
    const params = new URLSearchParams();
    params.set("fecha", fecha);
    if (moduloId) params.set("modulo_id", moduloId);
    try {
      const { data } = await axios.get<AnomaliasResp>(
        `${API}/asistencia/anomalias?${params}`,
        { headers: authH() }
      );
      setData(data);
      const init: Record<number, { estado: string; nota: string }> = {};
      Object.entries(data.justificaciones ?? {}).forEach(([uid, j]) => {
        init[Number(uid)] = { estado: j.estado ?? "", nota: j.nota ?? "" };
      });
      setJustifs(init);
    } catch {
      setErrorMsg("No se pudieron cargar las anomalías.");
    } finally {
      setCargando(false);
    }
  };

  // une las 4 listas en un solo arreglo; cada persona aparece una vez
  const filas: FilaAnom[] = useMemo(() => {
    if (!data) return [];
    return [
      ...data.sin_movimiento.map((it) => ({ ...it, tipo: "Sin movimiento" })),
      ...data.falta_checkin.map((it) => ({ ...it, tipo: "Falta check-in" })),
      ...data.falta_checkout.map((it) => ({ ...it, tipo: "Falta check-out" })),
      ...data.menos_de_una_hora.map((it) => ({ ...it, tipo: "Menos de 1 hora" })),
    ]
      .filter((it) => it.modulo_nombre !== "BO") // excluir Bodega
      .sort((a, b) => (a.username ?? "").localeCompare(b.username ?? "", "es")); // orden por username A-Z
  }, [data]);

  const setFila = (usuarioId: number, patch: Partial<{ estado: string; nota: string }>) =>
    setJustifs((prev) => {
      const base = prev[usuarioId] ?? { estado: "", nota: "" };
      return { ...prev, [usuarioId]: { ...base, ...patch } };
    });

  const guardar = async (usuarioId: number, estado: string, nota: string) => {
    try {
      await axios.post(
        `${API}/asistencia/justificacion`,
        { usuario_id: usuarioId, fecha, estado, nota },
        { headers: authH() }
      );
      setFila(usuarioId, { estado, nota });
    } catch {
      setErrorMsg("No se pudo guardar la justificación.");
    }
  };

  const borrar = async (usuarioId: number) => {
    try {
      await axios.delete(`${API}/asistencia/justificacion`, {
        headers: authH(),
        params: { usuario_id: usuarioId, fecha },
      });
      setFila(usuarioId, { estado: "", nota: "" });
    } catch {
      setErrorMsg("No se pudo quitar la justificación.");
    }
  };

  const onEstado = (usuarioId: number, estado: EstadoJust) => {
    const actual = justifs[usuarioId]?.estado ?? "";
    const nota = justifs[usuarioId]?.nota ?? "";
    if (actual === estado) {
      borrar(usuarioId); // click en el ya activo -> DELETE
    } else {
      guardar(usuarioId, estado, nota); // POST con ese estado + la nota actual
    }
  };

  const onNotaBlur = (usuarioId: number) => {
    const estado = justifs[usuarioId]?.estado ?? "";
    if (!estado) return; // sin estado puesto, no guardamos solo nota
    guardar(usuarioId, estado, justifs[usuarioId]?.nota ?? "");
  };

  return (
    <Box>
      {/* Filtros */}
      <Box display="flex" flexWrap="wrap" gap={2} mb={2}>
        <TextField
          size="small" type="date" label="Fecha" InputLabelProps={{ shrink: true }}
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
        />
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel>Módulo</InputLabel>
          <Select
            label="Módulo"
            value={moduloId}
            onChange={(e) => setModuloId(e.target.value as string)}
          >
            <MenuItem value="">Todos</MenuItem>
            {modulos.map((m) => <MenuItem key={m.id} value={String(m.id)}>{m.nombre}</MenuItem>)}
          </Select>
        </FormControl>
        <Button variant="contained" onClick={buscar} disabled={cargando}
          sx={{ bgcolor: "#FF6600", "&:hover": { bgcolor: "#ea5c00" } }}>
          BUSCAR
        </Button>
      </Box>

      {cargando ? (
        <Box textAlign="center" py={4}><CircularProgress /></Box>
      ) : !data ? (
        <Typography sx={{ color: "#94a3b8" }}>
          Elige una fecha y presiona BUSCAR
        </Typography>
      ) : filas.length === 0 ? (
        <Typography sx={{ color: "#94a3b8" }}>Sin anomalías para esta fecha.</Typography>
      ) : (
        <TableContainer component={Paper} elevation={1}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: "#f8fafc" }}>
                {["Usuario", "Módulo", "Anomalía", "Check-in", "Check-out", "Estado", "Nota"].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, color: "#FF6600" }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {filas.map((it) => {
                const estadoActual = justifs[it.usuario_id]?.estado ?? "";
                return (
                  <TableRow key={it.usuario_id}>
                    <TableCell>{it.username || it.nombre_completo}</TableCell>
                    <TableCell>{it.modulo_nombre ?? "—"}</TableCell>
                    <TableCell>{it.tipo}</TableCell>
                    <TableCell sx={{ color: it.entrada ? undefined : "#94a3b8" }}>
                      {formatHora(it.entrada ?? null)}
                    </TableCell>
                    <TableCell sx={{ color: it.salida ? undefined : "#94a3b8" }}>
                      {formatHora(it.salida ?? null)}
                    </TableCell>
                    <TableCell>
                      <Box display="flex" gap={0.5} flexWrap="wrap">
                        {ESTADOS.map((e) => {
                          const activo = estadoActual === e.val;
                          return (
                            <Button
                              key={e.val}
                              size="small"
                              variant={activo ? "contained" : "outlined"}
                              onClick={() => onEstado(it.usuario_id, e.val)}
                              sx={activo
                                ? { bgcolor: "#FF6600", "&:hover": { bgcolor: "#ea5c00" } }
                                : { color: "#FF6600", borderColor: "#FF6600" }}
                            >
                              {e.label}
                            </Button>
                          );
                        })}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ minWidth: 180 }}>
                      <TextField
                        size="small"
                        fullWidth
                        placeholder="Nota…"
                        value={justifs[it.usuario_id]?.nota ?? ""}
                        onChange={(ev) => setFila(it.usuario_id, { nota: ev.target.value })}
                        onBlur={() => onNotaBlur(it.usuario_id)}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Snackbar
        open={!!errorMsg}
        autoHideDuration={4000}
        onClose={() => setErrorMsg(null)}
      >
        <Alert severity="error" variant="filled" onClose={() => setErrorMsg(null)}>
          {errorMsg}
        </Alert>
      </Snackbar>
    </Box>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// TAB CONFIGURAR MÓDULOS (admin)
// ═════════════════════════════════════════════════════════════════════════════

// Módulos que ya no se usan: solo se ocultan de esta lista (no se tocan en BD ni en el backend).
const MODULOS_OCULTOS_GEO = ["CADENAS C.", "V2", "MI2", "PRUEBA"];

const TabModulos: React.FC = () => {
  const [modulos, setModulos] = useState<ModuloConUbicacion[]>([]);
  const [edicion, setEdicion] = useState<Record<number, Partial<ModuloConUbicacion>>>({});
  const [guardando, setGuardando] = useState<number | null>(null);
  const [snack, setSnack] = useState<string | null>(null);

  useEffect(() => {
    axios.get<ModuloConUbicacion[]>(`${API}/modulos/con-ubicacion`, { headers: authH() })
      .then(({ data }) => setModulos(data)).catch(() => {});
  }, []);

  const campo = (id: number, field: keyof ModuloConUbicacion) =>
    (edicion[id]?.[field] ?? modulos.find((m) => m.id === id)?.[field] ?? "") as string | number;

  const setField = (id: number, field: keyof ModuloConUbicacion, val: string) =>
    setEdicion((p) => ({ ...p, [id]: { ...p[id], [field]: val === "" ? null : Number(val) } }));

  const usarMiUbicacion = (id: number) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        setEdicion((p) => ({
          ...p,
          [id]: { ...p[id], latitud: pos.coords.latitude, longitud: pos.coords.longitude },
        })),
      () => alert("No se pudo obtener la ubicación")
    );
  };

  const guardar = async (id: number) => {
    const data = edicion[id];
    if (!data) return;
    setGuardando(id);
    try {
      await axios.put(
        `${API}/modulos/${id}/ubicacion`,
        {
          latitud: data.latitud ?? null,
          longitud: data.longitud ?? null,
          radio_metros: data.radio_metros ?? 100,
        },
        { headers: authH() }
      );
      setSnack("Guardado correctamente");
      setModulos((prev) =>
        prev.map((m) => (m.id === id ? { ...m, ...data } : m))
      );
    } catch {
      setSnack("Error al guardar");
    } finally {
      setGuardando(null);
    }
  };

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" mb={2}>
        Configura las coordenadas de cada módulo para validar asistencia por geolocalización.
      </Typography>
      <TableContainer component={Paper} elevation={1}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: "#f8fafc" }}>
              {["Módulo","Latitud","Longitud","Radio (m)","Acciones"].map((h) => (
                <TableCell key={h} sx={{ fontWeight: 700, color: "#FF6600" }}>{h}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {modulos
              .filter((m) => !MODULOS_OCULTOS_GEO.includes((m.nombre ?? "").trim().toUpperCase()))
              .map((m) => (
              <TableRow key={m.id}>
                <TableCell sx={{ fontWeight: 600 }}>{m.nombre}</TableCell>
                <TableCell>
                  <TextField
                    size="small" type="number" sx={{ width: 130 }}
                    value={campo(m.id, "latitud")}
                    onChange={(e) => setField(m.id, "latitud", e.target.value)}
                    inputProps={{ step: "0.000001" }}
                  />
                </TableCell>
                <TableCell>
                  <TextField
                    size="small" type="number" sx={{ width: 130 }}
                    value={campo(m.id, "longitud")}
                    onChange={(e) => setField(m.id, "longitud", e.target.value)}
                    inputProps={{ step: "0.000001" }}
                  />
                </TableCell>
                <TableCell>
                  <TextField
                    size="small" type="number" sx={{ width: 90 }}
                    value={campo(m.id, "radio_metros")}
                    onChange={(e) => setField(m.id, "radio_metros", e.target.value)}
                  />
                </TableCell>
                <TableCell>
                  <Box display="flex" gap={1}>
                    <Button
                      size="small" variant="contained"
                      disabled={guardando === m.id}
                      onClick={() => guardar(m.id)}
                      sx={{ bgcolor: "#FF6600", "&:hover": { bgcolor: "#ea5c00" } }}
                    >
                      {guardando === m.id ? <CircularProgress size={16} /> : "GUARDAR"}
                    </Button>
                    <Button
                      size="small" variant="outlined" startIcon={<LocationOnIcon />}
                      onClick={() => usarMiUbicacion(m.id)}
                    >
                      Mi ubicación
                    </Button>
                  </Box>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack(null)}>
        <Alert severity="success" onClose={() => setSnack(null)}>{snack}</Alert>
      </Snackbar>
    </Box>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// TAB CONFIGURAR PROMOTORES (admin)
// ═════════════════════════════════════════════════════════════════════════════

const TabPromotores: React.FC = () => {
  const [promotores, setPromotores] = useState<PromotorConUbicacion[]>([]);
  const [edicion, setEdicion] = useState<Record<number, Partial<PromotorConUbicacion>>>({});
  const [guardando, setGuardando] = useState<number | null>(null);
  const [snack, setSnack] = useState<{ msg: string; sev: "success" | "error" } | null>(null);
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    axios.get<PromotorConUbicacion[]>(`${API}/promotores/con-ubicacion`, { headers: authH() })
      .then(({ data }) => {
        const codigoNum = (u: string) => parseInt(u.replace(/^C/, "").split("-")[0], 10) || 0;
        setPromotores(data.sort((a, b) => codigoNum(a.username) - codigoNum(b.username)));
      }).catch(() => {});
  }, []);

  const campo = (id: number, field: keyof PromotorConUbicacion) =>
    (edicion[id]?.[field] ?? promotores.find((p) => p.id === id)?.[field] ?? "") as string | number;

  const setField = (id: number, field: keyof PromotorConUbicacion, val: string) =>
    setEdicion((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: field === "lugar_trabajo" ? val : (val === "" ? null : Number(val)),
      },
    }));

  const usarMiUbicacion = (id: number) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        setEdicion((prev) => ({
          ...prev,
          [id]: { ...prev[id], latitud_promotor: pos.coords.latitude, longitud_promotor: pos.coords.longitude },
        })),
      () => alert("No se pudo obtener la ubicación")
    );
  };

  const guardar = async (id: number) => {
    const data = edicion[id];
    if (!data) return;
    const promotor = promotores.find((p) => p.id === id);
    setGuardando(id);
    try {
      await axios.put(
        `${API}/promotores/${id}/ubicacion`,
        {
          lugar_trabajo: data.lugar_trabajo ?? promotor?.lugar_trabajo ?? "",
          latitud_promotor: data.latitud_promotor ?? promotor?.latitud_promotor ?? 0,
          longitud_promotor: data.longitud_promotor ?? promotor?.longitud_promotor ?? 0,
          radio_metros_promotor: data.radio_metros_promotor ?? promotor?.radio_metros_promotor ?? 100,
        },
        { headers: authH() }
      );
      setSnack({ msg: "Guardado correctamente", sev: "success" });
      setPromotores((prev) => prev.map((p) => (p.id === id ? { ...p, ...data } : p)));
    } catch {
      setSnack({ msg: "Error al guardar", sev: "error" });
    } finally {
      setGuardando(null);
    }
  };

  const filtrados = promotores.filter((p) => {
    const q = busqueda.toLowerCase();
    return (
      p.username.toLowerCase().includes(q) ||
      (p.lugar_trabajo ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" mb={1}>
        Cada promotor trabaja en una tienda diferente (Walmart, Coppel, Chedraui, etc.) y se valida
        su asistencia contra esas coordenadas.
      </Typography>
      <TextField
        size="small"
        placeholder="Buscar por promotor o lugar de trabajo…"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        sx={{ mb: 2, width: 320 }}
      />
      <TableContainer component={Paper} elevation={1}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: "#f8fafc" }}>
              {["Promotor","Lugar de trabajo","Latitud","Longitud","Radio (m)","Acciones"].map((h) => (
                <TableCell key={h} sx={{ fontWeight: 700, color: "#FF6600" }}>{h}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {filtrados.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ color: "#94a3b8", py: 3 }}>
                  Sin promotores encontrados
                </TableCell>
              </TableRow>
            )}
            {filtrados.map((p) => (
              <TableRow key={p.id}>
                <TableCell sx={{ fontWeight: 600 }}>{p.username}</TableCell>
                <TableCell>
                  <TextField
                    size="small" sx={{ width: 180 }}
                    value={campo(p.id, "lugar_trabajo") as string}
                    placeholder="Ej. Walmart Mariano Hidalgo"
                    onChange={(e) => setField(p.id, "lugar_trabajo", e.target.value)}
                  />
                </TableCell>
                <TableCell>
                  <TextField
                    size="small" type="number" sx={{ width: 130 }}
                    value={campo(p.id, "latitud_promotor")}
                    onChange={(e) => setField(p.id, "latitud_promotor", e.target.value)}
                    inputProps={{ step: "0.000001" }}
                  />
                </TableCell>
                <TableCell>
                  <TextField
                    size="small" type="number" sx={{ width: 130 }}
                    value={campo(p.id, "longitud_promotor")}
                    onChange={(e) => setField(p.id, "longitud_promotor", e.target.value)}
                    inputProps={{ step: "0.000001" }}
                  />
                </TableCell>
                <TableCell>
                  <TextField
                    size="small" type="number" sx={{ width: 90 }}
                    value={campo(p.id, "radio_metros_promotor")}
                    onChange={(e) => setField(p.id, "radio_metros_promotor", e.target.value)}
                  />
                </TableCell>
                <TableCell>
                  <Box display="flex" gap={1}>
                    <Button
                      size="small" variant="contained"
                      disabled={guardando === p.id}
                      onClick={() => guardar(p.id)}
                      sx={{ bgcolor: "#FF6600", "&:hover": { bgcolor: "#ea5c00" } }}
                    >
                      {guardando === p.id ? <CircularProgress size={16} /> : "GUARDAR"}
                    </Button>
                    <Button
                      size="small" variant="outlined" startIcon={<LocationOnIcon />}
                      onClick={() => usarMiUbicacion(p.id)}
                    >
                      Mi ubicación
                    </Button>
                  </Box>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack(null)}>
        <Alert severity={snack?.sev} onClose={() => setSnack(null)}>{snack?.msg}</Alert>
      </Snackbar>
    </Box>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// TAB CONFIGURAR TIENDAS (admin)
// La asistencia de promotores de Cadenas se valida contra la tienda asignada
// (usuarios.tienda_id). Si la tienda no tiene coords, se usan las del promotor.
// ═════════════════════════════════════════════════════════════════════════════

const TabTiendas: React.FC = () => {
  const [tiendas, setTiendas] = useState<TiendaConUbicacion[]>([]);
  const [edicion, setEdicion] = useState<Record<number, Partial<Record<CampoUbicacionTienda, number | null>>>>({});
  const [guardando, setGuardando] = useState<number | null>(null);
  const [snack, setSnack] = useState<{ msg: string; sev: "success" | "error" } | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(true);
  // tienda_id → usernames activos asignados. null = /garantizados falló → se muestran todas.
  const [promotoresPorTienda, setPromotoresPorTienda] = useState<Record<number, string[]> | null>(null);

  useEffect(() => {
    Promise.allSettled([
      axios.get<TiendaConUbicacion[]>(`${API}/registro/tiendas`, { headers: authH() }),
      axios.get<GarantizadoTienda[]>(`${API}/registro/garantizados`, { headers: authH() }),
    ]).then(([resTiendas, resGarant]) => {
      if (resTiendas.status === "fulfilled") {
        setTiendas(resTiendas.value.data.filter((t) => t.activo));
      } else {
        setSnack({ msg: "No se pudieron cargar las tiendas", sev: "error" });
      }
      if (resGarant.status === "fulfilled") {
        const mapa: Record<number, string[]> = {};
        resGarant.value.data.forEach((g) => {
          mapa[g.tienda_id] = (g.promotores ?? []).map((p) => p.username);
        });
        setPromotoresPorTienda(mapa);
      }
      setCargando(false);
    });
  }, []);

  const campo = (id: number, field: CampoUbicacionTienda): number | "" => {
    const editado = edicion[id];
    if (editado && field in editado) return editado[field] ?? "";
    return tiendas.find((t) => t.id === id)?.[field] ?? "";
  };

  const setField = (id: number, field: CampoUbicacionTienda, val: string) =>
    setEdicion((prev) => ({
      ...prev,
      [id]: { ...prev[id], [field]: val === "" ? null : Number(val) },
    }));

  const usarMiUbicacion = (id: number) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        setEdicion((prev) => ({
          ...prev,
          [id]: { ...prev[id], latitud: pos.coords.latitude, longitud: pos.coords.longitude },
        })),
      () => setSnack({ msg: "No se pudo obtener la ubicación", sev: "error" })
    );
  };

  const guardar = async (id: number) => {
    const data = edicion[id];
    if (!data) return;
    const tienda = tiendas.find((t) => t.id === id);
    const body = {
      latitud: "latitud" in data ? data.latitud ?? null : tienda?.latitud ?? null,
      longitud: "longitud" in data ? data.longitud ?? null : tienda?.longitud ?? null,
      radio_metros: ("radio_metros" in data ? data.radio_metros : tienda?.radio_metros) ?? 100,
    };
    setGuardando(id);
    try {
      await axios.put(`${API}/registro/tiendas/${id}`, body, { headers: authH() });
      setSnack({ msg: "Guardado correctamente", sev: "success" });
      setTiendas((prev) => prev.map((t) => (t.id === id ? { ...t, ...body } : t)));
      setEdicion((prev) => {
        const { [id]: _omit, ...resto } = prev;
        return resto;
      });
    } catch {
      setSnack({ msg: "Error al guardar", sev: "error" });
    } finally {
      setGuardando(null);
    }
  };

  const q = busqueda.trim().toLowerCase();
  const filtradas = tiendas.filter(
    (t) =>
      t.nombre.toLowerCase().includes(q) &&
      // Solo tiendas con al menos 1 usuario activo asignado (si /garantizados falló, todas)
      (promotoresPorTienda === null || (promotoresPorTienda[t.id]?.length ?? 0) > 0)
  );
  const columnas = promotoresPorTienda === null
    ? ["Tienda","Latitud","Longitud","Radio (m)","Acciones"]
    : ["Tienda","Promotores","Latitud","Longitud","Radio (m)","Acciones"];

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" mb={1}>
        La asistencia de cada promotor de Cadenas se valida contra la tienda que tiene asignada.
        Si la tienda no tiene coordenadas, se usan las configuradas en el promotor.
      </Typography>
      <TextField
        size="small"
        placeholder="Buscar tienda…"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        sx={{ mb: 2, width: 320 }}
      />
      <TableContainer component={Paper} elevation={1}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: "#f8fafc" }}>
              {columnas.map((h) => (
                <TableCell key={h} sx={{ fontWeight: 700, color: "#FF6600" }}>{h}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {cargando && (
              <TableRow>
                <TableCell colSpan={columnas.length} align="center" sx={{ py: 3 }}>
                  <CircularProgress size={24} />
                </TableCell>
              </TableRow>
            )}
            {!cargando && filtradas.length === 0 && (
              <TableRow>
                <TableCell colSpan={columnas.length} align="center" sx={{ color: "#94a3b8", py: 3 }}>
                  Sin tiendas encontradas
                </TableCell>
              </TableRow>
            )}
            {filtradas.map((t) => (
              <TableRow key={t.id}>
                <TableCell sx={{ fontWeight: 600 }}>{t.nombre}</TableCell>
                {promotoresPorTienda !== null && (
                  <TableCell sx={{ maxWidth: 220 }}>
                    {(promotoresPorTienda[t.id] ?? []).join(", ")}
                  </TableCell>
                )}
                <TableCell>
                  <TextField
                    size="small" type="number" sx={{ width: 130 }}
                    value={campo(t.id, "latitud")}
                    onChange={(e) => setField(t.id, "latitud", e.target.value)}
                    inputProps={{ step: "0.000001" }}
                  />
                </TableCell>
                <TableCell>
                  <TextField
                    size="small" type="number" sx={{ width: 130 }}
                    value={campo(t.id, "longitud")}
                    onChange={(e) => setField(t.id, "longitud", e.target.value)}
                    inputProps={{ step: "0.000001" }}
                  />
                </TableCell>
                <TableCell>
                  <TextField
                    size="small" type="number" sx={{ width: 90 }}
                    value={campo(t.id, "radio_metros")}
                    onChange={(e) => setField(t.id, "radio_metros", e.target.value)}
                  />
                </TableCell>
                <TableCell>
                  <Box display="flex" gap={1}>
                    <Button
                      size="small" variant="contained"
                      disabled={guardando === t.id || !edicion[t.id]}
                      onClick={() => guardar(t.id)}
                      sx={{ bgcolor: "#FF6600", "&:hover": { bgcolor: "#ea5c00" } }}
                    >
                      {guardando === t.id ? <CircularProgress size={16} /> : "GUARDAR"}
                    </Button>
                    <Button
                      size="small" variant="outlined" startIcon={<LocationOnIcon />}
                      onClick={() => usarMiUbicacion(t.id)}
                    >
                      Mi ubicación
                    </Button>
                  </Box>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack(null)}>
        <Alert severity={snack?.sev} onClose={() => setSnack(null)}>{snack?.msg}</Alert>
      </Snackbar>
    </Box>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// TAB ALERTAS (admin)
// ═════════════════════════════════════════════════════════════════════════════

const TabAlertas: React.FC = () => {
  const [notifs, setNotifs] = useState<Notificacion[]>([]);
  const [soloNoLeidas, setSoloNoLeidas] = useState(true);
  const [cargando, setCargando] = useState(false);
  const rolActual = localStorage.getItem("rol") ?? "";

  const cargar = useCallback(async () => {
    if (!["admin", "direccion", "encargado"].includes(rolActual)) return;
    setCargando(true);
    try {
      const { data } = await axios.get<Notificacion[]>(
        `${API}/asistencia/notificaciones?solo_no_leidas=${soloNoLeidas}`,
        { headers: authH() }
      );
      setNotifs(data);
    } finally {
      setCargando(false);
    }
  }, [soloNoLeidas, rolActual]);

  useEffect(() => { cargar(); }, [cargar]);

  const marcarLeida = async (id: number) => {
    await axios.put(`${API}/asistencia/notificaciones/${id}/marcar-leida`, {}, { headers: authH() });
    setNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, leida: true } : n)));
  };

  return (
    <Box>
      <Box display="flex" alignItems="center" gap={1} mb={2}>
        <Typography>Solo no leídas</Typography>
        <Switch checked={soloNoLeidas} onChange={(e) => setSoloNoLeidas(e.target.checked)} />
        <Typography color="text.secondary" variant="body2">
          {soloNoLeidas ? "Mostrando no leídas" : "Mostrando todas"}
        </Typography>
      </Box>

      {cargando ? (
        <Box textAlign="center" py={4}><CircularProgress /></Box>
      ) : notifs.length === 0 ? (
        <Alert severity="info">Sin alertas {soloNoLeidas ? "no leídas" : ""}</Alert>
      ) : (
        <Box display="flex" flexDirection="column" gap={2}>
          {notifs.map((n) => (
            <Card
              key={n.id}
              sx={{
                borderLeft: `4px solid ${n.leida ? "#94a3b8" : "#ef4444"}`,
                bgcolor: n.leida ? "#f8fafc" : "#fff1f2",
              }}
            >
              <CardContent>
                <Box display="flex" justifyContent="space-between" alignItems="flex-start">
                  <Box>
                    <Box display="flex" alignItems="center" gap={1} mb={0.5}>
                      <NotificationsActiveIcon sx={{ color: n.leida ? "#94a3b8" : "#ef4444" }} />
                      <Typography fontWeight={700}>{n.username}</Typography>
                      {!n.leida && <Chip label="Nueva" color="error" size="small" />}
                    </Box>
                    <Typography variant="body1" mb={0.5}>{n.mensaje}</Typography>
                    {n.distancia_metros && (
                      <Typography variant="body2" color="text.secondary">
                        Distancia: {Math.round(n.distancia_metros)} m
                      </Typography>
                    )}
                    <Typography variant="caption" color="text.secondary">
                      {new Date(n.creada_at).toLocaleString("es-MX")}
                    </Typography>
                  </Box>
                  {!n.leida && (
                    <Button size="small" variant="outlined" onClick={() => marcarLeida(n.id)}>
                      Marcar leída
                    </Button>
                  )}
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>
      )}
    </Box>
  );
};

// Carga /registro/usuarios: horario_semanal, módulo (o tienda en Cadenas) y dia_descanso 'rola' por usuario.
// Compartido por Acumulado semanal y Semáforo.
const useInfoUsuariosAsistencia = () => {
  // usuario_id → horario_semanal (solo cuentas con horario). Si la carga falla queda vacío → sin horario.
  const [horariosPorUsuario, setHorariosPorUsuario] = useState<Map<number, DiaTrabajo[]>>(() => new Map());
  // usuario_id → módulo a mostrar (o nombre de la tienda si el módulo es Cadenas)
  const [moduloPorUsuario, setModuloPorUsuario] = useState<Map<number, string>>(() => new Map());
  // usuario_id → true si su dia_descanso es 'rola' (descansa sábado o domingo, rotando)
  const [rolaPorUsuario, setRolaPorUsuario] = useState<Map<number, boolean>>(() => new Map());

  useEffect(() => {
    axios
      .get<{
        id: number;
        horario_semanal?: DiaTrabajo[] | null;
        dia_descanso?: string | null;
        modulo?: { nombre?: string | null } | null;
        tienda?: { nombre?: string | null } | null;
      }[]>(`${API}/registro/usuarios`, { headers: authH() })
      .then(({ data }) => {
        const mapa = new Map<number, DiaTrabajo[]>();
        const modulos = new Map<number, string>();
        const rola = new Map<number, boolean>();
        data.forEach((u) => {
          if (Array.isArray(u.horario_semanal) && u.horario_semanal.length > 0) mapa.set(u.id, u.horario_semanal);
          if ((u.dia_descanso ?? "").trim().toLowerCase() === "rola") rola.set(u.id, true);
          const mod = (u.modulo?.nombre ?? "").trim();
          const tienda = (u.tienda?.nombre ?? "").trim();
          const etiqueta = mod.toLowerCase().includes("cadenas") && tienda ? tienda : mod;
          if (etiqueta) modulos.set(u.id, etiqueta);
        });
        setHorariosPorUsuario(mapa);
        setModuloPorUsuario(modulos);
        setRolaPorUsuario(rola);
      })
      .catch(() => {});
  }, []);
  return { horariosPorUsuario, moduloPorUsuario, rolaPorUsuario };
};

// Agrupa el acumulado semanal por nombre_englobado ?? username (solo ^[AC]\d+) y calcula
// horas efectivas por día según horario (incluye regla 'rola'). Compartido por Acumulado y Semáforo.
const agruparAcumulado = (
  filas: EmpleadoAcumuladoSemanal[],
  horariosPorUsuario: Map<number, DiaTrabajo[]>,
  moduloPorUsuario: Map<number, string>,
  rolaPorUsuario: Map<number, boolean>,
  // Solo Acumulado semanal: cruzar con vacaciones / días extra (el Semáforo no los usa)
  justificarVacaciones = false,
  // Solo Acumulado semanal: sustituir las checadas por las horas corregidas a mano (el Semáforo muestra lo real)
  aplicarManuales = false,
): GrupoAcumulado[] => {
  type Acc = {
    ids: number[];
    jornadas: number[];
    sueldos: number[];
    nombre_completo: string;
    diasAgg: Record<string, {
      horas: number; count: number; entrada: string | null; salida: string | null; minutos_comida: number;
      salida_comida: string | null; regreso_comida: string | null; minutos_comida_cuenta: number;
      zona_salida_comida: boolean | null; zona_regreso_comida: boolean | null;
      crudos: { horas: number; entrada: string | null; salida: string | null; salida_comida: string | null; regreso_comida: string | null }[];
    }>;
    descansos: Set<string>;
    vacaciones: Record<string, TipoJustificado>;
    manuales: Record<string, HoraManual>;
    originales: GrupoAcumulado["originales"];
  };
  const map = new Map<string, Acc>();

  for (const f of filas) {
    const key = f.nombre_englobado ?? f.username;
    if (!/^[AC]\d+/i.test(key)) continue;

    if (!map.has(key)) {
      map.set(key, {
        ids: [],
        jornadas: [],
        sueldos: [],
        nombre_completo: f.nombre_completo || f.username,
        diasAgg: {},
        descansos: new Set<string>(),
        vacaciones: {},
        manuales: {},
        originales: {},
      });
    }
    const g = map.get(key)!;
    g.ids.push(f.usuario_id);
    g.jornadas.push(f.jornada_fija ?? 0);
    g.sueldos.push(f.sueldo_base ?? 0);
    for (const fd of f.descansos ?? []) g.descansos.add(fd);
    // Todas las cuentas de la persona traen lo mismo (es por nombre_englobado); se junta una sola vez por día
    if (justificarVacaciones) {
      for (const [fd, tipo] of Object.entries(f.vacaciones ?? {})) {
        if (!g.vacaciones[fd]) g.vacaciones[fd] = tipo;
      }
    }
    if (aplicarManuales) Object.assign(g.manuales, f.manuales ?? {});

    for (const [dk, dia] of Object.entries(f.dias)) {
      if (!g.diasAgg[dk]) {
        g.diasAgg[dk] = {
          horas: 0, count: 0, entrada: null, salida: null, minutos_comida: 0,
          salida_comida: null, regreso_comida: null, minutos_comida_cuenta: 0,
          zona_salida_comida: null, zona_regreso_comida: null, crudos: [],
        };
      }
      if (dia) {
        const d = g.diasAgg[dk];
        d.horas += dia.horas;
        d.count += 1;
        d.minutos_comida += dia.minutos_comida ?? 0; // solo informativo: dia.horas ya viene neta
        d.crudos.push({
          horas: dia.horas, entrada: dia.entrada, salida: dia.salida,
          salida_comida: dia.salida_comida ?? null, regreso_comida: dia.regreso_comida ?? null,
        });
        if (dia.salida_comida && !d.salida_comida) {
          d.salida_comida = dia.salida_comida;
          d.regreso_comida = dia.regreso_comida ?? null;
          d.minutos_comida_cuenta = dia.minutos_comida ?? 0;
          // Zona de la misma cuenta que dio la hora de comida
          d.zona_salida_comida = dia.dentro_de_zona_salida_comida ?? null;
          d.zona_regreso_comida = dia.dentro_de_zona_regreso_comida ?? null;
        }
        // Con 2+ cuentas el día, entrada y salida se recalculan abajo (más temprana ▶ más tarde)
        d.entrada = dia.entrada;
        d.salida = dia.salida;
      }
    }
  }

  // Día corregido a mano: cuenta como un día trabajado con esa entrada y salida, en lugar de sus checadas.
  // Va antes de resolver descansos y vacaciones para que se comporte igual que un día con check-in.
  for (const g of Array.from(map.values())) {
    for (const [dk, m] of Object.entries(g.manuales)) {
      const d = g.diasAgg[dk];
      if (!d) continue;
      const real = horasRealesDelDia(d.crudos.map((c) => ({ ...c, efectivas: c.horas })));
      g.originales[dk] = d.count > 0 ? { entrada: real.entrada, salida: real.salida } : null;
      const entrada = isoManual(dk, m.entrada);
      const salida = isoManual(dk, m.salida);
      const horas = horasDeManual(m);
      g.diasAgg[dk] = {
        ...d, horas, count: 1, entrada, salida,
        minutos_comida: m.minutos_comida, minutos_comida_cuenta: m.minutos_comida,
        salida_comida: null, regreso_comida: null, zona_salida_comida: null, zona_regreso_comida: null,
        crudos: [{ horas, entrada, salida, salida_comida: null, regreso_comida: null }],
      };
    }
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, g]) => {
      if (new Set(g.jornadas).size > 1) {
        const detail = g.ids.map((id, i) => `id=${id}:${g.jornadas[i]}`).join(", ");
        console.warn(`[JORNADA_FIJA] ${key}: perfiles con valores distintos antes de unificar → ${detail}`);
      }

      const jornada = g.jornadas[0] > 0 ? g.jornadas[0] : null;
      let total_horas = 0;
      const dias: Record<string, DiaCelda | null> = {};
      // Horario de la primera cuenta del grupo que tenga horario_semanal con datos
      const idConHorario = g.ids.find((id) => horariosPorUsuario.has(id));
      const horario = idConHorario !== undefined ? horariosPorUsuario.get(idConHorario) : undefined;

      // Horario aplicado a cada día. Con dia_descanso 'rola' (misma cuenta del horario),
      // sábado y domingo se resuelven según qué día trabajó.
      const horarios: Record<string, HorarioDelDia | null> = {};
      for (const dk of Object.keys(g.diasAgg)) horarios[dk] = horarioDelDia(horario, dk);
      if (idConHorario !== undefined && rolaPorUsuario.get(idConHorario)) {
        const claves = Object.keys(g.diasAgg);
        const sabado = claves.find((dk) => diaSemanaDeFecha(dk) === "sabado");
        const domingo = claves.find((dk) => diaSemanaDeFecha(dk) === "domingo");
        const finDeSemana = resolverFinDeSemanaRola(
          horario, sabado, domingo,
          (dk) => (g.diasAgg[dk]?.count ?? 0) > 0,
          (dk) => g.descansos.has(dk),
        );
        if (finDeSemana) Object.assign(horarios, finDeSemana);
      }

      const justificados: GrupoAcumulado["justificados"] = {};
      const avisosVacacion: GrupoAcumulado["avisosVacacion"] = {};
      // Día justificado en sáb/dom: quien descansa en fin de semana (rola o descanso fijo sáb/dom)
      // rola el descanso; vale su turno de fin de semana si descansó el OTRO día (justificarFinDeSemana).
      const esRola = idConHorario !== undefined && !!rolaPorUsuario.get(idConHorario);
      const descansaEnFinDeSemana = esRola || (horario ?? []).some((d) => {
        const n = normalizarDia(d.dia ?? "");
        return !!d.descanso && (n === "sabado" || n === "domingo");
      });
      const fechaDelOtroDiaFinDeSemana = (dk: string): string => {
        const [y, m, d] = dk.split("-").map(Number);
        const f = new Date(y, m - 1, d + (diaSemanaDeFecha(dk) === "sabado" ? 1 : -1));
        return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
      };
      const horarioJustificado = (dk: string): HorarioDelDia | null => {
        const otro = fechaDelOtroDiaFinDeSemana(dk);
        const decision = decidirJustificadoFinDeSemana(diaSemanaDeFecha(dk), descansaEnFinDeSemana, {
          trabajo: (g.diasAgg[otro]?.count ?? 0) > 0,
          descansoRegistrado: g.descansos.has(otro),
          justificado: !!g.vacaciones[otro],
        });
        if (decision === null) return horarioDelDia(horario, dk);
        if (decision === "descanso") return { tipo: "descanso", rola: esRola || undefined };
        // Turno de fin de semana: el del sábado si tiene; si no, el del domingo
        const sab = diaSemanaDeFecha(dk) === "sabado" ? dk : otro;
        const dom = sab === dk ? otro : dk;
        const hSab = horarioDelDia(horario, sab);
        const hDom = horarioDelDia(horario, dom);
        return hSab?.tipo === "turno" ? hSab : hDom?.tipo === "turno" ? hDom : horarioDelDia(horario, dk);
      };
      for (const [dk, d] of Object.entries(g.diasAgg)) {
        const tipoVac = g.vacaciones[dk];
        if (d.count === 0) {
          dias[dk] = null;
          if (tipoVac) {
            // Sin check-in y con vacaciones / día extra: entre semana, horas de su horario capturado para
            // ESE día; en sáb/dom con descanso de fin de semana, su turno de fin de semana si descansó
            // el otro día (0 si lo trabajó). Descanso o sin horario → 0.
            // Abajo se topan para que solo completen la jornada.
            const hor = horarioJustificado(dk);
            const horas = hor?.tipo === "turno" ? Math.round(hor.programadas * 100) / 100 : 0;
            justificados[dk] = { tipo: tipoVac, horas, hor };
          }
        } else {
          // Con check-in cuentan solo sus horas reales; el aviso es informativo
          if (tipoVac) avisosVacacion[dk] = tipoVac;
          // Sin horario / descanso → horasEfectivas devuelve las horas crudas (igual que antes)
          const hor = horarios[dk] ?? null;
          // Varias cuentas el mismo día: unión de intervalos (lo encimado no se cuenta dos veces);
          // sin encime da la misma suma de siempre. Una sola cuenta: sus horas efectivas, como antes.
          const real = horasRealesDelDia(
            d.crudos.map((c) => ({ ...c, efectivas: horasEfectivas(c.horas, c.entrada, hor) })),
          );
          const horasDia = real.horas;
          total_horas += horasDia;
          dias[dk] = {
            horas: Math.round(horasDia * 100) / 100,
            entrada: d.count > 1 ? real.entrada : d.entrada,
            salida: d.count > 1 ? real.salida : d.salida,
            multiple: d.count > 1,
            minutos_comida: d.minutos_comida,
            salida_comida: d.salida_comida,
            regreso_comida: d.regreso_comida,
            minutos_comida_cuenta: d.minutos_comida_cuenta,
            zona_salida_comida: d.zona_salida_comida,
            zona_regreso_comida: d.zona_regreso_comida,
          };
        }
      }

      // Lo justificado solo completa la jornada: nunca genera H. Extra ni $ Pago positivos
      // (esos salen solo de horas reales). En la celda se muestran las horas efectivas.
      const acreditado = acreditarHastaJornada(
        total_horas,
        jornada,
        Object.entries(justificados).map(([fecha, j]) => ({ fecha, horas: j.horas })),
      );
      for (const [fecha, horas] of Object.entries(acreditado.efectivas)) justificados[fecha].horas = horas;
      total_horas = acreditado.totalHoras;
      const horas_extra =
        jornada !== null
          ? Math.round((total_horas - jornada) * 100) / 100
          : null;

      const sueldo_base = Math.max(0, ...g.sueldos);

      const modulos = Array.from(
        new Set(g.ids.map((id) => moduloPorUsuario.get(id)).filter((m): m is string => !!m))
      ).join(" · ");

      return {
        key, ids: g.ids, nombre_completo: g.nombre_completo, dias, total_horas, jornada, horas_extra, sueldo_base,
        descansos: Array.from(g.descansos), modulos, horarios, justificados, avisosVacacion,
        manuales: g.manuales, originales: g.originales, horarioSemanal: horario, rola: esRola,
      };
    });
};

// ═════════════════════════════════════════════════════════════════════════════
// TAB ACUMULADO SEMANAL (admin)
// ═════════════════════════════════════════════════════════════════════════════

// Error legible del backend (detail) o un texto general
const mensajeError = (e: unknown, general: string): string => {
  const detail = axios.isAxiosError(e) ? (e.response?.data as { detail?: unknown } | undefined)?.detail : null;
  return typeof detail === "string" && detail.length < 200 ? detail : general;
};

const NOMBRES_DIA: Record<string, string> = {
  lunes: "Lunes", martes: "Martes", miercoles: "Miércoles", jueves: "Jueves",
  viernes: "Viernes", sabado: "Sábado", domingo: "Domingo",
};

// Poner o corregir la entrada y salida de un día. Las checadas originales no se modifican.
const DialogoHorasManuales: React.FC<{
  grupo: GrupoAcumulado;
  fecha: string;
  onCerrar: () => void;
  onGuardado: (manual: HoraManual | null) => void;
}> = ({ grupo, fecha, onCerrar, onGuardado }) => {
  const manual = grupo.manuales[fecha];
  const dia = grupo.dias[fecha];
  const original = manual ? grupo.originales[fecha] : dia;
  // Si ese día es su descanso (rola), se propone su turno capturado de ese día
  const horAplicado = grupo.horarios[fecha] ?? null;
  const hor = horAplicado?.tipo === "turno" ? horAplicado : horarioDelDia(grupo.horarioSemanal, fecha);
  const turno = hor?.tipo === "turno" ? hor : null;
  const inicial = (iso: string | null | undefined, delTurno: string | undefined) =>
    iso ? formatHora24(iso) : delTurno ?? "";
  const [entrada, setEntrada] = useState(() => manual?.entrada ?? inicial(dia?.entrada, turno?.entrada));
  const [salida, setSalida] = useState(() => manual?.salida ?? inicial(dia?.salida, turno?.salida));
  const [comida, setComida] = useState(() => String(manual?.minutos_comida ?? dia?.minutos_comida ?? 0));
  const [nota, setNota] = useState(manual?.nota ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const captura: HoraManual = { entrada, salida, minutos_comida: Number(comida || 0), nota: nota.trim() || null };
  const invalido = validarManual(captura);
  // Mismo cálculo que la tabla (menos de 1 h antes o hasta 10 min tarde cuenta desde su horario)
  const horas = invalido ? 0 : horasEfectivas(horasDeManual(captura), isoManual(fecha, entrada), horAplicado);

  const guardar = async () => {
    setOcupado(true);
    setError(null);
    try {
      const { data } = await axios.put<HoraManual>(
        `${API}/asistencia/horas-manuales`,
        { usuario_id: grupo.ids[0], fecha, ...captura },
        { headers: authH() }
      );
      onGuardado(data);
    } catch (e) {
      setError(mensajeError(e, "No se pudieron guardar las horas"));
      setOcupado(false);
    }
  };

  const quitar = async () => {
    setOcupado(true);
    setError(null);
    try {
      await axios.delete(`${API}/asistencia/horas-manuales`, {
        headers: authH(),
        params: { usuario_id: grupo.ids[0], fecha },
      });
      onGuardado(null);
    } catch (e) {
      setError(mensajeError(e, "No se pudo quitar la corrección"));
      setOcupado(false);
    }
  };

  return (
    <Dialog open onClose={ocupado ? undefined : onCerrar} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ pb: 0.5 }}>
        {grupo.key}
        <Typography variant="body2" color="text.secondary">
          {NOMBRES_DIA[diaSemanaDeFecha(fecha)]} {formatFecha(fecha)}
        </Typography>
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" mb={2}>
          Checadas: {original ? `${formatHora24(original.entrada)} ▶ ${formatHora24(original.salida)}` : "no checó"}
          <br />
          Horario: {turno ? `${turno.entrada}–${turno.salida}` : hor ? "descanso" : "sin horario"}
        </Typography>
        <Box display="flex" gap={1.5}>
          <TextField label="Entrada" type="time" size="small" fullWidth value={entrada}
            onChange={(e) => setEntrada(e.target.value)} InputLabelProps={{ shrink: true }} />
          <TextField label="Salida" type="time" size="small" fullWidth value={salida}
            onChange={(e) => setSalida(e.target.value)} InputLabelProps={{ shrink: true }} />
        </Box>
        <TextField label="Comida (minutos que se descuentan)" type="number" size="small" fullWidth sx={{ mt: 2 }}
          value={comida} onChange={(e) => setComida(e.target.value)} inputProps={{ min: 0, step: 1 }} />
        <TextField label="Motivo (opcional)" size="small" fullWidth sx={{ mt: 2 }} value={nota}
          onChange={(e) => setNota(e.target.value)} placeholder="Ej. Se le olvidó hacer check-out" />
        <Box mt={2} fontWeight={700} color={invalido ? "#c62828" : "#2e7d32"}>
          {invalido ?? `Horas del día: ${horas.toFixed(2)}h`}
        </Box>
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions>
        {manual && (
          <Button color="error" onClick={quitar} disabled={ocupado} sx={{ mr: "auto" }}>Quitar corrección</Button>
        )}
        <Button onClick={onCerrar} disabled={ocupado}>Cancelar</Button>
        <Button variant="contained" onClick={guardar} disabled={!!invalido || ocupado}
          sx={{ bgcolor: "#FF6600", "&:hover": { bgcolor: "#ea5c00" } }}>
          Guardar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// Detalle de Jornada: horario capturado de lunes a domingo (solo lectura)
const DialogoJornada: React.FC<{ grupo: GrupoAcumulado; onCerrar: () => void }> = ({ grupo, onCerrar }) => {
  const fechas = Object.keys(grupo.horarios).sort();
  return (
    <Dialog open onClose={onCerrar} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ pb: 0.5 }}>
        Jornada de {grupo.key}
        <Typography variant="body2" color="text.secondary">
          {grupo.nombre_completo}{grupo.modulos ? ` · ${grupo.modulos}` : ""}
        </Typography>
      </DialogTitle>
      <DialogContent>
        {!grupo.horarioSemanal ? (
          <Alert severity="info">No tiene horario capturado</Alert>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Día</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Horario</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Horas</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {fechas.map((fecha) => {
                const h = horarioDelDia(grupo.horarioSemanal, fecha);
                return (
                  <TableRow key={fecha}>
                    <TableCell>{NOMBRES_DIA[diaSemanaDeFecha(fecha)]}</TableCell>
                    <TableCell>{!h ? "Sin horario" : h.tipo === "descanso" ? "Descanso" : `${h.entrada}–${h.salida}`}</TableCell>
                    <TableCell align="right">{h?.tipo === "turno" ? `${h.programadas.toFixed(2)}h` : "—"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
        {grupo.rola && (
          <Typography variant="body2" color="text.secondary" mt={1.5}>
            Su descanso rola entre sábado y domingo.
          </Typography>
        )}
        <Typography mt={1.5} fontWeight={700}>
          Jornada semanal: {grupo.jornada != null ? `${grupo.jornada}h` : "sin capturar"}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar}>Cerrar</Button>
      </DialogActions>
    </Dialog>
  );
};

const TabAcumulado: React.FC = () => {
  const [ciclos, setCiclos] = useState<CicloSemana[]>([]);
  const [cicloSel, setCicloSel] = useState<string>("");
  const [filas, setFilas] = useState<EmpleadoAcumuladoSemanal[]>([]);
  const [cargando, setCargando] = useState(false);
  const [descuentosEdit, setDescuentosEdit] = useState<Record<string, string>>({});
  const [horasExtraEdit, setHorasExtraEdit] = useState<Record<string, number>>({});
  const [editarDia, setEditarDia] = useState<{ grupo: GrupoAcumulado; fecha: string } | null>(null);
  const [verJornada, setVerJornada] = useState<GrupoAcumulado | null>(null);
  const [guardarOpen, setGuardarOpen] = useState(false);
  const [etiqueta, setEtiqueta] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [cicloSnack, setCicloSnack] = useState<{ msg: string; sev: "success" | "error" } | null>(null);
  const { horariosPorUsuario, moduloPorUsuario, rolaPorUsuario } = useInfoUsuariosAsistencia();

  const cargarAcumulado = useCallback(async (cicloInicio: string) => {
    if (!cicloInicio) return;
    setCargando(true);
    try {
      const { data } = await axios.get<EmpleadoAcumuladoSemanal[]>(
        `${API}/asistencia/acumulado-semanal?ciclo=${cicloInicio}`,
        { headers: authH() }
      );
      setFilas(data);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    axios
      .get<CicloSemana[]>(`${API}/asistencia/ciclos`, { headers: authH() })
      .then(({ data }) => {
        setCiclos(data);
        if (data.length > 0) setCicloSel(data[0].inicio);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (cicloSel) cargarAcumulado(cicloSel);
  }, [cicloSel, cargarAcumulado]);

  // ── Agrupar por nombre_englobado ?? username, filtrar ^[AC]\d+ ───────────────
  const grupos = useMemo(
    () => agruparAcumulado(filas, horariosPorUsuario, moduloPorUsuario, rolaPorUsuario, true, true),
    [filas, horariosPorUsuario, moduloPorUsuario, rolaPorUsuario]
  );

  // Solo orden visual: bloques por encargado (asesores primero, encargado al final). Guardar ciclo usa `grupos`.
  const bloques = useMemo(() => {
    const encargados = new Set(filas.filter((f) => f.rol === "encargado").map((f) => f.usuario_id));
    return agruparPorEncargado(grupos, (id) => encargados.has(id), (id) => moduloPorUsuario.get(id));
  }, [filas, grupos, moduloPorUsuario]);

  // Al cambiar de ciclo se reinician H. Extra y Redondeo. Si solo se corrigió el día de una persona,
  // se recalcula la suya y se respeta lo que ya se había escrito a mano en las demás.
  const heAnteriorRef = useRef<{ ciclo: string; he: Map<string, number | null> }>({ ciclo: "", he: new Map() });
  useEffect(() => {
    const ciclo = Object.keys(filas[0]?.dias ?? {}).sort()[0] ?? "";
    const anterior = heAnteriorRef.current;
    const igual = (g: GrupoAcumulado) =>
      anterior.ciclo === ciclo && anterior.he.has(g.key) && anterior.he.get(g.key) === g.horas_extra;
    const iguales = new Set(grupos.filter(igual).map((g) => g.key));
    heAnteriorRef.current = { ciclo, he: new Map(grupos.map((g) => [g.key, g.horas_extra])) };
    setDescuentosEdit((prev) => {
      const init: Record<string, string> = {};
      grupos.forEach((g) => {
        if (iguales.has(g.key) && g.key in prev) init[g.key] = prev[g.key];
        else if (g.horas_extra !== null && g.horas_extra < 0) init[g.key] = String(redondearHorasNegativas(g.horas_extra));
      });
      return init;
    });
    setHorasExtraEdit((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([key]) => iguales.has(key)))
    );
  }, [filas, grupos]);

  // Corrección guardada (o quitada = null): se cambia solo ese día y la tabla recalcula al momento
  const aplicarManual = useCallback((ids: number[], fecha: string, manual: HoraManual | null) => {
    setFilas((prev) => prev.map((f) => {
      if (!ids.includes(f.usuario_id)) return f;
      const manuales = { ...(f.manuales ?? {}) };
      if (manual) manuales[fecha] = manual;
      else delete manuales[fecha];
      return { ...f, manuales };
    }));
    setCicloSnack({ msg: manual ? "Horas guardadas" : "Se quitó la corrección", sev: "success" });
  }, []);

  const getHE = (key: string, original: number | null): number | null =>
    key in horasExtraEdit ? horasExtraEdit[key] : original;

  const heEditada = (key: string): boolean => key in horasExtraEdit;

  const cicloActual = ciclos.find((c) => c.inicio === cicloSel) ?? null;

  const handleGuardarCiclo = async () => {
    if (!cicloActual || !etiqueta.trim()) return;
    setGuardando(true);
    try {
      const datos = grupos.map((g) => {
        const he = getHE(g.key, g.horas_extra);
        const jornada = g.jornada;
        const sueldo = g.sueldo_base;
        let valorRed: number | null = null;
        let pago: number | null = null;
        if (he !== null && jornada !== null && jornada > 0 && sueldo > 0) {
          valorRed = he >= 0
            ? redondearHorasExtra(he)
            : parseFloat(descuentosEdit[g.key] || String(redondearHorasNegativas(he)));
          pago = (sueldo / jornada) * valorRed;
        }
        return {
          empleado: g.key,
          nombre_completo: g.nombre_completo,
          usuario_ids: g.ids,
          jornada: g.jornada,
          sueldo_base: g.sueldo_base,
          total_horas: g.total_horas,
          horas_extra: he,
          horas_extra_redondeo: valorRed,
          pago: pago !== null ? parseFloat(pago.toFixed(2)) : null,
        };
      });
      await axios.post(
        `${API}/admin/ciclos-guardados`,
        {
          concepto: "horas_extras",
          etiqueta: etiqueta.trim(),
          fecha_inicio: cicloActual.inicio,
          fecha_fin: cicloActual.fin,
          datos,
        },
        { headers: authH() }
      );
      setCicloSnack({ msg: "Ciclo guardado correctamente", sev: "success" });
      setGuardarOpen(false);
      setEtiqueta("");
    } catch {
      setCicloSnack({ msg: "Error al guardar el ciclo", sev: "error" });
    } finally {
      setGuardando(false);
    }
  };

  const diasDelCiclo = cicloSel
    ? Array.from({ length: 7 }, (_, i) => {
        const [y, m, d] = cicloSel.split("-").map(Number);
        const dt = new Date(y, m - 1, d + i);
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      })
    : [];

  const COLS = ["Empleado", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom", "Total h", "Jornada", "H. Extra", "Redondeo", "$ Pago"];

  const cellBase = { py: "10px", px: "8px", fontSize: 14, whiteSpace: "nowrap" as const, border: "1px solid #e2e8f0" };
  const stickyHead = { position: "sticky" as const, top: 0, zIndex: 2, bgcolor: "#f8fafc" };
  const stickyLeft = { position: "sticky" as const, left: 0, zIndex: 1 };

  return (
    <Box>
      <Box display="flex" alignItems="center" gap={2} mb={2}>
        <FormControl size="small" sx={{ minWidth: 280 }}>
          <InputLabel>Ciclo</InputLabel>
          <Select
            label="Ciclo"
            value={cicloSel}
            onChange={(e) => setCicloSel(e.target.value as string)}
          >
            {ciclos.map((c) => (
              <MenuItem key={c.inicio} value={c.inicio}>
                {c.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        {grupos.length > 0 && !cargando && (
          <Button
            variant="outlined"
            startIcon={<SaveIcon />}
            onClick={() => { setEtiqueta(""); setGuardarOpen(true); }}
            size="small"
          >
            Guardar ciclo
          </Button>
        )}
      </Box>

      {cargando ? (
        <Box textAlign="center" py={4}>
          <CircularProgress />
        </Box>
      ) : grupos.length === 0 ? (
        <Alert severity="info">Sin datos para este ciclo</Alert>
      ) : (
        <TableContainer
          component={Paper}
          elevation={1}
          sx={{ overflowX: "auto" }}
        >
          <Table size="small" sx={{ tableLayout: "fixed", width: "100%", minWidth: 1530 }}>
            <TableHead>
              <TableRow>
                {COLS.map((h) => (
                  <TableCell
                    key={h}
                    align={h === "Empleado" ? "left" : "center"}
                    sx={{
                      ...cellBase,
                      ...stickyHead,
                      ...(h === "Empleado" ? { ...stickyLeft, zIndex: 3, width: 170 } : {}),
                      // Días sin ancho fijo: se reparten el espacio restante (mín. 120 px por minWidth de la tabla)
                      ...( h === "Total h" ? { width: 90 } : {}),
                      ...( h === "Jornada" ? { width: 90 } : {}),
                      ...( h === "H. Extra" ? { width: 120 } : {}),
                      ...( h === "Redondeo" ? { width: 110 } : {}),
                      ...( h === "$ Pago" ? { width: 110 } : {}),
                      fontWeight: 700,
                      color: "#FF6600",
                    }}
                  >
                    {h}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {bloques.map((bloque) => (
                <React.Fragment key={bloque.id}>
                  <TableRow>
                    <TableCell colSpan={COLS.length} sx={{ ...cellBase, py: "6px", bgcolor: "#FF6600" }}>
                      <Box component="span" sx={{ position: "sticky", left: 8, fontSize: 14, fontWeight: 700, color: "#ffffff" }}>
                        {bloque.titulo}
                      </Box>
                    </TableCell>
                  </TableRow>
                  {bloque.filas.map((grupo, idx) => {
                const esEncargado = grupo.key === bloque.encargadoKey;
                const rowBg = esEncargado ? "#fff1e3" : idx % 2 === 0 ? "#ffffff" : "#f8fafc";
                return (
                  <TableRow key={grupo.key} sx={{ bgcolor: rowBg }}>
                    <TableCell
                      sx={{
                        ...cellBase,
                        ...stickyLeft,
                        bgcolor: rowBg,
                        fontWeight: 600,
                        width: 170,
                        boxShadow: "2px 0 4px rgba(0,0,0,0.06)",
                      }}
                    >
                      {grupo.key}
                      {esEncargado && (
                        <Box sx={{ fontSize: 11, fontWeight: 700, color: "#c2410c", lineHeight: 1.3 }}>ENCARGADO</Box>
                      )}
                      {grupo.modulos && (
                        <Box sx={{ fontSize: 12, fontWeight: 400, color: "#64748b", whiteSpace: "normal", lineHeight: 1.3, mt: 0.25 }}>
                          {grupo.modulos}
                        </Box>
                      )}
                    </TableCell>

                    {diasDelCiclo.map((diaKey) => {
                      const dia = grupo.dias[diaKey];
                      const hor = grupo.horarios[diaKey] ?? null;
                      const estiloHoras = dia ? estiloHorasVsHorario(dia.horas, hor) : undefined;
                      const justificado = dia ? undefined : grupo.justificados[diaKey];
                      const estiloJust = justificado ? ESTILO_JUSTIFICADO[justificado.tipo] : undefined;
                      const aviso = dia ? grupo.avisosVacacion[diaKey] : undefined;
                      const manual = grupo.manuales[diaKey];
                      const editable = diaKey <= hoyISOmx();
                      return (
                        <TableCell
                          key={diaKey}
                          align="center"
                          onClick={editable ? () => setEditarDia({ grupo, fecha: diaKey }) : undefined}
                          title={editable ? "Clic para poner o corregir las horas" : undefined}
                          sx={{
                            ...cellBase, minWidth: 120,
                            ...(estiloJust ? { bgcolor: estiloJust.fondo } : {}),
                            ...(manual ? { bgcolor: "#fefce8" } : {}),
                            ...(editable ? { cursor: "pointer", "&:hover": { boxShadow: "inset 0 0 0 2px #FF6600" } } : {}),
                          }}
                        >
                          {dia ? (
                            <Box lineHeight={1.3}>
                              {/* Con varias cuentas: entrada más temprana ▶ salida más tarde */}
                              <Box sx={{ fontSize: 13, whiteSpace: "nowrap", color: "#1e293b" }}>
                                {formatHora24(dia.entrada)} ▶ {formatHora24(dia.salida)}
                              </Box>
                              <Box sx={{ fontSize: 14, fontWeight: 700, color: "#64748b", ...estiloHoras }}>
                                {dia.horas.toFixed(2)}h
                              </Box>
                              {dia.minutos_comida > 0 && (
                                <Box sx={{ fontSize: 12, color: "#b45309", whiteSpace: "nowrap" }}>
                                  Comida {dia.minutos_comida} min
                                </Box>
                              )}
                              {manual && (
                                <Box title={manual.nota ?? undefined} sx={{ fontSize: 11, fontWeight: 700, color: "#a16207", whiteSpace: "nowrap" }}>
                                  ✎ Corregido a mano
                                </Box>
                              )}
                              {aviso && (
                                <Box sx={{ fontSize: 11, fontWeight: 600, color: "#b45309", whiteSpace: "nowrap" }}>
                                  ⚠ tenía {ESTILO_JUSTIFICADO[aviso].aviso}
                                </Box>
                              )}
                              <LineaHorario hor={hor} />
                            </Box>
                          ) : justificado && estiloJust ? (
                            <Box lineHeight={1.3}>
                              <Box sx={{ fontSize: 13, fontWeight: 700, color: "#fff", bgcolor: estiloJust.color, borderRadius: 1, py: 0.3 }}>
                                {estiloJust.texto}
                              </Box>
                              <Box sx={{ fontSize: 13, fontWeight: 700, color: estiloJust.color, mt: 0.5, whiteSpace: "nowrap" }}>
                                {justificado.horas.toFixed(2)}h (justificado)
                              </Box>
                              <LineaHorario hor={justificado.hor} />
                            </Box>
                          ) : grupo.descansos.includes(diaKey) ? (
                            <>
                              <Box sx={{ fontSize: 13, fontWeight: 700, color: "#0284c7", background: "#e0f2fe", borderRadius: 1, py: 0.3 }}>
                                DESCANSO
                              </Box>
                              <LineaHorario hor={hor} />
                            </>
                          ) : hor?.tipo === "descanso" && hor.rola ? (
                            <>
                              <Box sx={{ fontSize: 13, fontWeight: 700, color: "#0284c7", border: "1px dashed #7dd3fc", borderRadius: 1, py: 0.3 }}>
                                Descanso
                              </Box>
                              <LineaHorario hor={hor} />
                            </>
                          ) : (
                            <>
                              <Box sx={{ fontSize: 13, color: "#94a3b8" }}>Falta</Box>
                              <LineaHorario hor={hor} />
                            </>
                          )}
                        </TableCell>
                      );
                    })}

                    <TableCell align="center" sx={{ ...cellBase, width: 90, fontWeight: 700 }}>
                      {grupo.total_horas.toFixed(2)}h
                    </TableCell>

                    <TableCell align="center" sx={{ ...cellBase, width: 90 }}>
                      <Button
                        size="small"
                        onClick={() => setVerJornada(grupo)}
                        title="Ver su jornada y horarios"
                        sx={{ minWidth: 0, p: "2px 6px", fontSize: 14, textTransform: "none", textDecoration: "underline", color: grupo.jornada != null ? "#1565c0" : "#94a3b8" }}
                      >
                        {grupo.jornada != null ? `${grupo.jornada}h` : "Ver"}
                      </Button>
                    </TableCell>

                    <TableCell align="center" sx={{ ...cellBase, width: 120, p: "2px 4px" }}>
                      {grupo.horas_extra == null ? (
                        <Box sx={{ fontSize: 14, color: "#94a3b8" }}>—</Box>
                      ) : (
                        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 0.3 }}>
                          <TextField
                            type="number"
                            size="small"
                            value={getHE(grupo.key, grupo.horas_extra) ?? ""}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              if (!isNaN(val)) setHorasExtraEdit((prev) => ({ ...prev, [grupo.key]: val }));
                            }}
                            inputProps={{ step: "0.01", style: { fontSize: 14, padding: "4px 6px" } }}
                            sx={{
                              width: 96,
                              "& .MuiOutlinedInput-root": heEditada(grupo.key)
                                ? { "& fieldset": { borderColor: "#3b82f6", borderWidth: 2 } }
                                : {},
                            }}
                          />
                          {heEditada(grupo.key) && <span style={{ fontSize: 11 }}>✏️</span>}
                        </Box>
                      )}
                    </TableCell>

                    <TableCell align="center" sx={{ ...cellBase, width: 110, p: "2px 4px" }}>
                      {(() => {
                        const heEfectivo = getHE(grupo.key, grupo.horas_extra);
                        if (grupo.jornada == null) {
                          return <Box sx={{ fontSize: 14, color: "#94a3b8" }}>—</Box>;
                        }
                        if (heEfectivo !== null && heEfectivo >= 0) {
                          return (
                            <Box
                              sx={{
                                fontSize: 14,
                                fontWeight: 700,
                                color: redondearHorasExtra(heEfectivo) > 0 ? "#16a34a" : undefined,
                              }}
                            >
                              {redondearHorasExtra(heEfectivo) > 0 ? "+" : ""}
                              {redondearHorasExtra(heEfectivo)}h
                            </Box>
                          );
                        }
                        return (
                          <TextField
                            size="small"
                            type="number"
                            value={descuentosEdit[grupo.key] ?? ""}
                            onChange={(e) =>
                              setDescuentosEdit((prev) => ({ ...prev, [grupo.key]: e.target.value }))
                            }
                            inputProps={{
                              step: "0.01",
                              style: { fontSize: 14, padding: "4px 6px", color: "#ef4444" },
                            }}
                            sx={{ width: 90 }}
                          />
                        );
                      })()}
                    </TableCell>

                    <TableCell align="center" sx={{ ...cellBase, width: 110, p: "2px 4px" }}>
                      {(() => {
                        const he = getHE(grupo.key, grupo.horas_extra);
                        const jornada = grupo.jornada;
                        const sueldo = grupo.sueldo_base;
                        if (jornada == null || jornada === 0 || sueldo === 0 || he == null) {
                          return <Box sx={{ fontSize: 14, color: "#94a3b8" }}>—</Box>;
                        }
                        const valorRed = he >= 0
                          ? redondearHorasExtra(he)
                          : parseFloat(descuentosEdit[grupo.key] || String(redondearHorasNegativas(he)));
                        const pago = (sueldo / jornada) * valorRed;
                        const color = pago > 0 ? "#16a34a" : pago < 0 ? "#ef4444" : undefined;
                        const prefix = pago > 0 ? "+" : pago < 0 ? "-" : "";
                        return (
                          <Box sx={{ fontSize: 14, fontWeight: 700, color }}>
                            {prefix}${Math.abs(pago).toFixed(2)}
                          </Box>
                        );
                      })()}
                    </TableCell>
                  </TableRow>
                );
                  })}
                </React.Fragment>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {editarDia && (
        <DialogoHorasManuales
          grupo={editarDia.grupo}
          fecha={editarDia.fecha}
          onCerrar={() => setEditarDia(null)}
          onGuardado={(manual) => {
            aplicarManual(editarDia.grupo.ids, editarDia.fecha, manual);
            setEditarDia(null);
          }}
        />
      )}
      {verJornada && <DialogoJornada grupo={verJornada} onCerrar={() => setVerJornada(null)} />}

      {/* ── Dialog: guardar ciclo ── */}
      <Dialog open={guardarOpen} onClose={() => setGuardarOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Guardar ciclo</DialogTitle>
        <DialogContent>
          {cicloActual && (
            <Typography variant="body2" color="text.secondary" mb={2}>
              {cicloActual.label}
            </Typography>
          )}
          <TextField
            autoFocus
            label="Etiqueta"
            value={etiqueta}
            onChange={(e) => setEtiqueta(e.target.value)}
            fullWidth
            size="small"
            placeholder="Ej. Semana 21 mayo"
            helperText="Nombre para identificar este ciclo guardado"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setGuardarOpen(false)} disabled={guardando}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            onClick={handleGuardarCiclo}
            disabled={!etiqueta.trim() || guardando}
            startIcon={guardando ? <CircularProgress size={16} /> : <SaveIcon />}
            sx={{ bgcolor: "#FF6600", "&:hover": { bgcolor: "#ea5c00" } }}
          >
            Guardar
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={!!cicloSnack} autoHideDuration={4000} onClose={() => setCicloSnack(null)}>
        <Alert severity={cicloSnack?.sev} variant="filled" onClose={() => setCicloSnack(null)}>
          {cicloSnack?.msg}
        </Alert>
      </Snackbar>
    </Box>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// TAB SEMÁFORO (admin, solo lectura) — mismo ciclo y endpoint que Acumulado semanal
// ═════════════════════════════════════════════════════════════════════════════

// dia_extra / vacaciones: sin check-in pero justificado (tomada/autorizada); no es falta
type EstadoSemaforo = "sin" | "abierto" | "completo" | "descanso" | TipoJustificado;

// Cuadrito chico: solo para días sin check-in o de descanso
type EstadoCuadro = "sin" | "descanso";

const COLOR_CUADRO: Record<EstadoCuadro, { bg: string; borde: string }> = {
  sin:      { bg: "#e2e8f0", borde: "#cbd5e1" },
  descanso: { bg: "#bae6fd", borde: "#7dd3fc" },
};

// Mitades ENTRADA / SALIDA de la celda: verde en zona, rojo fuera, gris sin dato
const COLOR_ZONA = {
  dentro: { bg: "#dcfce7", texto: "#15803d" },
  fuera:  { bg: "#fee2e2", texto: "#b91c1c" },
  sin:    { bg: "#f1f5f9", texto: "#64748b" },
};

const colorZona = (zona: boolean | null | undefined) =>
  zona === true ? COLOR_ZONA.dentro : zona === false ? COLOR_ZONA.fuera : COLOR_ZONA.sin;

const LINEA_SEMAFORO = "1px solid #cbd5e1";

interface CeldaSemaforo {
  estado: EstadoSemaforo;
  entrada: string | null;
  salida: string | null;
  horas: number;
  salida_comida: string | null;
  regreso_comida: string | null;
  minutos_comida: number;
  zona_entrada: boolean | null;
  zona_salida: boolean | null;
  zona_salida_comida: boolean | null;
  zona_regreso_comida: boolean | null;
}

// Comida de encargados: dura 2 h exactas
const MIN_COMIDA = 120;

const COLOR_COMIDA = { comiendo: "#ea580c", a_tiempo: "#16a34a", tarde: "#dc2626" };

// Duración de la comida en minutos: la del backend; si no viene, se calcula con las horas
const duracionComida = (salida: string, regreso: string, minutosBackend: number): number => {
  if (minutosBackend > 0) return minutosBackend;
  const ms = new Date(regreso).getTime() - new Date(salida).getTime();
  return isNaN(ms) ? 0 : Math.max(0, Math.round(ms / 60000));
};

// Minutos desde medianoche → "HH:MM" (24 h)
const minutosA24h = (min: number): string => {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

// Hora a la que debe regresar de comer: salida_comida + 2 h
const horaLimiteRegreso = (salida: string): string => {
  const ms = minutosMX(salida);
  return ms !== null ? minutosA24h(ms + MIN_COMIDA) : "—";
};

const ComidaSemaforo: React.FC<{ salida: string; regreso: string | null; minutos: number }> = ({ salida, regreso, minutos }) => {
  let color: string;
  let texto: string;
  if (!regreso) {
    // La hora límite ya sale en REGRESA
    color = COLOR_COMIDA.comiendo;
    texto = "Comiendo";
  } else {
    const dur = duracionComida(salida, regreso, minutos);
    color = dur <= MIN_COMIDA ? COLOR_COMIDA.a_tiempo : COLOR_COMIDA.tarde;
    texto = `Comió ${textoDuracion(dur)}`;
  }
  return (
    <Box sx={{ fontSize: 10.5, color, fontWeight: 600, lineHeight: 1.2 }}>
      🍴 {texto}
    </Box>
  );
};

// Día sin check-in justificado por vacaciones / día extra (no cuenta como falta)
const EtiquetaJustificado: React.FC<{ tipo: TipoJustificado }> = ({ tipo }) => (
  <Box
    sx={{
      fontSize: 10.5, fontWeight: 700, color: "#fff", bgcolor: ESTILO_JUSTIFICADO[tipo].color,
      borderRadius: "4px", py: "3px", px: "2px", whiteSpace: "nowrap", lineHeight: 1.2,
    }}
  >
    {ESTILO_JUSTIFICADO[tipo].texto}
  </Box>
);

const CuadroSemaforo: React.FC<{ estado: EstadoCuadro }> = ({ estado }) => (
  <Box
    sx={{
      width: 18, height: 18, borderRadius: "4px", mx: "auto",
      bgcolor: COLOR_CUADRO[estado].bg, border: `1px solid ${COLOR_CUADRO[estado].borde}`,
    }}
  />
);

// Mitad de una fila (ENTRADA/SALIDA o SALE A COMER/REGRESA); sin hora = gris con `sinHora` ("—" por defecto)
const MitadSemaforo: React.FC<{ etiqueta: string; hora: string | null; zona: boolean | null; sinHora?: string }> = ({ etiqueta, hora, zona, sinHora = "—" }) => {
  const c = hora ? colorZona(zona) : COLOR_ZONA.sin;
  return (
    <Box sx={{ flex: 1, minWidth: 0, bgcolor: c.bg, color: c.texto, py: "3px", textAlign: "center" }}>
      <Box sx={{ fontSize: 8.5, fontWeight: 700, letterSpacing: 0.3 }}>{etiqueta}</Box>
      <Box sx={{ fontSize: 11.5, fontWeight: 700 }}>{hora ? formatHora24(hora) : sinHora}</Box>
    </Box>
  );
};

const DivisorVertical: React.FC = () => <Box sx={{ width: "1px", flexShrink: 0, bgcolor: "#cbd5e1" }} />;

// Celda con check-in o check-out: ENTRADA | SALIDA, (si comió) SALE A COMER | REGRESA, luego horas y la comida
const CeldaDividida: React.FC<{ c: CeldaSemaforo }> = ({ c }) => (
  <Box sx={{ border: LINEA_SEMAFORO, borderRadius: "4px", overflow: "hidden", lineHeight: 1.2 }}>
    <Box display="flex">
      <MitadSemaforo etiqueta="ENTRADA" hora={c.entrada} zona={c.zona_entrada} />
      <DivisorVertical />
      <MitadSemaforo etiqueta="SALIDA" hora={c.salida} zona={c.zona_salida} />
    </Box>
    {c.salida_comida && (
      <Box display="flex" sx={{ borderTop: LINEA_SEMAFORO }}>
        <MitadSemaforo etiqueta="SALE A COMER" hora={c.salida_comida} zona={c.zona_salida_comida} />
        <DivisorVertical />
        <MitadSemaforo
          etiqueta="REGRESA"
          hora={c.regreso_comida}
          zona={c.zona_regreso_comida}
          sinHora={`regresa ${horaLimiteRegreso(c.salida_comida)}`}
        />
      </Box>
    )}
    <Box sx={{ borderTop: LINEA_SEMAFORO, py: "2px", px: "2px" }}>
      <Box sx={{ fontSize: 11, fontWeight: 600, color: "#334155" }}>
        {c.entrada && c.salida ? `${c.horas.toFixed(2)} h` : "—"}
      </Box>
      {c.salida_comida && (
        <ComidaSemaforo salida={c.salida_comida} regreso={c.regreso_comida} minutos={c.minutos_comida} />
      )}
    </Box>
  </Box>
);

// Muestra de la leyenda: cuadrito de color, opcionalmente con texto adentro
const MuestraLeyenda: React.FC<{ bg: string; borde: string; texto?: string; color?: string; etiqueta: string }> = ({ bg, borde, texto, color, etiqueta }) => (
  <Box display="flex" alignItems="center" gap={0.75}>
    <Box
      sx={{
        width: 18, height: 18, borderRadius: "4px", bgcolor: bg, border: `1px solid ${borde}`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 11, fontWeight: 700, color: color ?? "#64748b", lineHeight: 1,
      }}
    >
      {texto}
    </Box>
    <Typography sx={{ fontSize: 12, color: "#475569" }}>{etiqueta}</Typography>
  </Box>
);

const TabSemaforo: React.FC<{ soloEncargados?: boolean }> = ({ soloEncargados = false }) => {
  const [ciclos, setCiclos] = useState<CicloSemana[]>([]);
  const [cicloSel, setCicloSel] = useState<string>("");
  const [filas, setFilas] = useState<EmpleadoAcumuladoSemanal[]>([]);
  const [cargando, setCargando] = useState(false);
  const { horariosPorUsuario, moduloPorUsuario, rolaPorUsuario } = useInfoUsuariosAsistencia();

  const cargarAcumulado = useCallback(async (cicloInicio: string) => {
    if (!cicloInicio) return;
    setCargando(true);
    try {
      const { data } = await axios.get<EmpleadoAcumuladoSemanal[]>(
        `${API}/asistencia/acumulado-semanal?ciclo=${cicloInicio}`,
        { headers: authH() }
      );
      setFilas(data);
    } catch {
      setFilas([]);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    axios
      .get<CicloSemana[]>(`${API}/asistencia/ciclos`, { headers: authH() })
      .then(({ data }) => {
        setCiclos(data);
        if (data.length > 0) setCicloSel(data[0].inicio);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (cicloSel) cargarAcumulado(cicloSel);
  }, [cicloSel, cargarAcumulado]);

  const diasDelCiclo = useMemo(
    () =>
      cicloSel
        ? Array.from({ length: 7 }, (_, i) => {
            const [y, m, d] = cicloSel.split("-").map(Number);
            const dt = new Date(y, m - 1, d + i);
            return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
          })
        : [],
    [cicloSel]
  );

  // Mismos grupos, horas efectivas y descansos (incl. 'rola') que Acumulado semanal
  const grupos = useMemo(
    // Con vacaciones / día extra (misma regla que Acumulado): solo se usan los días justificados
    () => agruparAcumulado(filas, horariosPorUsuario, moduloPorUsuario, rolaPorUsuario, true),
    [filas, horariosPorUsuario, moduloPorUsuario, rolaPorUsuario]
  );

  const empleados = useMemo(() => {
    const porId = new Map(filas.map((f) => [f.usuario_id, f]));
    // Encargado si alguna cuenta del grupo lo es; cada pestaña muestra solo su lado
    const esGrupoEncargado = (ids: number[]) => ids.some((id) => porId.get(id)?.rol === "encargado");
    return grupos.filter((g) => esGrupoEncargado(g.ids) === soloEncargados).map((g) => {
      const celdas: Record<string, CeldaSemaforo> = {};
      for (const dk of diasDelCiclo) {
        const dia = g.dias[dk];
        if (!dia) {
          const hor = g.horarios[dk] ?? null;
          const esDescanso = g.descansos.includes(dk) || (hor?.tipo === "descanso" && !!hor.rola);
          // Justificado (vacaciones / día extra) gana a descanso, igual que en Acumulado semanal
          const justificado = g.justificados[dk]?.tipo;
          celdas[dk] = {
            estado: justificado ?? (esDescanso ? "descanso" : "sin"), entrada: null, salida: null, horas: 0,
            salida_comida: null, regreso_comida: null, minutos_comida: 0,
            zona_entrada: null, zona_salida: null, zona_salida_comida: null, zona_regreso_comida: null,
          };
          continue;
        }
        // Registros crudos de las cuentas del grupo: para saber si quedó algún check-out pendiente
        const regs = g.ids
          .map((id) => porId.get(id)?.dias[dk])
          .filter((r): r is DiaResumen => !!r);
        const abierto = regs.some((r) => !r.salida);
        // Zona: la de la cuenta con la entrada más temprana / la salida más tardía
        const porEntrada = regs.filter((r) => !!r.entrada).sort((a, b) => (a.entrada as string).localeCompare(b.entrada as string));
        const porSalida = regs.filter((r) => !!r.salida).sort((a, b) => (a.salida as string).localeCompare(b.salida as string));
        const primera = porEntrada[0];
        const ultima = porSalida[porSalida.length - 1];
        celdas[dk] = {
          estado: abierto ? "abierto" : "completo",
          entrada: primera?.entrada ?? null,
          salida: abierto ? null : ultima?.salida ?? null,
          horas: dia.horas, // horas efectivas, idénticas a Acumulado
          salida_comida: dia.salida_comida,
          regreso_comida: dia.regreso_comida,
          minutos_comida: dia.minutos_comida_cuenta,
          zona_entrada: primera?.dentro_de_zona_entrada ?? null,
          zona_salida: abierto ? null : ultima?.dentro_de_zona_salida ?? null,
          // Misma cuenta que dio salida_comida / regreso_comida (ver agruparAcumulado)
          zona_salida_comida: dia.zona_salida_comida,
          zona_regreso_comida: dia.zona_regreso_comida,
        };
      }
      return { key: g.key, celdas };
    });
  }, [grupos, filas, diasDelCiclo, soloEncargados]);

  const DIAS_COL = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
  const cell = { py: "4px", px: "4px", border: "1px solid #e2e8f0" };

  return (
    <Box>
      <Box display="flex" alignItems="center" gap={2} mb={2}>
        <FormControl size="small" sx={{ minWidth: 280 }}>
          <InputLabel>Ciclo</InputLabel>
          <Select
            label="Ciclo"
            value={cicloSel}
            onChange={(e) => setCicloSel(e.target.value as string)}
          >
            {ciclos.map((c) => (
              <MenuItem key={c.inicio} value={c.inicio}>
                {c.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      <Box display="flex" flexWrap="wrap" gap={2} mb={1.5}>
        <MuestraLeyenda bg={COLOR_CUADRO.sin.bg} borde={COLOR_CUADRO.sin.borde} etiqueta="Sin check-in" />
        <MuestraLeyenda bg={COLOR_CUADRO.descanso.bg} borde={COLOR_CUADRO.descanso.borde} etiqueta="Descanso" />
        <MuestraLeyenda bg={ESTILO_JUSTIFICADO.dia_extra.color} borde={ESTILO_JUSTIFICADO.dia_extra.color} etiqueta="Día extra" />
        <MuestraLeyenda bg={ESTILO_JUSTIFICADO.vacaciones.color} borde={ESTILO_JUSTIFICADO.vacaciones.color} etiqueta="Vacaciones" />
        <MuestraLeyenda bg={COLOR_ZONA.dentro.bg} borde={COLOR_ZONA.dentro.texto} etiqueta="En zona" />
        <MuestraLeyenda bg={COLOR_ZONA.fuera.bg} borde={COLOR_ZONA.fuera.texto} etiqueta="Fuera de zona" />
        <MuestraLeyenda bg={COLOR_ZONA.sin.bg} borde="#cbd5e1" texto="—" etiqueta="Sin check-out" />
        {soloEncargados && (
          <Typography sx={{ fontSize: 12, color: "#475569" }}>
            🍴 Comida (naranja: comiendo, verde: a tiempo, rojo: se pasó)
          </Typography>
        )}
        {soloEncargados && (
          <Typography sx={{ fontSize: 12, color: "#475569" }}>
            Comida: SALE A COMER | REGRESA (verde en zona, rojo fuera de zona)
          </Typography>
        )}
      </Box>

      {cargando ? (
        <Box textAlign="center" py={4}>
          <CircularProgress />
        </Box>
      ) : empleados.length === 0 ? (
        <Alert severity="info">Sin datos para este ciclo</Alert>
      ) : (
        <TableContainer component={Paper} elevation={1} sx={{ overflowX: "auto" }}>
          <Table size="small" sx={{ tableLayout: "fixed", minWidth: 960 }}>
            <TableHead>
              <TableRow sx={{ bgcolor: "#f8fafc" }}>
                <TableCell sx={{ ...cell, px: "8px", width: 150, fontWeight: 700, color: "#FF6600" }}>Empleado</TableCell>
                {DIAS_COL.map((d) => (
                  <TableCell key={d} align="center" sx={{ ...cell, fontWeight: 700, color: "#FF6600" }}>{d}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {empleados.map((emp, idx) => (
                <TableRow key={emp.key} sx={{ bgcolor: idx % 2 === 0 ? "#ffffff" : "#f8fafc" }}>
                  <TableCell sx={{ ...cell, px: "8px", fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {emp.key}
                  </TableCell>
                  {diasDelCiclo.map((dk) => {
                    const c = emp.celdas[dk];
                    return (
                      <TableCell key={dk} align="center" sx={cell}>
                        {c.entrada || c.salida ? (
                          <CeldaDividida c={c} />
                        ) : c.estado === "dia_extra" || c.estado === "vacaciones" ? (
                          <EtiquetaJustificado tipo={c.estado} />
                        ) : (
                          <CuadroSemaforo estado={c.estado === "descanso" ? "descanso" : "sin"} />
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// TAB COMIDAS (admin) — quién salió a comer en un día y si regresó a tiempo
// ═════════════════════════════════════════════════════════════════════════════

const TabComidas: React.FC = () => {
  const [fecha, setFecha] = useState(() => fechaMXMenosDias(0));
  const [registros, setRegistros] = useState<AsistenciaResumen[]>([]);
  const [cargando, setCargando] = useState(false);
  const [buscado, setBuscado] = useState(false);
  const [ahora, setAhora] = useState(() => Date.now());

  const buscar = useCallback(async (dia: string) => {
    if (!dia) return;
    setCargando(true);
    try {
      const { data } = await axios.get<AsistenciaResumen[]>(
        `${API}/asistencia/admin?desde=${dia}&hasta=${dia}`,
        { headers: authH() }
      );
      setRegistros(data.filter((r) => !!r.salida_comida));
    } catch {
      setRegistros([]);
    } finally {
      setAhora(Date.now());
      setCargando(false);
      setBuscado(true);
    }
  }, []);

  // Carga inicial (hoy); luego se usa el botón BUSCAR
  useEffect(() => { buscar(fechaMXMenosDias(0)); }, [buscar]);

  // Refresca "ahora" cada minuto para que "En comida" pase a "Retrasado" solo
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  const filas = useMemo(() => {
    return registros
      .map((r) => {
        const sal = r.salida_comida as string;
        const salMs = new Date(sal).getTime();
        const limiteMs = salMs + MIN_COMIDA * 60000;
        const minSal = minutosMX(sal);
        const debeRegresar = minSal !== null ? minutosA12h(minSal + MIN_COMIDA) : "—";
        let estado: string;
        let color: string;
        let duracion = "—";
        const enComida = !r.regreso_comida;
        if (enComida) {
          if (ahora <= limiteMs) {
            estado = "🟠 En comida";
            color = COLOR_COMIDA.comiendo;
          } else {
            estado = `🔴 Retrasado ${Math.floor((ahora - limiteMs) / 60000)} min`;
            color = COLOR_COMIDA.tarde;
          }
        } else {
          const dur = duracionComida(sal, r.regreso_comida as string, r.minutos_comida ?? 0);
          duracion = textoDuracion(dur);
          if (dur <= MIN_COMIDA) {
            estado = "🟢 A tiempo";
            color = COLOR_COMIDA.a_tiempo;
          } else {
            estado = `🔴 Se pasó ${dur - MIN_COMIDA} min`;
            color = COLOR_COMIDA.tarde;
          }
        }
        return { r, salMs, enComida, debeRegresar, estado, color, duracion };
      })
      .sort((a, b) => (a.enComida === b.enComida ? a.salMs - b.salMs : a.enComida ? -1 : 1));
  }, [registros, ahora]);

  const head = { fontWeight: 700, color: "#FF6600" };

  return (
    <Box>
      <Box display="flex" alignItems="center" gap={2} mb={2}>
        <TextField
          type="date"
          size="small"
          label="Fecha"
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          InputLabelProps={{ shrink: true }}
        />
        <Button
          variant="contained"
          onClick={() => buscar(fecha)}
          disabled={cargando || !fecha}
          sx={{ bgcolor: "#FF6600", "&:hover": { bgcolor: "#e65c00" } }}
        >
          BUSCAR
        </Button>
      </Box>

      {cargando ? (
        <Box textAlign="center" py={4}>
          <CircularProgress />
        </Box>
      ) : buscado && filas.length === 0 ? (
        <Alert severity="info">Nadie ha salido a comer en esta fecha</Alert>
      ) : (
        <TableContainer component={Paper} elevation={1}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: "#f8fafc" }}>
                <TableCell sx={head}>Encargado</TableCell>
                <TableCell sx={head}>Módulo</TableCell>
                <TableCell sx={head}>Salió</TableCell>
                <TableCell sx={head}>Debe regresar</TableCell>
                <TableCell sx={head}>Regresó</TableCell>
                <TableCell sx={head}>Duración</TableCell>
                <TableCell sx={head}>Estado</TableCell>
                <TableCell sx={head}>Fotos</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filas.map(({ r, debeRegresar, estado, color, duracion }) => (
                <TableRow key={`${r.username ?? ""}-${r.fecha}-${r.salida_comida}`}>
                  <TableCell sx={{ fontWeight: 600 }}>{r.username ?? "—"}</TableCell>
                  <TableCell>{r.modulo_nombre ?? "—"}</TableCell>
                  <TableCell>{hora12(r.salida_comida)}</TableCell>
                  <TableCell>{debeRegresar}</TableCell>
                  <TableCell>{hora12(r.regreso_comida)}</TableCell>
                  <TableCell>{duracion}</TableCell>
                  <TableCell sx={{ color, fontWeight: 700, whiteSpace: "nowrap" }}>{estado}</TableCell>
                  <TableCell>
                    <Box display="flex" gap={0.75}>
                      <FotoThumb url={r.foto_salida_comida_url ?? null} />
                      <FotoThumb url={r.foto_regreso_comida_url ?? null} />
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// VISTA ADMIN / DIRECCION
// ═════════════════════════════════════════════════════════════════════════════

const VistaAdmin: React.FC = () => {
  const [tab, setTab] = useState(0);

  return (
    <Box sx={{ maxWidth: tab === 5 ? "none" : 1200, mx: "auto", p: 3 }}>
      <Typography variant="h4" fontWeight={700} color="primary" gutterBottom>
        REGISTRO DE ASISTENCIA — Administración
      </Typography>
      <Tabs
        value={tab}
        onChange={(_, v) => setTab(v)}
        sx={{ mb: 3, borderBottom: "1px solid #e2e8f0" }}
        TabIndicatorProps={{ sx: { bgcolor: "#FF6600" } }}
      >
        {/* value explícito: los índices no cambian aunque "Alertas" (4) esté oculta */}
        <Tab value={0} label="Registros" />
        <Tab value={1} label="Configurar Módulos" />
        <Tab value={2} label="Configurar Promotores" />
        <Tab value={3} label="Configurar Tiendas" />
        {/* <Tab value={4} label="Alertas" />  oculta; TabAlertas se conserva */}
        <Tab value={5} label="Acumulado semanal" />
        <Tab value={6} label="Semáforo" />
        <Tab value={7} label="Semáforo encargados" />
        <Tab value={8} label="Comidas" />
        <Tab value={9} label="Quién faltó" />
      </Tabs>

      {tab === 0 && <TabRegistros />}
      {tab === 1 && <TabModulos />}
      {tab === 2 && (
        <Box>
          <Typography variant="h6" fontWeight={600} mb={2}>
            Configura la ubicación de cada promotor de Cadenas
          </Typography>
          <TabPromotores />
        </Box>
      )}
      {tab === 3 && (
        <Box>
          <Typography variant="h6" fontWeight={600} mb={2}>
            Configura la ubicación de cada tienda de Cadenas
          </Typography>
          <TabTiendas />
        </Box>
      )}
      {tab === 4 && <TabAlertas />}
      {tab === 5 && <TabAcumulado />}
      {tab === 6 && <TabSemaforo key="semaforo" />}
      {tab === 7 && <TabSemaforo key="semaforo-encargados" soloEncargados />}
      {tab === 8 && <TabComidas />}
      {tab === 9 && <TabAnomalias />}
    </Box>
  );
};

// ═════════════════════════════════════════════════════════════════════════════
// COMPONENTE PRINCIPAL
// ═════════════════════════════════════════════════════════════════════════════

const AsistenciaPage: React.FC = () => {
  const rol = localStorage.getItem("rol") ?? "";

  if (rol === "asesor" || rol === "encargado") return <VistaEmpleado />;
  if (rol === "admin" || rol === "direccion") return <VistaAdmin />;

  return (
    <Box textAlign="center" mt={8}>
      <Typography color="error">No tienes permiso para acceder a esta página.</Typography>
    </Box>
  );
};

export default AsistenciaPage;
