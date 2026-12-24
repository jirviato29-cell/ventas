import React, { useEffect, useState } from 'react';
import { Box, Paper, Typography } from '@mui/material';
import axios from 'axios';

interface Linea { nombre: string; debe: number; por_revisar?: number; detalle: string }
interface Deuda { modulo: string; total: number; lineas: Linea[] }

const pesos = (n: number) => `$${n.toLocaleString('es-MX', { maximumFractionDigits: 2 })}`;

// Lo que debe de recargas el módulo de quien entra, arriba de TICKETS DE VENTA.
const FranjaRecargas: React.FC = () => {
  const [deuda, setDeuda] = useState<Deuda | null>(null);

  useEffect(() => {
    let vigente = true;
    axios.get<Deuda>('/api/recargas/mi-modulo', {
      headers: { Authorization: `Bearer ${localStorage.getItem('token') ?? ''}` },
    })
      .then(({ data }) => { if (vigente && data && Array.isArray(data.lineas)) setDeuda(data); })
      .catch(() => { /* sin dato no se muestra nada */ });
    return () => { vigente = false; };
  }, []);

  if (!deuda) return null;
  const debe = deuda.total > 0;
  return (
    <Paper variant="outlined" sx={{
      mb: 1.5, p: { xs: 1.5, sm: 2 }, borderRadius: 2, display: 'flex', flexWrap: 'wrap', alignItems: 'center',
      columnGap: 4, rowGap: 1, bgcolor: debe ? '#fff7ed' : '#f0fdf4', borderColor: debe ? '#fdba74' : '#86efac',
    }}>
      <Box>
        <Typography sx={{ fontSize: 13, fontWeight: 600, color: '#475569' }}>
          Recargas que debe {deuda.modulo}
        </Typography>
        <Typography sx={{ fontSize: 26, fontWeight: 800, lineHeight: 1.15, color: debe ? '#9a3412' : '#166534' }}>
          {debe ? pesos(deuda.total) : 'Sin deuda'}
        </Typography>
      </Box>
      {debe && (
        <Box sx={{ flex: 1, minWidth: 240 }}>
          {deuda.lineas.map((l) => (
            <Box key={`${l.nombre}-${l.detalle}`} sx={{ py: 0.25, maxWidth: 420 }}>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'baseline' }}>
              <Typography sx={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{l.nombre}</Typography>
              <Typography sx={{ fontSize: 13, color: '#475569', flex: 1 }}>{l.detalle}</Typography>
              <Typography sx={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{pesos(l.debe)}</Typography>
              </Box>
              {!!l.por_revisar && (
                <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#166534' }}>
                  ✓ Pagaste {pesos(l.por_revisar)}, falta que lo revisen
                </Typography>
              )}
            </Box>
          ))}
        </Box>
      )}
    </Paper>
  );
};

export default FranjaRecargas;
