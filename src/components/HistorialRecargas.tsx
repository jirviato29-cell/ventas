import React from 'react';
import {
  Box, Button, CircularProgress, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material';

export interface Movimiento {
  id: number; tipo: 'recarga' | 'interna' | 'saldo' | 'inicial'; fecha: string; monto: number;
  saldo: number | null; modulo_id?: number; modulo?: string; persona_id?: number | null;
  persona?: string | null; concepto?: string | null; telefono?: string | null; pagada_fecha?: string | null;
  falta_revisar?: boolean;
}

const pesos = (n: number) => `$${n.toLocaleString('es-MX', { maximumFractionDigits: 2 })}`;
const fmtFecha = (iso: string) => iso.split('-').reverse().join('/');
const fmtTel = (t: string) => t.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1-$2-$3-$4');

const nombre = (m: Movimiento) => {
  if (m.tipo === 'inicial') return 'SALDO INICIAL';
  if (m.tipo === 'saldo') return 'SALDO AGREGADO';
  return m.persona || m.concepto ? `${m.persona ?? m.concepto} (${m.modulo})` : m.modulo;
};

const HistorialRecargas: React.FC<{
  movimientos: Movimiento[] | null;
  onQuitarSaldo?: (m: Movimiento) => void;
}> = ({ movimientos, onQuitarSaldo }) => {
  if (!movimientos) {
    return <Box sx={{ textAlign: 'center', py: 4 }}><CircularProgress size={28} /></Box>;
  }
  if (movimientos.length === 0) {
    return (
      <Typography sx={{ py: 3, textAlign: 'center', color: '#64748b', fontSize: 14 }}>
        Todavía no hay movimientos.
      </Typography>
    );
  }
  return (
    <Table size="small" sx={{ '& th, & td': { px: { xs: 0.75, sm: 2 }, fontSize: { xs: 12, sm: 14 } } }}>
      <TableHead>
        <TableRow>
          <TableCell>Fecha</TableCell>
          <TableCell>Módulo / persona</TableCell>
          <TableCell align="right">Monto</TableCell>
          <TableCell>Pago</TableCell>
          <TableCell align="right">Saldo</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {movimientos.map((m) => {
          const entra = m.tipo === 'saldo' || m.tipo === 'inicial';
          return (
            <TableRow
              key={`${entra ? 's' : 'r'}${m.id}`}
              sx={{ bgcolor: entra ? '#dbeafe' : m.falta_revisar ? '#fef9c3' : m.pagada_fecha ? '#dcfce7' : undefined }}
            >
              <TableCell>{fmtFecha(m.fecha)}</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>
                {nombre(m)}
                {m.telefono && (
                  <Box sx={{ fontWeight: 400, color: '#475569', whiteSpace: 'nowrap' }}>{fmtTel(m.telefono)}</Box>
                )}
              </TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap', color: entra ? '#1d4ed8' : undefined }}>
                {entra ? '+' : '-'}{pesos(m.monto)}
              </TableCell>
              <TableCell>
                {m.tipo === 'recarga' && (m.falta_revisar
                  ? <b style={{ color: '#854d0e' }}>Falta revisar</b>
                  : m.pagada_fecha
                  ? fmtFecha(m.pagada_fecha)
                  : <b style={{ color: '#b45309' }}>Debe</b>)}
                {m.tipo === 'interna' && 'No se cobra'}
                {onQuitarSaldo && (m.tipo === 'interna' || m.tipo === 'saldo') && (
                  <Button size="small" color="error" sx={{ minWidth: 0, px: 0.75 }} onClick={() => onQuitarSaldo(m)}>
                    Quitar
                  </Button>
                )}
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                {m.saldo === null ? '—' : pesos(m.saldo)}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};

export default HistorialRecargas;
