import React, { useEffect, useState } from 'react';
import { Alert, Box, Paper, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import axios from 'axios';
import HistorialRecargas, { Movimiento } from './HistorialRecargas';

type Compania = 'telcel' | 'yovoy';

// Todos los movimientos de la compañía, de todos los módulos, como en el Excel. Se actualiza solo.
const HistorialGeneral: React.FC = () => {
  const [compania, setCompania] = useState<Compania>('telcel');
  const [movimientos, setMovimientos] = useState<Movimiento[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    const cargar = () => axios.get<Movimiento[]>('/api/recargas/historial', {
      params: { compania }, headers: { Authorization: `Bearer ${localStorage.getItem('token') ?? ''}` },
    })
      .then(({ data }) => { if (vigente) { setMovimientos(data); setError(false); } })
      .catch(() => { if (vigente) setError(true); });
    cargar();
    const reloj = setInterval(() => { if (!document.hidden) cargar(); }, 60000);
    return () => { vigente = false; clearInterval(reloj); };
  }, [compania]);

  const saldo = movimientos?.[0]?.saldo ?? null;   // vienen del más nuevo al más viejo
  return (
    <Box>
      <ToggleButtonGroup
        exclusive fullWidth size="small" value={compania} sx={{ mb: 1.5, bgcolor: '#fff' }}
        onChange={(_, v) => { if (v) { setMovimientos(null); setError(false); setCompania(v); } }}
      >
        <ToggleButton value="telcel" sx={{ fontWeight: 700 }}>Telcel</ToggleButton>
        <ToggleButton value="yovoy" sx={{ fontWeight: 700 }}>YOVOY</ToggleButton>
      </ToggleButtonGroup>
      {error && <Alert severity="error" sx={{ mb: 1.5 }}>No se pudo cargar el historial. Actualiza la página.</Alert>}
      {saldo !== null && (
        <Typography sx={{ mb: 1, fontSize: 14, color: '#475569' }}>
          Saldo en el teléfono principal:{' '}
          <b style={{ color: '#0f172a' }}>${saldo.toLocaleString('es-MX', { maximumFractionDigits: 2 })}</b>
        </Typography>
      )}
      {(movimientos || !error) && (
        <Paper variant="outlined" sx={{ borderRadius: 2, overflowX: 'auto' }}>
          <HistorialRecargas movimientos={movimientos} />
        </Paper>
      )}
    </Box>
  );
};

export default HistorialGeneral;
