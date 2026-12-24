import React, { useCallback, useEffect, useState } from "react";
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, FormControlLabel, Checkbox, IconButton, Paper, TextField, Tooltip, Typography,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import PrintIcon from "@mui/icons-material/Print";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import axios from "axios";
import { comprimirFoto } from "../utils/comprimirFoto";
import { API_DOCUMENTACION, refrescarDocumentacion } from "./usePlanesDocumentacion";

// DOCUMENTACIÓN de planes tarifarios.
// Vendedor (asesor/encargado): un cuadro por cada plan que vendió, para subir sus 4 documentos.
// Administración (pestaña dentro de PLANES): los mismos cuadros, para revisar y poner las 3 palomitas.

interface Documento {
  nombre: string | null;
  url: string | null;
  motivo_rechazo: string | null;
  subido_at: string;
}

interface Formatos {
  error: string | null;
  nombre?: string;
  observacion?: string;
  con_equipo?: boolean;
  avisos?: string[];
}

type Palomita = "documentos" | "fisico" | "cad";

export interface PlanDocumentacion {
  id: number;
  fecha: string | null;
  empleado_id: number | null;
  modulo_id: number | null;
  tipo_plan: string | null;
  estatus: string | null;
  categoria: string | null;
  clasificacion: string | null;
  equipo: string | null;
  imei: string | null;
  precio_equipo: number | null;
  plazo: number | null;
  linea: string | null;
  cuenta: string | null;
  pago_inicial: boolean;
  monto_pago_inicial: number | null;
  pagado: boolean | null;
  fecha_pago: string | null;
  contrato_listo: boolean | null;
  venta_pi_id: number | null;
  vendedor: string | null;
  modulo: string | null;
  documentos: Record<string, Documento | undefined>;
  /** Formatos del CAD llenados con el contrato. Solo administración; null = sin contrato o aún sin leer. */
  formatos: Formatos | null;
  /** Fecha en que administración puso cada palomita; null = sin palomita. */
  palomitas: Record<Palomita, string | null>;
}

const DOCUMENTOS = [
  { tipo: "ine_frente", nombre: "INE frente", pdf: false },
  { tipo: "ine_reverso", nombre: "INE reverso", pdf: false },
  { tipo: "contrato", nombre: "Contrato", pdf: true },
  { tipo: "buro", nombre: "Hoja de buró", pdf: true },
];
// Con las 3 el plan queda LISTO y pasa a PLANES
const PALOMITAS: { cual: Palomita; nombre: string }[] = [
  { cual: "documentos", nombre: "Documentos revisados" },
  { cual: "fisico", nombre: "Entregado en físico" },
  { cual: "cad", nombre: "CAD sellado y recibido" },
];
const PDF_MAXIMO = 10 * 1024 * 1024;

const authH = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

const mensajeError = (e: any, respaldo: string): string => {
  const d = e?.response?.data?.detail;
  if (typeof d === "string") return d;
  if (e?.response?.status === 413) return "El archivo pesa demasiado. Sube uno más ligero.";
  if (!e?.response && e?.message && !e?.isAxiosError) return e.message;
  return respaldo;
};

const buenos = (p: PlanDocumentacion) =>
  DOCUMENTOS.filter((d) => p.documentos[d.tipo] && !p.documentos[d.tipo]?.motivo_rechazo).length;

interface Props {
  esAdmin: boolean;
  onListo?: () => void;
  onEditar?: (p: PlanDocumentacion) => void;
  onEliminar?: (p: PlanDocumentacion) => void;
  /** Cambia cuando la pantalla de afuera editó o eliminó un plan: vuelve a cargar. */
  version?: number;
}

const DocumentacionPlanes: React.FC<Props> = ({ esAdmin, onListo, onEditar, onEliminar, version = 0 }) => {
  const [planes, setPlanes] = useState<PlanDocumentacion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null); // "planId-tipo" o "planId"
  const [foto, setFoto] = useState<{ url: string; titulo: string } | null>(null);
  const [regresando, setRegresando] = useState<{ plan: PlanDocumentacion; tipo: string; nombre: string } | null>(null);
  const [motivo, setMotivo] = useState("");

  const cargar = useCallback(async () => {
    try {
      const r = await axios.get(API_DOCUMENTACION, { headers: authH() });
      setPlanes(r.data.planes);
    } catch (e) {
      setError(mensajeError(e, "No se pudo cargar la documentación."));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar, version]);

  const accion = async (clave: string, respaldo: string, hacer: () => Promise<void>) => {
    setOcupado(clave);
    setError(null);
    setAviso(null);
    try {
      await hacer();
    } catch (e) {
      setError(mensajeError(e, respaldo));
    }
    await cargar();
    refrescarDocumentacion();
    setOcupado(null);
  };

  const subir = (plan: PlanDocumentacion, tipo: string, pdf: boolean, file: File) =>
    accion(`${plan.id}-${tipo}`, "No se pudo subir el archivo, intenta de nuevo.", async () => {
      if (pdf && file.type !== "application/pdf") throw new Error("Este documento debe ser un archivo PDF.");
      if (pdf && file.size > PDF_MAXIMO) throw new Error("El PDF pesa más de 10 MB. Sube uno más ligero.");
      const datos = new FormData();
      datos.append("archivo", pdf ? file : await comprimirFoto(file));
      await axios.post(`${API_DOCUMENTACION}/${plan.id}/${tipo}`, datos, { headers: authH() });
    });

  const palomear = (plan: PlanDocumentacion, cual: Palomita, puesta: boolean) =>
    accion(`${plan.id}`, "No se pudo guardar la palomita.", async () => {
      const r = await axios.post(`${API_DOCUMENTACION}/${plan.id}/palomita`, { cual, puesta }, { headers: authH() });
      if (r.data.listo) {
        setAviso(`Plan ${plan.linea ?? ""} LISTO: ya aparece en PLANES.`);
        onListo?.();
      }
    });

  // La pestaña se abre antes de pedir el PDF; si no, el navegador la bloquea como ventana emergente
  const abrirFormato = async (plan: PlanDocumentacion, cual: "recepcion" | "recibo") => {
    const ventana = window.open("", "_blank");
    setError(null);
    try {
      const r = await fetch(`${API_DOCUMENTACION}/${plan.id}/formato/${cual}`, { headers: authH() });
      if (!r.ok) {
        const detalle = (await r.json().catch(() => null))?.detail;
        throw new Error(typeof detalle === "string" ? detalle : "No se pudo hacer el formato.");
      }
      const url = URL.createObjectURL(await r.blob());
      if (ventana) ventana.location.href = url;
      else window.location.href = url;
      window.setTimeout(() => URL.revokeObjectURL(url), 10 * 60_000);
    } catch (e: any) {
      ventana?.close();
      setError(e?.message || "No se pudo hacer el formato.");
    }
  };

  const regresar = () => {
    if (!regresando) return;
    const { plan, tipo } = regresando;
    const texto = motivo.trim();
    setRegresando(null);
    accion(`${plan.id}-${tipo}`, "No se pudo regresar el documento.", async () => {
      await axios.post(`${API_DOCUMENTACION}/${plan.id}/${tipo}/regresar`, { motivo: texto }, { headers: authH() });
    });
  };

  const renderDocumento = (plan: PlanDocumentacion, { tipo, nombre, pdf }: (typeof DOCUMENTOS)[number]) => {
    const doc = plan.documentos[tipo];
    const cargandoDoc = ocupado === `${plan.id}-${tipo}`;
    const rechazado = !!doc?.motivo_rechazo;
    const revisado = !!plan.contrato_listo || !!plan.palomitas.documentos;
    const color = rechazado ? "#ef4444" : revisado && doc ? "#22c55e" : doc ? "#3b82f6" : "#cbd5e1";
    return (
      <Box key={tipo} sx={{ border: `2px ${doc ? "solid" : "dashed"} ${color}`, borderRadius: 2, p: 1, display: "flex", flexDirection: "column", gap: 0.75 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 14, flexGrow: 1 }}>{nombre}</Typography>
          {/* Palomita verde solo cuando administración ya los revisó */}
          {doc && !rechazado && (revisado
            ? <CheckCircleIcon sx={{ color: "#22c55e", fontSize: 18 }} />
            : <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#2563eb" }}>Subido</Typography>)}
        </Box>

        <Box sx={{ height: 100, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: "#f8fafc", borderRadius: 1, overflow: "hidden" }}>
          {cargandoDoc ? (
            <CircularProgress size={26} />
          ) : !doc ? (
            <Typography sx={{ fontSize: 13, color: "#64748b", textAlign: "center" }}>
              {esAdmin ? "Falta" : pdf ? "Falta el PDF" : "Falta la foto"}
            </Typography>
          ) : !doc.url ? (
            <Typography sx={{ fontSize: 13, color: "#64748b", textAlign: "center" }}>Subido (vista no disponible)</Typography>
          ) : pdf ? (
            <Button href={doc.url} target="_blank" rel="noopener noreferrer" startIcon={<PictureAsPdfIcon />} color="error">
              Ver PDF
            </Button>
          ) : (
            <Box
              component="img"
              src={doc.url}
              alt={nombre}
              onClick={() => setFoto({ url: doc.url as string, titulo: nombre })}
              sx={{ width: "100%", height: "100%", objectFit: "contain", cursor: "zoom-in" }}
            />
          )}
        </Box>

        {rechazado && (
          <Typography sx={{ fontSize: 13, color: "#b91c1c", fontWeight: 600 }}>
            Volver a subir: {doc?.motivo_rechazo}
          </Typography>
        )}

        {!esAdmin && !revisado && (
          <Button
            component="label"
            size="small"
            variant={doc && !rechazado ? "outlined" : "contained"}
            startIcon={<UploadFileIcon />}
            disabled={ocupado !== null}
          >
            {doc ? "Cambiar" : pdf ? "Subir PDF" : "Subir foto"}
            <input
              type="file"
              hidden
              aria-label={`${nombre} del plan ${plan.id}`}
              accept={pdf ? "application/pdf" : "image/*"}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) subir(plan, tipo, pdf, f);
              }}
            />
          </Button>
        )}
        {esAdmin && doc && !rechazado && !revisado && (
          <Button size="small" color="error" disabled={ocupado !== null}
            onClick={() => { setMotivo(""); setRegresando({ plan, tipo, nombre }); }}>
            Regresar
          </Button>
        )}
      </Box>
    );
  };

  const renderFormatos = (p: PlanDocumentacion) => {
    const f = p.formatos;
    if (!f) return null;
    return (
      <Box sx={{ mt: 1.5, pt: 1.5, borderTop: "1px solid #e2e8f0" }}>
        <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 14 }}>Formatos para el CAD</Typography>
          {!f.error && (
            <>
              <Button size="small" variant="contained" startIcon={<PrintIcon />} onClick={() => abrirFormato(p, "recepcion")}>
                Recepción de expedientes
              </Button>
              {f.con_equipo && (
                <Button size="small" variant="contained" startIcon={<PrintIcon />} onClick={() => abrirFormato(p, "recibo")}>
                  Recibo de equipo
                </Button>
              )}
              <Typography sx={{ fontSize: 14, color: "#475569" }}>
                {f.nombre} · <b>{f.observacion}</b>
              </Typography>
            </>
          )}
        </Box>
        {f.error && <Alert severity="warning" sx={{ mt: 1 }}>No se pudieron hacer: {f.error}.</Alert>}
        {(f.avisos ?? []).length > 0 && (
          <Alert severity="warning" sx={{ mt: 1 }}>
            {(f.avisos ?? []).map((a) => <Box key={a}>{a}.</Box>)}
          </Alert>
        )}
      </Box>
    );
  };

  const renderPlan = (p: PlanDocumentacion) => {
    const n = buenos(p);
    const completo = n === DOCUMENTOS.length;
    const estado = p.contrato_listo
      ? { texto: "Listo", color: "success" as const }
      : p.palomitas.documentos
        ? { texto: !p.palomitas.fisico ? "Falta entregar en físico" : "Falta CAD", color: "info" as const }
      : completo
        ? { texto: esAdmin ? "Por revisar" : "En revisión", color: "info" as const }
        : { texto: `Faltan ${DOCUMENTOS.length - n} de ${DOCUMENTOS.length}`, color: "warning" as const };
    const datos: [string, React.ReactNode][] = [
      ["Fecha", p.fecha ? new Date(p.fecha).toLocaleDateString("es-MX") : "-"],
      ["Módulo", p.modulo ?? "-"],
      ["Vendió", p.vendedor ?? "-"],
      ["Línea", p.linea || "-"],
      ["Cuenta", p.cuenta || "-"],
      ["Tipo", `${p.tipo_plan ?? "-"} · ${p.categoria ?? "-"}`],
    ];
    if (p.equipo) datos.push(["Equipo", p.equipo], ["IMEI", p.imei || "-"]);
    return (
      <Paper key={p.id} sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1, mb: 1 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 17 }}>{p.clasificacion ?? "Plan"}</Typography>
          <Chip size="small" label={estado.texto} color={estado.color} sx={{ fontWeight: 700 }} />
          <Box sx={{ flexGrow: 1 }} />
          {esAdmin && (
            <>
              <Tooltip title="Editar">
                <IconButton size="small" color="primary" onClick={() => onEditar?.(p)}><EditIcon fontSize="small" /></IconButton>
              </Tooltip>
              <Tooltip title="Eliminar">
                <IconButton size="small" color="error" onClick={() => onEliminar?.(p)}><DeleteIcon fontSize="small" /></IconButton>
              </Tooltip>
            </>
          )}
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: 3, rowGap: 0.5, mb: 1.5 }}>
          {datos.map(([k, v]) => (
            <Typography key={k} sx={{ fontSize: 14 }}>
              <Box component="span" sx={{ color: "#64748b" }}>{k}: </Box><b>{v}</b>
            </Typography>
          ))}
        </Box>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" }, gap: 1.5 }}>
          {DOCUMENTOS.map((d) => renderDocumento(p, d))}
        </Box>
        {esAdmin && renderFormatos(p)}
        {/* Las 3 palomitas: administración las pone; el vendedor solo las ve */}
        <Box sx={{ display: "flex", flexDirection: { xs: "column", md: "row" }, gap: { xs: 0.5, md: 3 }, mt: 1.5, pt: 1, borderTop: "1px solid #e2e8f0" }}>
          {PALOMITAS.map(({ cual, nombre }) => {
            const fecha = p.palomitas[cual];
            return (
              <FormControlLabel
                key={cual}
                control={
                  <Checkbox
                    color="success"
                    checked={!!fecha}
                    disabled={!esAdmin || ocupado !== null || (cual === "documentos" && !completo && !fecha)}
                    onChange={(e) => palomear(p, cual, e.target.checked)}
                    sx={{ "&.Mui-checked, &.Mui-checked.Mui-disabled": { color: "#22c55e" } }}
                  />
                }
                label={
                  <Typography sx={{ fontSize: 14, fontWeight: 700, color: fecha ? "#15803d" : "#475569" }}>
                    {nombre}
                    {fecha && <Box component="span" sx={{ fontWeight: 400 }}> · {new Date(fecha).toLocaleDateString("es-MX")}</Box>}
                  </Typography>
                }
              />
            );
          })}
        </Box>
      </Paper>
    );
  };

  const seccion = (titulo: string, lista: PlanDocumentacion[]) =>
    lista.length > 0 && (
      <Box sx={{ mb: 3 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>{titulo} ({lista.length})</Typography>
        {lista.map(renderPlan)}
      </Box>
    );

  if (cargando) return <Box sx={{ textAlign: "center", py: 4 }}><CircularProgress size={28} /></Box>;

  const pendientes = planes.filter((p) => !p.contrato_listo);
  const revisados = pendientes.filter((p) => p.palomitas.documentos);
  const completos = pendientes.filter((p) => !p.palomitas.documentos && buenos(p) === DOCUMENTOS.length);
  const incompletos = pendientes.filter((p) => !p.palomitas.documentos && buenos(p) < DOCUMENTOS.length);

  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      {aviso && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setAviso(null)}>{aviso}</Alert>}

      {planes.length === 0 && !error && (
        <Paper sx={{ p: 4, textAlign: "center", color: "#64748b" }}>
          {esAdmin ? "No hay planes pendientes de documentación." : "Aquí van a aparecer los planes que vendas, para que subas sus documentos."}
        </Paper>
      )}

      {esAdmin ? (
        <>
          {seccion("POR REVISAR", completos)}
          {seccion("FALTA FÍSICO O CAD", revisados)}
          {seccion("FALTAN DOCUMENTOS", incompletos)}
        </>
      ) : (
        <>
          {seccion("POR SUBIR", incompletos)}
          {seccion("EN REVISIÓN", completos)}
          {seccion("FALTA FÍSICO O CAD", revisados)}
          {seccion("LISTOS", planes.filter((p) => p.contrato_listo))}
        </>
      )}

      <Dialog open={foto !== null} onClose={() => setFoto(null)} maxWidth="lg">
        <DialogTitle>{foto?.titulo}</DialogTitle>
        <DialogContent>
          {foto && <Box component="img" src={foto.url} alt={foto.titulo} sx={{ maxWidth: "100%", display: "block" }} />}
        </DialogContent>
        <DialogActions><Button onClick={() => setFoto(null)}>Cerrar</Button></DialogActions>
      </Dialog>

      <Dialog open={regresando !== null} onClose={() => setRegresando(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Regresar {regresando?.nombre}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus fullWidth multiline minRows={2} sx={{ mt: 1 }}
            label="¿Qué está mal?" placeholder="Ej. la foto sale borrosa"
            value={motivo} onChange={(e) => setMotivo(e.target.value)} inputProps={{ maxLength: 300 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRegresando(null)}>Cancelar</Button>
          <Button variant="contained" color="error" disabled={!motivo.trim()} onClick={regresar}>Regresar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default DocumentacionPlanes;
