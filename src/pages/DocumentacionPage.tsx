import React from "react";
import { Container, Tab, Tabs, Typography } from "@mui/material";
import { Navigate, useSearchParams } from "react-router-dom";
import DocumentacionPlanes from "../components/DocumentacionPlanes";
import EstatusPlanes from "../components/EstatusPlanes";
import { obtenerRolDesdeToken } from "../components/Token";

// DOCUMENTACIÓN para asesor y encargado: los planes que vendió cada quien.
// Dos pestañas: subir documentos, y estatus del plan (en qué va y cuáles ya se pagaron).
const DocumentacionPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "estatus" ? "estatus" : "documentos";
  const rol = obtenerRolDesdeToken();
  if (rol === "admin") return <Navigate to="/admin/planes?tab=documentacion" replace />;
  if (rol !== "asesor" && rol !== "encargado") return <Navigate to="/" replace />;
  return (
    <Container maxWidth="lg" sx={{ py: 3, px: 2 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, color: "#1e293b", mb: 0.5 }}>Documentación</Typography>
      <Tabs value={tab} onChange={(_, v) => setParams(v === "documentos" ? {} : { tab: v }, { replace: true })} sx={{ mb: 2 }}>
        <Tab value="documentos" label="Documentos" sx={{ fontWeight: 700 }} />
        <Tab value="estatus" label="Estatus del plan" sx={{ fontWeight: 700 }} />
      </Tabs>
      {tab === "estatus" ? (
        <EstatusPlanes />
      ) : (
        <>
          <Typography sx={{ color: "#64748b", mb: 2 }}>
            Sube la INE por los dos lados, el contrato y la hoja de buró de cada plan que vendiste. También entrega los papeles en físico.
            <br /><b>El contrato y la hoja de buró deben ser el PDF original de Telcel. No se aceptan fotos ni escaneos.</b>
          </Typography>
          <DocumentacionPlanes esAdmin={false} />
        </>
      )}
    </Container>
  );
};

export default DocumentacionPage;
