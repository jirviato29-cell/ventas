import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Checkbox, CircularProgress, Paper, Typography } from '@mui/material';
import axios from 'axios';

const API = '/api/recargas';
const authH = () => ({ Authorization: `Bearer ${localStorage.getItem('token') ?? ''}` });
const pesos = (n: number) => `$${n.toLocaleString('es-MX', { maximumFractionDigits: 2 })}`;
const fmtFecha = (iso: string) => iso.split('-').reverse().join('/');

interface Opcion { id: number; fecha: string; persona: string | null; debe: number; sugerida: boolean }
interface Canal { canal: 'telcel' | 'yovoy' | 'mayoreo'; monto: number; opciones: Opcion[] }
interface Corte {
  id: number; modulo: string; fecha: string; centro_pagos: number; para: string | null; canales: Canal[];
}
const NOMBRE = { telcel: 'Recargas Telcel', yovoy: 'Recargas YOVOY', mayoreo: 'Recargas Mayoreo' };

// PENDIENTES: quien revisa elige qué recargas paga el dinero del corte y le da palomita.
const PendientesRecargas: React.FC<{ onCantidad: (n: number) => void; onRevisado: () => void }> = ({
  onCantidad, onRevisado,
}) => {
  const [cortes, setCortes] = useState<Corte[] | null>(null);
  const [elegidas, setElegidas] = useState<Record<number, number[]>>({});
  const [guardando, setGuardando] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  const cargar = useCallback(async () => {
    try {
      const { data } = await axios.get<Corte[]>(`${API}/por-revisar`, { headers: authH() });
      setCortes(data);
      onCantidad(data.length);
      // Sale marcado lo que sugiere el sistema; lo que la persona ya movió se respeta
      setElegidas((antes) => Object.fromEntries(data.map((c) => {
        const opciones = c.canales.flatMap((k) => k.opciones);
        return [c.id, c.id in antes
          ? antes[c.id].filter((id) => opciones.some((o) => o.id === id))
          : opciones.filter((o) => o.sugerida).map((o) => o.id)];
      })));
    } catch {
      setError('No se pudieron cargar las recargas pendientes.');
    }
  }, [onCantidad]);

  useEffect(() => { cargar(); }, [cargar]);

  const elegir = (corte: number, id: number) => setElegidas((e) => {
    const actual = e[corte] ?? [];
    return { ...e, [corte]: actual.includes(id) ? actual.filter((x) => x !== id) : [...actual, id] };
  });

  const palomita = async (c: Corte, descuenta: number) => {
    setGuardando(c.id);
    setError('');
    setAviso('');
    try {
      await axios.put(`${API}/cortes/${c.id}/revisar`, { recargas: elegidas[c.id] ?? [] }, { headers: authH() });
      setAviso(descuenta > 0
        ? `${c.modulo}: se descontaron ${pesos(descuenta)} de su deuda.`
        : `${c.modulo}: revisado, sin descontar nada.`);
      onRevisado();
    } catch (e: any) {
      const d = e?.response?.data?.detail;
      setError(typeof d === 'string' ? d : 'No se pudo guardar. Intenta otra vez.');
    } finally {
      await cargar();
      setGuardando(null);
    }
  };

  if (!cortes) {
    return error ? <Alert severity="error" sx={{ m: 2 }}>{error}</Alert>
      : <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress size={28} /></Box>;
  }

  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError('')}>{error}</Alert>}
      {aviso && <Alert severity="success" sx={{ mb: 1.5 }} onClose={() => setAviso('')}>{aviso}</Alert>}
      {cortes.length === 0 && (
        <Paper variant="outlined" sx={{ py: 3, px: 2, textAlign: 'center' }}>
          <Typography sx={{ color: '#475569', fontSize: 14 }}>
            No hay recargas pendientes. Aquí salen cuando marcas un corte como revisado en CORTES.
          </Typography>
        </Paper>
      )}
      {cortes.map((c) => {
        const mias = elegidas[c.id] ?? [];
        const cuentas = c.canales.map((k) => {
          const suma = k.opciones.filter((o) => mias.includes(o.id)).reduce((t, o) => t + o.debe, 0);
          // De más: con las primeras ya no queda dinero para la última que se marcó
          let libre = k.monto;
          const noAlcanza = k.opciones.filter((o) => mias.includes(o.id)).some((o) => {
            if (libre <= 0) return true;
            libre -= o.debe;
            return false;
          });
          return { ...k, aplica: Math.min(suma, k.monto), abono: suma > k.monto, noAlcanza };
        });
        const descuenta = cuentas.reduce((t, k) => t + k.aplica, 0);
        return (
          <Paper key={c.id} variant="outlined" sx={{ mb: 2, p: 2 }}>
            <Typography sx={{ fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
              {c.modulo} <Box component="span" sx={{ fontSize: 14, fontWeight: 400, color: '#475569' }}>
                corte del {fmtFecha(c.fecha)}
              </Box>
            </Typography>
            {cuentas.map((k) => (
              <Box key={k.canal} sx={{ mt: 1.5 }}>
                <Typography sx={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
                  {NOMBRE[k.canal]}: puso {pesos(k.monto)}
                  {k.canal === 'mayoreo' && c.para && ` (${c.para})`}
                </Typography>
                <Typography sx={{ fontSize: 13, color: '#475569' }}>
                  {k.opciones.length ? '¿Cuál está pagando?' : 'No debe ninguna recarga de este tipo.'}
                </Typography>
                {k.opciones.map((o) => (
                  <Box key={o.id} component="label" sx={{
                    display: 'flex', alignItems: 'center', cursor: 'pointer', borderRadius: 1, maxWidth: 460, pr: 1.5,
                    bgcolor: mias.includes(o.id) ? '#dcfce7' : undefined, mb: 0.25,
                  }}>
                    <Checkbox checked={mias.includes(o.id)} onChange={() => elegir(c.id, o.id)}
                      sx={{ '&.Mui-checked': { color: '#15803d' } }} />
                    <Typography sx={{ fontSize: 14, flex: 1 }}>
                      {o.persona && <b>{o.persona} </b>}Recarga del <b>{fmtFecha(o.fecha)}</b>
                    </Typography>
                    <Typography sx={{ fontSize: 14, fontWeight: 700 }}>{pesos(o.debe)}</Typography>
                  </Box>
                ))}
                {k.noAlcanza ? (
                  <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#b91c1c' }}>
                    No alcanza para todas las que marcaste. Quita alguna.
                  </Typography>
                ) : k.abono ? (
                  <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#854d0e' }}>
                    No la cubre completa: lo que falte se queda como deuda.
                  </Typography>
                ) : k.aplica < k.monto && (
                  <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#854d0e' }}>
                    Quedan {pesos(k.monto - k.aplica)} sin descontar.
                  </Typography>
                )}
              </Box>
            ))}
            {c.centro_pagos > 0 && (
              <Typography sx={{ mt: 1.5, fontSize: 14 }}>Centro de Pagos: {pesos(c.centro_pagos)}</Typography>
            )}
            <Button
              variant="contained" disabled={guardando !== null || cuentas.some((k) => k.noAlcanza)}
              onClick={() => palomita(c, descuenta)}
              sx={{ mt: 1.5, bgcolor: '#15803d', fontWeight: 700, '&:hover': { bgcolor: '#166534' } }}
            >
              {descuenta > 0 ? `✓ Revisada, descontar ${pesos(descuenta)}` : '✓ Revisada, no descontar nada'}
            </Button>
          </Paper>
        );
      })}
    </Box>
  );
};

export default PendientesRecargas;
