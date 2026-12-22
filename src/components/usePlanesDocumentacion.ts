import { useEffect, useState } from "react";

// Contador de DOCUMENTACIÓN de planes (globito del menú y de la pestaña).
// Mismo patrón que useBuzonPlanes: cada 60 s, en pausa con la pestaña oculta, y con fetch
// (no axios) para que un 401 de este contador NO cierre la sesión.

export interface ResumenDocumentacion {
  es_admin: boolean;
  total: number;
  por_subir: number;
  por_revisar: number;
}

export const API_DOCUMENTACION = "/api/planes-documentacion";
const EVENTO = "ato-planes-documentacion";
const INTERVALO_MS = 60_000;

export const refrescarDocumentacion = () => window.dispatchEvent(new Event(EVENTO));

export const useResumenDocumentacion = (habilitado: boolean): ResumenDocumentacion | null => {
  const [resumen, setResumen] = useState<ResumenDocumentacion | null>(null);

  useEffect(() => {
    if (!habilitado) {
      setResumen(null);
      return;
    }
    let detenido = false;
    const pedir = () => {
      if (detenido || document.visibilityState === "hidden") return;
      const token = localStorage.getItem("token");
      if (!token) return;
      fetch(`${API_DOCUMENTACION}/resumen`, { headers: { Authorization: `Bearer ${token}` } })
        .then(async (r) => {
          if (r.status === 401 || r.status === 403 || r.status === 404) {
            detenido = true;
            return;
          }
          if (r.ok && !detenido) setResumen((await r.json()) as ResumenDocumentacion);
        })
        .catch(() => undefined);
    };
    pedir();
    const id = window.setInterval(pedir, INTERVALO_MS);
    document.addEventListener("visibilitychange", pedir);
    window.addEventListener(EVENTO, pedir);
    return () => {
      detenido = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", pedir);
      window.removeEventListener(EVENTO, pedir);
    };
  }, [habilitado]);

  return resumen;
};
