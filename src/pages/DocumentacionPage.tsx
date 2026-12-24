import React from "react";
import { Container, Typography } from "@mui/material";
import { Navigate } from "react-router-dom";
import DocumentacionPlanes from "../components/DocumentacionPlanes";
import { obtenerRolDesdeToken } from "../components/Token";

// DOCUMENTACIÓN para asesor y encargado: los planes que vendió cada quien.
const DocumentacionPage: React.FC = () => {
  const rol = obtenerRolDesdeToken();
  if (rol === "admin") return <Navigate to="/admin/planes?tab=documentacion" replace />;
  if (rol !== "asesor" && rol !== "encargado") return <Navigate to="/" replace />;
  return (
    <Container maxWidth="lg" sx={{ py: 3, px: 2 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, color: "#1e293b", mb: 0.5 }}>Documentación</Typography>
      <Typography sx={{ color: "#64748b", mb: 2 }}>
        Sube la INE por los dos lados, el contrato y la hoja de buró de cada plan que vendiste. También entrega los papeles en físico.
        <br /><b>El contrato y la hoja de buró deben ser el PDF original de Telcel. No se aceptan fotos ni escaneos.</b>
      </Typography>
      <DocumentacionPlanes esAdmin={false} />
    </Container>
  );
};

export default DocumentacionPage;
