import React from "react";
import { Box, Menu, MenuItem } from "@mui/material";
import { ESTADOS_ACTIVACION, ESTILO_ESTADO } from "../utils/estadosActivacion";

// Menú de la columna Activación (EquiposTelcel y AltaImeis): muestra los estados
// con su color y marca el actual. Quien lo usa hace el POST en onElegir.
type Props = {
  anchorEl: HTMLElement | null;
  estadoActual: string | null;
  onClose: () => void;
  onElegir: (estado: string) => void;
};

const MenuEstadoActivacion = ({ anchorEl, estadoActual, onClose, onElegir }: Props) => (
  <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={onClose}>
    {ESTADOS_ACTIVACION.map((est) => {
      const st = ESTILO_ESTADO[est];
      return (
        <MenuItem key={est} selected={estadoActual === est} onClick={() => onElegir(est)}>
          <Box
            component="span"
            sx={{
              bgcolor: st.bg,
              color: st.color,
              borderRadius: 1,
              px: 1.5,
              py: 0.5,
              minWidth: 130,
              textAlign: "center",
              fontWeight: 700,
              fontSize: 13,
              textTransform: "uppercase",
            }}
          >
            {st.label}
          </Box>
        </MenuItem>
      );
    })}
  </Menu>
);

export default MenuEstadoActivacion;
