// Estados de activación de equipos_telcel.estado_activacion.
// Deben coincidir con ESTADOS_ACTIVACION del backend (app/routers/equipos_telcel.py)
// y con el CHECK chk_estado_activacion de Supabase.
export const ESTADOS_ACTIVACION = ['no_activado', 'activado', 'libre', 'bloqueado', 'preactivado', 'no_se_encuentra'] as const;

export const ESTILO_ESTADO: Record<string, { label: string; bg: string; hover: string; color: string }> = {
  no_activado: { label: 'No activado', bg: '#9e9e9e', hover: '#757575', color: '#fff' },
  activado:    { label: 'Activado',    bg: '#2e7d32', hover: '#1b5e20', color: '#fff' },
  libre:       { label: 'Libre',       bg: '#f9a825', hover: '#f57f17', color: '#000' },
  bloqueado:   { label: 'Bloqueado',   bg: '#c62828', hover: '#8e0000', color: '#fff' },
  preactivado:     { label: 'Preactivado',     bg: '#7b1fa2', hover: '#4a0072', color: '#fff' },
  no_se_encuentra: { label: 'No se encuentra', bg: '#e91e63', hover: '#ad1457', color: '#fff' },
};

// Fallback: si el backend no manda estado_activacion (o viene null), se deriva del booleano
export const obtenerEstado = (eq: any): string => {
  const e = eq?.estado_activacion;
  if (typeof e === 'string' && (ESTADOS_ACTIVACION as readonly string[]).includes(e)) return e;
  return eq?.activado ? 'activado' : 'no_activado';
};
