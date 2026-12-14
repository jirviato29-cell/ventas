import React, { useEffect, useState } from "react";
import {
  Alert, Autocomplete, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, TextField, Typography,
} from "@mui/material";
import axios from "axios";
import { authH } from "./MisDatosPerfil";
import { mensajeError } from "./MisSolicitudesVacaciones";
import { refrescarBuzon } from "./useBuzonPlanes";

// Ventana para mandar el plan de un chat de WhatsApp al BUZÓN DE PLANES de alguien
// (o pasarlo a otra persona si ya estaba asignado). Solo admin.

export const API_BUZON = "/api/buzon-planes";

export interface PersonaBuzon {
  id: number;
  username: string;
  nombre: string;
  rol: string;
  modulo: string | null;
  ya_asignado: boolean;
}

export interface ResultadoAsignar {
  plan_id: number;
  nuevo: boolean;
  reasignado: boolean;
  asignado_a: string;
  copiadas: number;
  no_disponibles: number;
}

interface Props {
  abierto: boolean;
  conversacionId: number | null;
  cliente: string;
  asignadoActualId?: number | null;
  onCerrar: () => void;
  onListo: (r: ResultadoAsignar) => void;
}

const AsignarPlanDialog: React.FC<Props> = ({ abierto, conversacionId, cliente, asignadoActualId, onCerrar, onListo }) => {
  const [personas, setPersonas] = useState<PersonaBuzon[]>([]);
  const [cargando, setCargando] = useState(false);
  const [elegida, setElegida] = useState<PersonaBuzon | null>(null);
  const [nota, setNota] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setElegida(null);
    setNota("");
    setError(null);
    setCargando(true);
    axios
      .get<PersonaBuzon[]>(`${API_BUZON}/personas`, { headers: authH() })
      .then((r) => setPersonas(r.data))
      .catch((e) => setError(mensajeError(e, "No se pudo cargar la lista de personas")))
      .finally(() => setCargando(false));
  }, [abierto]);

  const asignar = async () => {
    if (!elegida || conversacionId === null) return;
    setEnviando(true);
    setError(null);
    try {
      const r = await axios.post<ResultadoAsignar>(
        `${API_BUZON}/asignar`,
        { conversacion_id: conversacionId, usuario_id: elegida.id, nota: nota.trim() || null },
        { headers: authH() },
      );
      refrescarBuzon();
      onListo(r.data);
    } catch (e) {
      setError(mensajeError(e, "No se pudo asignar el plan"));
    } finally {
      setEnviando(false);
    }
  };

  const reasignando = !!asignadoActualId;

  return (
    <Dialog open={abierto} onClose={enviando ? undefined : onCerrar} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 800 }}>{reasignando ? "Pasar el plan a otra persona" : "Asignar plan"}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {cliente}: le llegan la ficha y las fotos que mandó el cliente, y te puede contestar con texto e imágenes.
        </Typography>
        {cargando ? (
          <Box sx={{ textAlign: "center", py: 2 }}><CircularProgress size={24} /></Box>
        ) : (
          <Autocomplete
            options={personas.filter((p) => p.id !== asignadoActualId)}
            value={elegida}
            onChange={(_, v) => setElegida(v)}
            groupBy={(p) => (p.ya_asignado ? "Ya han recibido planes" : "Todo el equipo")}
            getOptionLabel={(p) => `${p.nombre} (${p.username})`}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            renderOption={(props, p) => (
              <li {...props} key={p.id}>
                <Box>
                  <Typography variant="body2" fontWeight={700}>{p.nombre}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {p.username} · {p.rol}{p.modulo ? ` · ${p.modulo}` : ""}
                  </Typography>
                </Box>
              </li>
            )}
            renderInput={(p) => <TextField {...p} label="¿A quién?" placeholder="Escribe un nombre" autoFocus />}
          />
        )}
        <TextField
          fullWidth
          multiline
          minRows={2}
          maxRows={5}
          sx={{ mt: 2 }}
          label="Nota (opcional)"
          placeholder="Ej. revísale el buró y hazle la cotización"
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          inputProps={{ maxLength: 1000 }}
        />
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCerrar} disabled={enviando}>Cancelar</Button>
        <Button variant="contained" onClick={asignar} disabled={!elegida || enviando}>
          {enviando ? "Copiando fotos…" : elegida ? `Asignar a ${elegida.nombre.split(" ")[0]}` : "Asignar"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AsignarPlanDialog;
