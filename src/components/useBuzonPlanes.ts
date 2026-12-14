import { useEffect, useState } from "react";

// Contador del BUZÓN DE PLANES (globito del menú). Lo pregunta cualquier usuario con sesión:
// el backend contesta tiene_buzon=false a quien nunca ha recibido un plan, y ahí el menú no lo muestra.
// Una consulta cada 60 s, en pausa con la pestaña oculta. Usa fetch (no axios) para que un 401 de
// este contador NO dispare el cierre de sesión forzado del interceptor.

export interface ResumenBuzon {
  es_admin: boolean;
  tiene_buzon: boolean;
  abiertos: number;
  por_leer: number;
}

export const URL_RESUMEN_BUZON = "/api/buzon-planes/resumen";
const INTERVALO_MS = 60_000;
export const EVENTO_BUZON = "ato-buzon-planes";

/** La pantalla del buzón avisa al menú que ya leyó algo, para no esperar 60 s. */
export const refrescarBuzon = () => window.dispatchEvent(new Event(EVENTO_BUZON));

export const useResumenBuzon = (habilitado: boolean): ResumenBuzon | null => {
  const [resumen, setResumen] = useState<ResumenBuzon | null>(null);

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
      fetch(URL_RESUMEN_BUZON, { headers: { Authorization: `Bearer ${token}` } })
        .then(async (r) => {
          // 404: servidor todavía sin el buzón; 401/403: sin permiso. En los dos se deja de preguntar.
          if (r.status === 401 || r.status === 403 || r.status === 404) {
            detenido = true;
            return;
          }
          if (r.ok) setResumen((await r.json()) as ResumenBuzon);
        })
        .catch(() => undefined);
    };
    pedir();
    const id = window.setInterval(pedir, INTERVALO_MS);
    document.addEventListener("visibilitychange", pedir);
    window.addEventListener(EVENTO_BUZON, pedir);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", pedir);
      window.removeEventListener(EVENTO_BUZON, pedir);
    };
  }, [habilitado]);

  return resumen;
};
// prueba
