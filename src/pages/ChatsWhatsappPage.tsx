import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Autocomplete,
  Badge,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Container,
  Divider,
  IconButton,
  MenuItem,
  Paper,
  Snackbar,
  Switch,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import SendIcon from "@mui/icons-material/Send";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import CloseIcon from "@mui/icons-material/Close";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import SmartToyIcon from "@mui/icons-material/SmartToy";
import SupportAgentIcon from "@mui/icons-material/SupportAgent";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import RefreshIcon from "@mui/icons-material/Refresh";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import PersonIcon from "@mui/icons-material/Person";
import ArchiveIcon from "@mui/icons-material/Archive";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import AssignmentIndIcon from "@mui/icons-material/AssignmentInd";
import ContactPageIcon from "@mui/icons-material/ContactPage";
import UnarchiveIcon from "@mui/icons-material/Unarchive";
import MoveToInboxIcon from "@mui/icons-material/MoveToInbox";
import axios from "axios";
import { useNavigate, useSearchParams } from "react-router-dom";
import { authH } from "../components/MisDatosPerfil";
import { mensajeError } from "../components/MisSolicitudesVacaciones";
import CatalogoWhatsapp from "../components/CatalogoWhatsapp";
import AsignarPlanDialog, { API_BUZON } from "../components/AsignarPlanDialog";

interface PlanEnBuzon {
  plan_id: number;
  conversacion_id: number;
  asignado_a: string;
  no_leidos: number;
}

// CHATS WHATSAPP (solo admin): pláticas del bot del 449 102 7916.
// El bot atiende hasta pasar el chat al asesor; aquí se ve todo y se contesta.

const API = "/api/bot-whatsapp/admin";
const VERDE = "#128C7E";
const VERDE_CLARO = "#DCF8C6";
const AZUL = "#1565C0";
const INTERVALO_LISTA_MS = 15_000;
const INTERVALO_CHAT_MS = 8_000;

interface ConvApi {
  id: number;
  wa_id: string;
  nombre: string | null;
  estado: "bot" | "asesor" | "cerrado";
  paso: number;
  datos_completos: boolean;
  no_leidos: number;
  motivo: string | null;
  atendido_por: string | null;
  asignado_a: string | null;
  seguimiento: string | null;
  seguimiento_nota: string | null;
  ultimo_at: string | null;
  ultimo_texto: string;
  ultimo_autor: string | null;
  ventana_abierta: boolean;
  archivado: boolean;
  archivado_at: string | null;
  // El bot contestó después de que una persona ya había escrito en el chat (para revisar)
  bot_tras_persona?: boolean;
}
interface MensajeApi {
  id: number;
  direccion: "entrante" | "saliente";
  autor: "cliente" | "bot" | "asesor";
  tipo: string;
  texto: string | null;
  media_id: string | null;
  // El servidor guarda cada archivo en su Storage; "perdido" = WhatsApp lo borró antes de guardarlo
  archivo_guardado?: boolean;
  archivo_perdido?: boolean;
  archivo_tipo?: string | null;
  archivo_nombre?: string | null;
  estado_envio: string | null;
  fecha: string | null;
}
interface DetalleApi {
  id: number;
  wa_id: string;
  nombre: string | null;
  estado: ConvApi["estado"];
  paso: number;
  datos: Record<string, unknown>;
  datos_completos: boolean;
  atendido_por: string | null;
  asignado_a: string | null;
  seguimiento: string | null;
  seguimiento_nota: string | null;
  seguimiento_por: string | null;
  seguimiento_at: string | null;
  ventana_abierta: boolean;
  mensajes: MensajeApi[];
}
type ConfigApi = Record<string, { valor: string; actualizado: string | null }>;

const FILTROS = [
  { valor: "asesor", etiqueta: "Te toca" },
  { valor: "bot", etiqueta: "Bot" },
  { valor: "completos", etiqueta: "Datos completos" },
  { valor: "cerrado", etiqueta: "Cerrados" },
  { valor: "bot_tras_persona", etiqueta: "Bot tras persona" },
  { valor: "todos", etiqueta: "Todos" },
  { valor: "archivados", etiqueta: "Archivados" },
];
// El servidor no filtra archivados: se piden todos y se separan aquí
const FILTRO_ARCHIVADOS = "archivados";

// Seguimiento del trámite. El servidor manda la lista; esta es la misma por si tarda.
const SEGUIMIENTOS_BASE = [
  { valor: "revisando", etiqueta: "Revisando" },
  { valor: "pendiente", etiqueta: "Pendiente" },
  { valor: "cotizando", etiqueta: "Haciendo cotización" },
  { valor: "rechazado_buro", etiqueta: "Rechazado por buró" },
  { valor: "cancelado", etiqueta: "Cancelado" },
];
const COLOR_SEGUIMIENTO: Record<string, { bg: string; fg: string }> = {
  revisando: { bg: "#E3F2FD", fg: "#0D47A1" },
  pendiente: { bg: "#FFF3E0", fg: "#E65100" },
  cotizando: { bg: "#EDE7F6", fg: "#4527A0" },
  rechazado_buro: { bg: "#FFEBEE", fg: "#B71C1C" },
  cancelado: { bg: "#ECEFF1", fg: "#455A64" },
};

const MOTIVOS: Record<string, string> = {
  datos_completos: "Datos completos: hacer cotización",
  credito: "Pregunta de crédito/buró",
  promocion: "Pide promoción especial",
  precio_o_equipo: "Pregunta precio o equipo",
  caso_especial: "Caso especial",
  persona: "Pidió hablar con una persona",
  fuera_de_zona: "Fuera de zona de entrega",
  entrega: "Quiere quedar en día u hora de entrega",
  promesa: "El bot le dijo que lo atiende una persona",
};

const ETIQUETAS_DATOS: Record<string, string> = {
  equipo: "Equipo",
  tipo_linea: "Tipo de línea",
  presupuesto: "Presupuesto",
  plan: "Plan",
  correo: "Correo",
  tel_casa: "Tel. casa",
  tel_trabajo: "Tel. trabajo",
  referencia_1: "Referencia 1",
  referencia_2: "Referencia 2",
  ciudad: "Ciudad",
  fotos_ine: "Fotos INE",
};

const momento = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const hoy = new Date();
  const mismoDia = d.toDateString() === hoy.toDateString();
  return mismoDia
    ? d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleString("es-MX", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};

const telefono = (wa: string) => {
  const t = wa.replace(/^521?/, "");
  return t.length === 10 ? `${t.slice(0, 3)} ${t.slice(3, 6)} ${t.slice(6)}` : wa;
};

const chipEstado = (c: { estado: string; datos_completos: boolean }) => {
  if (c.estado === "asesor")
    return <Chip size="small" icon={<SupportAgentIcon />} label="Te toca" sx={{ bgcolor: "#FFE0B2", fontWeight: 700 }} />;
  if (c.estado === "cerrado") return <Chip size="small" icon={<DoneAllIcon />} label="Cerrado" />;
  return <Chip size="small" icon={<SmartToyIcon />} label="Bot" sx={{ bgcolor: "#E3F2FD" }} />;
};

const FOTO_MAX_MB = 20;
const PIE_MAXIMO = 1024;
const TEXTO_SOLO_FOTO = "📷 Foto";
const TIPOS_FOTO = ["image/jpeg", "image/png", "image/webp"];
const PDF_MAX_MB = 50;
const esPdf = (f: File) => f.type === "application/pdf" || (!f.type && /\.pdf$/i.test(f.name));

// Imagen de WhatsApp (INE, etc.): se pide con el token y se muestra como blob
const TIPOS_CON_ARCHIVO = ["image", "sticker", "audio", "video", "document"];

const ArchivoWhatsapp: React.FC<{ mediaId: string; tipo: string; perdido?: boolean; nombre?: string | null }> = ({
  mediaId,
  tipo,
  perdido,
  nombre,
}) => {
  const [archivo, setArchivo] = useState<{ url: string; tipo: string } | null>(null);
  const [error, setError] = useState<string | null>(perdido ? "borrado" : null);

  useEffect(() => {
    if (perdido) return;
    let liberar: string | null = null;
    let vivo = true;
    axios
      .get(`${API}/media/${encodeURIComponent(mediaId)}`, { headers: authH(), responseType: "blob" })
      .then((r) => {
        if (!vivo) return;
        liberar = URL.createObjectURL(r.data);
        setArchivo({ url: liberar, tipo: (r.data as Blob).type || "" });
      })
      .catch((e) => vivo && setError(e?.response?.status === 410 ? "borrado" : "fallo"));
    return () => {
      vivo = false;
      if (liberar) URL.revokeObjectURL(liberar);
    };
  }, [mediaId, perdido]);

  if (error === "borrado")
    return (
      <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
        (WhatsApp borró este archivo antes de que se guardara)
      </Typography>
    );
  if (error)
    return (
      <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
        (No se pudo abrir el archivo; recarga para intentar de nuevo)
      </Typography>
    );
  if (!archivo) return <CircularProgress size={18} />;

  const mime = archivo.tipo;
  if (tipo === "audio" || mime.startsWith("audio/"))
    return <Box component="audio" controls src={archivo.url} sx={{ display: "block", maxWidth: 260, mb: 0.5 }} />;
  if (tipo === "video" || mime.startsWith("video/"))
    return <Box component="video" controls src={archivo.url} sx={{ display: "block", maxWidth: 260, maxHeight: 260, mb: 0.5 }} />;
  if ((tipo === "image" || tipo === "sticker") && mime.startsWith("image/") && !mime.includes("heic") && !mime.includes("heif"))
    return (
      <a href={archivo.url} target="_blank" rel="noreferrer">
        <Box component="img" src={archivo.url} alt="Foto" sx={{ maxWidth: 240, maxHeight: 240, borderRadius: 1, display: "block", mb: 0.5 }} />
      </a>
    );
  return (
    <Button
      size="small"
      variant="outlined"
      startIcon={<AttachFileIcon fontSize="small" />}
      href={archivo.url}
      target="_blank"
      rel="noreferrer"
      download={nombre || undefined}
      sx={{ mb: 0.5, textTransform: "none" }}
    >
      {nombre || "Abrir archivo"}
    </Button>
  );
};

const ChatsWhatsappPage: React.FC = () => {
  const esCelular = useMediaQuery("(max-width:900px)");
  const [pestana, setPestana] = useState<"chats" | "config" | "catalogo">("chats");
  const [filtro, setFiltro] = useState("asesor");
  const [buscar, setBuscar] = useState("");
  const [lista, setLista] = useState<ConvApi[]>([]);
  const [cargandoLista, setCargandoLista] = useState(true);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  // ?chat=ID abre ese chat directo (lo usa "Ver chat" del buzón de planes)
  const [abierto, setAbierto] = useState<number | null>(() => {
    const c = Number(params.get("chat"));
    return Number.isFinite(c) && c > 0 ? c : null;
  });
  // Buzón de planes: qué chats ya tienen un plan asignado (si el servidor aún no lo tiene, se queda vacío)
  const [enBuzon, setEnBuzon] = useState<Record<number, PlanEnBuzon>>({});
  const [asignando, setAsignando] = useState(false);
  const [detalle, setDetalle] = useState<DetalleApi | null>(null);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  // Foto o PDF listo para mandar (vista solo en fotos)
  const [foto, setFoto] = useState<{ archivo: File; vista: string | null; pdf: boolean } | null>(null);
  const fotoRef = useRef<HTMLInputElement | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "success" | "error"; texto: string } | null>(null);
  const [config, setConfig] = useState<ConfigApi | null>(null);
  const [borrador, setBorrador] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState<string | null>(null);
  const [filtroSeg, setFiltroSeg] = useState("todos");
  const [seguimientos, setSeguimientos] = useState(SEGUIMIENTOS_BASE);
  const [nombresUsados, setNombresUsados] = useState<string[]>([]);
  const [seg, setSeg] = useState({ asignado_a: "", seguimiento: "", nota: "" });
  const [guardandoSeg, setGuardandoSeg] = useState(false);
  const [archivando, setArchivando] = useState(false);
  // En celular, Seguimiento y Ficha van plegados para que la conversación se vea completa
  const [panelMovil, setPanelMovil] = useState<"seg" | "ficha" | null>(null);
  const finRef = useRef<HTMLDivElement | null>(null);
  const pendientesAntes = useRef<number | null>(null);

  // ── Lista ──
  const cargarLista = useCallback(async () => {
    try {
      const verArchivados = filtro === FILTRO_ARCHIVADOS;
      const params: Record<string, string> = { filtro: verArchivados ? "todos" : filtro };
      if (buscar.trim()) params.q = buscar.trim();
      if (filtroSeg !== "todos") params.seguimiento = filtroSeg;
      const r = await axios.get<ConvApi[]>(`${API}/conversaciones`, { headers: authH(), params });
      // "Archivados" muestra solo archivados; los demás filtros (incluido Todos) los ocultan
      setLista(r.data.filter((c) => !!c.archivado === verArchivados));
    } catch (e) {
      setAviso({ tipo: "error", texto: mensajeError(e, "No se pudieron cargar los chats") });
    } finally {
      setCargandoLista(false);
    }
  }, [filtro, buscar, filtroSeg]);

  const cargarBuzon = useCallback(async () => {
    try {
      const r = await axios.get<PlanEnBuzon[]>(`${API_BUZON}/por-chat`, { headers: authH() });
      setEnBuzon(Object.fromEntries(r.data.map((p) => [p.conversacion_id, p])));
    } catch {
      /* el buzón no es crítico para los chats */
    }
  }, []);

  // Sonido + título cuando llega un cliente nuevo para el asesor
  const revisarPendientes = useCallback(async () => {
    try {
      const r = await axios.get<{ pendientes: number }>(`${API}/resumen`, { headers: authH() });
      const n = r.data.pendientes;
      document.title = n > 0 ? `(${n}) Chats WhatsApp · ATO` : "Chats WhatsApp · ATO";
      if (pendientesAntes.current !== null && n > pendientesAntes.current) {
        try {
          const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.frequency.value = 880;
          g.gain.value = 0.15;
          o.connect(g);
          g.connect(ctx.destination);
          o.start();
          o.stop(ctx.currentTime + 0.35);
        } catch {
          /* sin sonido */
        }
      }
      pendientesAntes.current = n;
    } catch {
      /* el contador no es crítico */
    }
  }, []);

  // ── Detalle ──
  const cargarDetalle = useCallback(async (id: number) => {
    try {
      const r = await axios.get<DetalleApi>(`${API}/conversaciones/${id}`, { headers: authH() });
      setDetalle((antes) => {
        if (
          antes &&
          antes.id === r.data.id &&
          antes.mensajes.length === r.data.mensajes.length &&
          antes.estado === r.data.estado &&
          antes.seguimiento_at === r.data.seguimiento_at
        )
          return antes;
        return r.data;
      });
    } catch (e) {
      setAviso({ tipo: "error", texto: mensajeError(e, "No se pudo abrir el chat") });
    }
  }, []);

  // ── Configuración ──
  const cargarConfig = useCallback(async () => {
    try {
      const r = await axios.get<ConfigApi>(`${API}/config`, { headers: authH() });
      setConfig(r.data);
      setBorrador(Object.fromEntries(Object.entries(r.data).map(([k, v]) => [k, v.valor])));
    } catch (e) {
      setAviso({ tipo: "error", texto: mensajeError(e, "No se pudo cargar la configuración") });
    }
  }, []);

  useEffect(() => {
    if (pestana !== "chats") return;
    setCargandoLista(true);
    cargarLista();
    revisarPendientes();
    cargarBuzon();
    const id = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      cargarLista();
      revisarPendientes();
      cargarBuzon();
    }, INTERVALO_LISTA_MS);
    return () => window.clearInterval(id);
  }, [pestana, cargarLista, revisarPendientes, cargarBuzon]);

  useEffect(() => {
    if (abierto === null) {
      setDetalle(null);
      if (params.get("chat")) setParams({}, { replace: true });
      return;
    }
    cargarDetalle(abierto);
    const id = window.setInterval(() => {
      if (document.visibilityState !== "hidden") cargarDetalle(abierto);
    }, INTERVALO_CHAT_MS);
    return () => window.clearInterval(id);
  }, [abierto, cargarDetalle]); // eslint-disable-line react-hooks/exhaustive-deps

  const cargarSeguimientos = useCallback(async () => {
    try {
      const r = await axios.get<{ estados: typeof SEGUIMIENTOS_BASE; nombres: string[] }>(`${API}/seguimientos`, { headers: authH() });
      if (r.data.estados?.length) setSeguimientos(r.data.estados);
      setNombresUsados(r.data.nombres || []);
    } catch {
      /* se usa la lista base */
    }
  }, []);

  useEffect(() => {
    cargarSeguimientos();
  }, [cargarSeguimientos]);

  // Al abrir otro chat (o si alguien más lo cambió) se llena el formulario con lo guardado
  useEffect(() => {
    setSeg({
      asignado_a: detalle?.asignado_a || "",
      seguimiento: detalle?.seguimiento || "",
      nota: detalle?.seguimiento_nota || "",
    });
  }, [detalle?.id, detalle?.seguimiento_at]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setPanelMovil(null);
  }, [abierto]);

  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [detalle?.mensajes.length, detalle?.id]);

  useEffect(() => {
    if (pestana === "config" && !config) cargarConfig();
  }, [pestana, config, cargarConfig]);

  useEffect(() => () => {
    document.title = "ATO";
  }, []);

  const quitarFoto = useCallback(() => {
    setFoto((f) => {
      if (f?.vista) URL.revokeObjectURL(f.vista);
      return null;
    });
    if (fotoRef.current) fotoRef.current.value = "";
  }, []);

  // Al cambiar de chat se quita la foto que estaba lista
  useEffect(() => {
    quitarFoto();
  }, [abierto, quitarFoto]);

  const elegirFoto = (archivo: File | null | undefined) => {
    if (!archivo) return;
    if (esPdf(archivo)) {
      if (archivo.size > PDF_MAX_MB * 1024 * 1024) {
        setAviso({ tipo: "error", texto: `El PDF pesa más de ${PDF_MAX_MB} MB` });
        return;
      }
      setFoto((f) => {
        if (f?.vista) URL.revokeObjectURL(f.vista);
        return { archivo, vista: null, pdf: true };
      });
      return;
    }
    if (!TIPOS_FOTO.includes(archivo.type)) {
      setAviso({ tipo: "error", texto: "Solo se pueden mandar fotos (JPG, PNG o WEBP) o PDF" });
      return;
    }
    if (archivo.size > FOTO_MAX_MB * 1024 * 1024) {
      setAviso({ tipo: "error", texto: `La foto pesa más de ${FOTO_MAX_MB} MB` });
      return;
    }
    setFoto((f) => {
      if (f?.vista) URL.revokeObjectURL(f.vista);
      return { archivo, vista: URL.createObjectURL(archivo), pdf: false };
    });
  };

  const enviar = async () => {
    if (!detalle) return;
    if (foto) {
      if (texto.trim().length > PIE_MAXIMO) {
        setAviso({ tipo: "error", texto: `El texto es muy largo (máximo ${PIE_MAXIMO} caracteres)` });
        return;
      }
      setEnviando(true);
      try {
        const datos = new FormData();
        datos.append(foto.pdf ? "archivo" : "foto", foto.archivo);
        datos.append("texto", texto.trim());
        await axios.post(`${API}/conversaciones/${detalle.id}/${foto.pdf ? "documento" : "imagen"}`, datos, { headers: authH() });
        setTexto("");
        quitarFoto();
        await cargarDetalle(detalle.id);
        cargarLista();
      } catch (e) {
        setAviso({ tipo: "error", texto: mensajeError(e, foto.pdf ? "No se pudo enviar el PDF" : "No se pudo enviar la foto") });
        cargarDetalle(detalle.id);
      } finally {
        setEnviando(false);
      }
      return;
    }
    if (!texto.trim()) return;
    setEnviando(true);
    try {
      await axios.post(`${API}/conversaciones/${detalle.id}/responder`, { texto }, { headers: authH() });
      setTexto("");
      await cargarDetalle(detalle.id);
      cargarLista();
    } catch (e) {
      setAviso({ tipo: "error", texto: mensajeError(e, "No se pudo enviar") });
      cargarDetalle(detalle.id);
    } finally {
      setEnviando(false);
    }
  };

  const cambiarEstado = async (estado: ConvApi["estado"]) => {
    if (!detalle) return;
    try {
      await axios.post(`${API}/conversaciones/${detalle.id}/estado`, { estado }, { headers: authH() });
      const textos = {
        bot: "El bot vuelve a contestar este chat",
        asesor: "Tomaste el chat: el bot ya no contesta",
        cerrado: "Chat cerrado: el bot ya no contesta. Si el cliente escribe, te toca a ti",
      };
      setAviso({ tipo: "success", texto: textos[estado] });
      await cargarDetalle(detalle.id);
      cargarLista();
    } catch (e) {
      setAviso({ tipo: "error", texto: mensajeError(e, "No se pudo cambiar el estado") });
    }
  };

  // El detalle no trae "archivado": se toma de la lista (el chat abierto siempre viene de ella)
  const abiertoArchivado = !!lista.find((c) => c.id === detalle?.id)?.archivado;

  const archivar = async (archivarlo: boolean) => {
    if (!detalle) return;
    setArchivando(true);
    try {
      await axios.post(`${API}/conversaciones/${detalle.id}/${archivarlo ? "archivar" : "desarchivar"}`, {}, { headers: authH() });
      if (archivarlo) {
        // Se quita de la lista y se cierra el chat abierto
        setLista((l) => l.filter((c) => c.id !== detalle.id));
        setAbierto(null);
        setAviso({ tipo: "success", texto: "Chat archivado. Si el cliente vuelve a escribir, sale del archivo solo." });
      } else {
        setAviso({ tipo: "success", texto: "Chat desarchivado" });
      }
      cargarLista();
    } catch (e) {
      setAviso({ tipo: "error", texto: mensajeError(e, archivarlo ? "No se pudo archivar" : "No se pudo desarchivar") });
    } finally {
      setArchivando(false);
    }
  };

  const guardarSeguimiento = async () => {
    if (!detalle) return;
    setGuardandoSeg(true);
    try {
      await axios.put(
        `${API}/conversaciones/${detalle.id}/seguimiento`,
        { asignado_a: seg.asignado_a, seguimiento: seg.seguimiento, nota: seg.nota },
        { headers: authH() },
      );
      setAviso({ tipo: "success", texto: "Seguimiento guardado" });
      await cargarDetalle(detalle.id);
      cargarLista();
      cargarSeguimientos();
    } catch (e) {
      setAviso({ tipo: "error", texto: mensajeError(e, "No se pudo guardar el seguimiento") });
    } finally {
      setGuardandoSeg(false);
    }
  };

  const etiquetaSeg = (v: string | null) => seguimientos.find((s) => s.valor === v)?.etiqueta || v || "";
  const chipSeguimiento = (v: string | null) =>
    v ? (
      <Chip
        size="small"
        label={etiquetaSeg(v)}
        sx={{ bgcolor: COLOR_SEGUIMIENTO[v]?.bg, color: COLOR_SEGUIMIENTO[v]?.fg, fontWeight: 700 }}
      />
    ) : null;

  const segCambiado =
    !!detalle &&
    (seg.asignado_a.trim() !== (detalle.asignado_a || "") ||
      seg.seguimiento !== (detalle.seguimiento || "") ||
      seg.nota.trim() !== (detalle.seguimiento_nota || ""));

  const guardarConfig = async (clave: string, valor: string) => {
    setGuardando(clave);
    try {
      await axios.put(`${API}/config`, { clave, valor }, { headers: authH() });
      setAviso({ tipo: "success", texto: "Guardado. El bot lo usa desde el siguiente mensaje." });
      await cargarConfig();
    } catch (e) {
      setAviso({ tipo: "error", texto: mensajeError(e, "No se pudo guardar") });
    } finally {
      setGuardando(null);
    }
  };

  // ── Vistas ──
  const vistaLista = (
    <Paper variant="outlined" sx={{ height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <Box sx={{ p: 1, display: "flex", gap: 0.5, flexWrap: "wrap" }}>
        {FILTROS.map((f) => (
          <Chip
            key={f.valor}
            label={f.etiqueta}
            size="small"
            onClick={() => setFiltro(f.valor)}
            color={filtro === f.valor ? "primary" : "default"}
            sx={{ fontWeight: 700 }}
          />
        ))}
      </Box>
      <Box sx={{ px: 1, pb: 1, display: "flex", gap: 1 }}>
        <TextField size="small" fullWidth placeholder="Buscar nombre, teléfono o quién atiende" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        <Tooltip title="Actualizar">
          <IconButton onClick={() => cargarLista()}><RefreshIcon /></IconButton>
        </Tooltip>
      </Box>
      <Box sx={{ px: 1, pb: 1 }}>
        <TextField select size="small" fullWidth label="Seguimiento" value={filtroSeg} onChange={(e) => setFiltroSeg(e.target.value)}>
          <MenuItem value="todos">Todos</MenuItem>
          {seguimientos.map((s) => (
            <MenuItem key={s.valor} value={s.valor}>{s.etiqueta}</MenuItem>
          ))}
          <MenuItem value="sin">Sin seguimiento</MenuItem>
        </TextField>
      </Box>
      <Divider />
      <Box sx={{ flex: 1, overflowY: "auto" }}>
        {cargandoLista && <Box sx={{ p: 3, textAlign: "center" }}><CircularProgress size={24} /></Box>}
        {!cargandoLista && lista.length === 0 && (
          <Typography sx={{ p: 3, textAlign: "center" }} color="text.secondary">No hay chats en esta vista</Typography>
        )}
        {lista.map((c) => (
          <Box
            key={c.id}
            onClick={() => setAbierto(c.id)}
            sx={{
              p: 1.25,
              cursor: "pointer",
              borderBottom: "1px solid #eee",
              bgcolor: abierto === c.id ? "#F0F4F8" : c.estado === "asesor" && c.no_leidos > 0 ? "#FFF8E1" : "transparent",
              "&:hover": { bgcolor: "#F5F5F5" },
            }}
          >
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
              <Typography fontWeight={700} noWrap>{c.nombre || telefono(c.wa_id)}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>{momento(c.ultimo_at)}</Typography>
            </Box>
            <Typography variant="caption" color="text.secondary">{telefono(c.wa_id)} · Paso {c.paso}</Typography>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1, mt: 0.5 }}>
              <Typography variant="body2" color="text.secondary" noWrap sx={{ flex: 1 }}>
                {c.ultimo_autor === "bot" ? "🤖 " : c.ultimo_autor === "asesor" ? "Tú: " : ""}
                {c.ultimo_texto}
              </Typography>
              {c.no_leidos > 0 && <Badge badgeContent={c.no_leidos} color="success" sx={{ mr: 1 }} />}
            </Box>
            <Box sx={{ display: "flex", gap: 0.5, mt: 0.5, flexWrap: "wrap" }}>
              {c.archivado && <Chip size="small" label="Archivado" sx={{ bgcolor: "#E0E0E0", color: "#616161", fontWeight: 700 }} />}
              {chipEstado(c)}
              {c.bot_tras_persona && (
                <Tooltip title="El bot contestó en este chat después de que una persona ya había escrito">
                  <Chip size="small" label="⚠️ Bot tras persona" sx={{ bgcolor: "#FFEBEE", color: "#B71C1C", fontWeight: 700 }} />
                </Tooltip>
              )}
              {c.datos_completos && <Chip size="small" label="✅ Datos completos" sx={{ bgcolor: "#E8F5E9" }} />}
              {c.estado === "asesor" && c.motivo && c.motivo !== "datos_completos" && (
                <Chip size="small" label={MOTIVOS[c.motivo] || c.motivo} variant="outlined" />
              )}
              {chipSeguimiento(c.seguimiento)}
              {c.asignado_a && <Chip size="small" icon={<PersonIcon />} label={c.asignado_a} variant="outlined" />}
              {enBuzon[c.id] && (
                <Chip size="small" icon={<MoveToInboxIcon />} label={`Plan: ${enBuzon[c.id].asignado_a.split(" ")[0]}`} sx={{ bgcolor: "#FFF3E0", fontWeight: 700 }} />
              )}
            </Box>
            {c.seguimiento_nota && (
              <Typography variant="caption" color="text.secondary" noWrap component="div" sx={{ mt: 0.25, fontStyle: "italic" }}>
                📝 {c.seguimiento_nota}
              </Typography>
            )}
          </Box>
        ))}
      </Box>
    </Paper>
  );

  const datosCliente = detalle
    ? Object.entries(detalle.datos).filter(([k, v]) => k !== "motivo_asesor" && v !== null && v !== "")
    : [];

  const panelSeguimiento = detalle ? (
    <Box sx={{ px: 1.5, py: 1, borderBottom: "1px solid #eee", bgcolor: "#FFFDF5" }}>
      <Typography variant="caption" fontWeight={700} color="text.secondary">SEGUIMIENTO</Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "180px 200px 1fr auto" }, gap: 1, mt: 0.5, alignItems: "start" }}>
        <Autocomplete
          freeSolo
          size="small"
          options={nombresUsados}
          inputValue={seg.asignado_a}
          onInputChange={(_, v) => setSeg((s) => ({ ...s, asignado_a: v }))}
          renderInput={(p) => <TextField {...p} label="Quién lo atiende" inputProps={{ ...p.inputProps, maxLength: 40 }} />}
        />
        <TextField select size="small" label="Estado" value={seg.seguimiento} onChange={(e) => setSeg((s) => ({ ...s, seguimiento: e.target.value }))}>
          <MenuItem value=""><em>Sin estado</em></MenuItem>
          {seguimientos.map((s) => (
            <MenuItem key={s.valor} value={s.valor}>{s.etiqueta}</MenuItem>
          ))}
        </TextField>
        <TextField
          size="small"
          label="Nota (por qué)"
          placeholder="Ej. no pasó buró, espera su cotización…"
          value={seg.nota}
          onChange={(e) => setSeg((s) => ({ ...s, nota: e.target.value }))}
          inputProps={{ maxLength: 500 }}
          multiline
          maxRows={3}
        />
        <Button variant="contained" size="small" sx={{ height: 40 }} disabled={!segCambiado || guardandoSeg} onClick={guardarSeguimiento}>
          {guardandoSeg ? "Guardando…" : "Guardar"}
        </Button>
      </Box>
      {detalle.seguimiento_at && (
        <Typography variant="caption" color="text.secondary">
          Último cambio: {momento(detalle.seguimiento_at)}{detalle.seguimiento_por ? ` por ${detalle.seguimiento_por}` : ""}
        </Typography>
      )}
    </Box>
  ) : null;

  const panelFicha = (
    <Box sx={{ px: 1.5, py: 1, bgcolor: "#FAFAFA", borderBottom: "1px solid #eee" }}>
      <Typography variant="caption" fontWeight={700} color="text.secondary">FICHA DEL CLIENTE</Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, columnGap: 2 }}>
        {datosCliente.map(([k, v]) => (
          <Typography key={k} variant="body2"><b>{ETIQUETAS_DATOS[k] || k}:</b> {String(v)}</Typography>
        ))}
      </Box>
    </Box>
  );

  const vistaChat = detalle ? (
    <Paper variant="outlined" sx={{ height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <Box sx={{ p: 1.25, bgcolor: VERDE, color: "#fff", display: "flex", alignItems: "center", gap: 1 }}>
        {esCelular && (
          <IconButton size="small" sx={{ color: "#fff" }} onClick={() => setAbierto(null)}><ArrowBackIcon /></IconButton>
        )}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography fontWeight={700} noWrap>{detalle.nombre || telefono(detalle.wa_id)}</Typography>
          <Typography variant="caption">{telefono(detalle.wa_id)} · Paso {detalle.paso}{detalle.asignado_a ? ` · Atiende ${detalle.asignado_a}` : detalle.atendido_por ? ` · Contestó ${detalle.atendido_por}` : ""}</Typography>
        </Box>
        {chipSeguimiento(detalle.seguimiento)}
        {chipEstado(detalle)}
      </Box>

      <Box sx={{ p: 1, display: "flex", gap: 1, flexWrap: esCelular ? "nowrap" : "wrap", overflowX: "auto", borderBottom: "1px solid #eee", "& .MuiButton-root": { flexShrink: 0 } }}>
        {detalle.estado !== "asesor" && (
          <Button size="small" variant="contained" startIcon={<SupportAgentIcon />} onClick={() => cambiarEstado("asesor")}>Tomar chat</Button>
        )}
        {detalle.estado !== "bot" && (
          <Button size="small" variant="outlined" startIcon={<SmartToyIcon />} onClick={() => cambiarEstado("bot")}>Regresar al bot</Button>
        )}
        {detalle.estado !== "cerrado" && (
          <Button size="small" variant="outlined" color="inherit" startIcon={<DoneAllIcon />} onClick={() => cambiarEstado("cerrado")}>Cerrar</Button>
        )}
        {enBuzon[detalle.id] ? (
          <Button
            size="small"
            variant="contained"
            color="warning"
            startIcon={<MoveToInboxIcon />}
            onClick={() => navigate(`/buzon-planes?plan=${enBuzon[detalle.id].plan_id}`)}
          >
            Plan con {enBuzon[detalle.id].asignado_a.split(" ")[0]}{enBuzon[detalle.id].no_leidos > 0 ? ` (${enBuzon[detalle.id].no_leidos})` : ""}
          </Button>
        ) : (
          <Button size="small" variant="contained" color="warning" startIcon={<MoveToInboxIcon />} onClick={() => setAsignando(true)}>
            Asignar plan
          </Button>
        )}
        {abiertoArchivado ? (
          <Button size="small" variant="outlined" color="inherit" startIcon={<UnarchiveIcon />} disabled={archivando} onClick={() => archivar(false)}>Desarchivar</Button>
        ) : (
          <Button size="small" variant="outlined" color="inherit" startIcon={<ArchiveIcon />} disabled={archivando} onClick={() => archivar(true)}>Archivar</Button>
        )}
      </Box>

      {esCelular ? (
        <>
          <Box sx={{ px: 1, py: 0.75, display: "flex", gap: 1, borderBottom: "1px solid #eee", bgcolor: "#FAFAFA" }}>
            <Button
              size="small"
              variant={panelMovil === "seg" ? "contained" : "outlined"}
              color="warning"
              startIcon={<AssignmentIndIcon />}
              endIcon={panelMovil === "seg" ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              onClick={() => setPanelMovil((p) => (p === "seg" ? null : "seg"))}
              sx={{ flex: 1, minWidth: 0, whiteSpace: "nowrap" }}
            >
              Seguimiento{segCambiado ? " •" : ""}
            </Button>
            {datosCliente.length > 0 && (
              <Button
                size="small"
                variant={panelMovil === "ficha" ? "contained" : "outlined"}
                color="inherit"
                startIcon={<ContactPageIcon />}
                endIcon={panelMovil === "ficha" ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                onClick={() => setPanelMovil((p) => (p === "ficha" ? null : "ficha"))}
                sx={{ flex: 1, minWidth: 0, whiteSpace: "nowrap" }}
              >
                Ficha ({datosCliente.length})
              </Button>
            )}
          </Box>
          <Collapse in={panelMovil === "seg"} unmountOnExit={false}>
            <Box sx={{ maxHeight: "45vh", overflowY: "auto" }}>{panelSeguimiento}</Box>
          </Collapse>
          {datosCliente.length > 0 && (
            <Collapse in={panelMovil === "ficha"}>
              <Box sx={{ maxHeight: "45vh", overflowY: "auto" }}>{panelFicha}</Box>
            </Collapse>
          )}
        </>
      ) : (
        <>
          {panelSeguimiento}
          {datosCliente.length > 0 && panelFicha}
        </>
      )}

      <Box sx={{ flex: 1, overflowY: "auto", p: 1.5, bgcolor: "#ECE5DD" }}>
        {detalle.mensajes.map((m) => {
          const mio = m.direccion === "saliente";
          const fallo = mio && (m.estado_envio || "").startsWith("error");
          return (
            <Box key={m.id} sx={{ display: "flex", justifyContent: mio ? "flex-end" : "flex-start", mb: 1 }}>
              <Box
                sx={{
                  maxWidth: "80%",
                  bgcolor: fallo ? "#FFEBEE" : mio ? (m.autor === "bot" ? "#E3F2FD" : VERDE_CLARO) : "#fff",
                  borderRadius: 2,
                  px: 1.25,
                  py: 0.75,
                  boxShadow: "0 1px 1px rgba(0,0,0,0.1)",
                }}
              >
                {mio && (
                  <Typography variant="caption" fontWeight={700} sx={{ color: m.autor === "bot" ? AZUL : VERDE }}>
                    {m.autor === "bot" ? "🤖 Bot" : "Asesor"}
                  </Typography>
                )}
                {m.media_id && TIPOS_CON_ARCHIVO.includes(m.tipo) && (
                  <ArchivoWhatsapp mediaId={m.media_id} tipo={m.tipo} perdido={m.archivo_perdido} nombre={m.archivo_nombre} />
                )}
                {!(mio && m.media_id && (m.texto === TEXTO_SOLO_FOTO || (m.tipo === "document" && m.texto === `📄 ${m.archivo_nombre}`))) && (
                  <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{m.texto}</Typography>
                )}
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", textAlign: "right" }}>
                  {momento(m.fecha)}
                  {mio && !fallo && m.estado_envio === "read" ? " ✓✓" : mio && !fallo ? " ✓" : ""}
                </Typography>
                {fallo && (
                  <Typography variant="caption" color="error" sx={{ display: "block" }}>No se envió: {m.estado_envio}</Typography>
                )}
              </Box>
            </Box>
          );
        })}
        <div ref={finRef} />
      </Box>

      {foto && detalle.ventana_abierta && (
        <Box sx={{ px: 1, pt: 1, display: "flex", alignItems: "center", gap: 1, borderTop: "1px solid #eee", bgcolor: "#FAFAFA" }}>
          {foto.vista ? (
            <Box component="img" src={foto.vista} alt="Foto por mandar" sx={{ width: 64, height: 64, objectFit: "cover", borderRadius: 1, border: "1px solid #ddd" }} />
          ) : (
            <Box sx={{ width: 64, height: 64, borderRadius: 1, border: "1px solid #ddd", bgcolor: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <PictureAsPdfIcon sx={{ fontSize: 36, color: "#D32F2F" }} />
            </Box>
          )}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" noWrap>{foto.archivo.name || (foto.pdf ? "Documento.pdf" : "Foto")}</Typography>
            <Typography variant="caption" color="text.secondary">
              {foto.pdf
                ? `PDF de ${(foto.archivo.size / (1024 * 1024)).toFixed(1)} MB listo para mandar. Si escribes algo, va junto con el documento.`
                : "Lista para mandar. Si escribes algo, va abajo de la foto."}
            </Typography>
          </Box>
          <Tooltip title={foto.pdf ? "Quitar PDF" : "Quitar foto"}>
            <span>
              <IconButton size="small" onClick={quitarFoto} disabled={enviando}>
                <CloseIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      )}

      <Box sx={{ p: 1, display: "flex", gap: 1, alignItems: "flex-end", borderTop: foto ? "none" : "1px solid #eee" }}>
        {detalle.ventana_abierta ? (
          <>
            <input
              ref={fotoRef}
              type="file"
              accept={[...TIPOS_FOTO, "application/pdf", ".pdf"].join(",")}
              hidden
              onChange={(e) => elegirFoto(e.target.files?.[0])}
            />
            <Tooltip title="Adjuntar foto o PDF">
              <span>
                <IconButton onClick={() => fotoRef.current?.click()} disabled={enviando}>
                  <AttachFileIcon />
                </IconButton>
              </span>
            </Tooltip>
            <TextField
              fullWidth
              multiline
              maxRows={5}
              size="small"
              placeholder={foto ? (foto.pdf ? "Texto para el PDF (opcional)…" : "Texto para la foto (opcional)…") : "Escribe tu mensaje al cliente…"}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onPaste={(e) => {
                const item = Array.from(e.clipboardData?.items || []).find(
                  (i) => i.kind === "file" && (i.type.startsWith("image/") || i.type === "application/pdf"),
                );
                if (item) {
                  e.preventDefault();
                  elegirFoto(item.getAsFile());
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  enviar();
                }
              }}
            />
            <IconButton color="primary" disabled={enviando || (!foto && !texto.trim())} onClick={enviar}>
              {enviando ? <CircularProgress size={22} /> : <SendIcon />}
            </IconButton>
          </>
        ) : (
          <Alert severity="info" sx={{ flex: 1 }}>
            Pasaron más de 24 horas desde el último mensaje del cliente. WhatsApp no deja escribirle hasta que él vuelva a escribir.
          </Alert>
        )}
      </Box>
    </Paper>
  ) : (
    <Paper variant="outlined" sx={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Box sx={{ textAlign: "center", color: "text.secondary" }}>
        <WhatsAppIcon sx={{ fontSize: 48, color: VERDE }} />
        <Typography>Elige un chat para verlo</Typography>
      </Box>
    </Paper>
  );

  const campoConfig = (clave: string, titulo: string, ayuda: string, filas: number) => (
    <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
      <Typography fontWeight={700}>{titulo}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{ayuda}</Typography>
      <TextField
        fullWidth
        multiline
        minRows={filas}
        maxRows={20}
        value={borrador[clave] ?? ""}
        onChange={(e) => setBorrador((b) => ({ ...b, [clave]: e.target.value }))}
      />
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mt: 1 }}>
        <Typography variant="caption" color="text.secondary">
          {config?.[clave]?.actualizado ? `Último cambio: ${momento(config[clave].actualizado)}` : ""}
        </Typography>
        <Button
          variant="contained"
          disabled={guardando === clave || (borrador[clave] ?? "") === (config?.[clave]?.valor ?? "")}
          onClick={() => guardarConfig(clave, borrador[clave] ?? "")}
        >
          {guardando === clave ? "Guardando…" : "Guardar"}
        </Button>
      </Box>
    </Paper>
  );

  const vistaConfig = !config ? (
    <Box sx={{ p: 4, textAlign: "center" }}><CircularProgress /></Box>
  ) : (
    <Box sx={{ maxWidth: 900 }}>
      <Paper variant="outlined" sx={{ p: 2, mb: 2, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
        <Box>
          <Typography fontWeight={700}>Bot prendido</Typography>
          <Typography variant="body2" color="text.secondary">
            Apagado: los mensajes se guardan aquí, pero nadie les contesta automático.
          </Typography>
        </Box>
        <Switch
          checked={(config.bot_activo?.valor || "").toLowerCase() === "true"}
          disabled={guardando === "bot_activo"}
          onChange={(e) => guardarConfig("bot_activo", e.target.checked ? "true" : "false")}
        />
      </Paper>
      {campoConfig("ofertas", "Promoción vigente", "Es lo primero que ofrece el bot (equipo, regalo, condiciones). Otros equipos solo los ofrece si el cliente los pide.", 3)}
      {campoConfig("preguntas_frecuentes", "Preguntas frecuentes", "Respuestas que el bot debe dar igual siempre. Una por bloque: PREGUNTA: respuesta.", 8)}
      {campoConfig("reglas_extra", "Reglas extra", "Cosas que el bot debe o no debe decir. Una por renglón, empezando con guion.", 6)}
    </Box>
  );

  return (
    <Container maxWidth="xl" sx={{ py: 2 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
        <WhatsAppIcon sx={{ color: VERDE }} />
        <Typography variant="h6" fontWeight={800}>CHATS WHATSAPP · 449 102 7916</Typography>
      </Box>
      <Tabs value={pestana} onChange={(_, v) => setPestana(v)} sx={{ mb: 1 }}>
        <Tab value="chats" label="Chats" />
        <Tab value="config" label="Configuración del bot" />
        <Tab value="catalogo" label="Catálogo" />
      </Tabs>

      {pestana === "catalogo" ? (
        <CatalogoWhatsapp />
      ) : pestana === "config" ? (
        vistaConfig
      ) : esCelular ? (
        abierto === null ? (
          <Box sx={{ height: "calc(100vh - 190px)" }}>{vistaLista}</Box>
        ) : (
          // Chat abierto en celular: ocupa toda la pantalla, como en WhatsApp
          <Box
            sx={{
              position: "fixed",
              inset: 0,
              zIndex: (t) => t.zIndex.drawer,
              bgcolor: "#fff",
              height: "100vh",
              "@supports (height: 100dvh)": { height: "100dvh" },
              "& > .MuiPaper-root": { borderRadius: 0, border: 0 },
            }}
          >
            {vistaChat}
          </Box>
        )
      ) : (
        <Box sx={{ display: "grid", gridTemplateColumns: "360px 1fr", gap: 1.5, height: "calc(100vh - 190px)" }}>
          {vistaLista}
          {vistaChat}
        </Box>
      )}

      <AsignarPlanDialog
        abierto={asignando}
        conversacionId={detalle?.id ?? null}
        cliente={detalle ? detalle.nombre || telefono(detalle.wa_id) : ""}
        onCerrar={() => setAsignando(false)}
        onListo={(r) => {
          setAsignando(false);
          const fotos = r.copiadas ? ` con ${r.copiadas} foto(s)` : "";
          const faltan = r.no_disponibles ? `. ${r.no_disponibles} foto(s) ya no estaban en WhatsApp` : "";
          setAviso({ tipo: "success", texto: `Plan enviado a ${r.asignado_a}${fotos}${faltan}` });
          cargarBuzon();
        }}
      />

      <Snackbar open={!!aviso} autoHideDuration={4000} onClose={() => setAviso(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {aviso ? <Alert severity={aviso.tipo} onClose={() => setAviso(null)}>{aviso.texto}</Alert> : undefined}
      </Snackbar>
    </Container>
  );
};

export default ChatsWhatsappPage;
