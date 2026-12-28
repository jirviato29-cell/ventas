import React, { useCallback, useEffect, useMemo, useState } from 'react';
import HistorialRecargas, { Movimiento } from './HistorialRecargas';
import {
  Alert, Autocomplete, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, MenuItem, Paper, Table, TableBody, TableCell, TableHead, TableRow, TextField,
  ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import axios from 'axios';

const API = '/api/recargas';
const authH = () => ({ Authorization: `Bearer ${localStorage.getItem('token') ?? ''}` });
const pesos = (n: number) =>
  `$${n.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const fmtFecha = (iso: string) => iso.split('-').reverse().join('/');
const dias = (desde: string, hoy: string) =>
  Math.max(0, Math.round((Date.parse(hoy) - Date.parse(desde)) / 86400000));

type Compania = 'telcel' | 'yovoy';
interface Modulo { id: number; nombre: string }
interface Persona { id: number; nombre: string; modulo: string; porcentaje: number }
interface Recarga {
  id: number; fecha: string; compania: Compania; modulo_id: number; modulo: string;
  persona_id: number | null; persona: string | null; deuda: number; abonado: number; por_revisar: number; en_corte: boolean; recarga: number;
  telefono: string | null; concepto: string | null; pagada_fecha: string | null;
}
interface Telefono {
  compania: Compania; modulo_id: number | null; persona_id: number | null; telefono: string;
}
interface Datos {
  hoy: string; saldos: Record<Compania, number | null>; modulos: Modulo[]; personas: Persona[]; telefonos: Telefono[]; deben: Recarga[]; pagadas: Recarga[];
}

const NOMBRE: Record<Compania, string> = { telcel: 'Telcel', yovoy: 'YOVOY' };
const DESCONGELAR = 50;
const aQuien = (r: Recarga) => (r.persona || r.concepto ? `${r.persona ?? r.concepto} (${r.modulo})` : r.modulo);
const soloNumeros = (t: string) => t.replace(/\D/g, '').slice(0, 10);
const fmtTel = (t: string) => t.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1-$2-$3-$4');
const suma = (rs: Recarga[]) => rs.reduce((t, r) => t + r.deuda - r.abonado, 0);
const mensajeError = (e: any) =>
  typeof e?.response?.data?.detail === 'string' ? e.response.data.detail : 'No se pudo guardar. Intenta otra vez.';

const ControlRecargas: React.FC = () => {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [compania, setCompania] = useState<Compania>('telcel');
  const [tipo, setTipo] = useState<'modulo' | 'persona' | 'interna'>('modulo');
  const [modulo, setModulo] = useState<Modulo | null>(null);
  const [persona, setPersona] = useState<Persona | null>(null);
  const [monto, setMonto] = useState('2000');
  const [fecha, setFecha] = useState('');
  const [telefono, setTelefono] = useState('');
  const [cambiandoTel, setCambiandoTel] = useState(false);
  const [telNuevo, setTelNuevo] = useState('');
  const [vista, setVista] = useState<'deben' | 'pagadas' | 'historial'>('deben');
  const [historial, setHistorial] = useState<Movimiento[] | null>(null);
  const [concepto, setConcepto] = useState('');
  const [masSaldo, setMasSaldo] = useState(false);
  const [saldoMonto, setSaldoMonto] = useState('');
  const [saldoFecha, setSaldoFecha] = useState('');
  const [quitarSaldo, setQuitarSaldo] = useState<Movimiento | null>(null);
  const [porCancelar, setPorCancelar] = useState<Recarga | null>(null);
  const [altaPersona, setAltaPersona] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoModulo, setNuevoModulo] = useState('');
  const [nuevoPct, setNuevoPct] = useState('5');

  const cargar = useCallback(async () => {
    try {
      const { data } = await axios.get<Datos>(`${API}/control`, { headers: authH() });
      setDatos(data);
      setFecha((f) => f || data.hoy);
    } catch {
      setError('No se pudo cargar el control de recargas.');
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  // Se vuelve a pedir cada vez que cambian los datos, para que el saldo siempre cuadre
  useEffect(() => {
    if (vista !== 'historial' || !datos) return undefined;
    let vigente = true;
    axios.get<Movimiento[]>(`${API}/historial`, { params: { compania }, headers: authH() })
      .then(({ data }) => { if (vigente) setHistorial(data); })
      .catch(() => { if (vigente) setError('No se pudo cargar el historial.'); });
    return () => { vigente = false; };
  }, [vista, compania, datos]);

  const elegido = tipo === 'persona' ? persona : modulo;
  const verPagadas = vista === 'pagadas';
  const guardado = elegido
    ? datos?.telefonos.find((t) => t.compania === compania
      && (tipo === 'persona' ? t.persona_id : t.modulo_id) === elegido.id)?.telefono ?? ''
    : '';
  const elegidoId = elegido?.id;
  // Al elegir módulo o persona sale el número que ya está guardado
  useEffect(() => { setTelefono(guardado); }, [guardado, tipo, elegidoId, compania]);
  const esDelElegido = useCallback(
    (r: { modulo_id?: number; persona_id?: number | null }) => {
      if (!elegido || tipo === 'interna') return true;
      return tipo === 'persona'
        ? r.persona_id === elegido.id
        : r.persona_id === null && r.modulo_id === elegido.id;
    },
    [elegido, tipo],
  );
  const deCompania = useMemo(
    () => (datos?.deben ?? []).filter((r) => r.compania === compania),
    [datos, compania],
  );
  const lista = useMemo(
    () => (verPagadas ? (datos?.pagadas ?? []).filter((r) => r.compania === compania) : deCompania)
      .filter(esDelElegido),
    [verPagadas, datos, compania, deCompania, esDelElegido],
  );

  const accion = async (fn: () => Promise<unknown>, ok: string): Promise<boolean> => {
    setOcupado(true);
    setError('');
    setAviso('');
    try {
      await fn();
      setAviso(ok);
      await cargar();
      return true;
    } catch (e) {
      setError(mensajeError(e));
      return false;
    } finally {
      setOcupado(false);
    }
  };

  if (!datos) {
    return error
      ? <Alert severity="error" sx={{ m: 2 }}>{error}</Alert>
      : <Box sx={{ textAlign: 'center', py: 5 }}><CircularProgress size={28} /></Box>;
  }

  const montoNum = Number(monto) || 0;
  const saldo = datos.saldos[compania];
  const interna = tipo === 'interna';
  const debeHoy = elegido ? suma(deCompania.filter(esDelElegido)) : 0;
  const recibe = tipo === 'persona' && persona
    ? Math.round(montoNum * (100 + persona.porcentaje)) / 100
    : montoNum;

  const registrar = () => {
    if (!elegido || montoNum <= 0) return;
    const listo = interna
      ? `Listo: recarga interna de ${pesos(montoNum)} registrada (${NOMBRE[compania]}).`
      : `Listo: ${pesos(montoNum)} sumados a la deuda de ${elegido.nombre} (${NOMBRE[compania]}).`;
    accion(
      () => axios.post(`${API}/registrar`, {
        compania, fecha, monto: montoNum, telefono: telefono || null,
        ...(tipo === 'persona' ? { persona_id: elegido.id } : { modulo_id: elegido.id }),
        ...(interna ? { interna: true, concepto } : {}),
      }, { headers: authH() }),
      listo,
    );
  };

  // Saldo para descongelar el teléfono del módulo: baja del saldo principal y nadie lo debe
  const descongelar = () => {
    if (!modulo) return;
    accion(
      () => axios.post(`${API}/registrar`, {
        compania, fecha, monto: DESCONGELAR, telefono: telefono || null, modulo_id: modulo.id,
        interna: true, concepto: 'SALDO PARA DESCONGELAR',
      }, { headers: authH() }),
      `Listo: ${pesos(DESCONGELAR)} para descongelar el teléfono de ${modulo.nombre}. No se suma a su deuda.`,
    );
  };

  const guardarTelefono = async () => {
    if (!elegido) return;
    const ok = await accion(
      () => axios.put(`${API}/telefono`, {
        compania, telefono: telNuevo,
        ...(tipo === 'persona' ? { persona_id: elegido.id } : { modulo_id: elegido.id }),
      }, { headers: authH() }),
      `Número de ${elegido.nombre} cambiado a ${fmtTel(telNuevo)}.`,
    );
    if (ok) setCambiandoTel(false);
  };

  const guardarSaldo = async () => {
    const ok = await accion(
      () => axios.post(`${API}/saldo`, { compania, fecha: saldoFecha, monto: Number(saldoMonto) },
        { headers: authH() }),
      `Saldo ${NOMBRE[compania]}: se agregaron ${pesos(Number(saldoMonto))}.`,
    );
    if (ok) setMasSaldo(false);
  };

  const guardarPersona = async () => {
    const ok = await accion(
      () => axios.post(`${API}/personas`, {
        nombre: nuevoNombre, modulo_id: Number(nuevoModulo), porcentaje: Number(nuevoPct) || 0,
      }, { headers: authH() }),
      'Persona agregada. Ya la puedes elegir en la lista.',
    );
    if (ok) {
      setAltaPersona(false);
      setNuevoNombre('');
      setNuevoModulo('');
      setNuevoPct('5');
    }
  };

  return (
    <Box>
      {error && !altaPersona && !cambiandoTel && !masSaldo && <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError('')}>{error}</Alert>}
      {aviso && <Alert severity="success" sx={{ mb: 1.5 }} onClose={() => setAviso('')}>{aviso}</Alert>}

      <ToggleButtonGroup
        exclusive fullWidth size="small" value={compania}
        onChange={(_, v) => v && setCompania(v)} sx={{ mb: 1.5 }}
      >
        {(['telcel', 'yovoy'] as Compania[]).map((c) => (
          <ToggleButton key={c} value={c} sx={{ fontWeight: 700 }}>
            {NOMBRE[c]} · deben {pesos(suma(datos.deben.filter((r) => r.compania === c)))}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>

      <Paper variant="outlined" sx={{ p: 2, mb: 1.5, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Box sx={{ flex: 1, minWidth: 180 }}>
          <Typography fontSize={13} color="#475569">Saldo en el teléfono principal {NOMBRE[compania]}</Typography>
          <Typography fontSize={26} fontWeight={700} lineHeight={1.2}
            color={saldo !== null && saldo < 0 ? '#b91c1c' : '#0f172a'}>
            {saldo === null ? 'Sin registrar' : pesos(saldo)}
          </Typography>
        </Box>
        <Button variant="outlined" onClick={() => {
          setError(''); setSaldoMonto(''); setSaldoFecha(datos.hoy); setMasSaldo(true);
        }}>{saldo === null ? 'Poner saldo inicial' : 'Agregar saldo'}</Button>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Typography fontWeight={700} fontSize={14} sx={{ mb: 1.5 }}>
          Registrar recarga {NOMBRE[compania]}
        </Typography>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
          <ToggleButtonGroup
            exclusive fullWidth size="small" value={tipo} onChange={(_, v) => v && setTipo(v)}
          >
            <ToggleButton value="modulo">Módulo</ToggleButton>
            <ToggleButton value="persona">Persona</ToggleButton>
            <ToggleButton value="interna">Interna</ToggleButton>
          </ToggleButtonGroup>
          {tipo !== 'persona' ? (
            <Autocomplete
              key="modulo" size="small" options={datos.modulos.filter((m) => interna || m.nombre !== 'BO')} value={modulo}
              getOptionLabel={(o) => o.nombre} isOptionEqualToValue={(a, b) => a.id === b.id}
              onChange={(_, v) => setModulo(v)}
              renderInput={(p) => <TextField {...p} label="Elige el módulo" />}
            />
          ) : (
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Autocomplete
                key="persona" size="small" fullWidth options={datos.personas} value={persona}
                getOptionLabel={(o) => `${o.nombre} (${o.modulo})`}
                isOptionEqualToValue={(a, b) => a.id === b.id}
                onChange={(_, v) => setPersona(v)}
                renderInput={(p) => <TextField {...p} label="Elige la persona" />}
              />
              <Button size="small" onClick={() => { setError(''); setAltaPersona(true); }}>Nueva</Button>
            </Box>
          )}
          {interna && (
            <TextField
              size="small" label="¿Para qué es?" placeholder="Teléfono del módulo, chips…" value={concepto}
              onChange={(e) => setConcepto(e.target.value)} inputProps={{ maxLength: 80 }}
              sx={{ gridColumn: '1 / -1' }}
            />
          )}
          <TextField
            size="small" type="number" label={interna ? 'Monto de la recarga' : 'Monto a pagar'} value={monto}
            onChange={(e) => setMonto(e.target.value)} inputProps={{ min: 1, step: 'any' }}
          />
          <TextField
            size="small" type="date" label="Fecha de la recarga" value={fecha}
            onChange={(e) => setFecha(e.target.value)} InputLabelProps={{ shrink: true }}
            inputProps={{ max: datos.hoy }}
          />
          <TextField
            size="small" label={`Número de celular ${NOMBRE[compania]}`} value={fmtTel(telefono)}
            onChange={(e) => setTelefono(soloNumeros(e.target.value))}
            inputProps={{ inputMode: 'numeric', readOnly: !!guardado }} disabled={!elegido}
            InputProps={guardado ? {
              endAdornment: (
                <Button size="small" sx={{ minWidth: 0, color: '#64748b' }}
                  onClick={() => { setError(''); setTelNuevo(''); setCambiandoTel(true); }}>Cambiar</Button>
              ),
            } : undefined}
            sx={{ gridColumn: '1 / -1', '& input': { fontWeight: 700, fontSize: 18 } }}
            error={!!telefono && telefono.length !== 10}
            helperText={telefono && telefono.length !== 10
              ? 'Deben ser 10 números'
              : elegido && !guardado && !interna ? 'Sin número guardado: escríbelo y se queda para la próxima' : undefined}
          />
        </Box>
        {interna && (
          <Typography sx={{ mt: 1.5, fontSize: 14, color: '#334155' }}>
            Baja el saldo, pero no se le cobra a nadie.
          </Typography>
        )}
        {elegido && !interna && (
          <Typography sx={{ mt: 1.5, fontSize: 14, color: '#334155' }}>
            {elegido.nombre} debe {pesos(debeHoy)}. Con esta recarga: <b>{pesos(debeHoy + montoNum)}</b>.
            {recibe !== montoNum && persona && (
              <> Se le mandan {pesos(recibe)} de saldo ({persona.porcentaje}% más).</>
            )}
          </Typography>
        )}
        <Button
          variant="contained" fullWidth onClick={registrar}
          disabled={ocupado || !elegido || montoNum <= 0 || !fecha || (!!telefono && telefono.length !== 10)
            || (interna && !concepto.trim())}
          sx={{ mt: 1.5, bgcolor: '#c2410c', fontWeight: 700, '&:hover': { bgcolor: '#9a3412' } }}
        >
          {interna ? 'Registrar recarga interna' : 'Sumar a la deuda'}
        </Button>
        {tipo === 'modulo' && (
          <Box sx={{ mt: 2, pt: 1.5, borderTop: '1px solid #e2e8f0' }}>
            <Button
              variant="outlined" fullWidth onClick={descongelar} sx={{ fontWeight: 700 }}
              disabled={ocupado || !modulo || !fecha || (!!telefono && telefono.length !== 10)}
            >
              Descongelar teléfono{modulo ? ` de ${modulo.nombre}` : ''}: {pesos(DESCONGELAR)}
            </Button>
            <Typography sx={{ mt: 0.5, fontSize: 13, color: '#475569', textAlign: 'center' }}>
              Baja del saldo principal. El módulo no lo debe.
            </Typography>
          </Box>
        )}
      </Paper>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, flexWrap: 'wrap' }}>
        <ToggleButtonGroup
          exclusive size="small" value={vista}
          onChange={(_, v) => { if (v) { setHistorial(null); setVista(v); } }}
        >
          <ToggleButton value="deben">Deben</ToggleButton>
          <ToggleButton value="pagadas">Pagadas</ToggleButton>
          <ToggleButton value="historial">Historial</ToggleButton>
        </ToggleButtonGroup>
        <Typography sx={{ ml: 'auto', fontSize: 14, fontWeight: 700 }}>
          {elegido && !interna ? elegido.nombre : 'Todos'}{vista === 'deben' && `: ${pesos(suma(lista))}`}
        </Typography>
      </Box>
      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        {vista === 'historial' ? (
          <HistorialRecargas
            movimientos={historial && historial.filter((m) => !elegido || interna || esDelElegido(m))}
            onQuitarSaldo={setQuitarSaldo}
          />
        ) : lista.length === 0 ? (
          <Typography sx={{ py: 3, textAlign: 'center', color: '#64748b', fontSize: 14 }}>
            {verPagadas ? 'No hay recargas pagadas.' : 'Nadie debe recargas aquí.'}
          </Typography>
        ) : (
          <Table size="small" sx={{ '& th, & td': { px: { xs: 0.75, sm: 2 }, fontSize: { xs: 12, sm: 14 } } }}>
            <TableHead>
              <TableRow>
                <TableCell>Fecha</TableCell>
                <TableCell>Módulo / persona</TableCell>
                <TableCell align="right">Debe</TableCell>
                <TableCell>{verPagadas ? 'Pagó' : 'Días'}</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {lista.map((r) => (
                <TableRow key={r.id} hover sx={{ bgcolor: r.por_revisar > 0 ? '#fef9c3' : undefined }}>
                  <TableCell>{fmtFecha(r.fecha)}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>
                    {aQuien(r)}
                    {r.telefono && (
                      <Box sx={{ fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>{fmtTel(r.telefono)}</Box>
                    )}
                  </TableCell>
                  <TableCell align="right">
                    {pesos(r.pagada_fecha ? r.deuda : r.deuda - r.abonado)}
                    {!r.pagada_fecha && r.abonado > 0 && (
                      <Box sx={{ color: '#15803d', whiteSpace: 'nowrap' }}>Abonó {pesos(r.abonado)}</Box>
                    )}
                    {r.por_revisar > 0 && (
                      <Box sx={{ color: '#854d0e', whiteSpace: 'nowrap' }}>En corte {pesos(r.por_revisar)}</Box>
                    )}
                  </TableCell>
                  <TableCell>{r.pagada_fecha ? fmtFecha(r.pagada_fecha) : dias(r.fecha, datos.hoy)}</TableCell>
                  <TableCell align="right" sx={{ '& button': { minWidth: 0, px: 0.75 } }}>
                    {r.por_revisar > 0 ? <b style={{ color: '#854d0e' }}>Falta revisar</b>
                      : r.pagada_fecha && r.en_corte ? 'Revisada' : r.pagada_fecha ? (
                      <Button size="small" disabled={ocupado} onClick={() => accion(
                        () => axios.put(`${API}/${r.id}/no-pagada`, {}, { headers: authH() }),
                        'La recarga regresó a la deuda.',
                      )}>Regresar a deuda</Button>
                    ) : (
                      <>
                        <Button size="small" color="success" disabled={ocupado} onClick={() => accion(
                          () => axios.put(`${API}/${r.id}/pagada`, {}, { headers: authH() }),
                          `${aQuien(r)} pagó ${pesos(r.deuda - r.abonado)}.`,
                        )}>Pagada</Button>
                        <Button size="small" color="error" disabled={ocupado || r.abonado > 0}
                          onClick={() => setPorCancelar(r)}>
                          Quitar
                        </Button>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Paper>

      <Dialog open={!!porCancelar} onClose={() => setPorCancelar(null)}>
        <DialogTitle>¿Quitar esta recarga?</DialogTitle>
        <DialogContent>
          {porCancelar && `${aQuien(porCancelar)}, ${pesos(porCancelar.deuda)} del ${fmtFecha(porCancelar.fecha)}. Se resta de la deuda.`}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPorCancelar(null)}>No</Button>
          <Button color="error" onClick={() => {
            const r = porCancelar;
            setPorCancelar(null);
            if (r) accion(() => axios.put(`${API}/${r.id}/cancelar`, {}, { headers: authH() }), 'Recarga quitada.');
          }}>Sí, quitar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={masSaldo} onClose={() => setMasSaldo(false)} fullWidth maxWidth="xs">
        <DialogTitle>{saldo === null ? 'Saldo inicial' : 'Agregar saldo'} {NOMBRE[compania]}</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField size="small" type="number" sx={{ mt: 1 }} value={saldoMonto}
            label={saldo === null ? '¿Cuánto saldo hay ahorita?' : 'Saldo que entró al teléfono'}
            onChange={(e) => setSaldoMonto(e.target.value)} inputProps={{ min: 1, step: 'any' }}
            helperText={saldo !== null && Number(saldoMonto) > 0
              ? `Quedarían ${pesos(saldo + Number(saldoMonto))}` : undefined} />
          <TextField size="small" type="date" label="Fecha" value={saldoFecha} InputLabelProps={{ shrink: true }}
            onChange={(e) => setSaldoFecha(e.target.value)} inputProps={{ max: datos.hoy }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMasSaldo(false)}>Cancelar</Button>
          <Button variant="contained" onClick={guardarSaldo}
            disabled={ocupado || !(Number(saldoMonto) > 0) || !saldoFecha}>Guardar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!quitarSaldo} onClose={() => setQuitarSaldo(null)}>
        <DialogTitle>¿Quitar este movimiento?</DialogTitle>
        <DialogContent>
          {quitarSaldo && `${quitarSaldo.tipo === 'interna' ? 'Recarga interna' : 'Saldo agregado'} de ${pesos(quitarSaldo.monto)} del ${fmtFecha(quitarSaldo.fecha)}.`}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setQuitarSaldo(null)}>No</Button>
          <Button color="error" onClick={() => {
            const m = quitarSaldo;
            setQuitarSaldo(null);
            if (m) {
              accion(() => axios.put(`${API}/${m.tipo === 'interna' ? '' : 'saldo/'}${m.id}/cancelar`, {},
                { headers: authH() }), 'Movimiento quitado.');
            }
          }}>Sí, quitar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={cambiandoTel} onClose={() => setCambiandoTel(false)} fullWidth maxWidth="xs">
        <DialogTitle>Cambiar número de {elegido?.nombre} ({NOMBRE[compania]})</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <Typography fontSize={14}>Número actual: <b>{fmtTel(guardado)}</b></Typography>
          <TextField size="small" label="Número nuevo" value={fmtTel(telNuevo)} sx={{ mt: 0.5 }}
            onChange={(e) => setTelNuevo(soloNumeros(e.target.value))} inputProps={{ inputMode: 'numeric' }}
            helperText="Las recargas que ya registraste conservan el número anterior." />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCambiandoTel(false)}>No cambiar</Button>
          <Button variant="contained" onClick={guardarTelefono}
            disabled={ocupado || telNuevo.length !== 10 || telNuevo === guardado}>Sí, cambiar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={altaPersona} onClose={() => setAltaPersona(false)} fullWidth maxWidth="xs">
        <DialogTitle>Nueva persona</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField size="small" label="Nombre" value={nuevoNombre} sx={{ mt: 1 }}
            onChange={(e) => setNuevoNombre(e.target.value)} />
          <TextField size="small" select label="Módulo donde paga" value={nuevoModulo}
            onChange={(e) => setNuevoModulo(e.target.value)}>
            {datos.modulos.map((m) => <MenuItem key={m.id} value={String(m.id)}>{m.nombre}</MenuItem>)}
          </TextField>
          <TextField size="small" type="number" label="% extra de recarga" value={nuevoPct}
            onChange={(e) => setNuevoPct(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAltaPersona(false)}>Cancelar</Button>
          <Button variant="contained" disabled={ocupado || nuevoNombre.trim().length < 2 || !nuevoModulo}
            onClick={guardarPersona}>Agregar</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ControlRecargas;
