import React, { useEffect, useState } from "react";
import {
  Alert, Box, CircularProgress, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Typography,
} from "@mui/material";
import DirectionsCarIcon from "@mui/icons-material/DirectionsCar";
import axios from "axios";
import { calcularComision } from "../data/comisionesTabulador";
import { API_DOCUMENTACION } from "./usePlanesDocumentacion";

// ESTATUS DEL PLAN (asesor y encargado): en qué va cada plan que vendió y cuáles ya se le pagaron.
// La etapa la calcula el servidor (planes_documentacion.py, _etapa).

interface Plan {
  id: number;
  fecha: string | null;
  linea: string | null;
  cuenta: string | null;
  clasificacion: string | null;
  categoria: string | null;
  tipo_plan: string | null;
}
interface PlanEnProceso extends Plan { etapa: number; detalle: string }
interface PlanPagado extends Plan { fecha_pago: string | null }

const ETAPAS = [
  "Recepción de documentos",
  "Revisión de documentos",
  "Entrega a CAD y revisión de Telcel",
  "Listo para pagar",
];
const EMOJIS = ["📄", "🔍", "🏢", "💰"];   // uno por etapa, en el orden de ETAPAS
const VERDE = "#22c55e";
const NARANJA = "#f97316";
const GRIS = "#cbd5e1";

/** Centro de cada estación, en % del ancho. */
const posicion = (etapa: number) => ((etapa - 0.5) / ETAPAS.length) * 100;
const fechaCorta = (f: string | null) => (f ? new Date(f).toLocaleDateString("es-MX") : "-");

const Pista: React.FC<{ etapa: number }> = ({ etapa }) => {
  const meta = etapa === ETAPAS.length;
  const color = meta ? VERDE : NARANJA;
  return (
    <Box role="img" aria-label={`Etapa ${etapa} de ${ETAPAS.length}: ${ETAPAS[etapa - 1]}`} sx={{ width: "100%" }}>
      <Box sx={{ position: "relative", height: 78 }}>
        <Box
          sx={{
            position: "absolute", top: 0, left: `${posicion(etapa)}%`, transform: "translateX(-50%)",
            display: "flex", alignItems: "center", fontSize: 17, lineHeight: 1,
          }}
        >
          {meta && <span aria-hidden>🏁</span>}
          <DirectionsCarIcon sx={{ fontSize: 34, color: NARANJA }} />
          {meta && <span aria-hidden>🏁</span>}
        </Box>
        <Box sx={{ position: "absolute", top: 54, height: 6, borderRadius: 3, bgcolor: GRIS, left: `${posicion(1)}%`, right: `${posicion(1)}%` }} />
        <Box sx={{ position: "absolute", top: 54, height: 6, borderRadius: 3, bgcolor: color, left: `${posicion(1)}%`, width: `${posicion(etapa) - posicion(1)}%` }} />
        {ETAPAS.map((nombre, i) => {
          const n = i + 1;
          const hecha = n < etapa || meta;
          return (
            <Box
              key={nombre}
              sx={{
                position: "absolute", top: 37, left: `${posicion(n)}%`, transform: "translateX(-50%)",
                width: 40, height: 40, boxSizing: "border-box", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 20, lineHeight: 1, border: "3px solid",
                borderColor: hecha ? VERDE : n === etapa ? NARANJA : GRIS,
                bgcolor: hecha ? "#dcfce7" : n === etapa ? "#ffedd5" : "#fff",
                "& > span": { filter: hecha || n === etapa ? "none" : "grayscale(1)", opacity: hecha || n === etapa ? 1 : 0.45 },
              }}
            >
              <span aria-hidden>{EMOJIS[i]}</span>
            </Box>
          );
        })}
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${ETAPAS.length}, 1fr)`, mt: 0.5 }}>
        {ETAPAS.map((nombre, i) => (
          <Typography
            key={nombre}
            sx={{ fontSize: { xs: 11, sm: 13 }, lineHeight: 1.2, textAlign: "center", px: 0.5, fontWeight: i + 1 === etapa ? 700 : 400, color: i + 1 === etapa ? "#1e293b" : "#64748b" }}
          >
            {meta && i + 1 === etapa && <Box component="span" sx={{ display: "block", color: "#15803d", fontWeight: 800 }}>¡META!</Box>}
            {i + 1}. {nombre}
          </Typography>
        ))}
      </Box>
    </Box>
  );
};

const EstatusPlanes: React.FC = () => {
  const [datos, setDatos] = useState<{ en_proceso: PlanEnProceso[]; pagados: PlanPagado[] } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let activo = true;
    axios
      .get(`${API_DOCUMENTACION}/estatus`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      .then((r) => { if (activo) setDatos(r.data); })
      .catch(() => { if (activo) setError(true); });
    return () => { activo = false; };
  }, []);

  if (error) return <Alert severity="error">No se pudo cargar el estatus de tus planes. Recarga la página.</Alert>;
  if (!datos) return <Box sx={{ textAlign: "center", py: 4 }}><CircularProgress size={28} /></Box>;

  return (
    <Box>
      <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>EN PROCESO ({datos.en_proceso.length})</Typography>
      {datos.en_proceso.length === 0 && (
        <Paper sx={{ p: 3, mb: 2, textAlign: "center", color: "#64748b" }}>No tienes planes en proceso.</Paper>
      )}
      {datos.en_proceso.map((p) => (
        <Paper key={p.id} sx={{ p: 2, mb: 2, display: "flex", flexDirection: { xs: "column", md: "row" }, alignItems: { md: "center" }, gap: 2 }}>
          <Box sx={{ width: { md: 250 }, flexShrink: 0 }}>
            <Typography sx={{ fontWeight: 700, fontSize: 18 }}>{p.linea || "Sin línea"}</Typography>
            <Typography sx={{ fontSize: 14, color: "#475569" }}>Cuenta: <b>{p.cuenta || "-"}</b></Typography>
            <Typography sx={{ fontSize: 13, color: "#64748b" }}>{p.clasificacion ?? "Plan"} · {fechaCorta(p.fecha)}</Typography>
            <Typography sx={{ fontSize: 14, fontWeight: 600, mt: 0.5, color: p.etapa === ETAPAS.length ? "#15803d" : "#c2410c" }}>{p.detalle}</Typography>
          </Box>
          <Pista etapa={p.etapa} />
        </Paper>
      ))}

      <Typography variant="h6" sx={{ fontWeight: 700, mt: 3, mb: 1 }}>PLANES PAGADOS ({datos.pagados.length})</Typography>
      {datos.pagados.length === 0 ? (
        <Paper sx={{ p: 3, textAlign: "center", color: "#64748b" }}>Todavía no tienes planes pagados.</Paper>
      ) : (
        <TableContainer component={Paper}>
          <Table size="small">
            <TableHead>
              <TableRow>
                {["Línea", "Cuenta", "Plan", "Tipo", "Fecha de venta", "Comisión", "Fecha de pago"].map((t) => (
                  <TableCell key={t} sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>{t}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {datos.pagados.map((p) => {
                const comision = calcularComision(p.categoria ?? "", p.clasificacion ?? "", p.tipo_plan ?? "", p.fecha);
                return (
                  <TableRow key={p.id}>
                    <TableCell>{p.linea || "-"}</TableCell>
                    <TableCell>{p.cuenta || "-"}</TableCell>
                    <TableCell>{p.clasificacion ?? "-"}</TableCell>
                    <TableCell>{p.tipo_plan ?? "-"} · {p.categoria ?? "-"}</TableCell>
                    <TableCell>{fechaCorta(p.fecha)}</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>{comision == null ? "-" : `$${comision}`}</TableCell>
                    <TableCell>{fechaCorta(p.fecha_pago)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
};

export default EstatusPlanes;
