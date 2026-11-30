import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  FormControlLabel,
  InputAdornment,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import SearchIcon from "@mui/icons-material/Search";
import axios from "axios";
import { authH } from "./MisDatosPerfil";

// Pestaña "Tomadas" (solo admin): vacaciones y días extra ya disfrutados (tomada, o autorizada que ya
// terminó; el backend la manda como "tomada"), con su constancia PDF.
// GET /api/vacaciones/tomadas (lista) y GET /api/vacaciones/{id}/constancia (PDF hecho en el backend).
// Por defecto solo lo pedido por el sistema; la casilla agrega lo cargado de Excel/historial
// (incluir_anteriores=true). El PDF sirve para cualquiera de los dos.

interface Tomada {
  id: number;
  clave: string;
  nombre_completo: string | null;
  modulos: string[];
  tipo: string | null; // vacaciones | dia_extra
  fecha_inicio: string;
  fecha_fin: string;
  dias: number | null;
  estado: string | null; // siempre "tomada": el backend solo manda lo ya disfrutado
}

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

const fechaCorta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const numero = (n: number) => n.toLocaleString("es-MX", { maximumFractionDigits: 1 });
const nombreMes = (ym: string) => `${MESES[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

// Para buscar sin importar mayúsculas ni acentos
const sinAcentos = (texto: string) =>
  texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().trim();

// Meses (YYYY-MM) que toca un periodo, del de inicio al de fin
const mesesDe = (inicio: string, fin: string) => {
  const meses: string[] = [];
  let anio = Number(inicio.slice(0, 4));
  let mes = Number(inicio.slice(5, 7));
  const hasta = fin.slice(0, 7);
  for (let i = 0; i < 24; i++) {
    const ym = `${anio}-${String(mes).padStart(2, "0")}`;
    meses.push(ym);
    if (ym >= hasta) break;
    mes += 1;
    if (mes > 12) {
      mes = 1;
      anio += 1;
    }
  }
  return meses;
};

// Mismos colores que las fichas de Estado del historial
const ESTILO_ESTADO: Record<string, { texto: string; fondo: string }> = {
  tomada: { texto: "Tomada", fondo: "#6A1B9A" },
  autorizada: { texto: "Autorizada", fondo: "#2E7D32" },
};

const celdaEncabezadoSx = { fontSize: 13, px: 1, whiteSpace: "nowrap" };
const celdaSx = { fontSize: 13, px: 1, py: 0.75 };
const COLUMNAS = 8;

const VacacionesTomadas: React.FC = () => {
  const [filas, setFilas] = useState<Tomada[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [mes, setMes] = useState("");
  const [imprimiendo, setImprimiendo] = useState<number | null>(null);
  const [errorPdf, setErrorPdf] = useState<string | null>(null);
  const [incluirAnteriores, setIncluirAnteriores] = useState(false);
  const [actualizando, setActualizando] = useState(false);

  useEffect(() => {
    let vivo = true;
    setActualizando(true);
    setError(null);
    axios
      .get<Tomada[]>("/api/vacaciones/tomadas", {
        headers: authH(),
        params: { incluir_anteriores: incluirAnteriores },
      })
      .then((r) => vivo && setFilas(r.data))
      .catch(() => vivo && setError("No se pudieron cargar las vacaciones disfrutadas."))
      .finally(() => {
        if (vivo) {
          setCargando(false);
          setActualizando(false);
        }
      });
    return () => {
      vivo = false;
    };
  }, [incluirAnteriores]);

  // Meses con algún periodo, el más reciente primero
  const mesesDisponibles = useMemo(() => {
    const todos = new Set<string>();
    filas.forEach((f) => mesesDe(f.fecha_inicio, f.fecha_fin).forEach((m) => todos.add(m)));
    return Array.from(todos).sort().reverse();
  }, [filas]);

  // El backend ya las manda de la más reciente a la más vieja
  const visibles = useMemo(() => {
    const filtro = sinAcentos(busqueda);
    return filas.filter(
      (f) =>
        (!filtro ||
          sinAcentos(f.clave).includes(filtro) ||
          sinAcentos(f.nombre_completo ?? "").includes(filtro) ||
          String(f.id) === filtro) &&
        (!mes || mesesDe(f.fecha_inicio, f.fecha_fin).includes(mes))
    );
  }, [filas, busqueda, mes]);

  const imprimir = async (f: Tomada) => {
    setErrorPdf(null);
    setImprimiendo(f.id);
    // La pestaña se abre antes de esperar al PDF para que el navegador no la bloquee
    const ventana = window.open("", "_blank");
    try {
      const r = await axios.get(`/api/vacaciones/${f.id}/constancia`, { headers: authH(), responseType: "blob" });
      const url = URL.createObjectURL(new Blob([r.data], { type: "application/pdf" }));
      if (ventana) {
        ventana.location.href = url;
      } else {
        const a = document.createElement("a");
        a.href = url;
        a.download = `constancia_${f.clave}_${f.id}.pdf`;
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      ventana?.close();
      setErrorPdf(`No se pudo generar la constancia del folio ${f.id}.`);
    } finally {
      setImprimiendo(null);
    }
  };

  // Todos los hooks van arriba: este return no puede quedar antes de ninguno
  if (cargando) {
    return (
      <Box sx={{ textAlign: "center", py: 6 }}>
        <CircularProgress size={28} />
      </Box>
    );
  }

  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {errorPdf && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErrorPdf(null)}>
          {errorPdf}
        </Alert>
      )}

      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center", mb: 2 }}>
        <TextField
          size="small"
          placeholder="Buscar por nombre o ID"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          sx={{ width: { xs: "100%", sm: 320 } }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
        <TextField
          select
          size="small"
          label="Mes"
          value={mes}
          onChange={(e) => setMes(e.target.value)}
          InputLabelProps={{ shrink: true }}
          SelectProps={{ displayEmpty: true }}
          sx={{ width: { xs: "100%", sm: 200 } }}
        >
          <MenuItem value="">Todos los meses</MenuItem>
          {mesesDisponibles.map((m) => (
            <MenuItem key={m} value={m}>
              {nombreMes(m)}
            </MenuItem>
          ))}
        </TextField>
        <FormControlLabel
          control={
            <Checkbox
              size="small"
              checked={incluirAnteriores}
              disabled={actualizando}
              onChange={(e) => {
                // El mes elegido puede no existir en la otra lista
                setMes("");
                setIncluirAnteriores(e.target.checked);
              }}
            />
          }
          label="Mostrar anteriores (Excel/historial)"
          sx={{ mr: 0, "& .MuiFormControlLabel-label": { fontSize: 14, color: "#475569" } }}
        />
        {actualizando && <CircularProgress size={16} />}
        <Typography sx={{ fontSize: 12, color: "#64748b" }}>
          {visibles.length} {visibles.length === 1 ? "periodo" : "periodos"} · Más recientes primero
        </Typography>
      </Box>

      <TableContainer component={Paper} sx={{ width: "100%", overflowX: "auto" }}>
        <Table size="small" sx={{ minWidth: { xs: 760, md: 0 } }}>
          <TableHead>
            <TableRow>
              <TableCell sx={celdaEncabezadoSx}>ID</TableCell>
              <TableCell sx={celdaEncabezadoSx}>Nombre</TableCell>
              <TableCell sx={celdaEncabezadoSx}>Módulo</TableCell>
              <TableCell sx={celdaEncabezadoSx}>Tipo</TableCell>
              <TableCell sx={celdaEncabezadoSx}>Periodo</TableCell>
              <TableCell align="center" sx={celdaEncabezadoSx}>Días</TableCell>
              <TableCell align="center" sx={celdaEncabezadoSx}>Estado</TableCell>
              <TableCell align="center" sx={celdaEncabezadoSx}>Constancia</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {visibles.length === 0 ? (
              <TableRow>
                <TableCell colSpan={COLUMNAS} align="center" sx={{ py: 3, fontSize: 14, color: "#94a3b8" }}>
                  {filas.length === 0
                    ? incluirAnteriores
                      ? "No hay periodos ya disfrutados."
                      : "No hay periodos del sistema ya disfrutados. Prende \"Mostrar anteriores\" para ver los de Excel/historial."
                    : "Nada coincide con la búsqueda."}
                </TableCell>
              </TableRow>
            ) : (
              visibles.map((f) => {
                const estado = ESTILO_ESTADO[f.estado ?? ""] ?? { texto: f.estado ?? "—", fondo: "#616161" };
                const extra = f.tipo === "dia_extra";
                return (
                  <TableRow key={f.id} hover>
                    <TableCell sx={{ ...celdaSx, fontWeight: 700 }}>{f.id}</TableCell>
                    <TableCell sx={celdaSx}>
                      <Typography sx={{ fontSize: 13, fontWeight: 600, color: "#1e293b", lineHeight: 1.2 }}>
                        {f.nombre_completo ?? f.clave}
                      </Typography>
                      <Typography sx={{ fontSize: 11, color: "#64748b" }}>{f.clave}</Typography>
                    </TableCell>
                    <TableCell sx={{ ...celdaSx, whiteSpace: "nowrap" }}>{f.modulos.join(", ") || "—"}</TableCell>
                    <TableCell sx={{ ...celdaSx, whiteSpace: "nowrap", color: extra ? "#EF6C00" : "#1e293b", fontWeight: 600 }}>
                      {extra ? "Día extra" : "Vacaciones"}
                    </TableCell>
                    <TableCell sx={{ ...celdaSx, whiteSpace: "nowrap" }}>
                      {fechaCorta(f.fecha_inicio)} – {fechaCorta(f.fecha_fin)}
                    </TableCell>
                    <TableCell align="center" sx={celdaSx}>{f.dias == null ? "—" : numero(f.dias)}</TableCell>
                    <TableCell align="center" sx={celdaSx}>
                      <Chip
                        size="small"
                        label={estado.texto}
                        sx={{ bgcolor: estado.fondo, color: "#fff", fontWeight: 700, fontSize: 12 }}
                      />
                    </TableCell>
                    <TableCell align="center" sx={celdaSx}>
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={
                          imprimiendo === f.id ? <CircularProgress size={14} color="inherit" /> : <PictureAsPdfIcon />
                        }
                        disabled={imprimiendo !== null}
                        onClick={() => imprimir(f)}
                        sx={{ whiteSpace: "nowrap", fontWeight: 700 }}
                      >
                        IMPRIMIR PDF
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};

export default VacacionesTomadas;
