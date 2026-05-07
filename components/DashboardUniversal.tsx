"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Ticket,
  FileText,
  Settings,
  PlusCircle,
  LayoutDashboard,
  ClipboardList,
  Search,
  User,
  Package,
} from "lucide-react";
import TicketForm from "./TicketForm";
import SettingsPanel from "./SettingsPanel";
import RepuestosPanel from "./RepuestosPanel";
import RepuestosOperativoPanel from "./RepuestosOperativoPanel";
import DespiecePanel from "./DespiecePanel";
import GuiaEnvioModal from "./GuiaEnvioModal";
import CotizacionModal from "./CotizacionModal";
import ReportsPanel from "./ReportsPanel";
import DashboardKPIPanel from "./DashboardKPIPanel";

export default function DashboardLienzo() {
  const [activeTab, setActiveTab] = useState("");
  const [tickets, setTickets] = useState<any[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [usuarios, setUsuarios] = useState<any[]>([]);
  const [historial, setHistorial] = useState<any[]>([]);
  const [showNextStepModal, setShowNextStepModal] = useState(false);
  const [showCotizacionModal, setShowCotizacionModal] = useState(false);
  const [showProformaModal, setShowProformaModal] = useState(false);
  const [numeroProforma, setNumeroProforma] = useState("");
  const [cajeroSeleccionado, setCajeroSeleccionado] = useState("");
  const [guiaEnvio, setGuiaEnvio] = useState("");
  const [showGuiaEnvioModal, setShowGuiaEnvioModal] = useState(false);
  const [guiaEnvioActual, setGuiaEnvioActual] = useState<any>(null);
  const [showAsignarTecnico, setShowAsignarTecnico] = useState(false);
  const [subMenu, setSubMenu] = useState("OPERATIVO");
  const [showProgramarVisita, setShowProgramarVisita] = useState(false);
  const [previewImage, setPreviewImage] = useState<{
    src: string;
    label: string;
  } | null>(null);
  const [showNewTicket, setShowNewTicket] = useState<
    false | "crear" | "gestionar"
  >(false);
  const [healthFilter, setHealthFilter] = useState("todos");
  const [estadoFilter, setEstadoFilter] = useState("todos");
  const [fechaVisita, setFechaVisita] = useState("");
  const [reporteConsumo, setReporteConsumo] = useState([]);
  const [reporteActivo, setReporteActivo] = useState("repuestos");
  const [menuMarcasAbierto, setMenuMarcasAbierto] = useState(false);

  const TICKET_GRID =
    "grid grid-cols-[16px_84px_minmax(0,1fr)_74px_88px_88px_52px_84px] items-center w-full";

  const normalizar = (valor: string) =>
    (valor || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toUpperCase();

  const activeUserRole =
    currentUser?.roles?.[0]?.nombre_rol || currentUser?.role || "";

  const currentRoleNormalized = normalizar(currentUser?.role || "");

  const selectedEstadoNormalized = normalizar(
    historial?.[0]?.estado ||
      selectedTicket?.estado_actual ||
      selectedTicket?.estado ||
      "",
  );

  const esFrontDesk = Array.isArray(currentUser?.roles)
    ? currentUser.roles.some(
        (r: any) => normalizar(r.nombre_rol || "") === "FRONT DESK",
      )
    : false;

  const esVistaReducidaFrontDeskTodos =
    esFrontDesk && activeTab === "Todos los Tickets";

  const esVistaOperativaFrontDeskMisTickets =
    esFrontDesk && activeTab === "Mis Tickets";

  const esVistaFrontDeskSimplificada =
    esVistaReducidaFrontDeskTodos || esVistaOperativaFrontDeskMisTickets;

  const selectedEstadoBadgeClass = (() => {
    const estado = normalizar(
      selectedTicket?.estado_actual || selectedTicket?.estado || "",
    );

    if (
      [
        "RECIBIDO",
        "PENDIENTE_VISITA",
        "ASIGNADO",
        "EN_EVALUACION",
        "PENDIENTE_COTIZACION",
        "COTIZACION_ENVIADA",
        "COTIZACION_APROBADA",
        "PENDIENTE_PAGO",
        "REPARACION_FINALIZADA",
        "PENDIENTE_ENTREGA",
        "PENDIENTE_ENTREGA_RUTA",
        "ENTREGADO",
        "CERRADO",
      ].includes(estado)
    ) {
      return "text-cyan-400";
    }

    if (
      [
        "PENDIENTE_REPUESTOS",
        "EN_PREPARACION",
        "ESPERA_COMPRA_LOCAL",
        "ESPERA_COMPRA_PROVEEDOR",
        "PENDIENTE_APROBACION_DESPIECE",
        "REPUESTO_ENTREGADO",
        "EN_RUTA",
        "ENTREGA_REPROGRAMADA",
      ].includes(estado)
    ) {
      return "text-amber-400";
    }

    if (
      [
        "SOLICITUD_ANULACION_GARANTIA",
        "RECHAZO_GARANTIA_NO_APROBADO",
        "SOLICITUD_IRREPARABLE",
        "IRREPARABLE_NO_APROBADO",
        "ENTREGA_NO_EFECTIVA",
        "CERRADO_ELIMINADO",
      ].includes(estado)
    ) {
      return "text-red-400";
    }

    return "text-cyan-400";
  })();

  const puedeEditarTicketInicial =
    !!selectedTicket &&
    ["RECIBIDO", "PENDIENTE_VISITA"].includes(selectedEstadoNormalized) &&
    (currentRoleNormalized === "ADMINISTRADOR" ||
      currentRoleNormalized === "ASISTENTE");

  const flujoFrontDesk = useMemo(() => {
    const tieneCambio = historial.some((h: any) =>
      normalizar(h?.accion || "").includes(
        "IRREPARABLE_APROBADO_CAMBIO_PRODUCTO",
      ),
    );

    if (tieneCambio) return "CAMBIO";

    const tieneRutaCliente =
      historial.some((h: any) =>
        normalizar(h?.accion || "").includes("CREACION_GUIA_ENVIO"),
      ) ||
      historial.some((h: any) =>
        normalizar(h?.accion || "").includes("IMPRESION_GUIA_ENVIO"),
      );

    if (tieneRutaCliente) return "CLIENTE";

    return "";
  }, [historial]);

  const selectedTicketTat = useMemo(() => {
    if (!selectedTicket?.created_at) {
      return {
        days: 0,
        bg: "bg-emerald-500",
        text: "text-white",
        label: "0 DÍAS",
      };
    }

    const created = new Date(selectedTicket.created_at);
    const now = new Date();
    const diffDays = Math.floor(
      (now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (diffDays <= 5) {
      return {
        days: diffDays,
        bg: "bg-emerald-500",
        text: "text-white",
        label: `${diffDays} DÍAS`,
      };
    }

    if (diffDays <= 7) {
      return {
        days: diffDays,
        bg: "bg-amber-400",
        text: "text-black",
        label: `${diffDays} DÍAS`,
      };
    }

    return {
      days: diffDays,
      bg: "bg-red-600",
      text: "text-white",
      label: `${diffDays} DÍAS`,
    };
  }, [selectedTicket]);

  useEffect(() => {
    const usuarioGuardado = localStorage.getItem("usuario");

    if (usuarioGuardado) {
      const parsedUser = JSON.parse(usuarioGuardado);

      const rolesArray = Array.isArray(parsedUser.roles)
        ? parsedUser.roles
        : parsedUser.rol
          ? [{ nombre_rol: parsedUser.rol }]
          : [];

      setCurrentUser({
        name: parsedUser.nombre_completo || parsedUser.usuario || "",
        role: parsedUser.rol || "",
        roles: rolesArray,
      });

      const tieneRolFrontDesk = rolesArray.some(
        (r: any) =>
          (r.nombre_rol || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim()
            .toUpperCase() === "FRONT DESK",
      );

      const tieneRolRepuestos = rolesArray.some(
        (r: any) =>
          (r.nombre_rol || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim()
            .toUpperCase() === "REPUESTOS",
      );

      if (tieneRolFrontDesk) {
        setActiveTab("Mis Tickets");
      } else if (tieneRolRepuestos) {
        setActiveTab("Solicitudes Repuestos");
      } else {
        setActiveTab("Mis Tickets");
      }
    }
  }, []);

  useEffect(() => {
    let activo = true;

    async function cargarTickets() {
      try {
        const res = await fetch("http://localhost:3001/tickets-pendientes");
        if (!res.ok) return;

        const data = await res.json();

        if (activo) {
          setTickets(Array.isArray(data) ? data : []);
        }
      } catch {
        // silencioso: puede fallar durante reinicios del backend
      }
    }

    cargarTickets();

    const intervalo = setInterval(cargarTickets, 5000);

    return () => {
      activo = false;
      clearInterval(intervalo);
    };
  }, []);

  useEffect(() => {
    fetch("http://localhost:3001/usuarios")
      .then((res) => res.json())
      .then((data) => setUsuarios(data))
      .catch((err) => console.error("Error cargando usuarios:", err));
  }, []);

  async function cargarReporteConsumo() {
    try {
      const res = await fetch(
        "http://localhost:3001/api/repuestos/reporte-consumo",
      );
      const data = await res.json();

      setReporteConsumo(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error cargando reporte:", error);
    }
  }

  const filteredTickets = useMemo(() => {
    const term = busqueda.toLowerCase();

    let result = tickets.filter((t: any) => {
      return (
        t.id?.toLowerCase().includes(term) ||
        t.cliente?.toLowerCase().includes(term) ||
        t.product_code?.toLowerCase().includes(term) ||
        t.brand?.toLowerCase().includes(term)
      );
    });

    if (activeTab === "Mis Tickets") {
      const usuarioActual = normalizar(currentUser?.name || "");
      const rolesActuales = Array.isArray(currentUser?.roles)
        ? currentUser.roles.map((r: any) => normalizar(r.nombre_rol || ""))
        : [];
      const esAsistente = rolesActuales.includes("ASISTENTE");
      const esFrontDesk = rolesActuales.includes("FRONT DESK");
      const esAdministrador = rolesActuales.includes("ADMINISTRADOR");

      const estadosFrontDeskPermitidos = [
        "PENDIENTE_IMPRESION_GUIA",
        "PENDIENTE_ENTREGA_RUTA",
        "PENDIENTE_ENTREGA",
        "EN_RUTA",
      ];

      result = result.filter((t: any) => {
        const asignado = normalizar(t.usuario_asignado || "");
        const estado = normalizar(t.estado_actual || t.estado || "");

        if (asignado === usuarioActual) {
          if (!esFrontDesk) return true;
          return estadosFrontDeskPermitidos.includes(estado);
        }

        if (esAsistente && asignado === "ASISTENTE") return true;

        if (esAdministrador && asignado === "ADMIN") return true;

        if (esFrontDesk && asignado === "FRONT DESK") {
          return estadosFrontDeskPermitidos.includes(estado);
        }

        return false;
      });
    }

    if (activeTab === "Todos los Tickets" && estadoFilter !== "todos") {
      result = result.filter((t: any) => {
        const estado = normalizar(t.estado_actual || t.estado || "");
        return estado === normalizar(estadoFilter);
      });
    }

    if (healthFilter !== "todos") {
      const now = new Date();

      result = result.filter((t: any) => {
        if (!t.created_at) return healthFilter === "alDia";

        const created = new Date(t.created_at);
        const diffDays = Math.floor(
          (now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24),
        );

        if (healthFilter === "alDia") return diffDays <= 5;
        if (healthFilter === "riesgo") return diffDays > 5 && diffDays <= 7;
        if (healthFilter === "critico") return diffDays > 7;

        return true;
      });
    }

    return result;
  }, [tickets, busqueda, activeTab, healthFilter, currentUser]);

  const ticketHealth = useMemo(() => {
    let alDia = 0;
    let riesgo = 0;
    let critico = 0;

    const now = new Date();

    tickets.forEach((t: any) => {
      if (!t.created_at) {
        alDia++;
        return;
      }

      const created = new Date(t.created_at);
      const diffDays = Math.floor(
        (now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24),
      );

      if (diffDays <= 5) alDia++;
      else if (diffDays <= 7) riesgo++;
      else critico++;
    });

    return { alDia, riesgo, critico };
  }, [tickets]);

  useEffect(() => {
    if (filteredTickets.length === 0) {
      if (selectedTicket !== null) {
        setSelectedTicket(null);
      }
      return;
    }

    if (!selectedTicket?.id) {
      setSelectedTicket(filteredTickets[0]);
      return;
    }

    const actualizado = filteredTickets.find(
      (t: any) => t.id === selectedTicket.id,
    );

    if (!actualizado) {
      setSelectedTicket(filteredTickets[0]);
      return;
    }

    if (
      actualizado.id !== selectedTicket.id ||
      actualizado.estado !== selectedTicket.estado ||
      actualizado.estado_actual !== selectedTicket.estado_actual ||
      actualizado.usuario_asignado !== selectedTicket.usuario_asignado ||
      actualizado.fecha_programada !== selectedTicket.fecha_programada
    ) {
      setSelectedTicket(actualizado);
    }
  }, [filteredTickets, selectedTicket]);

  useEffect(() => {
    if (!selectedTicket?.id) {
      setHistorial([]);
      return;
    }

    fetch(`http://localhost:3001/historial/${selectedTicket.id}`)
      .then((res) => res.json())
      .then((data) => setHistorial(data))
      .catch((err) => {
        console.error("Error cargando historial:", err);
        setHistorial([]);
      });
  }, [selectedTicket?.id]);

  useEffect(() => {
    setSelectedTicket(null);

    if (activeTab !== "Todos los Tickets") {
      setEstadoFilter("todos");
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === "Reportes") {
      cargarReporteConsumo();
    }
  }, [activeTab]);

  const handleLogout = () => {
    localStorage.removeItem("usuario");
    window.location.href = "/login";
  };

  async function eliminarTicket() {
    if (!selectedTicket) return;

    const confirmado = window.confirm(
      `¿Deseas eliminar el ticket ${selectedTicket.id}?`,
    );

    if (!confirmado) return;

    try {
      const res = await fetch(
        `http://localhost:3001/ticket/${selectedTicket.id}/eliminar`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            usuario: (currentUser?.name || "ADMINISTRADOR")
              .trim()
              .toUpperCase(),
            usuario_asignado: selectedTicket.usuario_asignado || null,
            motivo: "ELIMINADO_DESDE_PANEL",
          }),
        },
      );

      if (!res.ok) {
        alert("No se pudo eliminar el ticket");
        return;
      }

      const ticketsRes = await fetch(
        "http://localhost:3001/tickets-pendientes",
      );
      const ticketsData = await ticketsRes.json();

      setTickets(Array.isArray(ticketsData) ? ticketsData : []);
      setSelectedTicket(null);
      setHistorial([]);

      alert("Ticket eliminado correctamente");
    } catch (error) {
      console.error("Error eliminando ticket:", error);
      alert("Error de conexión al eliminar el ticket");
    }
  }

  async function asignarTecnico(tecnico: any) {
    if (!selectedTicket) return;

    const estadoActual = normalizar(
      selectedTicket.estado_actual || selectedTicket.estado || "",
    );

    const esPendienteVisita = estadoActual === "PENDIENTE_VISITA";
    const esReasignacion =
      !!selectedTicket?.tecnico_asignado_id && estadoActual !== "RECIBIDO";

    if (esPendienteVisita && !selectedTicket?.fecha_programada) {
      alert("EL CASO NO TIENE FECHA DE VISITA");
      return;
    }

    try {
      const resAsignar = await fetch(
        `http://localhost:3001/asignar-ticket/${selectedTicket.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            tecnico_id: tecnico.id,
            fecha_programada: selectedTicket?.fecha_programada || null,
            notas: "",
            mantener_estado: esReasignacion,
          }),
        },
      );

      if (!resAsignar.ok) {
        alert("No se pudo asignar el técnico");
        return;
      }

      const estadoHistorial = esReasignacion ? estadoActual : "ASIGNADO";

      const resHistorial = await fetch(
        `http://localhost:3001/ticket/${selectedTicket.id}/estado`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            usuario: (currentUser?.name || "ASISTENTE").trim().toUpperCase(),
            estado: estadoHistorial,
            usuario_asignado: (tecnico.nombre_completo || "")
              .trim()
              .toUpperCase(),
            accion: esReasignacion
              ? "REASIGNAR_TECNICO"
              : esPendienteVisita
                ? `CONFIRMAR_VISITA - ${selectedTicket?.fecha_programada || ""}`
                : "ASIGNAR_TECNICO",
          }),
        },
      );

      const dataHistorial = await resHistorial.json();

      if (!resHistorial.ok) {
        alert(
          dataHistorial?.error ||
            "Se asignó el técnico, pero falló el historial",
        );
        return;
      }

      const ticketsRes = await fetch(
        "http://localhost:3001/tickets-pendientes",
      );
      const ticketsData = await ticketsRes.json();

      setTickets(Array.isArray(ticketsData) ? ticketsData : []);
      setSelectedTicket(null);
      setHistorial([]);
      setShowAsignarTecnico(false);
      setFechaVisita("");
    } catch (error) {
      console.error("Error asignando técnico:", error);
      alert("Error de conexión al asignar técnico");
    }
  }

  async function cambiarEstadoTicket(
    id: string,
    nuevoEstado: string,
    usuarioAsignado?: string,
    accionPersonalizada?: string,
  ) {
    try {
      if (nuevoEstado === "IRREPARABLE_APROBADO") {
        const resSolicitudes = await fetch(
          "http://localhost:3001/api/repuestos/solicitudes",
        );
        const dataSolicitudes = await resSolicitudes.json();

        if (!resSolicitudes.ok) {
          throw new Error(
            dataSolicitudes?.error ||
              "NO SE PUDIERON CONSULTAR LOS REPUESTOS DEL TICKET",
          );
        }

        const ticketIdReal = String(selectedTicket?.id || id)
          .trim()
          .toUpperCase();

        const solicitudesTicket = (
          Array.isArray(dataSolicitudes) ? dataSolicitudes : []
        ).filter(
          (rep: any) =>
            String(rep.ticket_id || "")
              .trim()
              .toUpperCase() === ticketIdReal,
        );

        const entregados = solicitudesTicket.filter(
          (rep: any) =>
            normalizar(rep.estado_preparacion || "") === "ENTREGADO",
        );

        for (const rep of entregados) {
          const resFinal = await fetch(
            `http://localhost:3001/api/repuestos/solicitudes/${rep.id}/estado-final`,
            {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                estado_preparacion: "DEVOLUCION_PENDIENTE",
              }),
            },
          );

          const dataFinal = await resFinal.json();

          if (!resFinal.ok) {
            throw new Error(
              dataFinal?.error ||
                "NO SE PUDO REGULARIZAR LA DEVOLUCIÓN DE REPUESTOS",
            );
          }

          if (dataFinal?.mensaje) {
            alert(dataFinal.mensaje);
          }
        }
      }

      const resEstado = await fetch(
        `http://localhost:3001/ticket/${id}/estado`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            usuario: (currentUser?.name || "ASISTENTE").trim().toUpperCase(),
            estado: nuevoEstado,
            usuario_asignado: (
              usuarioAsignado ||
              selectedTicket?.usuario_asignado ||
              "ASISTENTE"
            )
              .trim()
              .toUpperCase(),
            accion: accionPersonalizada || `CAMBIO_ESTADO_${nuevoEstado}`,
          }),
        },
      );

      const dataEstado = await resEstado.json();

      if (!resEstado.ok) {
        throw new Error(
          dataEstado?.error || `NO SE PUDO CAMBIAR A ${nuevoEstado}`,
        );
      }

      const ticketsRes = await fetch(
        "http://localhost:3001/tickets-pendientes",
      );
      const ticketsData = await ticketsRes.json();
      const lista = Array.isArray(ticketsData) ? ticketsData : [];

      setTickets(lista);

      const actualizado = lista.find((tk: any) => tk.id === id);

      if (actualizado) {
        setSelectedTicket(actualizado);
      } else {
        setSelectedTicket(null);
      }

      const historialRes = await fetch(`http://localhost:3001/historial/${id}`);
      const historialData = await historialRes.json();
      setHistorial(Array.isArray(historialData) ? historialData : []);
    } catch (error) {
      console.error("Error cambiando estado:", error);
      throw error;
    }
  }

  const tecnicoResponsable = useMemo(() => {
    const asignacionTecnico = historial.find(
      (h: any) => normalizar(h?.accion || "") === "ASIGNAR_TECNICO",
    );

    if (asignacionTecnico?.usuario_asignado) {
      return asignacionTecnico.usuario_asignado.trim().toUpperCase();
    }

    return "";
  }, [historial]);

  const cajeroPagoInicial = useMemo(() => {
    const pagoInicial = [...historial]
      .reverse()
      .find((h: any) =>
        normalizar(h?.accion || "").startsWith("PAGO_REGISTRADO"),
      );

    if (pagoInicial?.usuario) {
      return pagoInicial.usuario.trim().toUpperCase();
    }

    const asignacionCajaCotizacion = historial.find(
      (h: any) =>
        normalizar(h?.estado || "") === "PENDIENTE_PAGO" &&
        normalizar(h?.accion || "").startsWith("COTIZACION_APROBADA") &&
        h?.usuario_asignado,
    );

    if (asignacionCajaCotizacion?.usuario_asignado) {
      return asignacionCajaCotizacion.usuario_asignado.trim().toUpperCase();
    }

    return "";
  }, [historial]);

  function handleSiguientePaso() {
    if (!selectedTicket) return;

    const estado = normalizar(
      selectedTicket.estado_actual || selectedTicket.estado || "",
    );

    const rol = normalizar(currentUser?.role || "");

    if (rol !== "ASISTENTE" && rol !== "ADMINISTRADOR") {
      alert("No tienes permiso para ejecutar este paso");
      return;
    }

    if (estado === "PENDIENTE_COTIZACION") {
      setShowCotizacionModal(true);
      return;
    }

    if (estado === "REPARACION_FINALIZADA") {
      setShowNextStepModal(true);
      return;
    }

    if (
      estado === "RECIBIDO" ||
      estado === "PENDIENTE_VISITA" ||
      estado === "COTIZACION_ENVIADA" ||
      estado === "SOLICITUD_ANULACION_GARANTIA" ||
      estado === "SOLICITUD_IRREPARABLE" ||
      estado === "IRREPARABLE_APROBADO" ||
      estado === "ENTREGADO_TALLER" ||
      estado === "PENDIENTE_ENTREGA" ||
      estado === "PENDIENTE_ENTREGA_RUTA" ||
      estado === "EN_RUTA" ||
      estado === "ENTREGA_NO_EFECTIVA" ||
      estado === "ENTREGADO" ||
      estado === "PENDIENTE_NOTIFICACION"
    ) {
      setShowNextStepModal(true);
      return;
    }

    alert("Este ticket no tiene una acción rápida disponible desde este panel");
  }

  if (!currentUser) {
    return (
      <div className="flex h-screen items-center justify-center bg-white text-slate-500 font-black uppercase">
        Cargando usuario...
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-[#F8FAFC] overflow-hidden font-sans text-slate-900">
      <aside className="w-72 bg-black flex flex-col shrink-0 text-slate-300 z-20 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-4 border-b border-white/10 shrink-0">
          <img
            src="/Logo-negro.png"
            alt="Logo Empresa"
            className="w-10 h-10 object-contain"
          />

          <div className="flex flex-col">
            <span className="text-cyan-400 italic font-black text-sm uppercase">
              CARBONE SERVICE
            </span>
            <span className="text-white text-[12px] uppercase italic opacity-70">
              TICKET SYSTEM
            </span>
          </div>
        </div>

        {(!currentUser?.roles?.some((r: any) =>
          ["Repuestos"].includes(r.nombre_rol),
        ) ||
          currentUser?.roles?.some((r: any) =>
            ["Front Desk"].includes(r.nombre_rol),
          )) && (
          <>
            <div className="px-4 py-3 border-b border-white/10 shrink-0">
              <div className="h-10 bg-[#111827] flex items-center px-4 rounded-xl border border-white/0">
                <Search size={16} className="text-slate-500 mr-3 shrink-0" />
                <input
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  type="text"
                  placeholder="BUSCAR..."
                  className="w-full bg-transparent outline-none text-[11px] text-slate-200 placeholder:text-slate-500 font-black uppercase tracking-[0.18em]"
                />
              </div>
            </div>

            <div className="px-4 py-3 border-b border-white/10 shrink-0">
              <div className="space-y-1.5">
                <SidebarHealthItem
                  label="Todos"
                  value={tickets.length}
                  active={healthFilter === "todos"}
                  tone="slate"
                  onClick={() => setHealthFilter("todos")}
                />
                <SidebarHealthItem
                  label="Al día"
                  value={ticketHealth.alDia}
                  active={healthFilter === "alDia"}
                  tone="emerald"
                  onClick={() => setHealthFilter("alDia")}
                />
                <SidebarHealthItem
                  label="Riesgo"
                  value={ticketHealth.riesgo}
                  active={healthFilter === "riesgo"}
                  tone="amber"
                  onClick={() => setHealthFilter("riesgo")}
                />
                <SidebarHealthItem
                  label="Crítico"
                  value={ticketHealth.critico}
                  active={healthFilter === "critico"}
                  tone="red"
                  onClick={() => setHealthFilter("critico")}
                />
              </div>
            </div>
          </>
        )}

        <nav className="flex-1 p-4 space-y-0 overflow-y-auto">
          {(!currentUser?.roles?.some((r: any) =>
            ["Repuestos"].includes(r.nombre_rol),
          ) ||
            currentUser?.roles?.some((r: any) =>
              ["Front Desk"].includes(r.nombre_rol),
            )) && (
            <NavItem
              icon={<Ticket size={20} />}
              label="Mis Tickets"
              active={activeTab === "Mis Tickets"}
              onClick={() => setActiveTab("Mis Tickets")}
            />
          )}
          {["Administrador", "Asistente", "Gerencia", "Front Desk"].includes(
            currentUser?.role,
          ) && (
            <NavItem
              icon={<ClipboardList size={20} />}
              label="Todos los Tickets"
              active={activeTab === "Todos los Tickets"}
              onClick={() => setActiveTab("Todos los Tickets")}
            />
          )}
          {["Administrador", "Asistente", "Gerencia"].includes(
            currentUser?.role,
          ) && (
            <NavItem
              icon={<LayoutDashboard size={20} />}
              label="Dashboard"
              active={activeTab === "Dashboard"}
              onClick={() => setActiveTab("Dashboard")}
            />
          )}
          {["Administrador", "Asistente", "Gerencia"].includes(
            currentUser?.role,
          ) && (
            <NavItem
              icon={<FileText size={20} />}
              label="Reportes"
              active={activeTab === "Reportes"}
              onClick={() => setActiveTab("Reportes")}
            />
          )}
          {currentUser?.roles?.some((r: any) =>
            ["Administrador"].includes(r.nombre_rol),
          ) && (
            <NavItem
              icon={<Package size={20} />}
              label="Repuestos Admin"
              active={activeTab === "Repuestos Admin"}
              onClick={() => setActiveTab("Repuestos Admin")}
            />
          )}

          {currentUser?.roles?.some((r: any) =>
            ["Repuestos"].includes(r.nombre_rol),
          ) && (
            <NavItem
              icon={<Package size={20} />}
              label="Solicitudes Repuestos"
              active={activeTab === "Solicitudes Repuestos"}
              onClick={() => setActiveTab("Solicitudes Repuestos")}
            />
          )}
          {currentUser?.roles?.some((r: any) =>
            ["Administrador"].includes(r.nombre_rol),
          ) && (
            <NavItem
              icon={<Package size={20} />}
              label="Despiece"
              active={activeTab === "Despiece"}
              onClick={() => setActiveTab("Despiece")}
            />
          )}
          {currentUser?.role === "Administrador" && (
            <NavItem
              icon={<Settings size={20} />}
              label="Configuración"
              active={activeTab === "Configuración"}
              onClick={() => setActiveTab("Configuración")}
            />
          )}
        </nav>

        <div className="mt-auto px-4 py-4 flex flex-col gap-3 border-t border-white/10 shrink-0">
          {currentUser?.roles?.some((r: any) =>
            ["Administrador", "Asistente", "Front Desk"].includes(r.nombre_rol),
          ) && (
            <button
              onClick={() => setShowNewTicket("crear")}
              className="w-full flex items-center justify-center gap-3 py-3.5 bg-[#008CA8] text-white rounded-xl font-black text-[11px] uppercase tracking-widest shadow-xl"
            >
              <PlusCircle size={18} /> NUEVO INGRESO
            </button>
          )}

          <div className="flex items-center gap-3 text-white font-black uppercase text-[11px]">
            <div className="w-10 h-10 rounded-full bg-slate-700 border-2 border-cyan-400 flex items-center justify-center shrink-0">
              <User size={20} />
            </div>
            <div className="flex flex-col truncate min-w-0">
              <span className="truncate">{currentUser?.name}</span>
              <span className="text-[9px] text-slate-400 uppercase truncate">
                {activeUserRole}
              </span>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2 mt-1 bg-red-600 text-white rounded-xl font-black text-[11px] uppercase tracking-widest"
          >
            EXIT
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col bg-white overflow-hidden">
        {activeTab === "Mis Tickets" || activeTab === "Todos los Tickets" ? (
          <div className="flex-1 flex overflow-hidden">
            <div className="w-[43%] flex flex-col border-r-2 border-slate-500 bg-white overflow-hidden">
              <div className="h-20 bg-black px-2 shrink-0 flex flex-col justify-center gap-2">
                {activeTab === "Todos los Tickets" && (
                  <div className="flex justify-end">
                    <select
                      value={estadoFilter}
                      onChange={(e) => setEstadoFilter(e.target.value)}
                      className="h-8 min-w-55 bg-[#111827] border border-white/10 rounded-lg px-3 text-[10px] text-white font-black uppercase outline-none"
                    >
                      <option value="todos">TODOS LOS ESTADOS</option>
                      <option value="RECIBIDO">RECIBIDO</option>
                      <option value="PENDIENTE_VISITA">PENDIENTE_VISITA</option>
                      <option value="ASIGNADO">ASIGNADO</option>
                      <option value="EN_EVALUACION">EN_EVALUACION</option>
                      <option value="PENDIENTE_COTIZACION">
                        PENDIENTE_COTIZACION
                      </option>
                      <option value="COTIZACION_ENVIADA">
                        COTIZACION_ENVIADA
                      </option>
                      <option value="COTIZACION_APROBADA">
                        COTIZACION_APROBADA
                      </option>
                      <option value="COTIZACION_RECHAZADA">
                        COTIZACION_RECHAZADA
                      </option>
                      <option value="PENDIENTE_PAGO">PENDIENTE_PAGO</option>
                      <option value="PENDIENTE_REPUESTOS">
                        PENDIENTE_REPUESTOS
                      </option>
                      <option value="REPUESTO_ENTREGADO">
                        REPUESTO_ENTREGADO
                      </option>
                      <option value="EN_PROCESO">EN_PROCESO</option>
                      <option value="REPARACION_FINALIZADA">
                        REPARACION_FINALIZADA
                      </option>
                      <option value="PENDIENTE_ENTREGA">
                        PENDIENTE_ENTREGA
                      </option>
                      <option value="PENDIENTE_ENTREGA_RUTA">
                        PENDIENTE_ENTREGA_RUTA
                      </option>
                      <option value="EN_RUTA">EN_RUTA</option>
                      <option value="ENTREGA_NO_EFECTIVA">
                        ENTREGA_NO_EFECTIVA
                      </option>
                      <option value="ENTREGADO">ENTREGADO</option>
                      <option value="CERRADO">CERRADO</option>
                      <option value="CERRADO_ELIMINADO">
                        CERRADO_ELIMINADO
                      </option>
                    </select>
                  </div>
                )}

                <div
                  className={`${TICKET_GRID} gap-x-3 text-[12px] font-black text-white uppercase`}
                >
                  <div className="text-center"> </div>
                  <div>Caso</div>
                  <div className="min-w-0">Cliente</div>
                  <div className="text-center">Marca</div>
                  <div className="text-center">Código</div>
                  <div className="text-center">Serv.</div>
                  <div className="text-right">Estado</div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto">
                {filteredTickets.map((t: any) => (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTicket(t)}
                    className={`${TICKET_GRID} gap-x-2 px-2 py-4 border-b border-slate-50 cursor-pointer text-[11px] font-black uppercase transition-all ${
                      selectedTicket?.id === t.id
                        ? "bg-slate-200 border-l-4 border-l-[#008CA8] shadow-sm"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex justify-center">
                      <span
                        className={`w-2 h-2 rounded-full ${(() => {
                          if (!t.created_at) return "bg-emerald-500";
                          const diff =
                            (Date.now() - new Date(t.created_at).getTime()) /
                            (1000 * 60 * 60 * 24);
                          if (diff <= 5) return "bg-emerald-500";
                          if (diff <= 7) return "bg-amber-500";
                          return "bg-red-500";
                        })()}`}
                      />
                    </span>

                    <span>{t.id}</span>
                    <span className="min-w-0 truncate block">{t.cliente}</span>

                    <span
                      className={`inline-flex justify-center items-center w-16 mx-auto px-1.5 py-px rounded text-[9px] font-black uppercase whitespace-nowrap ${(() => {
                        const marca = normalizar(t.brand || "");

                        if (marca === "YATO") return "bg-red-600 text-white";
                        if (marca === "HOTECHE")
                          return "bg-orange-400 text-black";
                        if (marca === "YILMAZ") return "bg-blue-900 text-white";
                        if (marca === "CARBONE")
                          return "bg-[#008CA8] text-white";

                        return "bg-slate-200 text-black";
                      })()}`}
                    >
                      {t.brand || "---"}
                    </span>

                    <span className="text-center text-[#008CA8]">
                      {t.product_code}
                    </span>

                    <div className="flex flex-col items-center gap-[2px]">
                      {/* Tipo servicio */}
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                          normalizar(t.tipo_servicio || "") === "GARANTIA"
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-300 text-black"
                        }`}
                      >
                        {normalizar(t.tipo_servicio || "") === "GARANTIA"
                          ? "GAR"
                          : "REP"}
                      </span>

                      {/* Modalidad */}
                      <span
                        className={`px-1.5 py-0.5 text-[8px] font-black rounded-sm ${
                          t.fecha_programada
                            ? "bg-purple-600 text-white"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {t.fecha_programada ? "VISITA" : "TALLER"}
                      </span>
                    </div>

                    <span className="text-right text-slate-500 text-[10px]">
                      {t.estado_actual || t.estado}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex-1 flex flex-col bg-slate-100 overflow-hidden">
              <div className="h-[80px] bg-black shrink-0 grid grid-cols-3 items-center px-8">
                <div className="flex flex-col justify-center">
                  <div className="flex items-center gap-3">
                    <h2 className="text-[14px] font-black text-white italic uppercase tracking-[0.2em]">
                      DETALLE{selectedTicket ? `: ${selectedTicket.id}` : ""}
                    </h2>

                    {selectedTicket && (
                      <div
                        className={`px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-widest ${selectedTicketTat.bg} ${selectedTicketTat.text}`}
                      >
                        {selectedTicketTat.label}
                      </div>
                    )}
                  </div>

                  {selectedTicket && (
                    <span
                      className={`text-[11px] font-black uppercase tracking-widest mt-1 ${selectedEstadoBadgeClass}`}
                    >
                      {selectedTicket.estado_actual || selectedTicket.estado}
                    </span>
                  )}
                </div>

                <div />

                <div className="flex justify-end gap-2">
                  {esVistaFrontDeskSimplificada ? null : (
                    <>
                      <button
                        disabled={!puedeEditarTicketInicial}
                        onClick={async () => {
                          if (!puedeEditarTicketInicial || !selectedTicket?.id)
                            return;

                          try {
                            const res = await fetch(
                              `http://localhost:3001/ticket/${selectedTicket.id}`,
                            );
                            const data = await res.json();

                            if (!res.ok) {
                              alert(
                                data?.error || "NO SE PUDO CARGAR EL TICKET",
                              );
                              return;
                            }

                            setSelectedTicket(data);
                            setShowNewTicket("gestionar");
                          } catch (error) {
                            console.error(
                              "Error cargando ticket completo:",
                              error,
                            );
                            alert("ERROR DE CONEXIÓN AL CARGAR EL TICKET");
                          }
                        }}
                        className="px-5 py-2 bg-slate-200 text-slate-700 rounded-lg font-black text-[11px] uppercase tracking-[0.2em] disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        EDITAR
                      </button>

                      <button
                        disabled={
                          !selectedTicket ||
                          currentRoleNormalized !== "ADMINISTRADOR"
                        }
                        onClick={eliminarTicket}
                        className="px-5 py-2 bg-red-600 text-white rounded-lg font-black text-[11px] uppercase tracking-[0.2em] disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        ELIMINAR
                      </button>

                      {selectedTicket &&
                        currentRoleNormalized === "ADMINISTRADOR" &&
                        ![
                          "REPARACION_FINALIZADA",
                          "PENDIENTE_ENTREGA",
                          "PENDIENTE_ENTREGA_RUTA",
                          "EN_RUTA",
                          "ENTREGADO",
                          "CERRADO",
                          "CERRADO_ELIMINADO",
                        ].includes(
                          normalizar(
                            selectedTicket.estado_actual ||
                              selectedTicket.estado ||
                              "",
                          ),
                        ) && (
                          <button
                            onClick={() => setShowAsignarTecnico(true)}
                            className="px-5 py-2 bg-blue-600 text-white rounded-lg font-black text-[11px] uppercase tracking-[0.2em]"
                          >
                            REASIGNAR TÉCNICO
                          </button>
                        )}

                      <button
                        disabled={
                          !selectedTicket ||
                          !["ASISTENTE", "ADMINISTRADOR"].includes(
                            normalizar(currentUser?.role || ""),
                          ) ||
                          ![
                            "RECIBIDO",
                            "PENDIENTE_VISITA",
                            "PENDIENTE_COTIZACION",
                            "COTIZACION_ENVIADA",
                            "COTIZACION_APROBADA",
                            "PENDIENTE_PAGO",
                            "SOLICITUD_ANULACION_GARANTIA",
                            "SOLICITUD_IRREPARABLE",
                            "IRREPARABLE_APROBADO",
                            "REPARACION_FINALIZADA",
                            "ENTREGADO_TALLER",
                            "PENDIENTE_ENTREGA",
                            "PENDIENTE_ENTREGA_RUTA",
                            "EN_RUTA",
                            "ENTREGA_NO_EFECTIVA",
                            "ENTREGADO",
                            "PENDIENTE_NOTIFICACION",
                          ].includes(
                            normalizar(
                              selectedTicket.estado_actual ||
                                selectedTicket.estado ||
                                "",
                            ),
                          )
                        }
                        onClick={handleSiguientePaso}
                        className="px-5 py-2 bg-[#008CA8] text-white rounded-lg font-black text-[11px] uppercase tracking-[0.2em] disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        SIGUIENTE PASO
                      </button>
                    </>
                  )}
                </div>
              </div>

              {selectedTicket ? (
                esVistaFrontDeskSimplificada ? (
                  <div className="flex-1 px-3 py-3 overflow-y-auto flex flex-col gap-3">
                    <div className="grid grid-cols-[40%_58.5%] gap-3 shrink-0 items-stretch">
                      <div className="flex flex-col gap-3">
                        <CompactSection title="1. DATOS GENERALES">
                          <div className="grid grid-cols-2 gap-3">
                            <CompactDetail
                              label="SERVICIO"
                              value={selectedTicket.tipo_servicio}
                              isRed
                            />
                            <CompactDetail
                              label="CLIENTE"
                              value={selectedTicket.cliente}
                            />
                            <CompactDetail
                              label="TELÉFONO"
                              value={selectedTicket.telefono}
                            />
                            <CompactDetail
                              label="EMAIL"
                              value={selectedTicket.cliente_email}
                            />
                          </div>
                        </CompactSection>

                        <CompactSection title="2. EVIDENCIAS">
                          <div className="grid grid-cols-3 gap-3">
                            <PhotoThumb
                              label="FOTO EQUIPO"
                              src={selectedTicket.foto_equipo_url}
                              onClick={() =>
                                setPreviewImage({
                                  src: selectedTicket.foto_equipo_url,
                                  label: "EQUIPO",
                                })
                              }
                            />

                            <PhotoThumb
                              label="FOTO FACTURA"
                              src={selectedTicket.foto_factura_url}
                              onClick={() =>
                                setPreviewImage({
                                  src: selectedTicket.foto_factura_url,
                                  label: "FACTURA",
                                })
                              }
                            />

                            <PhotoThumb
                              label="FOTO SERIAL"
                              src={selectedTicket.foto_serial_url}
                              onClick={() =>
                                setPreviewImage({
                                  src: selectedTicket.foto_serial_url,
                                  label: "SERIAL",
                                })
                              }
                            />
                          </div>
                        </CompactSection>
                      </div>

                      <div className="flex flex-col gap-3 h-full">
                        <div className="h-full">
                          <CompactSection title="3. EQUIPO REGISTRADO">
                            <div className="flex flex-col gap-6.5">
                              <div className="grid grid-cols-3 gap-3">
                                <CompactDetail
                                  label="N° FACTURA"
                                  value={selectedTicket.factura_numero}
                                />
                                <CompactDetail
                                  label="FECHA"
                                  value={
                                    selectedTicket.created_at
                                      ? new Date(
                                          selectedTicket.created_at,
                                        ).toLocaleDateString()
                                      : "---"
                                  }
                                />
                                <CompactDetail
                                  label="TIENDA"
                                  value={
                                    selectedTicket.factura_tienda || "CARBONE"
                                  }
                                />
                              </div>

                              <div className="grid grid-cols-3 gap-3">
                                <CompactDetail
                                  label="MARCA"
                                  value={selectedTicket.brand || "CARBONE"}
                                />
                                <CompactDetail
                                  label="CÓDIGO"
                                  value={selectedTicket.product_code}
                                  highlight
                                />
                                <CompactDetail
                                  label="SERIAL"
                                  value={selectedTicket.serial_number}
                                />
                              </div>

                              <div>
                                <CompactDetail
                                  label="DESCRIPCIÓN"
                                  value={selectedTicket.producto_descripcion}
                                />
                              </div>

                              <div>
                                <CompactDetail
                                  label="FALLA REPORTADA"
                                  value={selectedTicket.falla || "SIN REGISTRO"}
                                />
                              </div>
                            </div>
                          </CompactSection>
                        </div>
                      </div>
                    </div>

                    {esVistaOperativaFrontDeskMisTickets && (
                      <CompactSection title="4. OPERACIÓN FRONT DESK">
                        <div className="grid grid-cols-2 gap-3">
                          <CompactDetail
                            label="ESTADO ACTUAL"
                            value={
                              selectedTicket.estado_actual ||
                              selectedTicket.estado ||
                              "---"
                            }
                            highlight
                          />
                          <CompactDetail
                            label="ASIGNADO A"
                            value={selectedTicket.usuario_asignado || "---"}
                          />
                          <CompactDetail
                            label="MODALIDAD"
                            value={
                              selectedTicket.fecha_programada
                                ? "VISITA"
                                : "TALLER"
                            }
                          />
                          <CompactDetail
                            label="SIGUIENTE ACCIÓN"
                            value={
                              normalizar(
                                selectedTicket.estado_actual ||
                                  selectedTicket.estado ||
                                  "",
                              ) === "PENDIENTE_IMPRESION_GUIA"
                                ? "IMPRIMIR / REVISAR GUÍA"
                                : normalizar(
                                      selectedTicket.estado_actual ||
                                        selectedTicket.estado ||
                                        "",
                                    ) === "PENDIENTE_ENTREGA_RUTA"
                                  ? "ENTREGAR A RUTA"
                                  : normalizar(
                                        selectedTicket.estado_actual ||
                                          selectedTicket.estado ||
                                          "",
                                      ) === "PENDIENTE_ENTREGA"
                                    ? "ENTREGAR EN TALLER"
                                    : normalizar(
                                          selectedTicket.estado_actual ||
                                            selectedTicket.estado ||
                                            "",
                                        ) === "EN_RUTA"
                                      ? flujoFrontDesk === "CAMBIO"
                                        ? "RECIBIR EN TALLER"
                                        : "MARCAR ENTREGADO"
                                      : "SIN ACCIÓN FRONT DESK"
                            }
                          />
                        </div>

                        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
                          {normalizar(
                            selectedTicket.estado_actual ||
                              selectedTicket.estado ||
                              "",
                          ) === "PENDIENTE_IMPRESION_GUIA" && (
                            <button
                              onClick={async () => {
                                try {
                                  const res = await fetch(
                                    `http://localhost:3001/guias-envio/ticket/${selectedTicket.id}`,
                                  );
                                  const data = await res.json();

                                  if (!res.ok) {
                                    alert(
                                      data?.error ||
                                        "NO SE PUDO CARGAR LA GUÍA",
                                    );
                                    return;
                                  }

                                  setGuiaEnvioActual(data?.data || null);
                                  setShowGuiaEnvioModal(true);
                                } catch (error) {
                                  console.error(error);
                                  alert("ERROR AL CARGAR LA GUÍA");
                                }
                              }}
                              className="w-full py-2 bg-[#008CA8] text-white rounded-lg font-black text-[11px] uppercase tracking-[0.15em]"
                            >
                              IMPRIMIR / REVISAR GUÍA
                            </button>
                          )}
                          {normalizar(
                            selectedTicket.estado_actual ||
                              selectedTicket.estado ||
                              "",
                          ) === "PENDIENTE_ENTREGA_RUTA" && (
                            <button
                              onClick={async () => {
                                try {
                                  await cambiarEstadoTicket(
                                    selectedTicket.id,
                                    "EN_RUTA",
                                    "FRONT DESK",
                                    "ENTREGA_A_RUTA_FRONT_DESK",
                                  );
                                } catch (error) {
                                  console.error(error);
                                  alert("NO SE PUDO CAMBIAR A EN RUTA");
                                }
                              }}
                              className="w-full py-2 bg-[#008CA8] text-white rounded-lg font-black text-[11px] uppercase tracking-[0.15em]"
                            >
                              ENTREGAR A RUTA
                            </button>
                          )}
                          {normalizar(
                            selectedTicket.estado_actual ||
                              selectedTicket.estado ||
                              "",
                          ) === "PENDIENTE_ENTREGA" && (
                            <button
                              onClick={async () => {
                                try {
                                  await cambiarEstadoTicket(
                                    selectedTicket.id,
                                    "ENTREGADO",
                                    "FRONT DESK",
                                    "ENTREGA_EN_TALLER_FRONT_DESK",
                                  );
                                } catch (error) {
                                  console.error(error);
                                  alert("NO SE PUDO CONFIRMAR ENTREGA");
                                }
                              }}
                              className="w-full py-2 bg-emerald-600 text-white rounded-lg font-black text-[11px] uppercase tracking-[0.15em]"
                            >
                              CONFIRMAR ENTREGA EN TALLER
                            </button>
                          )}
                          {normalizar(
                            selectedTicket.estado_actual ||
                              selectedTicket.estado ||
                              "",
                          ) === "EN_RUTA" &&
                            flujoFrontDesk === "CAMBIO" && (
                              <button
                                onClick={async () => {
                                  try {
                                    await cambiarEstadoTicket(
                                      selectedTicket.id,
                                      "ENTREGADO_TALLER",
                                      "ASISTENTE",
                                      "RECEPCION_RUTA_FRONT_DESK",
                                    );
                                  } catch (error: any) {
                                    console.error(error);
                                    alert(
                                      error?.message ||
                                        "NO SE PUDO CAMBIAR A ENTREGADO_TALLER",
                                    );
                                  }
                                }}
                                className="w-full py-2 bg-emerald-600 text-white rounded-lg font-black text-[11px] uppercase tracking-[0.15em]"
                              >
                                CONFIRMAR RECEPCIÓN EN TALLER
                              </button>
                            )}{" "}
                        </div>
                      </CompactSection>
                    )}
                  </div>
                ) : (
                  <div className="flex-1 px-3 py-3 overflow-y-auto flex flex-col gap-3">
                    <div className="grid grid-cols-[40%_58.5%] gap-3 shrink-0 items-stretch">
                      <div className="flex flex-col gap-3">
                        <CompactSection title="1. DATOS GENERALES">
                          <div className="grid grid-cols-2 gap-3">
                            <CompactDetail
                              label="SERVICIO"
                              value={selectedTicket.tipo_servicio}
                              isRed
                            />
                            <CompactDetail
                              label="CLIENTE"
                              value={selectedTicket.cliente}
                            />
                            <CompactDetail
                              label="TELÉFONO"
                              value={selectedTicket.telefono}
                            />
                            <CompactDetail
                              label="EMAIL"
                              value={selectedTicket.cliente_email}
                            />
                          </div>
                        </CompactSection>

                        <CompactSection title="2. EVIDENCIAS">
                          <div className="grid grid-cols-3 gap-3">
                            <PhotoThumb
                              label="FOTO EQUIPO"
                              src={selectedTicket.foto_equipo_url}
                              onClick={() =>
                                setPreviewImage({
                                  src: selectedTicket.foto_equipo_url,
                                  label: "EQUIPO",
                                })
                              }
                            />

                            <PhotoThumb
                              label="FOTO FACTURA"
                              src={selectedTicket.foto_factura_url}
                              onClick={() =>
                                setPreviewImage({
                                  src: selectedTicket.foto_factura_url,
                                  label: "FACTURA",
                                })
                              }
                            />

                            <PhotoThumb
                              label="FOTO SERIAL"
                              src={selectedTicket.foto_serial_url}
                              onClick={() =>
                                setPreviewImage({
                                  src: selectedTicket.foto_serial_url,
                                  label: "SERIAL",
                                })
                              }
                            />
                          </div>
                        </CompactSection>
                      </div>

                      <div className="flex flex-col gap-3 h-full">
                        <div className="h-full">
                          <CompactSection title="3. EQUIPO REGISTRADO">
                            <div className="flex flex-col gap-6.5">
                              <div className="grid grid-cols-3 gap-3">
                                <CompactDetail
                                  label="N° FACTURA"
                                  value={selectedTicket.factura_numero}
                                />
                                <CompactDetail
                                  label="FECHA"
                                  value={
                                    selectedTicket.created_at
                                      ? new Date(
                                          selectedTicket.created_at,
                                        ).toLocaleDateString()
                                      : "---"
                                  }
                                />
                                <CompactDetail
                                  label="TIENDA"
                                  value={
                                    selectedTicket.factura_tienda || "CARBONE"
                                  }
                                />
                              </div>

                              <div className="grid grid-cols-3 gap-3">
                                <CompactDetail
                                  label="MARCA"
                                  value={selectedTicket.brand || "CARBONE"}
                                />
                                <CompactDetail
                                  label="CÓDIGO"
                                  value={selectedTicket.product_code}
                                  highlight
                                />
                                <CompactDetail
                                  label="SERIAL"
                                  value={selectedTicket.serial_number}
                                />
                              </div>

                              <div>
                                <CompactDetail
                                  label="DESCRIPCIÓN"
                                  value={selectedTicket.producto_descripcion}
                                />
                              </div>

                              <div>
                                <CompactDetail
                                  label="FALLA REPORTADA"
                                  value={selectedTicket.falla || "SIN REGISTRO"}
                                />
                              </div>
                            </div>
                          </CompactSection>
                        </div>
                      </div>
                    </div>

                    <CompactSection title="4. HISTORIAL DEL CASO">
                      <div className="h-[440px] overflow-y-auto text-[10px] font-bold uppercase text-slate-600">
                        {historial.length > 0 ? (
                          <div className="w-full">
                            <div className="grid grid-cols-[160px_1fr_120px_120px] px-3 py-2 border-b bg-slate-100 text-[9px] text-slate-400">
                              <div>Fecha</div>
                              <div>Acción</div>
                              <div>Usuario</div>
                              <div>Asignado</div>
                            </div>

                            {historial.map((h, i) => (
                              <div
                                key={i}
                                className="grid grid-cols-[160px_1fr_120px_120px] px-3 py-2 border-b border-slate-100"
                              >
                                <div className="text-slate-400">
                                  {new Date(h.fecha).toLocaleString("es-CR")}
                                </div>

                                <div className="text-[#008CA8]">
                                  {h.accion}
                                  {h.estado ? ` - ${h.estado}` : ""}
                                </div>

                                <div>{h.usuario}</div>

                                <div className="text-slate-400">
                                  {h.usuario_asignado || "---"}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="p-3 text-center text-slate-400">
                            SIN HISTORIAL
                          </div>
                        )}
                      </div>
                    </CompactSection>
                  </div>
                )
              ) : (
                <div className="flex-1 flex items-center justify-center text-slate-300 font-black italic uppercase tracking-widest opacity-30">
                  SIN TICKETS DISPONIBLES
                </div>
              )}
            </div>
          </div>
        ) : activeTab === "Configuración" ? (
          <SettingsPanel />
        ) : activeTab === "Repuestos Admin" ? (
          <RepuestosPanel />
        ) : activeTab === "Solicitudes Repuestos" ? (
          <RepuestosOperativoPanel />
        ) : activeTab === "Despiece" ? (
          <DespiecePanel />
        ) : activeTab === "Dashboard" ? (
          <DashboardKPIPanel tickets={tickets} />
        ) : activeTab === "Reportes" ? (
          <ReportsPanel />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center bg-slate-50 text-slate-400">
            <h2 className="font-black uppercase italic tracking-[0.3em] text-xl">
              {activeTab}
            </h2>
            <p className="text-[10px] font-black tracking-widest opacity-40 italic">
              MÓDULO EN DESARROLLO
            </p>
          </div>
        )}

        {showNewTicket && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-xl w-[900px] max-h-[90vh] overflow-auto">
              <TicketForm
                modo={showNewTicket}
                ticket={selectedTicket}
                onClose={() => setShowNewTicket(false)}
                onSubmit={(ticket) => {
                  if (showNewTicket === "crear") {
                    const ticketWithId = {
                      id: ticket.id,
                      created_at: new Date().toISOString(),
                      estado: "RECIBIDO",
                      estado_actual: "RECIBIDO",
                      usuario_asignado: "ASISTENTE",

                      cliente: ticket.client?.name || "",
                      telefono: ticket.client?.phone || "",
                      cliente_email: ticket.client?.email || "",

                      brand: ticket.product?.brand || "",
                      product_code: ticket.product?.code || "",
                      serial_number: ticket.product?.serial || "",
                      producto_descripcion: ticket.product?.description || "",

                      tipo_servicio: ticket.product?.serviceType || "",
                      falla: ticket.repairDetails?.problemDescription || "",

                      factura_numero: ticket.invoice?.number || "",
                      factura_tienda: ticket.invoice?.store || "",

                      foto_equipo_url: ticket.repairDetails?.photo || null,
                      foto_factura_url: ticket.invoice?.photo || null,
                      foto_serial_url:
                        ticket.repairDetails?.photoSerial || null,

                      tecnico: "",
                      tecnico_asignado_id: null,
                      fecha_programada: null,
                      notas_asistente: "",
                    };

                    setTickets((prevTickets) => [ticketWithId, ...prevTickets]);
                    setSelectedTicket(ticketWithId);
                  } else {
                    setTickets((prev) =>
                      prev.map((t) =>
                        t.id === ticket.id ? { ...t, ...ticket } : t,
                      ),
                    );
                    setSelectedTicket((prev) =>
                      prev && prev.id === ticket.id
                        ? { ...prev, ...ticket }
                        : ticket,
                    );
                    setShowNewTicket(false);
                  }
                }}
              />
            </div>
          </div>
        )}

        {showNextStepModal && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-xl w-[400px] p-6 space-y-4">
              <h3 className="text-[14px] font-black uppercase">
                Siguiente Paso
              </h3>

              {normalizar(
                selectedTicket?.estado_actual || selectedTicket?.estado || "",
              ) === "RECIBIDO" && (
                <>
                  <button
                    onClick={() => {
                      setShowNextStepModal(false);
                      setShowAsignarTecnico(true);
                    }}
                    className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Asignar técnico
                  </button>

                  {normalizar(selectedTicket?.tipo_servicio || "") ===
                    "GARANTIA" && (
                    <button
                      onClick={() => {
                        setShowNextStepModal(false);
                        setFechaVisita("");
                        setShowProgramarVisita(true);
                      }}
                      className="w-full py-3 bg-slate-900 text-white rounded-lg font-black uppercase text-[11px]"
                    >
                      Programar visita
                    </button>
                  )}
                </>
              )}

              {normalizar(
                selectedTicket?.estado_actual || selectedTicket?.estado || "",
              ) === "PENDIENTE_VISITA" && (
                <>
                  <button
                    onClick={() => {
                      setShowNextStepModal(false);
                      setShowAsignarTecnico(true);
                    }}
                    className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Confirmar visita y asignar técnico
                  </button>

                  <button
                    onClick={() => {
                      setShowNextStepModal(false);
                      setFechaVisita(
                        selectedTicket?.fecha_programada
                          ? String(selectedTicket.fecha_programada).slice(0, 10)
                          : "",
                      );
                      setShowProgramarVisita(true);
                    }}
                    className="w-full py-3 bg-slate-900 text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Reprogramar visita
                  </button>
                </>
              )}

              {/* ================== COTIZACIÓN ================== */}

              {normalizar(
                selectedTicket?.estado_actual || selectedTicket?.estado || "",
              ) === "PENDIENTE_COTIZACION" && (
                <>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-500">
                      Cotización
                    </label>
                    <div className="text-[11px] text-slate-600">
                      Preparar y enviar cotización al cliente.
                    </div>
                  </div>

                  <button
                    onClick={async () => {
                      try {
                        await cambiarEstadoTicket(
                          selectedTicket.id,
                          "COTIZACION_ENVIADA",
                          "ASISTENTE",
                          "COTIZACION_ENVIADA_CLIENTE",
                        );
                        setShowNextStepModal(false);
                      } catch (error) {
                        console.error(error);
                        alert("NO SE PUDO ENVIAR COTIZACIÓN");
                      }
                    }}
                    className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Enviar cotización
                  </button>
                </>
              )}

              {normalizar(
                selectedTicket?.estado_actual || selectedTicket?.estado || "",
              ) === "COTIZACION_ENVIADA" && (
                <>
                  <button
                    onClick={() => {
                      setShowNextStepModal(false);
                      setNumeroProforma("");
                      setShowProformaModal(true);
                    }}
                    className="w-full py-3 bg-emerald-600 text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Cliente aprobó
                  </button>

                  <button
                    onClick={async () => {
                      try {
                        await cambiarEstadoTicket(
                          selectedTicket.id,
                          "COTIZACION_RECHAZADA",
                          "ASISTENTE",
                          "COTIZACION_RECHAZADA_CLIENTE",
                          "TECNICO",
                        );
                        setShowNextStepModal(false);
                      } catch (error) {
                        console.error(error);
                        alert("NO SE PUDO RECHAZAR");
                      }
                    }}
                    className="w-full py-3 bg-red-600 text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Cliente rechazó
                  </button>
                </>
              )}

              {normalizar(
                selectedTicket?.estado_actual || selectedTicket?.estado || "",
              ) === "SOLICITUD_ANULACION_GARANTIA" && (
                <>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-500">
                      Revisar solicitud anulación garantía
                    </label>
                    <div className="text-[11px] text-slate-600">
                      Admin debe aprobar o rechazar la solicitud enviada por
                      Técnico.
                    </div>
                  </div>

                  <button
                    onClick={async () => {
                      try {
                        await cambiarEstadoTicket(
                          selectedTicket.id,
                          "EN_EVALUACION",
                          tecnicoResponsable,
                          "APROBACION_ANULACION_GARANTIA",
                        );
                        setShowNextStepModal(false);
                      } catch (error: any) {
                        console.error(error);
                        alert(
                          error?.message ||
                            "NO SE PUDO APROBAR LA ANULACIÓN DE GARANTÍA",
                        );
                      }
                    }}
                    className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Aprobar anulación
                  </button>

                  <button
                    onClick={async () => {
                      try {
                        await cambiarEstadoTicket(
                          selectedTicket.id,
                          "RECHAZO_GARANTIA_NO_APROBADO",
                          tecnicoResponsable,
                          "RECHAZO_ANULACION_GARANTIA",
                        );
                        setShowNextStepModal(false);
                      } catch (error) {
                        console.error(error);
                        alert("NO SE PUDO RECHAZAR LA ANULACIÓN DE GARANTÍA");
                      }
                    }}
                    className="w-full py-3 bg-red-600 text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Rechazar anulación
                  </button>
                </>
              )}

              {normalizar(
                selectedTicket?.estado_actual || selectedTicket?.estado || "",
              ) === "SOLICITUD_IRREPARABLE" && (
                <>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-500">
                      Revisar solicitud irreparable
                    </label>
                    <div className="text-[11px] text-slate-600">
                      Admin debe aprobar o rechazar la solicitud enviada por
                      Técnico.
                    </div>
                  </div>

                  <button
                    onClick={async () => {
                      try {
                        await cambiarEstadoTicket(
                          selectedTicket.id,
                          "IRREPARABLE_APROBADO",
                          "ASISTENTE",
                          "IRREPARABLE_APROBADO_ADMIN",
                        );
                        setShowNextStepModal(false);
                      } catch (error: any) {
                        console.error(error);
                        alert(
                          error?.message || "NO SE PUDO APROBAR EL IRREPARABLE",
                        );
                      }
                    }}
                    className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Aprobar irreparable
                  </button>

                  <button
                    onClick={async () => {
                      try {
                        await cambiarEstadoTicket(
                          selectedTicket.id,
                          "IRREPARABLE_NO_APROBADO",
                          "TECNICO",
                          "IRREPARABLE_RECHAZADO_ADMIN",
                        );
                        setShowNextStepModal(false);
                      } catch (error) {
                        console.error(error);
                        alert("NO SE PUDO RECHAZAR EL IRREPARABLE");
                      }
                    }}
                    className="w-full py-3 bg-red-600 text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Rechazar irreparable
                  </button>
                </>
              )}

              {normalizar(
                selectedTicket?.estado_actual || selectedTicket?.estado || "",
              ) === "IRREPARABLE_APROBADO" && (
                <>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-500">
                      Definir ruta irreparable
                    </label>
                    <div className="text-[11px] text-slate-600">
                      Selecciona si el caso seguirá por nota de crédito o por
                      cambio de producto.
                    </div>
                  </div>

                  <button
                    onClick={async () => {
                      try {
                        await cambiarEstadoTicket(
                          selectedTicket.id,
                          "PENDIENTE_ASIGNACION_CAJA",
                          "OPERACIONES",
                          "IRREPARABLE_APROBADO_NOTA_CREDITO",
                        );
                        setShowNextStepModal(false);
                      } catch (error) {
                        console.error(error);
                        alert(
                          "NO SE PUDO ENVIAR A OPERACIONES POR NOTA DE CRÉDITO",
                        );
                      }
                    }}
                    className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Nota de crédito
                  </button>

                  <button
                    onClick={async () => {
                      try {
                        await cambiarEstadoTicket(
                          selectedTicket.id,
                          "PENDIENTE_CAMBIO",
                          "OPERACIONES",
                          "IRREPARABLE_APROBADO_CAMBIO_PRODUCTO",
                        );
                        setShowNextStepModal(false);
                      } catch (error) {
                        console.error(error);
                        alert(
                          "NO SE PUDO ENVIAR A OPERACIONES POR CAMBIO DE PRODUCTO",
                        );
                      }
                    }}
                    className="w-full py-3 bg-slate-900 text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Cambio de producto
                  </button>
                </>
              )}

              {["REPARACION_FINALIZADA", "ENTREGADO_TALLER"].includes(
                normalizar(
                  selectedTicket?.estado_actual || selectedTicket?.estado || "",
                ),
              ) && (
                <>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-500">
                      Definir tipo de salida
                    </label>
                    <div className="text-[11px] text-slate-600">
                      Selecciona si el equipo será entregado en taller o enviado
                      por ruta.
                    </div>
                  </div>

                  <button
                    onClick={async () => {
                      try {
                        const porcentajePagado = Number(
                          selectedTicket?.porcentaje_pagado || 0,
                        );
                        const tipoServicio = normalizar(
                          selectedTicket?.tipo_servicio || "",
                        );
                        const requierePagoFinal =
                          tipoServicio !== "GARANTIA" && porcentajePagado < 100;

                        const resGuardar = await fetch(
                          `http://localhost:3001/ticket/${selectedTicket.id}/tipo-salida`,
                          {
                            method: "PUT",
                            headers: {
                              "Content-Type": "application/json",
                            },
                            body: JSON.stringify({
                              tipo_salida: "TALLER",
                            }),
                          },
                        );

                        const dataGuardar = await resGuardar.json();

                        if (!resGuardar.ok) {
                          alert(
                            dataGuardar?.error ||
                              "NO SE PUDO GUARDAR EL TIPO DE SALIDA",
                          );
                          return;
                        }

                        if (requierePagoFinal) {
                          if (!cajeroPagoInicial.trim()) {
                            alert("NO SE ENCONTRÓ LA CAJA INICIAL");
                            return;
                          }

                          await cambiarEstadoTicket(
                            selectedTicket.id,
                            "PENDIENTE_PAGO",
                            cajeroPagoInicial.trim().toUpperCase(),
                            "SALIDA_RETIRO_TALLER_PENDIENTE_PAGO",
                          );
                        } else {
                          await cambiarEstadoTicket(
                            selectedTicket.id,
                            "PENDIENTE_ENTREGA",
                            "FRONT DESK",
                            "SALIDA_RETIRO_TALLER",
                          );
                        }

                        setShowNextStepModal(false);
                      } catch (error) {
                        console.error(error);
                        alert("NO SE PUDO PROCESAR ENTREGA EN TALLER");
                      }
                    }}
                    className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Entrega en taller
                  </button>

                  <button
                    onClick={async () => {
                      try {
                        const porcentajePagado = Number(
                          selectedTicket?.porcentaje_pagado || 0,
                        );
                        const tipoServicio = normalizar(
                          selectedTicket?.tipo_servicio || "",
                        );
                        const requierePagoFinal =
                          tipoServicio !== "GARANTIA" && porcentajePagado < 100;

                        const resGuardar = await fetch(
                          `http://localhost:3001/ticket/${selectedTicket.id}/tipo-salida`,
                          {
                            method: "PUT",
                            headers: {
                              "Content-Type": "application/json",
                            },
                            body: JSON.stringify({
                              tipo_salida: "RUTA",
                            }),
                          },
                        );

                        const dataGuardar = await resGuardar.json();

                        if (!resGuardar.ok) {
                          alert(
                            dataGuardar?.error ||
                              "NO SE PUDO GUARDAR EL TIPO DE SALIDA",
                          );
                          return;
                        }

                        if (requierePagoFinal) {
                          if (!cajeroPagoInicial.trim()) {
                            alert("NO SE ENCONTRÓ LA CAJA INICIAL");
                            return;
                          }

                          await cambiarEstadoTicket(
                            selectedTicket.id,
                            "PENDIENTE_PAGO",
                            cajeroPagoInicial.trim().toUpperCase(),
                            "SALIDA_RUTA_PENDIENTE_PAGO",
                          );

                          setShowNextStepModal(false);
                          return;
                        }

                        const res = await fetch(
                          `http://localhost:3001/guias-envio/ticket/${selectedTicket.id}`,
                        );
                        const data = await res.json();

                        setShowNextStepModal(false);
                        setGuiaEnvio("");

                        if (res.ok) {
                          setGuiaEnvioActual(data?.data || null);
                        } else {
                          setGuiaEnvioActual(null);
                        }

                        setShowGuiaEnvioModal(true);
                      } catch (error) {
                        console.error(error);
                        setShowNextStepModal(false);
                        setGuiaEnvio("");
                        setGuiaEnvioActual(null);
                        setShowGuiaEnvioModal(true);
                      }
                    }}
                    className="w-full py-3 bg-slate-900 text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Envío por ruta
                  </button>
                </>
              )}

              {normalizar(
                selectedTicket?.estado_actual || selectedTicket?.estado || "",
              ) === "PENDIENTE_ENTREGA" && (
                <>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-500">
                      Entrega en tienda
                    </label>
                    <div className="text-[11px] text-slate-600">
                      Confirma cuando el cliente retire el equipo para marcarlo
                      como entregado.
                    </div>
                  </div>

                  <button
                    onClick={async () => {
                      try {
                        await cambiarEstadoTicket(
                          selectedTicket.id,
                          "ENTREGADO",
                        );
                        setShowNextStepModal(false);
                      } catch (error) {
                        console.error(error);
                        alert("NO SE PUDO CAMBIAR A ENTREGADO");
                      }
                    }}
                    className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Confirmar entrega
                  </button>
                </>
              )}

              {normalizar(
                selectedTicket?.estado_actual || selectedTicket?.estado || "",
              ) === "PENDIENTE_ENTREGA_RUTA" && (
                <>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-500">
                      Salida por ruta
                    </label>
                    <div className="text-[11px] text-slate-600">
                      Marca cuando el equipo salga a reparto.
                    </div>
                  </div>

                  <button
                    onClick={async () => {
                      try {
                        await cambiarEstadoTicket(selectedTicket.id, "EN_RUTA");
                        setShowNextStepModal(false);
                      } catch (error) {
                        console.error(error);
                        alert("NO SE PUDO CAMBIAR A EN_RUTA");
                      }
                    }}
                    className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Marcar en ruta
                  </button>
                </>
              )}

              {normalizar(
                selectedTicket?.estado_actual || selectedTicket?.estado || "",
              ) === "EN_RUTA" &&
                flujoFrontDesk !== "CAMBIO" && (
                  <>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-slate-500">
                        Entrega por ruta
                      </label>
                      <div className="text-[11px] text-slate-600">
                        Confirma si la entrega fue efectiva o si debe volver a
                        gestionarse.
                      </div>
                    </div>

                    <button
                      onClick={async () => {
                        try {
                          await cambiarEstadoTicket(
                            selectedTicket.id,
                            "ENTREGADO",
                          );
                          setShowNextStepModal(false);
                        } catch (error) {
                          console.error(error);
                          alert("NO SE PUDO CAMBIAR A ENTREGADO");
                        }
                      }}
                      className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px]"
                    >
                      Entrega efectiva
                    </button>

                    <button
                      onClick={async () => {
                        try {
                          await cambiarEstadoTicket(
                            selectedTicket.id,
                            "ENTREGA_NO_EFECTIVA",
                          );
                          setShowNextStepModal(false);
                        } catch (error) {
                          console.error(error);
                          alert("NO SE PUDO CAMBIAR A ENTREGA_NO_EFECTIVA");
                        }
                      }}
                      className="w-full py-3 bg-slate-900 text-white rounded-lg font-black uppercase text-[11px]"
                    >
                      Entrega no efectiva
                    </button>
                  </>
                )}

              {normalizar(
                selectedTicket?.estado_actual || selectedTicket?.estado || "",
              ) === "EN_RUTA" &&
                flujoFrontDesk === "CAMBIO" && (
                  <>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-slate-500">
                        Recepción en taller
                      </label>
                      <div className="text-[11px] text-slate-600">
                        Confirma que el producto fue recibido en taller para
                        continuar con la coordinación con el cliente.
                      </div>
                    </div>

                    <button
                      onClick={async () => {
                        try {
                          await cambiarEstadoTicket(
                            selectedTicket.id,
                            "ENTREGADO_TALLER",
                            "ASISTENTE",
                            "RECEPCION_RUTA_FRONT_DESK",
                          );
                          setShowNextStepModal(false);
                        } catch (error: any) {
                          console.error(error);
                          alert(
                            error?.message ||
                              "NO SE PUDO CAMBIAR A ENTREGADO_TALLER",
                          );
                        }
                      }}
                      className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px]"
                    >
                      Confirmar recepción en taller
                    </button>
                  </>
                )}

              {normalizar(
                selectedTicket?.estado_actual || selectedTicket?.estado || "",
              ) === "ENTREGA_NO_EFECTIVA" && (
                <>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-500">
                      Reprogramar salida
                    </label>
                    <div className="text-[11px] text-slate-600">
                      Define si el equipo volverá a entrega en tienda o a
                      entrega por ruta.
                    </div>
                  </div>

                  <button
                    onClick={async () => {
                      try {
                        await cambiarEstadoTicket(
                          selectedTicket.id,
                          "PENDIENTE_ENTREGA",
                        );
                        setShowNextStepModal(false);
                      } catch (error) {
                        console.error(error);
                        alert("NO SE PUDO CAMBIAR A PENDIENTE_ENTREGA");
                      }
                    }}
                    className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Pasar a entrega en tienda
                  </button>

                  <button
                    onClick={async () => {
                      try {
                        await cambiarEstadoTicket(
                          selectedTicket.id,
                          "PENDIENTE_ENTREGA_RUTA",
                        );
                        setShowNextStepModal(false);
                      } catch (error) {
                        console.error(error);
                        alert("NO SE PUDO CAMBIAR A PENDIENTE_ENTREGA_RUTA");
                      }
                    }}
                    className="w-full py-3 bg-slate-900 text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Reenviar por ruta
                  </button>
                </>
              )}

              {normalizar(
                selectedTicket?.estado_actual || selectedTicket?.estado || "",
              ) === "ENTREGADO" && (
                <>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-500">
                      Cierre final
                    </label>
                    <div className="text-[11px] text-slate-600">
                      Cierra administrativamente el ticket después de la
                      entrega.
                    </div>
                  </div>

                  <button
                    onClick={async () => {
                      try {
                        await cambiarEstadoTicket(selectedTicket.id, "CERRADO");
                        setShowNextStepModal(false);
                      } catch (error) {
                        console.error(error);
                        alert("NO SE PUDO CAMBIAR A CERRADO");
                      }
                    }}
                    className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Cerrar ticket
                  </button>
                </>
              )}

              {normalizar(
                selectedTicket?.estado_actual || selectedTicket?.estado || "",
              ) === "PENDIENTE_NOTIFICACION" && (
                <>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-500">
                      Cierre por notificación
                    </label>
                    <div className="text-[11px] text-slate-600">
                      Confirmar que el cliente fue notificado y cerrar el
                      ticket.
                    </div>
                  </div>

                  <button
                    onClick={async () => {
                      try {
                        await cambiarEstadoTicket(selectedTicket.id, "CERRADO");
                        setShowNextStepModal(false);
                      } catch (error) {
                        console.error(error);
                        alert("NO SE PUDO CERRAR EL TICKET");
                      }
                    }}
                    className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px]"
                  >
                    Confirmar y cerrar
                  </button>
                </>
              )}

              <button
                onClick={() => setShowNextStepModal(false)}
                className="w-full py-2 text-slate-500 text-[10px] font-black uppercase"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {showGuiaEnvioModal && selectedTicket && (
          <GuiaEnvioModal
            open={showGuiaEnvioModal}
            ticket={selectedTicket}
            currentUser={currentUser}
            guiaExistente={guiaEnvioActual}
            onClose={() => {
              setShowGuiaEnvioModal(false);
              setGuiaEnvio("");
              setGuiaEnvioActual(null);
            }}
            onSuccess={async () => {
              const ticketsRes = await fetch(
                "http://localhost:3001/tickets-pendientes",
              );
              const ticketsData = await ticketsRes.json();
              const lista = Array.isArray(ticketsData) ? ticketsData : [];

              setTickets(lista);

              const actualizado = lista.find(
                (tk: any) => tk.id === selectedTicket.id,
              );

              if (actualizado) {
                setSelectedTicket(actualizado);
              } else {
                setSelectedTicket(null);
              }

              const historialRes = await fetch(
                `http://localhost:3001/historial/${selectedTicket.id}`,
              );
              const historialData = await historialRes.json();
              setHistorial(Array.isArray(historialData) ? historialData : []);

              setShowGuiaEnvioModal(false);
              setGuiaEnvio("");
              setGuiaEnvioActual(null);
            }}
          />
        )}

        {showCotizacionModal && selectedTicket && (
          <CotizacionModal
            open={showCotizacionModal}
            ticket={selectedTicket}
            currentUser={currentUser}
            onClose={() => {
              setShowCotizacionModal(false);
            }}
            onSuccess={async () => {
              const ticketsRes = await fetch(
                "http://localhost:3001/tickets-pendientes",
              );
              const ticketsData = await ticketsRes.json();
              const lista = Array.isArray(ticketsData) ? ticketsData : [];

              setTickets(lista);

              const actualizado = lista.find(
                (tk: any) => tk.id === selectedTicket.id,
              );

              if (actualizado) {
                setSelectedTicket(actualizado);
              } else {
                setSelectedTicket(null);
              }

              const historialRes = await fetch(
                `http://localhost:3001/historial/${selectedTicket.id}`,
              );
              const historialData = await historialRes.json();
              setHistorial(Array.isArray(historialData) ? historialData : []);
            }}
          />
        )}

        {showProformaModal && selectedTicket && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-xl w-[420px] p-6 space-y-4">
              <h3 className="text-[14px] font-black uppercase">
                Registrar proforma ERP
              </h3>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-500">
                  Número de proforma
                </label>
                <input
                  type="text"
                  value={numeroProforma}
                  onChange={(e) => setNumeroProforma(e.target.value)}
                  className="w-full py-2 px-3 border border-slate-200 rounded-lg text-[11px] font-black uppercase"
                  placeholder="EJ: PF-102345"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-500">
                  Caja asignada
                </label>
                <select
                  value={cajeroSeleccionado}
                  onChange={(e) => setCajeroSeleccionado(e.target.value)}
                  className="w-full py-2 px-3 border border-slate-200 rounded-lg text-[11px] font-black uppercase bg-white"
                >
                  <option value="">SELECCIONAR CAJA</option>
                  {usuarios
                    .filter(
                      (u: any) =>
                        Array.isArray(u.roles) &&
                        u.roles.some(
                          (r: any) => normalizar(r.nombre_rol || "") === "CAJA",
                        ),
                    )
                    .map((u: any) => (
                      <option
                        key={u.id}
                        value={`${u.nombre_usuario || ""} - ${u.nombre_completo || ""}`
                          .trim()
                          .toUpperCase()}
                      >
                        {`${u.nombre_usuario || ""} - ${u.nombre_completo || ""}`}
                      </option>
                    ))}
                </select>
              </div>

              <button
                onClick={async () => {
                  if (!numeroProforma.trim()) {
                    alert("DEBES INDICAR EL NÚMERO DE PROFORMA");
                    return;
                  }

                  if (!cajeroSeleccionado.trim()) {
                    alert("DEBES SELECCIONAR LA CAJA");
                    return;
                  }

                  try {
                    const resCot = await fetch(
                      `http://localhost:3001/cotizaciones/ticket/${selectedTicket.id}`,
                    );
                    const dataCot = await resCot.json();

                    if (!resCot.ok || !dataCot?.ok || !dataCot?.data?.id) {
                      alert("NO SE ENCONTRÓ LA COTIZACIÓN DEL TICKET");
                      return;
                    }

                    const cotizacionId = dataCot.data.id;

                    const res = await fetch(
                      `http://localhost:3001/cotizaciones/${cotizacionId}/respuesta`,
                      {
                        method: "PUT",
                        headers: {
                          "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                          respuesta: "APROBADA",
                          numero_proforma: numeroProforma.trim(),
                          usuario: (currentUser?.name || "ASISTENTE")
                            .trim()
                            .toUpperCase(),
                          usuario_asignado: cajeroSeleccionado
                            .trim()
                            .toUpperCase(),
                        }),
                      },
                    );

                    const data = await res.json();

                    if (!res.ok) {
                      alert(data?.error || "NO SE PUDO REGISTRAR LA PROFORMA");
                      return;
                    }

                    const ticketsRes = await fetch(
                      "http://localhost:3001/tickets-pendientes",
                    );
                    const ticketsData = await ticketsRes.json();
                    const lista = Array.isArray(ticketsData) ? ticketsData : [];

                    setTickets(lista);

                    const actualizado = lista.find(
                      (tk: any) => tk.id === selectedTicket.id,
                    );

                    if (actualizado) {
                      setSelectedTicket(actualizado);
                    } else {
                      setSelectedTicket(null);
                    }

                    const historialRes = await fetch(
                      `http://localhost:3001/historial/${selectedTicket.id}`,
                    );
                    const historialData = await historialRes.json();
                    setHistorial(
                      Array.isArray(historialData) ? historialData : [],
                    );

                    setShowProformaModal(false);
                    setNumeroProforma("");
                    setCajeroSeleccionado("");
                    alert("PROFORMA REGISTRADA Y CASO ENVIADO A CAJA");
                  } catch (error) {
                    console.error(error);
                    alert("ERROR DE CONEXIÓN");
                  }
                }}
                className="w-full py-3 bg-emerald-600 text-white rounded-lg font-black uppercase text-[11px]"
              >
                Confirmar aprobación y enviar a caja
              </button>

              <button
                onClick={() => {
                  setShowProformaModal(false);
                  setNumeroProforma("");
                  setCajeroSeleccionado("");
                }}
                className="w-full py-2 text-slate-500 text-[10px] font-black uppercase"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {showProgramarVisita && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-xl w-[400px] p-6 space-y-4">
              <h3 className="text-[14px] font-black uppercase">
                Programar visita
              </h3>

              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-500">
                  Fecha de visita
                </label>
                <input
                  type="date"
                  value={fechaVisita}
                  onChange={(e) => setFechaVisita(e.target.value)}
                  className="w-full py-2 px-3 border border-slate-200 rounded-lg text-[11px] font-black uppercase"
                />
              </div>

              <button
                onClick={async () => {
                  if (!fechaVisita) {
                    alert("DEBES SELECCIONAR LA FECHA DE LA VISITA");
                    return;
                  }

                  try {
                    const resFecha = await fetch(
                      `http://localhost:3001/asignar-ticket/${selectedTicket.id}`,
                      {
                        method: "PUT",
                        headers: {
                          "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                          tecnico_id: null,
                          fecha_programada: fechaVisita,
                          notas: "",
                        }),
                      },
                    );

                    if (!resFecha.ok) {
                      alert("NO SE PUDO GUARDAR LA FECHA DE VISITA");
                      return;
                    }

                    const resEstado = await fetch(
                      `http://localhost:3001/ticket/${selectedTicket.id}/estado`,
                      {
                        method: "PUT",
                        headers: {
                          "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                          usuario: (currentUser?.name || "ASISTENTE")
                            .trim()
                            .toUpperCase(),
                          estado: "PENDIENTE_VISITA",
                          usuario_asignado: "ASISTENTE",
                          accion:
                            normalizar(
                              selectedTicket?.estado_actual ||
                                selectedTicket?.estado ||
                                "",
                            ) === "PENDIENTE_VISITA"
                              ? `REPROGRAMAR_VISITA - ${fechaVisita}`
                              : "PROGRAMAR_VISITA",
                        }),
                      },
                    );

                    const dataEstado = await resEstado.json();

                    if (!resEstado.ok) {
                      alert(
                        dataEstado?.error ||
                          "NO SE PUDO CAMBIAR A PENDIENTE_VISITA",
                      );
                      return;
                    }

                    const ticketsRes = await fetch(
                      "http://localhost:3001/tickets-pendientes",
                    );
                    const ticketsData = await ticketsRes.json();
                    const lista = Array.isArray(ticketsData) ? ticketsData : [];

                    setTickets(lista);

                    const actualizado = lista.find(
                      (tk: any) => tk.id === selectedTicket.id,
                    );

                    if (actualizado) {
                      setSelectedTicket(actualizado);
                    } else {
                      setSelectedTicket(null);
                    }

                    setShowProgramarVisita(false);
                    setFechaVisita("");
                    alert(
                      normalizar(
                        selectedTicket?.estado_actual ||
                          selectedTicket?.estado ||
                          "",
                      ) === "PENDIENTE_VISITA"
                        ? "VISITA REPROGRAMADA CORRECTAMENTE"
                        : "VISITA PROGRAMADA CORRECTAMENTE",
                    );
                  } catch (error) {
                    console.error("Error programando visita:", error);
                    alert("ERROR DE CONEXIÓN AL PROGRAMAR VISITA");
                  }
                }}
                className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px]"
              >
                Guardar fecha
              </button>

              <button
                onClick={() => {
                  setShowProgramarVisita(false);
                  setFechaVisita("");
                }}
                className="w-full py-2 text-slate-500 text-[10px] font-black uppercase"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {previewImage && (
          <div
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-50"
            onClick={() => setPreviewImage(null)}
          >
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute top-6 right-6 bg-white text-black w-10 h-10 rounded-full font-black shadow-lg z-10"
            >
              X
            </button>

            <img
              src={
                previewImage.src?.startsWith("http")
                  ? previewImage.src
                  : `http://localhost:3001/${previewImage.src}`
              }
              className="max-w-[90vw] max-h-[90vh] object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}

        {showAsignarTecnico && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-xl w-[400px] p-6 space-y-4">
              <h3 className="text-[14px] font-black uppercase">
                Asignar Técnico
              </h3>

              {normalizar(
                selectedTicket?.estado_actual || selectedTicket?.estado || "",
              ) === "PENDIENTE_VISITA" && (
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-slate-500">
                    Fecha de visita programada
                  </label>
                  <div className="w-full py-2 px-3 border border-slate-200 rounded-lg text-[11px] font-black uppercase bg-slate-50 text-slate-700">
                    {selectedTicket?.fecha_programada
                      ? String(selectedTicket.fecha_programada).slice(0, 10)
                      : "SIN FECHA"}
                  </div>
                </div>
              )}

              <div className="space-y-2 max-h-[250px] overflow-y-auto">
                {usuarios
                  .filter((u: any) =>
                    u.roles?.some(
                      (r: any) => normalizar(r.nombre_rol || "") === "TECNICO",
                    ),
                  )
                  .map((tec: any) => (
                    <button
                      key={tec.id}
                      onClick={() => asignarTecnico(tec)}
                      className="w-full py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-[11px] font-black uppercase"
                    >
                      {tec.nombre_completo}
                    </button>
                  ))}
              </div>

              <button
                onClick={() => {
                  setShowAsignarTecnico(false);
                  setFechaVisita("");
                }}
                className="w-full py-2 text-slate-500 text-[10px] font-black uppercase"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function CompactSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm shrink-0">
      <div className="px-4 py-1.5 border-b border-slate-50 bg-white shrink-0">
        <h3 className="text-[9px] font-black text-[#008CA8] uppercase tracking-[0.1em] italic">
          {title}
        </h3>
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}

function CompactDetail({
  label,
  value,
  isRed = false,
  highlight = false,
}: {
  label: string;
  value: any;
  isRed?: boolean;
  highlight?: boolean;
}) {
  return (
    <div className="space-y-0.5">
      <p
        className={`text-[7px] font-black uppercase tracking-wider ${isRed ? "text-red-500" : "text-slate-400"}`}
      >
        {label}
      </p>
      <div
        className={`px-3 py-1.5 rounded-lg border text-[10px] font-black uppercase truncate ${
          highlight
            ? "text-[#008CA8] bg-cyan-50/30 border-cyan-100"
            : "text-slate-900 bg-white border-slate-200"
        }`}
      >
        {value || "---"}
      </div>
    </div>
  );
}

function SidebarHealthItem({
  label,
  value,
  active,
  tone,
  onClick,
}: {
  label: string;
  value: number;
  active: boolean;
  tone: "slate" | "emerald" | "amber" | "red";
  onClick: () => void;
}) {
  const toneMap = {
    slate: active
      ? "bg-slate-100 text-black border-slate-100"
      : "bg-[#0B0F16] text-slate-200 border-white/10 hover:bg-[#111827]",
    emerald: active
      ? "bg-[#0E1F1B] text-[#67F7C4] border-emerald-500/30"
      : "bg-[#0B0F16] text-[#67F7C4] border-white/10 hover:bg-[#111827]",
    amber: active
      ? "bg-[#211706] text-[#FFD25E] border-amber-500/30"
      : "bg-[#0B0F16] text-[#FFD25E] border-white/10 hover:bg-[#111827]",
    red: active
      ? "bg-[#2A0D12] text-[#FF8A8A] border-red-500/30"
      : "bg-[#0B0F16] text-[#FF8A8A] border-white/10 hover:bg-[#111827]",
  };

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-between rounded-xl border px-4 py-2.5 transition-all ${toneMap[tone]}`}
    >
      <span className="text-[10px] font-black uppercase tracking-[0.18em]">
        {label}
      </span>
      <span className="text-[18px] leading-none font-black">{value}</span>
    </button>
  );
}

function NavItem({
  icon,
  label,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center px-4 py-3.5 rounded-xl transition-all gap-4 ${
        active
          ? "bg-[#008CA8] text-white shadow-lg shadow-[#008CA8]/20"
          : "text-slate-500 hover:text-white hover:bg-white/5"
      }`}
    >
      {icon}
      <span className="text-[12px] font-black uppercase tracking-widest leading-none">
        {label}
      </span>
    </button>
  );
}

function PhotoThumb({
  label,
  src,
  onClick,
}: {
  label: string;
  src?: string | null;
  onClick: () => void;
}) {
  const imageSrc =
    src && src.startsWith("http")
      ? src
      : src
        ? `http://localhost:3001/${src}`
        : null;

  return (
    <div
      onClick={() => {
        if (imageSrc) onClick();
      }}
      className={`relative h-[86px] rounded-lg border overflow-hidden ${
        imageSrc
          ? "border-slate-200 cursor-pointer hover:opacity-90"
          : "border-dashed border-slate-300 bg-slate-50"
      }`}
    >
      {imageSrc ? (
        <img src={imageSrc} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-[9px] font-black uppercase text-slate-400">
          SIN FOTO
        </div>
      )}

      <div className="absolute bottom-1 left-1 text-[7px] font-black uppercase bg-black/60 text-white px-1 rounded">
        {label}
      </div>
    </div>
  );
}
