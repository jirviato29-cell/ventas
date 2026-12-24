import React, { useEffect, useState } from 'react';
import { Box, Checkbox, InputAdornment, TextField, Typography } from '@mui/material';
import axios from 'axios';

interface Debe { nombre: string; debe: number }
type Pagos = Record<string, string>;

// Lo palomeado se guarda en "para quién" como "PONCE NUEVO $600, RAMIREZ $600" (ver app/recargas_cortes.py).
// Regresa null si el texto se escribió a mano.
export const leerPagos = (para: string): Pagos | null => {
  const pagos: Pagos = {};
  for (const parte of para.split(', ')) {
    const m = parte.match(/^(.+) \$(\d*(?:\.\d{0,2})?)$/);
    if (!m) return null;
    pagos[m[1]] = m[2];
  }
  return pagos;
};

const PagosMayoreo: React.FC<{
  para: string;
  onChange: (cantidad: string, para: string) => void;
}> = ({ para, onChange }) => {
  const [deben, setDeben] = useState<Debe[]>([]);

  useEffect(() => {
    let vigente = true;
    axios.get<Debe[]>('/api/recargas/en-mi-corte', {
      headers: { Authorization: `Bearer ${localStorage.getItem('token') ?? ''}` },
    })
      .then(({ data }) => { if (vigente && Array.isArray(data)) setDeben(data); })
      .catch(() => { /* sin lista, el corte se llena a mano como siempre */ });
    return () => { vigente = false; };
  }, []);

  const pagos = leerPagos(para) ?? {};
  const poner = (nuevos: Pagos) => {
    const total = Object.values(nuevos).reduce((t, v) => t + (Number(v) || 0), 0);
    onChange(String(Math.round(total * 100) / 100), Object.entries(nuevos).map(([n, v]) => `${n} $${v}`).join(', '));
  };
  const palomear = (d: Debe) => {
    const nuevos = { ...pagos };
    if (d.nombre in nuevos) delete nuevos[d.nombre];
    else nuevos[d.nombre] = String(d.debe);
    poner(nuevos);
  };

  // Lo ya guardado en el corte siempre se ve, aunque la lista no cargue
  const lista = [
    ...deben,
    ...Object.keys(pagos).filter((n) => !deben.some((d) => d.nombre === n))
      .map((n) => ({ nombre: n, debe: Number(pagos[n]) || 0 })),
  ];
  if (lista.length === 0) return null;

  return (
    <Box sx={{ mb: 1 }}>
      <Typography sx={{ fontSize: 13, color: '#334155', mb: 0.5 }}>Palomea quién te está pagando:</Typography>
      {lista.map((d) => {
        const marcado = d.nombre in pagos;
        return (
          <Box key={d.nombre} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minHeight: 44 }}>
            <Checkbox checked={marcado} onChange={() => palomear(d)} inputProps={{ 'aria-label': d.nombre }}
              sx={{ color: '#FF6600', '&.Mui-checked': { color: '#FF6600' } }} />
            <Box sx={{ flex: 1, cursor: 'pointer' }} onClick={() => palomear(d)}>
              <Typography sx={{ fontSize: 14, fontWeight: 700, color: '#0f172a', lineHeight: 1.2 }}>{d.nombre}</Typography>
              <Typography sx={{ fontSize: 12, color: '#475569' }}>Debe ${d.debe.toLocaleString('es-MX')}</Typography>
            </Box>
            {marcado && (
              <TextField size="small" value={pagos[d.nombre]} sx={{ width: 120, bgcolor: 'white' }}
                inputProps={{ inputMode: 'decimal', 'aria-label': `Cuánto paga ${d.nombre}` }}
                InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }}
                onChange={(e) => {
                  if (/^\d*(\.\d{0,2})?$/.test(e.target.value)) poner({ ...pagos, [d.nombre]: e.target.value });
                }} />
            )}
          </Box>
        );
      })}
    </Box>
  );
};

export default PagosMayoreo;
