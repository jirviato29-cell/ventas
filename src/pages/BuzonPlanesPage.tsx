import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert, Badge, Box, Button, Chip, CircularProgress, Collapse, Container, Dialog, Divider,
  IconButton, MenuItem, Paper, Snackbar, TextField, Tooltip, Typography, useMediaQuery,
} from "@mui/material";
import SendIcon from "@mui/icons-material/Send";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import CloseIcon from "@mui/icons-material/Close";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import RefreshIcon from "@mui/icons-material/Refresh";
import MoveToInboxIcon from "@mui/icons-material/MoveToInbox";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import ReplayIcon from "@mui/icons-material/Replay";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import PhotoLibraryIcon from "@mui/icons-material/PhotoLibrary";
import ContactPageIcon from "@mui/icons-material/ContactPage";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import axios from "axios";
import { useNavigate, useSearchParams } from "react-router-dom";
import { authH } from "../components/MisDatosPerfil";
import { mensajeError } from "../components/MisSolicitudesVacaciones";
import AsignarPlanDialog, { API_BUZON, PersonaBuzon } from "../components/AsignarPlanDialog";
import { refrescarBuzon } from "../components/useBuzonPlanes";
import { obtenerRolDesdeToken } from "../components/Token";

// BUZÓN DE PLANES: administración manda aquí el plan de un chat de WhatsApp (ficha + fotos
// de la INE) a alguien del equipo, y los dos platican de ese plan con texto e imágenes.
// Admin ve todos los planes; los demás, solo los suyos.

const NARANJA = "#FF6600";
const INTERVALO_LISTA_MS = 20_000;
const INTERVALO_PLAN_MS = 10_000;
const ARCHIVO_MAX_MB = 20;
const TIPOS_ARCHIVO = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

interface PlanLista {
  id: number;
  conversacion_id: number | null;
  wa_id: string;
  cliente: string | null;
  plan: string | null;
  equipo: string | null;
  estado: "abierto" | "cerrado";
  asignado_a: string;
  no_leidos: number;
  fotos: number;
  ultimo_texto: string;
  ultimo_de_admin: boolean | null;
  ultimo_at: string | null;
  creado_at: string | null;
}
interface MensajePlan {
  id: number;
  de_admin: boolean;
  sistema: boolean;
  texto: string;
  autor: string | null;
  archivo_url: string | null;
  archivo_tipo: string | null;
  archivo_nombre: string | null;
  fecha: string | null;
}
interface DetallePlan {
  id: number;
  conversacion_id: number | null;
  wa_id: string;
  cliente: string | null;
  estado: "abierto" | "cerrado";
  datos: Record<string, unknown>;
  asignado_a_id: number;
  asignado_a: string;
  asignado_por: string | null;
  creado_at: string | null;
  cerrado_at: string | null;
  soy_admin: boolean;
  fotos: { id: number; tipo: string; url: string | null; recibida_at: string | null }[];
  mensajes: MensajePlan[];
}

const ETIQUETAS_DATOS: Record<string, string> = {
  plan: "Plan",
  equipo: "Equipo",
  tipo_linea: "Tipo de línea",
  presupuesto: "Presupuesto",
  correo: "Correo",
  tel_casa: "Tel. casa",
  tel_trabajo: "Tel. trabajo",
  referencia_1: "Referencia 1",
  referencia_2: "Referencia 2",
  ciudad: "Ciudad",
  fotos_ine: "Fotos INE",
};
const ORDEN_DATOS = Object.keys(ETIQUETAS_DATOS);

const momento = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const mismoDia = d.toDateString() === new Date().toDateString();
  return mismoDia
    ? d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleString("es-MX", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};

const telefono = (wa: string) => {
  const t = wa.replace(/^521?/, "");
  return t.length === 10 ? `${t.slice(0, 3)} ${t.slice(3, 6)} ${t.slice(6)}` : wa;
};

// Foto con vista completa al tocarla
const Foto: React.FC<{ url: string | null; alto?: number }> = ({ url, alto = 140 }) => {
  const [abierta, setAbierta] = useState(false);
  if (!url) return <Typography variant="caption" color="text.secondary">(Foto no disponible, recarga)</Typography>;
  return (
    <>
      <Box
        component="img"
        src={url}
        alt="Foto"
        onClick={() => setAbierta(true)}
        sx={{ height: alto, maxWidth: "100%", objectFit: "contain", borderRadius: 1, border: "1px solid #e2e8f0", bgcolor: "#f8fafc", cursor: "zoom-in", display: "block" }}
      />
      <Dialog open={abierta} onClose={() => setAbierta(false)} fullScreen PaperProps={{ sx: { bgcolor: "#0f172a" } }}>
        <IconButton onClick={() => setAbierta(false)} sx={{ position: "absolute", top: 8, right: 8, zIndex: 1, color: "#fff", bgcolor: "rgba(15,23,42,0.6)" }}>
          <CloseIcon />
        </IconButton>
        <Box onClick={() => setAbierta(false)} sx={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", p: 2 }}>
          <Box component="img" src={url} alt="Foto" sx={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
        </Box>
      </Dialog>
    </>
  );
};

const Archivo: React.FC<{ m: MensajePlan }> = ({ m }) => {
  if (!m.archivo_tipo) return null;
  if (m.archivo_tipo === "application/pdf") {
    return m.archivo_url ? (
      <Button size="small" startIcon={<PictureAsPdfIcon />} href={m.archivo_url} target="_blank" rel="noreferrer" sx={{ mb: 0.5 }}>
        {m.archivo_nombre || "PDF"}
      </Button>
    ) : (
      <Typography variant="caption" color="text.secondary">(PDF no disponible, recarga)</Typography>
    );
  }
  return <Box sx={{ mb: 0.5 }}><Foto url={m.archivo_url} alto={200} /></Box>;
};

const BuzonPlanesPage: React.FC = () => {
  const esCelular = useMediaQuery("(max-width:900px)");
  const soyAdmin = obtenerRolDesdeToken() === "admin";
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [estado, setEstado] = useState<"abierto" | "cerrado">("abierto");
  const [buscar, setBuscar] = useState("");
  const [persona, setPersona] = useState<number | "">("");
  const [personas, setPersonas] = useState<PersonaBuzon[]>([]);
  const [lista, setLista] = useState<PlanLista[]>([]);
  const [cargandoLista, setCargandoLista] = useState(true);
  const [abierto, setAbierto] = useState<number | null>(() => {
    const p = Number(params.get("plan"));
    return Number.isFinite(p) && p > 0 ? p : null;
  });
  const [detalle, setDetalle] = useState<DetallePlan | null>(null);
  const [texto, setTexto] = useState("");
  const [archivo, setArchivo] = useState<{ archivo: File; vista: string | null } | null>(null);
  const archivoRef = useRef<HTMLInputElement | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [accion, setAccion] = useState(false);
  const [reasignar, setReasignar] = useState(false);
  const [panelMovil, setPanelMovil] = useState<"ficha" | "fotos" | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "success" | "error" | "info"; texto: string } | null>(null);
  const finRef = useRef<HTMLDivElement | null>(null);

  // ── Lista ──
  const cargarLista = useCallback(async () => {
    try {
      const q: Record<string, string> = { estado };
      if (buscar.trim()) q.q = buscar.trim();
      if (soyAdmin && persona !== "") q.usuario_id = String(persona);
      const r = await axios.get<PlanLista[]>(`${API_BUZON}/planes`, { headers: authH(), params: q });
      setLista(r.data);
    } catch (e) {
      setAviso({ tipo: "error", texto: mensajeError(e, "No se pudo cargar el buzón") });
    } finally {
      setCargandoLista(false);
    }
  }, [estado, buscar, persona, soyAdmin]);

  useEffect(() => {
    setCargandoLista(true);
    cargarLista();
    const id = window.setInterval(() => {
      if (document.visibilityState !== "hidden") cargarLista();
    }, INTERVALO_LISTA_MS);
    return () => window.clearInterval(id);
  }, [cargarLista]);

  useEffect(() => {
    if (!soyAdmin) return;
    axios
      .get<PersonaBuzon[]>(`${API_BUZON}/personas`, { headers: authH() })
      .then((r) => setPersonas(r.data.filter((p) => p.ya_asignado)))
      .catch(() => undefined);
  }, [soyAdmin]);

  // ── Detalle ──
  const cargarDetalle = useCallback(async (id: number) => {
    try {
      const r = await axios.get<DetallePlan>(`${API_BUZON}/planes/${id}`, { headers: authH() });
      setDetalle((antes) => {
        // Las URL de las fotos cambian en cada consulta: solo se reemplaza si hay algo nuevo
        if (
          antes &&
          antes.id === r.data.id &&
          antes.mensajes.length === r.data.mensajes.length &&
          antes.fotos.length === r.data.fotos.length &&
          antes.estado === r.data.estado &&
          antes.asignado_a_id === r.data.asignado_a_id
        )
          return antes;
        return r.data;
      });
      refrescarBuzon();
    } catch (e) {
      setAviso({ tipo: "error", texto: mensajeError(e, "No se pudo abrir el plan") });
      setAbierto(null);
    }
  }, []);

  useEffect(() => {
    if (abierto === null) {
      setDetalle(null);
      if (params.get("plan")) setParams({}, { replace: true });
      return;
    }
    if (params.get("plan") !== String(abierto)) setParams({ plan: String(abierto) }, { replace: true });
    cargarDetalle(abierto);
    const id = window.setInterval(() => {
      if (document.visibilityState !== "hidden") cargarDetalle(abierto);
    }, INTERVALO_PLAN_MS);
    return () => window.clearInterval(id);
  }, [abierto, cargarDetalle]); // eslint-disable-line react-hooks/exhaustive-deps

  // Las URL firmadas duran 1 hora: si la pestaña se queda abierta, se piden de nuevo
  useEffect(() => {
    if (abierto === null) return;
    const id = window.setInterval(() => {
      setDetalle(null);
      cargarDetalle(abierto);
    }, 50 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [abierto, cargarDetalle]);

  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [detalle?.mensajes.length, detalle?.id]);

  const quitarArchivo = useCallback(() => {
    setArchivo((a) => {
      if (a?.vista) URL.revokeObjectURL(a.vista);
      return null;
    });
    if (archivoRef.current) archivoRef.current.value = "";
  }, []);

  useEffect(() => {
    quitarArchivo();
    setTexto("");
    setPanelMovil(null);
  }, [abierto, quitarArchivo]);

  const elegirArchivo = (f: File | null | undefined) => {
    if (!f) return;
    if (!TIPOS_ARCHIVO.includes(f.type)) {
      setAviso({ tipo: "error", texto: "Solo se pueden mandar fotos (JPG, PNG o WEBP) o PDF" });
      return;
    }
    if (f.size > ARCHIVO_MAX_MB * 1024 * 1024) {
      setAviso({ tipo: "error", texto: `El archivo pesa más de ${ARCHIVO_MAX_MB} MB` });
      return;
    }
    const elegido: File = f;
    setArchivo((a) => {
      if (a?.vista) URL.revokeObjectURL(a.vista);
      return { archivo: elegido, vista: elegido.type.startsWith("image/") ? URL.createObjectURL(elegido) : null };
    });
  };

  const enviar = async () => {
    if (!detalle || (!texto.trim() && !archivo)) return;
    setEnviando(true);
    try {
      const datos = new FormData();
      datos.append("texto", texto.trim());
      if (archivo) datos.append("archivo", archivo.archivo);
      await axios.post(`${API_BUZON}/planes/${detalle.id}/mensajes`, datos, { headers: authH() });
      setTexto("");
      quitarArchivo();
      await cargarDetalle(detalle.id);
      cargarLista();
    } catch (e) {
      setAviso({ tipo: "error", texto: mensajeError(e, "No se pudo enviar") });
    } finally {
      setEnviando(false);
    }
  };

  const cambiarEstado = async (que: "cerrar" | "reabrir") => {
    if (!detalle) return;
    setAccion(true);
    try {
      await axios.post(`${API_BUZON}/planes/${detalle.id}/${que}`, {}, { headers: authH() });
      setAviso({ tipo: "success", texto: que === "cerrar" ? "Plan cerrado" : "Plan reabierto" });
      await cargarDetalle(detalle.id);
      cargarLista();
    } catch (e) {
      setAviso({ tipo: "error", texto: mensajeError(e, "No se pudo cambiar el plan") });
    } finally {
      setAccion(false);
    }
  };

  const actualizarFotos = async () => {
    if (!detalle) return;
    setAccion(true);
    try {
      const r = await axios.post<{ copiadas: number; no_disponibles: number }>(
        `${API_BUZON}/planes/${detalle.id}/actualizar-fotos`, {}, { headers: authH() },
      );
      setAviso({
        tipo: r.data.copiadas ? "success" : "info",
        texto: r.data.copiadas
          ? `Se agregaron ${r.data.copiadas} foto(s) nuevas`
          : r.data.no_disponibles
            ? "No hay fotos nuevas que se puedan copiar (WhatsApp las borra a los 30 días)"
            : "No hay fotos nuevas del cliente",
      });
      await cargarDetalle(detalle.id);
    } catch (e) {
      setAviso({ tipo: "error", texto: mensajeError(e, "No se pudieron revisar las fotos") });
    } finally {
      setAccion(false);
    }
  };

  // ── Vistas ──
  const vistaLista = (
    <Paper variant="outlined" sx={{ height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <Box sx={{ p: 1, display: "flex", gap: 0.5 }}>
        <Chip label="Abiertos" size="small" color={estado === "abierto" ? "primary" : "default"} onClick={() => setEstado("abierto")} sx={{ fontWeight: 700 }} />
        <Chip label="Cerrados" size="small" color={estado === "cerrado" ? "primary" : "default"} onClick={() => setEstado("cerrado")} sx={{ fontWeight: 700 }} />
      </Box>
      <Box sx={{ px: 1, pb: 1, display: "flex", gap: 1 }}>
        <TextField size="small" fullWidth placeholder="Buscar cliente, teléfono o plan" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        <Tooltip title="Actualizar">
          <IconButton onClick={() => cargarLista()}><RefreshIcon /></IconButton>
        </Tooltip>
      </Box>
      {soyAdmin && personas.length > 0 && (
        <Box sx={{ px: 1, pb: 1 }}>
          <TextField select size="small" fullWidth label="Asignado a" value={persona} onChange={(e) => setPersona(e.target.value === "" ? "" : Number(e.target.value))}>
            <MenuItem value="">Todos</MenuItem>
            {personas.map((p) => (
              <MenuItem key={p.id} value={p.id}>{p.nombre}</MenuItem>
            ))}
          </TextField>
        </Box>
      )}
      <Divider />
      <Box sx={{ flex: 1, overflowY: "auto" }}>
        {cargandoLista && <Box sx={{ p: 3, textAlign: "center" }}><CircularProgress size={24} /></Box>}
        {!cargandoLista && lista.length === 0 && (
          <Typography sx={{ p: 3, textAlign: "center" }} color="text.secondary">
            {estado === "abierto" ? "No hay planes abiertos" : "No hay planes cerrados"}
          </Typography>
        )}
        {lista.map((p) => (
          <Box
            key={p.id}
            onClick={() => setAbierto(p.id)}
            sx={{
              p: 1.25,
              cursor: "pointer",
              borderBottom: "1px solid #eee",
              bgcolor: abierto === p.id ? "#F0F4F8" : p.no_leidos > 0 ? "#FFF3E0" : "transparent",
              "&:hover": { bgcolor: "#F5F5F5" },
            }}
          >
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
              <Typography fontWeight={700} noWrap>{p.cliente || telefono(p.wa_id)}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>{momento(p.ultimo_at)}</Typography>
            </Box>
            <Typography variant="caption" color="text.secondary" component="div" noWrap>
              {[p.plan, p.equipo].filter(Boolean).join(" · ") || telefono(p.wa_id)}
            </Typography>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1, mt: 0.5 }}>
              <Typography variant="body2" color="text.secondary" noWrap sx={{ flex: 1 }}>
                {p.ultimo_de_admin === (soyAdmin) ? "Tú: " : ""}
                {p.ultimo_texto}
              </Typography>
              {p.no_leidos > 0 && <Badge badgeContent={p.no_leidos} color="warning" sx={{ mr: 1 }} />}
            </Box>
            <Box sx={{ display: "flex", gap: 0.5, mt: 0.5, flexWrap: "wrap" }}>
              {soyAdmin && <Chip size="small" icon={<MoveToInboxIcon />} label={p.asignado_a} variant="outlined" />}
              {p.fotos > 0 && <Chip size="small" icon={<PhotoLibraryIcon />} label={`${p.fotos} foto${p.fotos === 1 ? "" : "s"}`} variant="outlined" />}
              {p.no_leidos > 0 && <Chip size="small" label={soyAdmin ? "Te contestaron" : "Nuevo"} sx={{ bgcolor: "#FFE0B2", fontWeight: 700 }} />}
            </Box>
          </Box>
        ))}
      </Box>
    </Paper>
  );

  const datosFicha = detalle
    ? Object.entries(detalle.datos)
        .filter(([, v]) => v !== null && v !== "")
        .sort(([a], [b]) => (ORDEN_DATOS.indexOf(a) + 1 || 99) - (ORDEN_DATOS.indexOf(b) + 1 || 99))
    : [];

  const panelFicha = (
    <Box sx={{ px: 1.5, py: 1, bgcolor: "#FAFAFA", borderBottom: "1px solid #eee" }}>
      <Typography variant="caption" fontWeight={700} color="text.secondary">DATOS DEL PLAN</Typography>
      {datosFicha.length === 0 ? (
        <Typography variant="body2" color="text.secondary">El cliente todavía no da datos.</Typography>
      ) : (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, columnGap: 2 }}>
          {datosFicha.map(([k, v]) => (
            <Typography key={k} variant="body2"><b>{ETIQUETAS_DATOS[k] || k}:</b> {String(v)}</Typography>
          ))}
        </Box>
      )}
    </Box>
  );

  const panelFotos = detalle ? (
    <Box sx={{ px: 1.5, py: 1, borderBottom: "1px solid #eee" }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Typography variant="caption" fontWeight={700} color="text.secondary">FOTOS DEL CLIENTE (INE)</Typography>
        {detalle.soy_admin && detalle.estado === "abierto" && detalle.conversacion_id && (
          <Button size="small" onClick={actualizarFotos} disabled={accion}>Buscar fotos nuevas</Button>
        )}
      </Box>
      {detalle.fotos.length === 0 ? (
        <Typography variant="body2" color="text.secondary">No hay fotos del cliente en este plan.</Typography>
      ) : (
        <Box sx={{ display: "flex", gap: 1, overflowX: "auto", pb: 0.5, mt: 0.5 }}>
          {detalle.fotos.map((f) =>
            f.tipo === "application/pdf" ? (
              f.url ? (
                <Button key={f.id} size="small" variant="outlined" startIcon={<PictureAsPdfIcon />} href={f.url} target="_blank" rel="noreferrer">
                  PDF
                </Button>
              ) : (
                <Typography key={f.id} variant="caption" color="text.secondary">(PDF no disponible, recarga)</Typography>
              )
            ) : (
              <Box key={f.id} sx={{ flexShrink: 0 }}><Foto url={f.url} /></Box>
            ),
          )}
        </Box>
      )}
    </Box>
  ) : null;

  const vistaPlan = detalle ? (
    <Paper variant="outlined" sx={{ height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <Box sx={{ p: 1.25, bgcolor: NARANJA, color: "#fff", display: "flex", alignItems: "center", gap: 1 }}>
        {esCelular && (
          <IconButton size="small" sx={{ color: "#fff" }} onClick={() => setAbierto(null)}><ArrowBackIcon /></IconButton>
        )}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography fontWeight={700} noWrap>{detalle.cliente || telefono(detalle.wa_id)}</Typography>
          <Typography variant="caption" component="div" noWrap>
            {telefono(detalle.wa_id)}
            {detalle.soy_admin ? ` · Asignado a ${detalle.asignado_a}` : detalle.asignado_por ? ` · Te lo mandó ${detalle.asignado_por}` : ""}
          </Typography>
        </Box>
        {detalle.estado === "cerrado" && <Chip size="small" icon={<DoneAllIcon />} label="Cerrado" sx={{ bgcolor: "#fff" }} />}
      </Box>

      {detalle.soy_admin && (
        <Box sx={{ p: 1, display: "flex", gap: 1, flexWrap: esCelular ? "nowrap" : "wrap", overflowX: "auto", borderBottom: "1px solid #eee", "& .MuiButton-root": { flexShrink: 0 } }}>
          {detalle.conversacion_id && (
            <Button size="small" variant="outlined" color="success" startIcon={<WhatsAppIcon />} onClick={() => navigate(`/chats-whatsapp?chat=${detalle.conversacion_id}`)}>
              Ver chat
            </Button>
          )}
          {detalle.estado === "abierto" && detalle.conversacion_id && (
            <Button size="small" variant="outlined" startIcon={<SwapHorizIcon />} onClick={() => setReasignar(true)} disabled={accion}>
              Pasar a otra persona
            </Button>
          )}
          {detalle.estado === "abierto" ? (
            <Button size="small" variant="outlined" color="inherit" startIcon={<DoneAllIcon />} onClick={() => cambiarEstado("cerrar")} disabled={accion}>
              Cerrar plan
            </Button>
          ) : (
            <Button size="small" variant="outlined" startIcon={<ReplayIcon />} onClick={() => cambiarEstado("reabrir")} disabled={accion}>
              Reabrir
            </Button>
          )}
        </Box>
      )}

      {esCelular ? (
        <>
          <Box sx={{ px: 1, py: 0.75, display: "flex", gap: 1, borderBottom: "1px solid #eee", bgcolor: "#FAFAFA" }}>
            <Button
              size="small"
              variant={panelMovil === "ficha" ? "contained" : "outlined"}
              color="inherit"
              startIcon={<ContactPageIcon />}
              endIcon={panelMovil === "ficha" ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              onClick={() => setPanelMovil((p) => (p === "ficha" ? null : "ficha"))}
              sx={{ flex: 1, minWidth: 0, whiteSpace: "nowrap" }}
            >
              Datos
            </Button>
            <Button
              size="small"
              variant={panelMovil === "fotos" ? "contained" : "outlined"}
              color="warning"
              startIcon={<PhotoLibraryIcon />}
              endIcon={panelMovil === "fotos" ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              onClick={() => setPanelMovil((p) => (p === "fotos" ? null : "fotos"))}
              sx={{ flex: 1, minWidth: 0, whiteSpace: "nowrap" }}
            >
              Fotos ({detalle.fotos.length})
            </Button>
          </Box>
          <Collapse in={panelMovil === "ficha"}><Box sx={{ maxHeight: "45vh", overflowY: "auto" }}>{panelFicha}</Box></Collapse>
          <Collapse in={panelMovil === "fotos"}><Box sx={{ maxHeight: "45vh", overflowY: "auto" }}>{panelFotos}</Box></Collapse>
        </>
      ) : (
        <>
          {panelFicha}
          {panelFotos}
        </>
      )}

      <Box sx={{ flex: 1, overflowY: "auto", p: 1.5, bgcolor: "#F4F1EC" }}>
        {detalle.mensajes.map((m) => {
          if (m.sistema) {
            return (
              <Box key={m.id} sx={{ textAlign: "center", my: 1 }}>
                <Chip size="small" label={`${m.texto} · ${momento(m.fecha)}`} sx={{ bgcolor: "#E8EAF6", color: "#283593" }} />
              </Box>
            );
          }
          const mio = m.de_admin === detalle.soy_admin;
          return (
            <Box key={m.id} sx={{ display: "flex", justifyContent: mio ? "flex-end" : "flex-start", mb: 1 }}>
              <Box sx={{ maxWidth: "80%", bgcolor: mio ? "#FFE0B2" : "#fff", borderRadius: 2, px: 1.25, py: 0.75, boxShadow: "0 1px 1px rgba(0,0,0,0.1)" }}>
                <Typography variant="caption" fontWeight={700} sx={{ color: mio ? "#E65100" : "#455A64" }}>
                  {mio ? "Tú" : m.autor || (m.de_admin ? "Administración" : detalle.asignado_a)}
                </Typography>
                <Archivo m={m} />
                {m.texto && (
                  <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{m.texto}</Typography>
                )}
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", textAlign: "right" }}>{momento(m.fecha)}</Typography>
              </Box>
            </Box>
          );
        })}
        <div ref={finRef} />
      </Box>

      {archivo && detalle.estado === "abierto" && (
        <Box sx={{ px: 1, pt: 1, display: "flex", alignItems: "center", gap: 1, borderTop: "1px solid #eee", bgcolor: "#FAFAFA" }}>
          {archivo.vista ? (
            <Box component="img" src={archivo.vista} alt="Por mandar" sx={{ width: 64, height: 64, objectFit: "cover", borderRadius: 1, border: "1px solid #ddd" }} />
          ) : (
            <PictureAsPdfIcon sx={{ fontSize: 48, color: "#C62828" }} />
          )}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" noWrap>{archivo.archivo.name || "Archivo"}</Typography>
            <Typography variant="caption" color="text.secondary">Listo para mandar. Puedes escribir algo junto.</Typography>
          </Box>
          <IconButton size="small" onClick={quitarArchivo} disabled={enviando}><CloseIcon fontSize="small" /></IconButton>
        </Box>
      )}

      <Box sx={{ p: 1, display: "flex", gap: 1, alignItems: "flex-end", borderTop: archivo ? "none" : "1px solid #eee" }}>
        {detalle.estado === "abierto" ? (
          <>
            <input ref={archivoRef} type="file" accept={TIPOS_ARCHIVO.join(",")} hidden onChange={(e) => elegirArchivo(e.target.files?.[0])} />
            <Tooltip title="Adjuntar foto o PDF">
              <span>
                <IconButton onClick={() => archivoRef.current?.click()} disabled={enviando}><AttachFileIcon /></IconButton>
              </span>
            </Tooltip>
            <TextField
              fullWidth
              multiline
              maxRows={5}
              size="small"
              placeholder={detalle.soy_admin ? `Escríbele a ${detalle.asignado_a.split(" ")[0]} sobre este plan…` : "Contesta sobre este plan…"}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              inputProps={{ maxLength: 2000 }}
              onPaste={(e) => {
                const item = Array.from(e.clipboardData?.items || []).find((i) => i.kind === "file" && i.type.startsWith("image/"));
                if (item) {
                  e.preventDefault();
                  elegirArchivo(item.getAsFile());
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !esCelular) {
                  e.preventDefault();
                  enviar();
                }
              }}
            />
            <IconButton color="primary" disabled={enviando || (!archivo && !texto.trim())} onClick={enviar}>
              {enviando ? <CircularProgress size={22} /> : <SendIcon />}
            </IconButton>
          </>
        ) : (
          <Alert severity="info" sx={{ flex: 1 }}>Este plan está cerrado.{detalle.soy_admin ? " Puedes reabrirlo para seguir." : ""}</Alert>
        )}
      </Box>

      <AsignarPlanDialog
        abierto={reasignar}
        conversacionId={detalle.conversacion_id}
        cliente={detalle.cliente || telefono(detalle.wa_id)}
        asignadoActualId={detalle.asignado_a_id}
        onCerrar={() => setReasignar(false)}
        onListo={(r) => {
          setReasignar(false);
          setAviso({ tipo: "success", texto: `Plan pasado a ${r.asignado_a}` });
          cargarDetalle(detalle.id);
          cargarLista();
        }}
      />
    </Paper>
  ) : (
    <Paper variant="outlined" sx={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Box sx={{ textAlign: "center", color: "text.secondary", p: 2 }}>
        <MoveToInboxIcon sx={{ fontSize: 48, color: NARANJA }} />
        <Typography>{abierto !== null ? "Abriendo…" : "Elige un plan para verlo"}</Typography>
        {soyAdmin && (
          <Typography variant="body2" sx={{ mt: 1 }}>
            Para mandar un plan, ábrelo en CHATS WHATSAPP y usa el botón Asignar plan.
          </Typography>
        )}
      </Box>
    </Paper>
  );

  return (
    <Container maxWidth="xl" sx={{ py: 2 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
        <MoveToInboxIcon sx={{ color: NARANJA }} />
        <Typography variant="h6" fontWeight={800}>BUZÓN DE PLANES</Typography>
      </Box>

      {esCelular ? (
        abierto === null ? (
          <Box sx={{ height: "calc(100vh - 150px)" }}>{vistaLista}</Box>
        ) : (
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
            {vistaPlan}
          </Box>
        )
      ) : (
        <Box sx={{ display: "grid", gridTemplateColumns: "360px 1fr", gap: 1.5, height: "calc(100vh - 150px)" }}>
          {vistaLista}
          {vistaPlan}
        </Box>
      )}

      <Snackbar open={!!aviso} autoHideDuration={4000} onClose={() => setAviso(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {aviso ? <Alert severity={aviso.tipo} onClose={() => setAviso(null)}>{aviso.texto}</Alert> : undefined}
      </Snackbar>
    </Container>
  );
};

export default BuzonPlanesPage;
