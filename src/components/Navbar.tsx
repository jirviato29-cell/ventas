import React, { useState, useEffect } from "react";
import {
  AppBar, Toolbar, Typography, Button, Box, MenuItem, Menu,
  IconButton, Drawer, List, ListItemButton, ListItemIcon, ListItemText,
  Divider, Collapse, Badge,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import InventoryIcon from "@mui/icons-material/Inventory";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import EmojiPeopleIcon from "@mui/icons-material/EmojiPeople";
import PhotoCameraBackIcon from "@mui/icons-material/PhotoCameraBack";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import LogoutIcon from "@mui/icons-material/Logout";
import PaymentsIcon from "@mui/icons-material/Payments";
import ContentCutIcon from "@mui/icons-material/ContentCut";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import MonetizationOnIcon from "@mui/icons-material/MonetizationOn";
import BarChartIcon from "@mui/icons-material/BarChart";
import PeopleIcon from "@mui/icons-material/People";
import ListAltIcon from "@mui/icons-material/ListAlt";
import SimCardIcon from "@mui/icons-material/SimCard";
import MoveToInboxIcon from "@mui/icons-material/MoveToInbox";
import CellTowerIcon from "@mui/icons-material/CellTower";
import SimCardDownloadIcon from "@mui/icons-material/SimCardDownload";
import ChecklistIcon from "@mui/icons-material/Checklist";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import PriceCheckIcon from "@mui/icons-material/PriceCheck";
import ManageSearchIcon from "@mui/icons-material/ManageSearch";
import BoltIcon from "@mui/icons-material/Bolt";
import StorefrontIcon from "@mui/icons-material/Storefront";
import BusinessIcon from "@mui/icons-material/Business";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import PointOfSaleIcon from "@mui/icons-material/PointOfSale";
import PercentIcon from "@mui/icons-material/Percent";
import MailOutlineIcon from "@mui/icons-material/MailOutline";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import { Link, useNavigate } from "react-router-dom";
import logo from "../ATO.jpeg";
import { obtenerRolDesdeToken } from "./Token";
import { useAccesoMiPerfil } from "./useAccesoMiPerfil";
import { puedeVerMensajes, useNoLeidos } from "./useNoLeidos";
import { useResumenChats } from "./useChatsWhatsapp";
import { useResumenBuzon } from "./useBuzonPlanes";
import { useResumenDocumentacion } from "./usePlanesDocumentacion";

const navBtnSx = {
  color: "#f1f5f9",
  fontWeight: 500,
  px: 1.5,
  "&:hover": {
    color: "#f97316",
    backgroundColor: "rgba(249,115,22,0.08)",
  },
  transition: "color 0.2s ease",
};

const drawerItemSx = {
  px: 3,
  py: 1.2,
  color: "#1e293b",
  "&:hover": {
    bgcolor: "rgba(249,115,22,0.08)",
    color: "#FF6600",
    "& .MuiListItemIcon-root": { color: "#FF6600" },
  },
};

const drawerIconSx = { color: "#64748b", minWidth: 36 };

const Navbar = () => {
  const navigate = useNavigate();
  const rolToken = obtenerRolDesdeToken();

  const [usuario, setUsuario] = useState(localStorage.getItem("usuario") || "");
  const [modulo, setModulo] = useState(localStorage.getItem("modulo") || "");
  const [rolM, setRolM] = useState(localStorage.getItem("rol") || "");
  const [cadena, setCadena] = useState(sessionStorage.getItem("cadena_seleccionada") || "");

  // Desktop dropdowns
  const [anchorInventario, setAnchorInventario] = useState<null | HTMLElement>(null);
  const [anchorAdmin, setAnchorAdmin] = useState<null | HTMLElement>(null);
  const [anchorVentas, setAnchorVentas] = useState<null | HTMLElement>(null);
  const [anchorTelefonos, setAnchorTelefonos] = useState<null | HTMLElement>(null);

  // Mobile drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [ventasOpen, setVentasOpen] = useState(false);
  const [inventarioOpen, setInventarioOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [chipsOpen, setChipsOpen] = useState(false);
  const [cadenasOpen, setCadenasOpen] = useState(false);
  const [asistenciaOpen, setAsistenciaOpen] = useState(false);

  useEffect(() => {
    const actualizarDatos = () => {
      setUsuario(localStorage.getItem("usuario") || "");
      setModulo(localStorage.getItem("modulo") || "");
      setRolM(localStorage.getItem("rol") || "");
      setCadena(sessionStorage.getItem("cadena_seleccionada") || "");
    };
    window.addEventListener("storage", actualizarDatos);
    actualizarDatos();
    return () => window.removeEventListener("storage", actualizarDatos);
  }, []);

  // Permite que una página cierre el drawer tras elegir una pestaña proyectada en él.
  useEffect(() => {
    const cerrar = () => setDrawerOpen(false);
    window.addEventListener('ato-close-drawer', cerrar);
    return () => window.removeEventListener('ato-close-drawer', cerrar);
  }, []);

  const cerrarSesion = async () => {
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/asistencias/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok && res.status !== 400) {
        console.error("Error al registrar salida:", res.status);
      }
    } catch (error) {
      console.error("Error de red al registrar salida:", error);
    } finally {
      localStorage.clear();
      setUsuario("");
      setModulo("");
      setRolM("");
      navigate("/");
    }
  };

  const openMenu = (event: React.MouseEvent<HTMLElement>, setFn: any) => {
    setFn(event.currentTarget);
  };
  const closeMenu = (setFn: any) => setFn(null);

  const mostrarAsistencia =
    (rolToken === "asesor" || rolToken === "encargado") ||
    rolToken === "admin" ||
    rolToken === "direccion";

  // Check In BES: solo promotores de Cadenas. Mismo criterio por nombre de
  // modulo que ya usan los demas gates de este menu.
  const mostrarCheckInBES =
    (rolToken === "asesor" || rolToken === "encargado") &&
    modulo.toLowerCase().includes("cadena");

  // Asistencia propia: sin exclusion de modulo, Cadenas tambien la ve.
  const mostrarMiAsistencia =
    rolToken === "asesor" ||
    rolToken === "encargado" ||
    rolToken === "admin" ||
    rolToken === "direccion";

  // Ofertas comerciales: todos los roles operativos, incluido Cadenas.
  const mostrarOfertas =
    rolToken === "admin" ||
    rolToken === "direccion" ||
    rolToken === "contador" ||
    rolToken === "encargado" ||
    rolToken === "asesor";

  const navegar = (ruta: string) => {
    navigate(ruta);
    setDrawerOpen(false);
  };

  // MENSAJES: admin, asesor y encargado preguntan; se muestra solo si el backend contestó que sí
  // (variable MENSAJES_PARA_TODOS en Render). Dirección, contador y demás no hacen ninguna petición.
  const { estado: estadoMensajes, noLeidos } = useNoLeidos(puedeVerMensajes(rolToken, usuario));
  // MIS VACACIONES: lo decide el backend (piloto, o todos con VACACIONES_PARA_TODOS en Render)
  const accesoMiPerfil = useAccesoMiPerfil(rolToken);
  const verMensajes = estadoMensajes === "si";
  // Quien atiende un canal (Eli / Evelyn) suma también lo pendiente de su bandeja
  const totalNoLeidos = verMensajes ? (noLeidos?.total ?? 0) + (noLeidos?.canal_atiende ?? 0) : 0;
  // RH y encargados: el backend agrega por_revisar al contador; a los demás no les llega el campo
  const porRevisar = verMensajes && typeof noLeidos?.por_revisar === "number" ? noLeidos.por_revisar : null;

  // CHATS WHATSAPP (bot de ventas): solo admin. Globito = chats que esperan al asesor.
  const resumenChats = useResumenChats(rolToken === "admin");
  const chatsPendientes = resumenChats?.pendientes ?? 0;

  // BUZÓN DE PLANES: admin siempre; los demás solo si alguna vez les asignaron un plan.
  // Globito = planes con mensajes sin leer de su lado.
  const resumenBuzon = useResumenBuzon(!!rolToken && rolToken !== "check");
  const buzonPorLeer = resumenBuzon?.por_leer ?? 0;
  const itemBuzon = resumenBuzon?.tiene_buzon && (
    <ListItemButton sx={drawerItemSx} onClick={() => navegar("/buzon-planes")}>
      <ListItemIcon sx={drawerIconSx}>
        <Badge badgeContent={buzonPorLeer} color="warning" max={99}>
          <MoveToInboxIcon />
        </Badge>
      </ListItemIcon>
      <ListItemText primary="BUZÓN DE PLANES" primaryTypographyProps={{ fontWeight: 700 }} />
    </ListItemButton>
  );
  // DOCUMENTACIÓN de planes: asesor y encargado. En Cadenas solo si la persona ha vendido algún plan.
  // Globito = planes suyos con documentos por subir.
  const resumenDocs = useResumenDocumentacion(rolToken === "asesor" || rolToken === "encargado");
  const itemDocumentacion = (!modulo.toLowerCase().includes("cadena") || (resumenDocs?.total ?? 0) > 0) && (
    <ListItemButton sx={drawerItemSx} onClick={() => navegar("/documentacion")}>
      <ListItemIcon sx={drawerIconSx}>
        <Badge badgeContent={resumenDocs?.por_subir ?? 0} color="warning" max={99}>
          <UploadFileIcon />
        </Badge>
      </ListItemIcon>
      <ListItemText primary="DOCUMENTACIÓN" primaryTypographyProps={{ fontWeight: 700 }} />
    </ListItemButton>
  );
  const itemMensajes = verMensajes && (
    <ListItemButton sx={drawerItemSx} onClick={() => navegar("/mensajes")}>
      <ListItemIcon sx={drawerIconSx}>
        <Badge badgeContent={totalNoLeidos} color="error" max={99}>
          <MailOutlineIcon />
        </Badge>
      </ListItemIcon>
      <ListItemText primary="MENSAJES" primaryTypographyProps={{ fontWeight: 700 }} />
    </ListItemButton>
  );

  // CHIPS Y ACTIVACIONES: solo admin (CONTROL DE CHIPS, TELCEL y C LÍNEAS ya eran solo de admin).
  // Contador, encargado y asesor siguen viendo CHIPS suelto en su propio bloque.
  const menuChips = rolToken === "admin" && (
    <>
      <ListItemButton sx={drawerItemSx} onClick={() => setChipsOpen((o) => !o)}>
        <ListItemIcon sx={drawerIconSx}><CellTowerIcon /></ListItemIcon>
        <ListItemText primary="CHIPS Y ACTIVACIONES" primaryTypographyProps={{ fontWeight: 700 }} />
        {chipsOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
      </ListItemButton>
      <Collapse in={chipsOpen} timeout="auto" unmountOnExit>
        <List disablePadding>
          <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/ventas/chips")}>
            <ListItemIcon sx={drawerIconSx}><SimCardDownloadIcon /></ListItemIcon>
            <ListItemText primary="CHIPS" primaryTypographyProps={{ fontWeight: 700 }} />
          </ListItemButton>
          <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/inventario/control-chips")}>
            <ListItemIcon sx={drawerIconSx}><ChecklistIcon /></ListItemIcon>
            <ListItemText primary="CONTROL DE CHIPS" primaryTypographyProps={{ fontWeight: 700 }} />
          </ListItemButton>
          <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/telcel")}>
            <ListItemIcon sx={drawerIconSx}><UploadFileIcon /></ListItemIcon>
            <ListItemText primary="SUBIR COMISIONES CADENAS" primaryTypographyProps={{ fontWeight: 700 }} />
          </ListItemButton>
          <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/clineas")}>
            <ListItemIcon sx={drawerIconSx}><PriceCheckIcon /></ListItemIcon>
            <ListItemText primary="PAGO DE COMISIONES CADENAS" primaryTypographyProps={{ fontWeight: 700 }} />
          </ListItemButton>
        </List>
      </Collapse>
    </>
  );

  return (
    <>
      <AppBar position="static">
        <Toolbar variant="dense" sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: 44 }}>

          {/* LEFT: menú (☰) pegado al logo de ATO */}
          <IconButton onClick={() => setDrawerOpen(true)} sx={{ color: "#f1f5f9", p: 0.5 }}>
            {/* Globito rojo también en ☰ (el menú lateral casi siempre está cerrado); sin MENSAJES, igual que antes */}
            {verMensajes || buzonPorLeer > 0 ? (
              <Badge badgeContent={totalNoLeidos + buzonPorLeer} color="error" max={99}>
                <MenuIcon />
              </Badge>
            ) : (
              <MenuIcon />
            )}
          </IconButton>

          {/* LEFT: Logo + user info */}
          <Box
            display="flex"
            alignItems="center"
            gap={1.5}
            component={Link}
            to="/ventas"
            sx={{ textDecoration: "none", color: "inherit" }}
          >
            <Box
              sx={{
                bgcolor: "white",
                borderRadius: 1,
                px: 0.8,
                py: 0.3,
                display: "flex",
                alignItems: "center",
              }}
            >
              <img src={logo} alt="ATO" style={{ height: 24, display: "block" }} />
            </Box>
            {usuario && (
              <Typography
                variant="body2"
                sx={{ color: "#94a3b8", ml: 1.5, whiteSpace: "nowrap", display: { xs: "none", sm: "block" } }}
              >
                {usuario} · {modulo}{cadena ? ` · ${cadena}` : ""} · {rolM}
              </Typography>
            )}
          </Box>

          {/* Sin pestañas en la barra superior: toda la navegación vive en el menú lateral (☰). */}

          {false && (
            <Box display="flex" alignItems="center" gap={0.5}>

              {rolToken === "admin" && (
                <>
                  <Button sx={navBtnSx} onClick={(e) => openMenu(e, setAnchorVentas)}>
                    Ventas
                  </Button>
                  <Menu
                    anchorEl={anchorVentas}
                    open={Boolean(anchorVentas)}
                    onClose={() => closeMenu(setAnchorVentas)}
                  >
                    <MenuItem component={Link} to="/ventas">💰 Registrar venta</MenuItem>
                    <MenuItem component={Link} to="/ventas/chips">Chips</MenuItem>
                    {/* OCULTO para admin - los Cortes los llevan contador y direccion.
                    <MenuItem component={Link} to="/corte">Cortes</MenuItem>
                    */}
                    <MenuItem component={Link} to="/lista-precios">Lista de Precios</MenuItem>
                    <MenuItem component={Link} to="/ventas/telefonos">Teléfonos</MenuItem>
                  </Menu>

                  <Button sx={navBtnSx} onClick={(e) => openMenu(e, setAnchorTelefonos)}>
                    Teléfonos
                  </Button>
                  <Menu
                    anchorEl={anchorTelefonos}
                    open={Boolean(anchorTelefonos)}
                    onClose={() => closeMenu(setAnchorTelefonos)}
                  >
                    <MenuItem component={Link} to="/telefonos/alta-imeis">Dar de alta IMEIs</MenuItem>
                  </Menu>

                  <Button sx={navBtnSx} onClick={(e) => openMenu(e, setAnchorInventario)}>
                    Inventario
                  </Button>
                  <Menu
                    anchorEl={anchorInventario}
                    open={Boolean(anchorInventario)}
                    onClose={() => closeMenu(setAnchorInventario)}
                  >
                    {/* OCULTO - pantalla vieja de inventario, generaba confusion. Usar Entrada de Mercancia / Productos.
                    <MenuItem component={Link} to="/inventario">Inventario</MenuItem>
                    */}
                    <MenuItem component={Link} to="/entrada-mercancia">Entrada de Mercancia</MenuItem>
                    <MenuItem component={Link} to="/equipos_telcel">Equipos Telcel</MenuItem>
                    <MenuItem component={Link} to="/traspasos/admin">Traspasos</MenuItem>
                    <MenuItem component={Link} to="/kardex">Kardex</MenuItem>
                    {rolToken === "admin" && (
                      <MenuItem component={Link} to="/conteos-fisicos">Conteos Físicos</MenuItem>
                    )}
                    {rolToken === "admin" && (
                      <MenuItem component={Link} to="/inventario/productos">Productos</MenuItem>
                    )}
                  </Menu>

                  <Button sx={navBtnSx} onClick={(e) => openMenu(e, setAnchorAdmin)}>
                    Administración
                  </Button>
                  <Menu
                    anchorEl={anchorAdmin}
                    open={Boolean(anchorAdmin)}
                    onClose={() => closeMenu(setAnchorAdmin)}
                  >
                    <MenuItem component={Link} to="/usuarios">Usuarios</MenuItem>
                    <MenuItem component={Link} to="/comisiones">Comisiones</MenuItem>
                    <MenuItem component={Link} to="/metricas">Métricas</MenuItem>
                    <MenuItem component={Link} to="/admin/modulos">Gestión de Módulos</MenuItem>
                    <MenuItem component={Link} to="/tiendas/admin">Tiendas (Cadenas)</MenuItem>
                    <MenuItem component={Link} to="/admin/cadenas">Cadenas</MenuItem>
                    <MenuItem component={Link} to="/admin/planes">Planes</MenuItem>
                    <MenuItem component={Link} to="/admin/presion">Presión</MenuItem>
                    <MenuItem component={Link} to="/recibos">🧾 Tickets de venta</MenuItem>
                    <MenuItem component={Link} to="/gastos">Gastos</MenuItem>
                  </Menu>

                  <Button sx={navBtnSx} component={Link} to="/admin/panel-control">
                    PANEL DE CONTROL
                  </Button>
                  <Button sx={navBtnSx} component={Link} to="/telcel">
                    TELCEL
                  </Button>
                  <Button sx={navBtnSx} component={Link} to="/clineas">
                    C LÍNEAS
                  </Button>
                  <Button sx={navBtnSx} component={Link} to="/recargas">
                    RECARGAS
                  </Button>
                  <Button sx={navBtnSx} component={Link} to="/quien-tiene">
                    QUIEN TIENE
                  </Button>
                  <Button sx={navBtnSx} component={Link} to="/pantalla-tv">
                    📺 PANTALLA TV
                  </Button>
                </>
              )}

              {rolToken === "contador" && (
                <>
                  <Button sx={navBtnSx} component={Link} to="/corte">Cortes</Button>
                  <Button sx={navBtnSx} component={Link} to="/comisiones">Comisiones</Button>
                  <Button sx={navBtnSx} component={Link} to="/traspasos/admin">Traspasos</Button>
                  {/* OCULTO - pantalla vieja de inventario, generaba confusion. Usar Entrada de Mercancia / Productos.
                  <Button sx={navBtnSx} component={Link} to="/inventario">Inventario</Button>
                  */}
                  <Button sx={navBtnSx} component={Link} to="/ventas/chips">Chips</Button>
                </>
              )}

              {rolToken === "encargado" && (
                <>
                  <Button sx={navBtnSx} component={Link} to="/kardex">Kardex</Button>
                  <Button sx={{ ...navBtnSx, color: "#a78bfa" }} component={Link} to="/mi-nomina">Mi Nómina</Button>
                  <Button sx={navBtnSx} component={Link} to="/traspasos">Traspasos</Button>
                  <Button sx={navBtnSx} component={Link} to="/ventas">💰 Registrar venta</Button>
                  <Button sx={navBtnSx} component={Link} to="/comisiones/usuario">Comisiones</Button>
                  <Button sx={navBtnSx} component={Link} to="/inventario/modulo">Inventario</Button>
                  <Button sx={navBtnSx} component={Link} to="/ventas/chips">Chips</Button>
                  <Button sx={navBtnSx} component={Link} to="/corte" startIcon={<ContentCutIcon />}>Corte</Button>
                  <Button sx={navBtnSx} component={Link} to="/quien-tiene">QUIEN TIENE</Button>
                  <Button sx={navBtnSx} component={Link} to="/ranking">ESTADÍSTICAS</Button>
                </>
              )}

              {rolToken === "asesor" && (
                <>
                  <Button sx={{ ...navBtnSx, color: "#a78bfa" }} component={Link} to="/mi-nomina">Mi Nómina</Button>
                  <Button sx={navBtnSx} component={Link} to="/ventas">💰 Registrar venta</Button>
                  <Button sx={navBtnSx} component={Link} to="/comisiones/usuario">Comisiones</Button>
                  <Button sx={navBtnSx} component={Link} to="/ventas/chips">Chips</Button>
                  {!modulo.toLowerCase().includes("cadena") && (
                    <Button sx={navBtnSx} component={Link} to="/corte" startIcon={<ContentCutIcon />}>Corte</Button>
                  )}
                  {!modulo.toLowerCase().includes("cadena") && (
                    <Button sx={navBtnSx} component={Link} to="/ranking">ESTADÍSTICAS</Button>
                  )}
                </>
              )}

              {rolToken === "direccion" && (
                <>
                  <Button sx={{ ...navBtnSx, color: "#f97316", fontWeight: 700 }} component={Link} to="/direccion">
                    Cortes
                  </Button>
                  <Button sx={navBtnSx} component={Link} to="/recargas">
                    RECARGAS
                  </Button>
                  <Button sx={navBtnSx} component={Link} to="/estadisticas">
                    ESTADÍSTICAS
                  </Button>
                  <Button sx={navBtnSx} component={Link} to="/pantalla-tv">
                    📺 PANTALLA TV
                  </Button>
                  <Button sx={navBtnSx} component={Link} to="/quien-tiene">
                    QUIEN TIENE
                  </Button>
                  <Button sx={navBtnSx} component={Link} to="/tiempo-real">
                    ⚡ TIEMPO REAL
                  </Button>
                </>
              )}

              {/* CHECK-IN / CHECK-OUT: asesor/encargado/admin/direccion */}
              {mostrarAsistencia && (
                <Button sx={navBtnSx} component={Link} to="/asistencia">
                  CHECK-IN / CHECK-OUT
                </Button>
              )}

              {/* CHECK IN BES: solo promotores de Cadenas */}
              {mostrarCheckInBES && (
                <Button sx={navBtnSx} component={Link} to="/check-in-bes">
                  CHECK IN BES
                </Button>
              )}

              {/* ASISTENCIA: asistencia propia, sin exclusión de módulo */}
              {mostrarMiAsistencia && (
                <Button sx={navBtnSx} component={Link} to="/mi-asistencia">
                  ASISTENCIA
                </Button>
              )}

              {rolToken === "direccion" && (
                <Button sx={navBtnSx} component={Link} to="/sueldos-encargados">
                  SUELDOS ENCARGADOS
                </Button>
              )}

              {rolToken === "direccion" && (
                <Button sx={navBtnSx} component={Link} to="/reportes-director">
                  REPORTE DIARIO
                </Button>
              )}

              {/* CONTROL BES: solo admin y direccion */}
              {(rolToken === "admin" || rolToken === "direccion") && (
                <Button sx={navBtnSx} component={Link} to="/control-bes">
                  CONTROL BES
                </Button>
              )}

              {/* PORTABILIDADES: solo admin y direccion */}
              {(rolToken === "admin" || rolToken === "direccion") && (
                <Button sx={navBtnSx} component={Link} to="/portabilidades">
                  PORTABILIDADES
                </Button>
              )}

              {!modulo.toLowerCase().includes("cadena") && (
                <Button sx={navBtnSx} component={Link} to="/lista-precios">
                  LISTA DE PRECIOS
                </Button>
              )}

              <Button
                sx={{
                  ...navBtnSx,
                  ml: 1,
                  border: "1px solid rgba(249,115,22,0.35)",
                  borderRadius: 1,
                  "&:hover": {
                    color: "#ffffff",
                    backgroundColor: "#f97316",
                    border: "1px solid #f97316",
                  },
                }}
                onClick={cerrarSesion}
              >
                Cerrar sesión
              </Button>
            </Box>
          )}
        </Toolbar>
      </AppBar>

      {/* ── Menú lateral (abre por la izquierda, del lado del botón ☰) ─────────── */}
      <Drawer
        anchor="left"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        ModalProps={{ keepMounted: true }}
        PaperProps={{ sx: {
          width: 280,
          scrollbarWidth: "thin",
          scrollbarColor: "#f97316 transparent",
          "&::-webkit-scrollbar": { width: 10 },
          "&::-webkit-scrollbar-track": { background: "transparent" },
          "&::-webkit-scrollbar-thumb": {
            background: "linear-gradient(180deg, #fb923c 0%, #f97316 100%)",
            borderRadius: 999,
            border: "3px solid transparent",
            backgroundClip: "padding-box",
            transition: "background 0.2s ease",
          },
          "&::-webkit-scrollbar-thumb:hover": {
            background: "linear-gradient(180deg, #f97316 0%, #ea580c 100%)",
            backgroundClip: "padding-box",
            border: "2px solid transparent",
          },
        } }}
      >
        {/* Header con logo */}
        <Box sx={{ p: 2, bgcolor: "#1e293b", display: "flex", alignItems: "center" }}>
          <Box sx={{ bgcolor: "white", borderRadius: 1, px: 0.8, py: 0.3, display: "flex", alignItems: "center" }}>
            <img src={logo} alt="ATO" style={{ height: 28, display: "block" }} />
          </Box>
        </Box>
        <Divider />

        <List disablePadding>

          {/* ── MENSAJES: primer renglón para quien lo tiene (admin, asesor, encargado; lo decide el backend) ── */}
          {itemMensajes}
          {itemBuzon}
          {/* REVISAR SOLICITUDES: solo RH y encargados (el backend manda por_revisar) */}
          {(rolToken === "asesor" || rolToken === "encargado") && porRevisar !== null && (
            <ListItemButton sx={drawerItemSx} onClick={() => navegar("/revisar-solicitudes")}>
              <ListItemIcon sx={drawerIconSx}>
                <Badge badgeContent={porRevisar} color="error" max={99}>
                  <FactCheckIcon />
                </Badge>
              </ListItemIcon>
              <ListItemText primary="REVISAR SOLICITUDES" primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          )}

          {/* ── REGISTRAR VENTA (mismos roles que antes) ── */}
          {(rolToken === "admin" || rolToken === "encargado" || rolToken === "asesor") && (
            <ListItemButton sx={drawerItemSx} onClick={() => navegar("/ventas")}>
              <ListItemIcon sx={drawerIconSx}><PointOfSaleIcon /></ListItemIcon>
              <ListItemText primary="REGISTRAR VENTA" primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          )}

          {/* ── TICKETS DE VENTA (antes Recibos): mismos usuarios que veían Recibos ── */}
          {/* Admin: página /recibos (todos los módulos). Encargado y asesor (no Cadenas): pestaña en /ventas. */}
          {(rolToken === "admin" || rolToken === "encargado" || (rolToken === "asesor" && !modulo.toLowerCase().includes("cadena"))) && (
            <ListItemButton sx={drawerItemSx} onClick={() => navegar(rolToken === "admin" ? "/recibos" : "/ventas?tab=tickets")}>
              <ListItemIcon sx={drawerIconSx}><ReceiptLongIcon /></ListItemIcon>
              <ListItemText primary="TICKETS DE VENTA" primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          )}

          {rolToken !== "admin" && !modulo.toLowerCase().includes("cadena") && (
            <ListItemButton sx={drawerItemSx} onClick={() => navegar("/lista-precios")}>
              <ListItemText primary="LISTA DE PRECIOS" primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          )}

          {/* ── OFERTAS COMERCIALES: todos los roles, incluido Cadenas ─────────── */}
          {mostrarOfertas && (
            <ListItemButton sx={drawerItemSx} onClick={() => navegar("/ofertas")}>
              <ListItemIcon sx={drawerIconSx}><LocalOfferIcon /></ListItemIcon>
              <ListItemText primary="OFERTAS COMERCIALES" primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          )}

          {/* ── ADMIN ─────────────────────────────────────────────────────────── */}
          {rolToken === "admin" && (
            <>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/chats-whatsapp")}>
                <ListItemIcon sx={drawerIconSx}>
                  <Badge badgeContent={chatsPendientes} color="success" max={99}>
                    <WhatsAppIcon />
                  </Badge>
                </ListItemIcon>
                <ListItemText primary="CHATS WHATSAPP" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              {/* VENTAS expandible */}
              <ListItemButton sx={drawerItemSx} onClick={() => setVentasOpen((o) => !o)}>
                <ListItemIcon sx={drawerIconSx}><ReceiptLongIcon /></ListItemIcon>
                <ListItemText primary="VENTAS" primaryTypographyProps={{ fontWeight: 700 }} />
                {ventasOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              </ListItemButton>
              <Collapse in={ventasOpen} timeout="auto" unmountOnExit>
                <List disablePadding>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/lista-precios")}>
                    <ListItemIcon sx={drawerIconSx}><SimCardIcon /></ListItemIcon>
                    <ListItemText primary="LISTA DE PRECIOS" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  {/* OCULTO para admin - los Cortes los llevan contador y direccion.
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/corte")}>
                    <ListItemIcon sx={drawerIconSx}><ContentCutIcon /></ListItemIcon>
                    <ListItemText primary="CORTES" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  */}
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/ventas/telefonos")}>
                    <ListItemIcon sx={drawerIconSx}><SimCardIcon /></ListItemIcon>
                    <ListItemText primary="TELÉFONOS" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                </List>
              </Collapse>

              {/* INVENTARIO expandible */}
              <ListItemButton sx={drawerItemSx} onClick={() => setInventarioOpen((o) => !o)}>
                <ListItemIcon sx={drawerIconSx}><InventoryIcon /></ListItemIcon>
                <ListItemText primary="INVENTARIO" primaryTypographyProps={{ fontWeight: 700 }} />
                {inventarioOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              </ListItemButton>
              <Collapse in={inventarioOpen} timeout="auto" unmountOnExit>
                <List disablePadding>
                  {/* OCULTO - pantalla vieja de inventario, generaba confusion. Usar Entrada de Mercancia / Productos.
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/inventario")}>
                    <ListItemIcon sx={drawerIconSx}><InventoryIcon /></ListItemIcon>
                    <ListItemText primary="INVENTARIO" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  */}
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/entrada-mercancia")}>
                    <ListItemIcon sx={drawerIconSx}><MoveToInboxIcon /></ListItemIcon>
                    <ListItemText primary="ENTRADA DE MERCANCÍA" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/equipos_telcel")}>
                    <ListItemIcon sx={drawerIconSx}><InventoryIcon /></ListItemIcon>
                    <ListItemText primary="EQUIPOS TELCEL" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/telefonos/alta-imeis")}>
                    <ListItemIcon sx={drawerIconSx}><SimCardIcon /></ListItemIcon>
                    <ListItemText primary="DAR DE ALTA IMEIS" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/traspasos/admin")}>
                    <ListItemIcon sx={drawerIconSx}><SwapHorizIcon /></ListItemIcon>
                    <ListItemText primary="TRASPASOS" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/kardex")}>
                    <ListItemIcon sx={drawerIconSx}><ListAltIcon /></ListItemIcon>
                    <ListItemText primary="KARDEX" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  {rolToken === "admin" && (
                    <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/conteos-fisicos")}>
                      <ListItemIcon sx={drawerIconSx}><InventoryIcon /></ListItemIcon>
                      <ListItemText primary="CONTEOS FÍSICOS" primaryTypographyProps={{ fontWeight: 700 }} />
                    </ListItemButton>
                  )}
                  {rolToken === "admin" && (
                    <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/inventario/productos")}>
                      <ListItemIcon sx={drawerIconSx}><InventoryIcon /></ListItemIcon>
                      <ListItemText primary="PRODUCTOS" primaryTypographyProps={{ fontWeight: 700 }} />
                    </ListItemButton>
                  )}
                </List>
              </Collapse>

              {/* CHIPS Y ACTIVACIONES expandible */}
              {menuChips}

              {/* CADENAS COMERCIALES expandible (solo admin) */}
              <ListItemButton sx={drawerItemSx} onClick={() => setCadenasOpen((o) => !o)}>
                <ListItemIcon sx={drawerIconSx}><BusinessIcon /></ListItemIcon>
                <ListItemText primary="CADENAS COMERCIALES" primaryTypographyProps={{ fontWeight: 700 }} />
                {cadenasOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              </ListItemButton>
              <Collapse in={cadenasOpen} timeout="auto" unmountOnExit>
                <List disablePadding>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/tiendas/admin")}>
                    <ListItemIcon sx={drawerIconSx}><InventoryIcon /></ListItemIcon>
                    <ListItemText primary="TIENDAS (CADENAS)" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/admin/cadenas")}>
                    <ListItemIcon sx={drawerIconSx}><StorefrontIcon /></ListItemIcon>
                    <ListItemText primary="CADENAS" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/admin/ventas-cadenas")}>
                    <ListItemIcon sx={drawerIconSx}><TrendingUpIcon /></ListItemIcon>
                    <ListItemText primary="VENTAS CADENAS" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                </List>
              </Collapse>

              {/* ADMINISTRACIÓN expandible */}
              <ListItemButton sx={drawerItemSx} onClick={() => setAdminOpen((o) => !o)}>
                <ListItemIcon sx={drawerIconSx}><AdminPanelSettingsIcon /></ListItemIcon>
                <ListItemText primary="ADMINISTRACIÓN" primaryTypographyProps={{ fontWeight: 700 }} />
                {adminOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              </ListItemButton>
              <Collapse in={adminOpen} timeout="auto" unmountOnExit>
                <List disablePadding>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/usuarios")}>
                    <ListItemIcon sx={drawerIconSx}><PeopleIcon /></ListItemIcon>
                    <ListItemText primary="USUARIOS" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/metas")}>
                    <ListItemIcon sx={drawerIconSx}><EmojiEventsIcon /></ListItemIcon>
                    <ListItemText primary="METAS" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/metricas")}>
                    <ListItemIcon sx={drawerIconSx}><BarChartIcon /></ListItemIcon>
                    <ListItemText primary="MÉTRICAS" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/admin/planes")}>
                    <ListItemIcon sx={drawerIconSx}><ListAltIcon /></ListItemIcon>
                    <ListItemText primary="PLANES" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/admin/presion")}>
                    <ListItemIcon sx={drawerIconSx}><BoltIcon /></ListItemIcon>
                    <ListItemText primary="PRESIÓN" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/gastos")}>
                    <ListItemIcon sx={drawerIconSx}><PaymentsIcon /></ListItemIcon>
                    <ListItemText primary="GASTOS" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                </List>
              </Collapse>

              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/admin/panel-control")}>
                <ListItemIcon sx={drawerIconSx}><AdminPanelSettingsIcon /></ListItemIcon>
                <ListItemText primary="NÓMINA" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/recargas")}>
                <ListItemIcon sx={drawerIconSx}><ReceiptLongIcon /></ListItemIcon>
                <ListItemText primary="RECARGAS" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/quien-tiene")}>
                <ListItemIcon sx={drawerIconSx}><ManageSearchIcon /></ListItemIcon>
                <ListItemText primary="QUIEN TIENE" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              {/* TIEMPO REAL y ESTADÍSTICAS ya no van en el menú de admin (no se usan) */}
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/pantalla-tv")}>
                <ListItemIcon sx={drawerIconSx}><BarChartIcon /></ListItemIcon>
                <ListItemText primary="📺 PANTALLA TV" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              {/* Para admin, Mi Perfil se llama Vacaciones (el piloto lo ve como MIS VACACIONES) */}
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/mi-perfil")}>
                <ListItemIcon sx={drawerIconSx}><AccountCircleIcon /></ListItemIcon>
                <ListItemText primary="VACACIONES" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
            </>
          )}

          {/* ── CONTADOR ──────────────────────────────────────────────────────── */}
          {rolToken === "contador" && (
            <>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/corte")}>
                <ListItemIcon sx={drawerIconSx}><ContentCutIcon /></ListItemIcon>
                <ListItemText primary="CORTES" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/comisiones")}>
                <ListItemIcon sx={drawerIconSx}><MonetizationOnIcon /></ListItemIcon>
                <ListItemText primary="COMISIONES" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/traspasos/admin")}>
                <ListItemIcon sx={drawerIconSx}><SwapHorizIcon /></ListItemIcon>
                <ListItemText primary="TRASPASOS" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              {/* OCULTO - pantalla vieja de inventario, generaba confusion. Usar Entrada de Mercancia / Productos.
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/inventario")}>
                <ListItemIcon sx={drawerIconSx}><InventoryIcon /></ListItemIcon>
                <ListItemText primary="INVENTARIO" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              */}
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/ventas/chips")}>
                <ListItemIcon sx={drawerIconSx}><SimCardIcon /></ListItemIcon>
                <ListItemText primary="CHIPS" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
            </>
          )}

          {/* ── ENCARGADO ─────────────────────────────────────────────────────── */}
          {rolToken === "encargado" && (
            <>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/kardex")}>
                <ListItemIcon sx={drawerIconSx}><ListAltIcon /></ListItemIcon>
                <ListItemText primary="KARDEX" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/mi-nomina")}>
                <ListItemIcon sx={drawerIconSx}><ReceiptLongIcon /></ListItemIcon>
                <ListItemText primary="MI NÓMINA" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/traspasos")}>
                <ListItemIcon sx={drawerIconSx}><SwapHorizIcon /></ListItemIcon>
                <ListItemText primary="TRASPASOS" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/comisiones/usuario")}>
                <ListItemIcon sx={drawerIconSx}><MonetizationOnIcon /></ListItemIcon>
                <ListItemText primary="MIS COMISIONES" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              {/* Tasas de comisión (antes pestaña COMISIONES de arriba). Asesor de Cadenas: "LISTA DE COMISIONES" en sus pestañas. */}
              {rolToken === "encargado" && (
                <ListItemButton sx={drawerItemSx} onClick={() => navegar("/ventas?tab=tasas")}>
                  <ListItemIcon sx={drawerIconSx}><PercentIcon /></ListItemIcon>
                  <ListItemText primary="LISTAS DE COMISIONES" primaryTypographyProps={{ fontWeight: 700 }} />
                </ListItemButton>
              )}
              {/* EQUIPOS TELCEL: solo admin (se quitó de encargado el 2026-11-10) */}
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/ventas/chips")}>
                <ListItemIcon sx={drawerIconSx}><SimCardIcon /></ListItemIcon>
                <ListItemText primary="CHIPS" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/corte")}>
                <ListItemIcon sx={drawerIconSx}><ContentCutIcon /></ListItemIcon>
                <ListItemText primary="CORTE" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              {/* INVENTARIO, RESUMEN DEL DÍA e HISTORIAL ya no van en el menú del encargado */}
              {/* QUIEN TIENE: el encargado solo ve teléfonos (lo filtra el backend) */}
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/quien-tiene")}>
                <ListItemIcon sx={drawerIconSx}><ManageSearchIcon /></ListItemIcon>
                <ListItemText primary="QUIEN TIENE" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              {!modulo.toLowerCase().includes("cadena") && (
                <ListItemButton sx={drawerItemSx} onClick={() => navegar("/como-van")}>
                  <ListItemIcon sx={drawerIconSx}><EmojiEventsIcon /></ListItemIcon>
                  <ListItemText primary="¿CÓMO VAN?" primaryTypographyProps={{ fontWeight: 700 }} />
                </ListItemButton>
              )}
              {/* ESTADÍSTICAS (/ranking) ya no va en el menú de asesor ni encargado */}
            </>
          )}

          {/* ── ASESOR ────────────────────────────────────────────────────────── */}
          {rolToken === "asesor" && (
            <>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/mi-nomina")}>
                <ListItemIcon sx={drawerIconSx}><ReceiptLongIcon /></ListItemIcon>
                <ListItemText primary="MI NÓMINA" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/comisiones/usuario")}>
                <ListItemIcon sx={drawerIconSx}><MonetizationOnIcon /></ListItemIcon>
                <ListItemText primary="MIS COMISIONES" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              {/* Tasas de comisión (antes pestaña COMISIONES de arriba). Asesor de Cadenas: "LISTA DE COMISIONES" en sus pestañas. */}
              {!modulo.toLowerCase().includes("cadena") && (
                <ListItemButton sx={drawerItemSx} onClick={() => navegar("/ventas?tab=tasas")}>
                  <ListItemIcon sx={drawerIconSx}><PercentIcon /></ListItemIcon>
                  <ListItemText primary="LISTAS DE COMISIONES" primaryTypographyProps={{ fontWeight: 700 }} />
                </ListItemButton>
              )}
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/ventas/chips")}>
                <ListItemIcon sx={drawerIconSx}><SimCardIcon /></ListItemIcon>
                <ListItemText primary="CHIPS" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              {!modulo.toLowerCase().includes("cadena") && (
                <ListItemButton sx={drawerItemSx} onClick={() => navegar("/corte")}>
                  <ListItemIcon sx={drawerIconSx}><ContentCutIcon /></ListItemIcon>
                  <ListItemText primary="CORTE" primaryTypographyProps={{ fontWeight: 700 }} />
                </ListItemButton>
              )}
              {!modulo.toLowerCase().includes("cadena") && (
                <ListItemButton sx={drawerItemSx} onClick={() => navegar("/como-van")}>
                  <ListItemIcon sx={drawerIconSx}><EmojiEventsIcon /></ListItemIcon>
                  <ListItemText primary="¿CÓMO VAN?" primaryTypographyProps={{ fontWeight: 700 }} />
                </ListItemButton>
              )}
            </>
          )}

          {(rolToken === "asesor" || rolToken === "encargado") && itemDocumentacion}

          {/* ── MI PERFIL: asesor/encargado con acceso según GET /api/mi-perfil/acceso ── */}
          {(rolToken === "asesor" || rolToken === "encargado") && accesoMiPerfil === "si" && (
            <ListItemButton sx={drawerItemSx} onClick={() => navegar("/mi-perfil")}>
              <ListItemIcon sx={drawerIconSx}><AccountCircleIcon /></ListItemIcon>
              <ListItemText primary="MIS VACACIONES" primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          )}

          {/* ── DIRECCIÓN ─────────────────────────────────────────────────────── */}
          {rolToken === "direccion" && (
            <>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/direccion")}>
                <ListItemIcon sx={{ ...drawerIconSx, color: "#f97316" }}><ContentCutIcon /></ListItemIcon>
                <ListItemText primary="CORTES" primaryTypographyProps={{ color: "#f97316", fontWeight: 700 }} />
              </ListItemButton>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/recargas")}>
                <ListItemIcon sx={drawerIconSx}><ReceiptLongIcon /></ListItemIcon>
                <ListItemText primary="RECARGAS" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/estadisticas")}>
                <ListItemIcon sx={drawerIconSx}><BarChartIcon /></ListItemIcon>
                <ListItemText primary="ESTADÍSTICAS" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/pantalla-tv")}>
                <ListItemIcon sx={drawerIconSx}><BarChartIcon /></ListItemIcon>
                <ListItemText primary="📺 PANTALLA TV" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/quien-tiene")}>
                <ListItemIcon sx={drawerIconSx}><ManageSearchIcon /></ListItemIcon>
                <ListItemText primary="QUIEN TIENE" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/tiempo-real")}>
                <ListItemIcon sx={drawerIconSx}><BoltIcon /></ListItemIcon>
                <ListItemText primary="⚡ TIEMPO REAL" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
              <ListItemButton sx={drawerItemSx} onClick={() => navegar("/metas")}>
                <ListItemIcon sx={drawerIconSx}><EmojiEventsIcon /></ListItemIcon>
                <ListItemText primary="METAS" primaryTypographyProps={{ fontWeight: 700 }} />
              </ListItemButton>
            </>
          )}

          {/* ── CONTROL DE ASISTENCIA: solo admin, agrupa CHECK-IN / CHECK-OUT y CONTROL BES ── */}
          {rolToken === "admin" && (
            <>
              <ListItemButton sx={drawerItemSx} onClick={() => setAsistenciaOpen((o) => !o)}>
                <ListItemIcon sx={drawerIconSx}><EventAvailableIcon /></ListItemIcon>
                <ListItemText primary="CONTROL DE ASISTENCIA" primaryTypographyProps={{ fontWeight: 700 }} />
                {asistenciaOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              </ListItemButton>
              <Collapse in={asistenciaOpen} timeout="auto" unmountOnExit>
                <List disablePadding>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/asistencia")}>
                    <ListItemIcon sx={drawerIconSx}><AccessTimeIcon /></ListItemIcon>
                    <ListItemText primary="CHECK-IN / CHECK-OUT" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                  <ListItemButton sx={{ ...drawerItemSx, pl: 6 }} onClick={() => navegar("/control-bes")}>
                    <ListItemIcon sx={drawerIconSx}><FactCheckIcon /></ListItemIcon>
                    <ListItemText primary="CONTROL BES" primaryTypographyProps={{ fontWeight: 700 }} />
                  </ListItemButton>
                </List>
              </Collapse>
            </>
          )}

          {/* ── CHECK-IN / CHECK-OUT: asesor/encargado/direccion (admin lo tiene en CONTROL DE ASISTENCIA) ── */}
          {mostrarAsistencia && rolToken !== "admin" && (
            <ListItemButton sx={drawerItemSx} onClick={() => navegar("/asistencia")}>
              <ListItemIcon sx={drawerIconSx}><AccessTimeIcon /></ListItemIcon>
              <ListItemText primary="CHECK-IN / CHECK-OUT" primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          )}

          {/* ── CHECK IN BES: solo promotores de Cadenas ──────────────────────── */}
          {mostrarCheckInBES && (
            <ListItemButton sx={drawerItemSx} onClick={() => navegar("/check-in-bes")}>
              <ListItemIcon sx={drawerIconSx}><PhotoCameraBackIcon /></ListItemIcon>
              <ListItemText primary="CHECK IN BES" primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          )}

          {/* ── ASISTENCIA (asistencia propia): ya no va en el menú de asesor, encargado ni admin ── */}
          {mostrarMiAsistencia && rolToken !== "asesor" && rolToken !== "encargado" && rolToken !== "admin" && (
            <ListItemButton sx={drawerItemSx} onClick={() => navegar("/mi-asistencia")}>
              <ListItemIcon sx={drawerIconSx}><EmojiPeopleIcon /></ListItemIcon>
              <ListItemText primary="ASISTENCIA" primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          )}

          {/* Ranura donde Cadenas proyecta sus pestañas */}
          <Box id="drawer-tabs-slot" sx={{ px: 1 }} />

          {rolToken === "direccion" && (
            <ListItemButton sx={drawerItemSx} onClick={() => navegar("/sueldos-encargados")}>
              <ListItemIcon sx={drawerIconSx}><PaymentsIcon /></ListItemIcon>
              <ListItemText primary="SUELDOS ENCARGADOS" primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          )}

          {rolToken === "direccion" && (
            <ListItemButton sx={drawerItemSx} onClick={() => navegar("/reportes-director")}>
              <ListItemIcon sx={drawerIconSx}><ReceiptLongIcon /></ListItemIcon>
              <ListItemText primary="REPORTE DIARIO" primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          )}

          {/* ── CONTROL BES: direccion (admin lo tiene en CONTROL DE ASISTENCIA) ─ */}
          {rolToken === "direccion" && (
            <ListItemButton sx={drawerItemSx} onClick={() => navegar("/control-bes")}>
              <ListItemIcon sx={drawerIconSx}><FactCheckIcon /></ListItemIcon>
              <ListItemText primary="CONTROL BES" primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          )}

          {/* ── PORTABILIDADES: solo admin y direccion ────────────────────────── */}
          {(rolToken === "admin" || rolToken === "direccion") && (
            <ListItemButton sx={drawerItemSx} onClick={() => navegar("/portabilidades")}>
              <ListItemIcon sx={drawerIconSx}><SwapHorizIcon /></ListItemIcon>
              <ListItemText primary="PORTABILIDADES" primaryTypographyProps={{ fontWeight: 700 }} />
            </ListItemButton>
          )}

          <Divider sx={{ my: 1 }} />

          {/* ── CERRAR SESIÓN ─────────────────────────────────────────────────── */}
          <ListItemButton
            sx={{
              ...drawerItemSx,
              color: "#dc2626",
              "&:hover": {
                bgcolor: "rgba(220,38,38,0.08)",
                color: "#dc2626",
                "& .MuiListItemIcon-root": { color: "#dc2626" },
              },
            }}
            onClick={() => { setDrawerOpen(false); cerrarSesion(); }}
          >
            <ListItemIcon sx={{ ...drawerIconSx, color: "#dc2626" }}><LogoutIcon /></ListItemIcon>
            <ListItemText primary="CERRAR SESIÓN" primaryTypographyProps={{ fontWeight: 700 }} />
          </ListItemButton>

        </List>
      </Drawer>
    </>
  );
};

export default Navbar;
