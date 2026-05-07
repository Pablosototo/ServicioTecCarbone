"use client";

import React, { useEffect, useMemo, useState } from "react";

export default function TecnicoPanel() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [busqueda, setBusqueda] = useState<string>("");
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [usuarios, setUsuarios] = useState<any[]>([]);
  const [notasTecnico, setNotasTecnico] = useState("");
  const [anularGarantia, setAnularGarantia] = useState<boolean>(false);
  const [motivoGarantia, setMotivoGarantia] = useState<string>("");
  const [tipoCierre, setTipoCierre] = useState<string>("");

  const [repuestos, setRepuestos] = useState<any[]>([]);
  const [repuestosSolicitados, setRepuestosSolicitados] = useState<any[]>([]);
  const [repuestosUsados, setRepuestosUsados] = useState<number[]>([]);
  const [inventarioRepuestos, setInventarioRepuestos] = useState<any[]>([]);
  const [nuevoRepuesto, setNuevoRepuesto] = useState<string>("");
  const [cantidadRepuesto, setCantidadRepuesto] = useState<number>(1);
  const [notaComplementaria, setNotaComplementaria] = useState<string>("");

  const normalizar = (valor: string) =>
    (valor || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toUpperCase();

  const getUsuarioPorRol = (rolNombre: string) => {
    const user = usuarios.find((u: any) =>
      u.roles?.some(
        (r: any) => normalizar(r.nombre_rol) === normalizar(rolNombre),
      ),
    );

    return user?.nombre_completo?.toUpperCase() || null;
  };

  const estadosVisiblesTecnico = [
    "ASIGNADO",
    "EN_EVALUACION",
    "EN_PROCESO",
    "PENDIENTE_REPUESTOS",
    "REPUESTO_ENTREGADO",
    "RECHAZO_GARANTIA_NO_APROBADO",
    "IRREPARABLE_NO_APROBADO",
    "COTIZACION_APROBADA",
    "PENDIENTE_PAGO",
  ];

  useEffect(() => {
    const usuarioGuardado = localStorage.getItem("usuario");

    if (usuarioGuardado) {
      const parsedUser = JSON.parse(usuarioGuardado);

      setCurrentUser({
        id: parsedUser.id || null,
        name: parsedUser.nombre_completo || parsedUser.usuario || "",
        role: parsedUser.rol || "",
      });
    }
  }, []);

  useEffect(() => {
    async function cargarInventario() {
      try {
        const res = await fetch("http://localhost:3001/api/repuestos");
        const data = await res.json();
        setInventarioRepuestos(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Error cargando inventario repuestos:", error);
      }
    }

    cargarInventario();
  }, []);

  useEffect(() => {
    if (!selectedTicket?.id) {
      setRepuestosSolicitados([]);
      return;
    }

    async function cargarRepuestosSolicitados() {
      try {
        const res = await fetch(
          "http://localhost:3001/api/repuestos/solicitudes",
        );
        const data = await res.json();

        const lista = Array.isArray(data) ? data : [];
        const delTicket = lista.filter(
          (item: any) => String(item.ticket_id) === String(selectedTicket.id),
        );

        setRepuestosSolicitados(delTicket);
      } catch (error) {
        console.error("Error cargando repuestos solicitados:", error);
        setRepuestosSolicitados([]);
      }
    }

    cargarRepuestosSolicitados();
  }, [selectedTicket?.id]);

  useEffect(() => {
    if (!currentUser?.name) return;

    async function cargarTickets() {
      try {
        const res = await fetch("http://localhost:3001/tickets-pendientes");

        if (!res.ok) {
          console.error("Error HTTP:", res.status);
          return;
        }

        const data = await res.json();

        const tecnicoActual = normalizar(currentUser?.name || "");

        const visibles = (Array.isArray(data) ? data : []).filter((tk: any) => {
          const estado = normalizar(tk.estado_actual || tk.estado || "");
          const asignado = normalizar(tk.usuario_asignado || "");

          return (
            asignado === tecnicoActual &&
            estadosVisiblesTecnico.includes(estado)
          );
        });

        setTickets(visibles);
      } catch (err) {
        console.error("Error cargando tickets:", err);
        setTickets([]);
      }
    }

    cargarTickets();

    const intervalo = setInterval(cargarTickets, 5000);

    return () => clearInterval(intervalo);
  }, [currentUser?.name]);

  useEffect(() => {
    async function cargarUsuarios() {
      try {
        const res = await fetch("http://localhost:3001/usuarios");
        const data = await res.json();
        setUsuarios(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Error cargando usuarios:", error);
      }
    }

    cargarUsuarios();
  }, []);

  const filteredTickets = useMemo(() => {
    const tecnicoActual = normalizar(currentUser?.name || "");
    const term = busqueda.toLowerCase();

    return tickets.filter((t: any) => {
      const estado = normalizar(t.estado_actual || t.estado || "");
      const asignado = normalizar(t.usuario_asignado || "");

      const matchBusqueda =
        (t.id || "").toLowerCase().includes(term) ||
        (t.brand || "").toLowerCase().includes(term) ||
        (t.product_code || "").toLowerCase().includes(term) ||
        (t.falla || "").toLowerCase().includes(term) ||
        (t.tipo_servicio || "").toLowerCase().includes(term) ||
        (t.producto_descripcion || "").toLowerCase().includes(term);

      return (
        estadosVisiblesTecnico.includes(estado) &&
        asignado === tecnicoActual &&
        matchBusqueda
      );
    });
  }, [tickets, busqueda, currentUser]);

  const estadoActualBotones = normalizar(
    selectedTicket?.estado_actual || selectedTicket?.estado || "",
  );

  const esModoContinuacion =
    estadoActualBotones === "EN_PROCESO" ||
    estadoActualBotones === "PENDIENTE_REPUESTOS" ||
    estadoActualBotones === "REPUESTO_ENTREGADO";

  const esModoDiagnosticoInicial =
    estadoActualBotones === "ASIGNADO" ||
    estadoActualBotones === "EN_EVALUACION" ||
    estadoActualBotones === "IRREPARABLE_NO_APROBADO" ||
    estadoActualBotones === "RECHAZO_GARANTIA_NO_APROBADO" ||
    estadoActualBotones === "COTIZACION_APROBADA" ||
    estadoActualBotones === "PENDIENTE_PAGO";

  const bloqueoGarantia =
    estadoActualBotones === "RECHAZO_GARANTIA_NO_APROBADO";

  // 🔴 IRREPARABLE SOLO SE BLOQUEA SI NO HAY TÉCNICO ASIGNADO
  const bloqueoIrreparable = !selectedTicket?.tecnico_asignado_id;

  const resetFormularioTecnico = () => {
    setNotasTecnico("");
    setAnularGarantia(false);
    setMotivoGarantia("");
    setTipoCierre("");
    setRepuestos([]);
    setRepuestosUsados([]);
    setNuevoRepuesto("");
    setCantidadRepuesto(1);
    setNotaComplementaria("");
  };

  const recargarTicketsTecnico = async () => {
    try {
      const ticketsRes = await fetch(
        "http://localhost:3001/tickets-pendientes",
      );
      const ticketsData = await ticketsRes.json();

      const tecnicoActual = normalizar(currentUser?.name || "");

      const visibles = (Array.isArray(ticketsData) ? ticketsData : []).filter(
        (tk: any) => {
          const estado = normalizar(tk.estado_actual || tk.estado || "");
          const asignado = normalizar(tk.usuario_asignado || "");

          return (
            asignado === tecnicoActual &&
            estadosVisiblesTecnico.includes(estado)
          );
        },
      );

      setTickets(visibles);
    } catch (error) {
      console.error("Error recargando tickets:", error);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("usuario");
    window.location.href = "/login";
  };

  async function handleSiguientePaso() {
    if (!selectedTicket) return;

    const usuario = normalizar(currentUser?.name || "TECNICO");
    const estadoActual = normalizar(
      selectedTicket.estado_actual || selectedTicket.estado || "",
    );
    const esPostRepuestos = estadoActual === "EN_PROCESO";

    if (esPostRepuestos) {
      alert("USA LAS OPCIONES DE CONTINUACIÓN (POST-REPUESTOS)");
      return;
    }
    const tipoServicio = normalizar(selectedTicket.tipo_servicio || "");
    const notas = (notasTecnico || "").trim();
    const esFueraDeGarantia = tipoServicio !== "GARANTIA";

    let nuevoEstado = "";
    let nuevoAsignado: string | null = null;
    let accion = "";

    if (!notas && !anularGarantia) {
      alert("DEBES ESCRIBIR EL DIAGNÓSTICO / NOTAS TÉCNICAS");
      return;
    }

    if (anularGarantia) {
      if (tipoServicio !== "GARANTIA") {
        alert("ANULAR GARANTÍA SOLO APLICA A TICKETS DE GARANTÍA");
        return;
      }

      if (estadoActual === "RECHAZO_GARANTIA_NO_APROBADO") {
        alert(
          "ESTE CASO YA FUE DEVUELTO POR ADMIN. DEBES CONTINUAR LA REPARACIÓN",
        );
        return;
      }

      if (!motivoGarantia.trim()) {
        alert("DEBES INDICAR EL MOTIVO DE LA SOLICITUD");
        return;
      }

      nuevoEstado = "SOLICITUD_ANULACION_GARANTIA";
      nuevoAsignado = getUsuarioPorRol("Administrador");

      if (!nuevoAsignado) {
        alert("NO HAY USUARIO ADMIN CONFIGURADO");
        return;
      }
      accion = `SOLICITUD_ANULACION_GARANTIA - ${motivoGarantia.trim()}`;
    } else if (tipoCierre === "IRREPARABLE") {
      if (!selectedTicket?.tecnico_asignado_id) {
        alert("EL TICKET DEBE ESTAR ASIGNADO A UN TÉCNICO");
        return;
      }

      nuevoEstado = "SOLICITUD_IRREPARABLE";
      nuevoAsignado = getUsuarioPorRol("Administrador");
      accion = `SOLICITUD_IRREPARABLE - ${notas}`;
    } else if (tipoCierre === "CON_REPUESTOS") {
      if (repuestos.length === 0) {
        alert("DEBES AGREGAR AL MENOS UN REPUESTO");
        return;
      }

      if (esFueraDeGarantia && estadoActual === "EN_EVALUACION") {
        // 🔹 Guardar repuestos (igual que flujo normal)
        for (const rep of repuestos) {
          const texto = normalizar(rep.nombre || "");

          const encontrado = inventarioRepuestos.find((item: any) => {
            const combinado = normalizar(
              `${item.codigo || ""} - ${item.descripcion || ""}`,
            );
            return combinado === texto;
          });

          const payloadRepuesto = {
            ticket_id: selectedTicket.id,
            repuesto_id: encontrado ? encontrado.id : null,
            descripcion_manual: encontrado ? null : texto,
            cantidad: Number(rep.cantidad || 1),
            origen: encontrado ? "inventario" : "compra",
            tecnico_id: currentUser?.id || null,
            estado: "SOLICITADO",
          };

          const resRepuesto = await fetch(
            "http://localhost:3001/api/repuestos/usar",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify(payloadRepuesto),
            },
          );

          if (!resRepuesto.ok) {
            alert("NO SE PUDO GUARDAR LA SOLICITUD DE REPUESTOS");
            return;
          }
        }

        // 🔹 Pero enviar a cotización (NO a repuestos)
        nuevoEstado = "PENDIENTE_COTIZACION";
        nuevoAsignado = getUsuarioPorRol("Asistente");
        accion = `DIAGNOSTICO_CON_REPUESTOS_PARA_COTIZACION - ${notas}`;
      } else {
        const debeSolicitarRepuestos =
          estadoActual === "EN_EVALUACION" ||
          estadoActual === "IRREPARABLE_NO_APROBADO" ||
          estadoActual === "RECHAZO_GARANTIA_NO_APROBADO" ||
          estadoActual === "COTIZACION_APROBADA";

        if (!debeSolicitarRepuestos) {
          alert(
            "ESTE ESTADO NO PERMITE SOLICITAR REPUESTOS DESDE EL PANEL TÉCNICO",
          );
          return;
        }

        for (const rep of repuestos) {
          const texto = normalizar(rep.nombre || "");

          const encontrado = inventarioRepuestos.find((item: any) => {
            const combinado = normalizar(
              `${item.codigo || ""} - ${item.descripcion || ""}`,
            );
            return combinado === texto;
          });

          const payloadRepuesto = {
            ticket_id: selectedTicket.id,
            repuesto_id: encontrado ? encontrado.id : null,
            descripcion_manual: encontrado ? null : texto,
            cantidad: Number(rep.cantidad || 1),
            origen: encontrado ? "inventario" : "compra",
            tecnico_id: currentUser?.id || null,
            estado: "SOLICITADO",
          };

          const resRepuesto = await fetch(
            "http://localhost:3001/api/repuestos/usar",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify(payloadRepuesto),
            },
          );

          if (!resRepuesto.ok) {
            alert("NO SE PUDO GUARDAR LA SOLICITUD DE REPUESTOS");
            return;
          }
        }

        nuevoEstado = "PENDIENTE_REPUESTOS";
        nuevoAsignado = getUsuarioPorRol("Repuestos");
        accion = `SOLICITUD_REPUESTOS - ${notas}`;
      }
    } else if (tipoCierre === "SIN_REPUESTOS") {
      if (esFueraDeGarantia && estadoActual === "EN_EVALUACION") {
        nuevoEstado = "PENDIENTE_COTIZACION";
        nuevoAsignado = getUsuarioPorRol("Asistente");
        accion = `DIAGNOSTICO_LISTO_PARA_COTIZACION_SIN_REPUESTOS - ${notas}`;
      } else {
        const puedeFinalizarSinRepuestos =
          (tipoServicio === "GARANTIA" && estadoActual === "EN_EVALUACION") ||
          estadoActual === "IRREPARABLE_NO_APROBADO" ||
          estadoActual === "RECHAZO_GARANTIA_NO_APROBADO" ||
          estadoActual === "PENDIENTE_PAGO";

        if (!puedeFinalizarSinRepuestos) {
          alert("ESTE ESTADO NO PERMITE FINALIZAR SIN REPUESTOS");
          return;
        }

        nuevoEstado = "REPARACION_FINALIZADA";
        nuevoAsignado = getUsuarioPorRol("Asistente");
        accion = `REPARACION_FINALIZADA_SIN_REPUESTOS - ${notas}`;
      }
    } else {
      alert("SELECCIONA UNA OPCIÓN VÁLIDA");
      return;
    }

    try {
      const res = await fetch(
        `http://localhost:3001/ticket/${selectedTicket.id}/estado`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            usuario,
            estado: nuevoEstado,
            usuario_asignado: nuevoAsignado,
            accion,
          }),
        },
      );

      const data = await res.json();

      if (!res.ok) {
        alert(data?.error || "NO SE PUDO ACTUALIZAR EL ESTADO");
        return;
      }

      alert("ACTUALIZADO CORRECTAMENTE");
      setSelectedTicket(null);
      resetFormularioTecnico();
      await recargarTicketsTecnico();
    } catch (error) {
      console.error("Error:", error);
      alert("ERROR DE CONEXIÓN");
    }
  }

  async function handleFinalizarPostRepuestos() {
    if (!selectedTicket) return;

    const usuario = normalizar(currentUser?.name || "TECNICO");
    const nota = (notaComplementaria || "").trim();

    if (repuestos.length > 0) {
      const confirmar = confirm(
        "TIENES REPUESTOS AGREGADOS. ¿DESEAS FINALIZAR SIN SOLICITARLOS?",
      );

      if (!confirmar) return;
    }

    if (!nota) {
      alert("DEBES ESCRIBIR UNA NOTA COMPLEMENTARIA");
      return;
    }

    const repuestosEntregados = repuestosSolicitados.filter(
      (rep: any) => normalizar(rep.estado_preparacion || "") === "ENTREGADO",
    );

    const repuestosNoUsados = repuestosEntregados.filter(
      (rep: any) => !repuestosUsados.includes(rep.id),
    );

    if (repuestosNoUsados.length > 0) {
      const confirmar = confirm(
        `SE DETECTARON ${repuestosNoUsados.length} REPUESTOS NO UTILIZADOS. SE MARCARÁN COMO DEVOLUCIÓN PENDIENTE. ¿DESEAS CONTINUAR?`,
      );

      if (!confirmar) return;
    }

    try {
      const repuestosEntregados = repuestosSolicitados.filter(
        (rep: any) => normalizar(rep.estado_preparacion || "") === "ENTREGADO",
      );

      for (const rep of repuestosEntregados) {
        const nuevoEstado = repuestosUsados.includes(rep.id)
          ? "USADO"
          : "DEVOLUCION_PENDIENTE";

        const resRepuesto = await fetch(
          `http://localhost:3001/api/repuestos/solicitudes/${rep.id}/estado-final`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              estado_preparacion: nuevoEstado,
            }),
          },
        );

        const dataRepuesto = await resRepuesto.json();

        if (!resRepuesto.ok) {
          alert(
            dataRepuesto?.error ||
              "NO SE PUDO ACTUALIZAR EL ESTADO FINAL DE LOS REPUESTOS",
          );
          return;
        }

        // 🔴 NUEVO
        if (dataRepuesto?.mensaje) {
          alert(dataRepuesto.mensaje);
        }
      }

      const res = await fetch(
        `http://localhost:3001/ticket/${selectedTicket.id}/estado`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            usuario,
            estado: "REPARACION_FINALIZADA",
            usuario_asignado: "ASISTENTE",
            accion: `REPARACION_FINALIZADA_POST_REPUESTOS - ${nota}`,
          }),
        },
      );

      const data = await res.json();

      if (!res.ok) {
        alert(data?.error || "NO SE PUDO FINALIZAR LA REPARACIÓN");
        return;
      }

      alert("REPARACIÓN FINALIZADA");
      setSelectedTicket(null);
      resetFormularioTecnico();
      await recargarTicketsTecnico();
    } catch (error) {
      console.error("Error finalizando reparación:", error);
      alert("ERROR DE CONEXIÓN");
    }
  }

  async function handleSolicitarRepuestoAdicional() {
    if (!selectedTicket) return;

    const usuario = normalizar(currentUser?.name || "TECNICO");
    const nota = (notaComplementaria || "").trim();

    if (repuestos.length === 0) {
      alert("DEBES AGREGAR AL MENOS UN REPUESTO");
      return;
    }

    try {
      for (const rep of repuestos) {
        const texto = normalizar(rep.nombre || "");

        const encontrado = inventarioRepuestos.find((item: any) => {
          const combinado = normalizar(
            `${item.codigo || ""} - ${item.descripcion || ""}`,
          );
          return combinado === texto;
        });

        const payloadRepuesto = {
          ticket_id: selectedTicket.id,
          repuesto_id: encontrado ? encontrado.id : null,
          descripcion_manual: encontrado ? null : texto,
          cantidad: Number(rep.cantidad || 1),
          origen: encontrado ? "inventario" : "compra",
          tecnico_id: currentUser?.id || null,
          estado: "SOLICITADO",
        };

        const resRepuesto = await fetch(
          "http://localhost:3001/api/repuestos/usar",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payloadRepuesto),
          },
        );

        if (!resRepuesto.ok) {
          alert("NO SE PUDO GUARDAR LA SOLICITUD ADICIONAL");
          return;
        }
      }

      const res = await fetch(
        `http://localhost:3001/ticket/${selectedTicket.id}/estado`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            usuario,
            estado: "PENDIENTE_REPUESTOS",
            usuario_asignado: "REPUESTOS",
            accion: `SOLICITUD_REPUESTO_ADICIONAL - ${nota}`,
          }),
        },
      );

      const data = await res.json();

      if (!res.ok) {
        alert(data?.error || "NO SE PUDO ENVIAR A REPUESTOS");
        return;
      }

      alert("REPUESTO ADICIONAL SOLICITADO");
      setRepuestos([]);
      setSelectedTicket(null);
      resetFormularioTecnico();
      await recargarTicketsTecnico();
    } catch (error) {
      console.error("Error solicitando repuesto adicional:", error);
      alert("ERROR DE CONEXIÓN");
    }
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

        <div className="px-4 py-3 border-b border-white/10 shrink-0">
          <div className="h-10 bg-[#111827] flex items-center px-4 rounded-xl border border-white/10">
            <input
              value={busqueda || ""}
              onChange={(e) => setBusqueda(e.target.value)}
              type="text"
              placeholder="BUSCAR..."
              className="w-full bg-transparent outline-none text-[11px] text-slate-200 placeholder:text-slate-500 font-black uppercase tracking-[0.18em]"
            />
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          <button className="w-full flex items-center px-4 py-3.5 rounded-xl transition-all gap-4 bg-[#008CA8] text-white shadow-lg shadow-[#008CA8]/20">
            <span className="text-[12px] font-black uppercase tracking-widest leading-none">
              MIS TICKETS
            </span>
          </button>
        </nav>

        <div className="mt-auto px-4 py-4 flex flex-col gap-3 border-t border-white/10 shrink-0">
          <div className="flex items-center gap-3 text-white font-black uppercase text-[11px]">
            <div className="w-10 h-10 rounded-full bg-slate-700 border-2 border-cyan-400 flex items-center justify-center shrink-0">
              <span>T</span>
            </div>

            <div className="flex flex-col truncate min-w-0">
              <span className="truncate">{currentUser?.name || "TÉCNICO"}</span>
              <span className="text-[9px] text-slate-400 uppercase truncate">
                {currentUser?.role || "TECNICO"}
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

      <main className="flex-1 flex overflow-hidden">
        <div className="w-[38%] flex flex-col border-r-2 border-slate-200 bg-white overflow-hidden">
          <div className="h-[70px] bg-black flex items-center px-5 shrink-0">
            <h2 className="text-[12px] font-black text-white uppercase tracking-[0.2em]">
              MIS TICKETS
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {filteredTickets.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-center text-[11px] font-black uppercase text-slate-400">
                SIN TICKETS
              </div>
            ) : (
              filteredTickets.map((t: any) => (
                <div
                  key={t.id}
                  onClick={async () => {
                    const estadoActual = normalizar(
                      t.estado_actual || t.estado || "",
                    );
                    const usuario = normalizar(currentUser?.name || "TECNICO");

                    try {
                      if (estadoActual === "ASIGNADO") {
                        const res = await fetch(
                          `http://localhost:3001/ticket/${t.id}/estado`,
                          {
                            method: "PUT",
                            headers: {
                              "Content-Type": "application/json",
                            },
                            body: JSON.stringify({
                              usuario,
                              estado: "EN_EVALUACION",
                              usuario_asignado: usuario,
                              accion: "INICIAR_EVALUACION",
                            }),
                          },
                        );

                        const data = await res.json();

                        if (!res.ok) {
                          alert(
                            data?.error || "NO SE PUDO INICIAR LA EVALUACIÓN",
                          );
                          return;
                        }

                        t = {
                          ...t,
                          estado: "EN_EVALUACION",
                          estado_actual: "EN_EVALUACION",
                          usuario_asignado: usuario,
                        };

                        setTickets((prev: any[]) =>
                          prev.map((item: any) =>
                            item.id === t.id
                              ? {
                                  ...item,
                                  estado: "EN_EVALUACION",
                                  estado_actual: "EN_EVALUACION",
                                  usuario_asignado: usuario,
                                }
                              : item,
                          ),
                        );
                      }

                      if (estadoActual === "REPUESTO_ENTREGADO") {
                        const res = await fetch(
                          `http://localhost:3001/ticket/${t.id}/estado`,
                          {
                            method: "PUT",
                            headers: {
                              "Content-Type": "application/json",
                            },
                            body: JSON.stringify({
                              usuario,
                              estado: "EN_PROCESO",
                              usuario_asignado: usuario,
                              accion: "RETOMAR_REPARACION",
                            }),
                          },
                        );

                        const data = await res.json();

                        if (!res.ok) {
                          alert(
                            data?.error || "NO SE PUDO RETOMAR LA REPARACIÓN",
                          );
                          return;
                        }

                        t = {
                          ...t,
                          estado: "EN_PROCESO",
                          estado_actual: "EN_PROCESO",
                          usuario_asignado: usuario,
                        };

                        setTickets((prev: any[]) =>
                          prev.map((item: any) =>
                            item.id === t.id
                              ? {
                                  ...item,
                                  estado: "EN_PROCESO",
                                  estado_actual: "EN_PROCESO",
                                  usuario_asignado: usuario,
                                }
                              : item,
                          ),
                        );
                      }

                      setSelectedTicket(t);
                      resetFormularioTecnico();
                    } catch (error) {
                      console.error("Error iniciando evaluación:", error);
                      alert("ERROR DE CONEXIÓN");
                    }
                  }}
                  className={`rounded-xl border p-4 cursor-pointer transition-all ${
                    selectedTicket?.id === t.id
                      ? "border-[#008CA8] bg-cyan-50/30"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap min-w-0">
                        <span className="text-[12px] font-black text-[#008CA8]">
                          {t.id}
                        </span>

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

                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                            t.fecha_programada
                              ? "bg-purple-600 text-white"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {t.fecha_programada ? "VISITA" : "TALLER"}
                        </span>

                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                            normalizar(t.brand || "") === "YATO"
                              ? "bg-red-600 text-white"
                              : normalizar(t.brand || "") === "HOTECHE"
                                ? "bg-orange-400 text-black"
                                : normalizar(t.brand || "") === "YILMAZ"
                                  ? "bg-blue-900 text-white"
                                  : normalizar(t.brand || "") === "CARBONE"
                                    ? "bg-[#008CA8] text-white"
                                    : "bg-slate-200 text-black"
                          }`}
                        >
                          {t.brand || "---"}
                        </span>
                      </div>

                      <span className="text-[10px] font-black uppercase text-slate-500 shrink-0">
                        {t.estado_actual || t.estado}
                      </span>
                    </div>

                    <div className="flex flex-col min-w-0">
                      <div className="text-[11px] font-black uppercase text-slate-800 truncate">
                        {t.product_code || "---"} -{" "}
                        {t.producto_descripcion || "---"}
                      </div>

                      <div className="text-[10px] text-slate-400 truncate">
                        {t.falla || "SIN FALLA"}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex-1 flex flex-col bg-slate-100 overflow-hidden">
          <div className="h-[70px] bg-black shrink-0 flex items-center justify-between px-8 gap-4">
            <h2 className="text-[14px] font-black text-white italic uppercase tracking-[0.2em]">
              DETALLE{selectedTicket ? `: ${selectedTicket.id}` : ""}
            </h2>

            <div className="flex items-center gap-3">
              {selectedTicket && esModoContinuacion && (
                <button
                  type="button"
                  onClick={async () => {
                    if (!selectedTicket?.tecnico_asignado_id) {
                      alert("EL TICKET DEBE ESTAR ASIGNADO A UN TÉCNICO");
                      return;
                    }

                    const usuario = normalizar(currentUser?.name || "TECNICO");
                    const notas = (notaComplementaria || "").trim();
                    const nuevoAsignado = getUsuarioPorRol("Administrador");

                    if (!nuevoAsignado) {
                      alert("NO HAY USUARIO ADMIN CONFIGURADO");
                      return;
                    }

                    if (!notas) {
                      alert(
                        "DEBES ESCRIBIR UNA NOTA COMPLEMENTARIA / JUSTIFICACIÓN",
                      );
                      return;
                    }

                    try {
                      const res = await fetch(
                        `http://localhost:3001/ticket/${selectedTicket.id}/estado`,
                        {
                          method: "PUT",
                          headers: {
                            "Content-Type": "application/json",
                          },
                          body: JSON.stringify({
                            usuario,
                            estado: "SOLICITUD_IRREPARABLE",
                            usuario_asignado: nuevoAsignado,
                            accion: `SOLICITUD_IRREPARABLE - ${notas}`,
                          }),
                        },
                      );

                      const data = await res.json();

                      if (!res.ok) {
                        alert(
                          data?.error ||
                            "NO SE PUDO ENVIAR SOLICITUD DE IRREPARABLE",
                        );
                        return;
                      }

                      alert("SOLICITUD DE IRREPARABLE ENVIADA");
                      setSelectedTicket(null);
                      resetFormularioTecnico();
                      await recargarTicketsTecnico();
                    } catch (error) {
                      console.error("Error solicitando irreparable:", error);
                      alert("ERROR DE CONEXIÓN");
                    }
                  }}
                  className={`px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-[0.16em] border transition-all ${
                    selectedTicket?.tecnico_asignado_id
                      ? "bg-amber-500 text-black border-amber-500"
                      : "bg-slate-500 text-white border-slate-500 opacity-40 cursor-not-allowed"
                  }`}
                >
                  SOLICITAR IRREPARABLE
                </button>
              )}

              <span className="text-[12px] font-black uppercase text-cyan-400 tracking-widest">
                {selectedTicket
                  ? selectedTicket.estado_actual || selectedTicket.estado
                  : "SIN SELECCIÓN"}
              </span>
            </div>
          </div>

          {selectedTicket ? (
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="text-[10px] font-black uppercase tracking-widest text-[#008CA8] mb-4">
                  DATOS DEL EQUIPO
                </div>

                <div className="grid grid-cols-4 gap-4 mb-5">
                  <div>
                    <div className="text-[8px] font-black uppercase text-slate-400 mb-1">
                      MARCA
                    </div>
                    <div className="text-[13px] font-black uppercase text-slate-900">
                      {selectedTicket.brand || "---"}
                    </div>
                  </div>

                  <div>
                    <div className="text-[8px] font-black uppercase text-slate-400 mb-1">
                      CÓDIGO
                    </div>
                    <div className="text-[13px] font-black uppercase text-slate-900">
                      {selectedTicket.product_code || "---"}
                    </div>
                  </div>

                  <div>
                    <div className="text-[8px] font-black uppercase text-slate-400 mb-1">
                      SERIAL
                    </div>
                    <div className="text-[13px] font-black uppercase text-slate-900">
                      {selectedTicket.serial_number || "---"}
                    </div>
                  </div>

                  <div>
                    <div className="text-[8px] font-black uppercase text-slate-400 mb-1">
                      SERVICIO
                    </div>
                    <div className="text-[13px] font-black uppercase text-slate-900">
                      {selectedTicket.tipo_servicio || "---"}
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <div className="text-[10px] font-black uppercase tracking-widest text-[#008CA8] mb-2">
                    FALLA REPORTADA
                  </div>

                  <div className="text-[13px] font-black uppercase text-slate-700 leading-relaxed">
                    {selectedTicket.falla || "SIN REGISTRO"}
                  </div>
                </div>
              </div>

              {esModoContinuacion && (
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <div className="text-[10px] font-black uppercase tracking-widest text-[#008CA8]">
                      REPUESTOS DEL CASO
                    </div>

                    <div className="text-[9px] font-black uppercase text-slate-400">
                      MARCAR CHECK = USADO
                    </div>
                  </div>

                  <div className="space-y-2">
                    {repuestosSolicitados.length === 0 ? (
                      <div className="text-[10px] font-black uppercase text-slate-400">
                        SIN REPUESTOS REGISTRADOS
                      </div>
                    ) : (
                      repuestosSolicitados.map((rep: any) => {
                        const estadoPrep = normalizar(
                          rep.estado_preparacion || "",
                        );
                        const esEntregado = estadoPrep === "ENTREGADO";
                        const estaUsado = repuestosUsados.includes(rep.id);

                        return (
                          <div
                            key={rep.id}
                            className="grid grid-cols-[120px_1fr_70px_110px_100px] gap-3 items-center border border-slate-200 rounded-xl px-3 py-2"
                          >
                            <div className="text-[10px] font-black uppercase text-[#008CA8] truncate">
                              {rep.codigo || "---"}
                            </div>

                            <div className="text-[11px] font-black uppercase text-slate-700 truncate">
                              {rep.descripcion ||
                                rep.descripcion_manual ||
                                "---"}
                            </div>

                            <div className="text-[10px] font-black uppercase text-slate-500">
                              {rep.cantidad || 1}
                            </div>

                            <div
                              className={`text-[10px] font-black uppercase text-center rounded-md px-2 py-1 ${
                                estadoPrep === "ENTREGADO"
                                  ? "bg-emerald-600 text-white"
                                  : estadoPrep === "PREPARADO"
                                    ? "bg-amber-400 text-black"
                                    : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {rep.estado_preparacion || "PENDIENTE"}
                            </div>

                            <div className="flex justify-center">
                              {esEntregado ? (
                                <input
                                  type="checkbox"
                                  checked={estaUsado}
                                  onChange={() => {
                                    setRepuestosUsados((prev: number[]) =>
                                      prev.includes(rep.id)
                                        ? prev.filter((id) => id !== rep.id)
                                        : [...prev, rep.id],
                                    );
                                  }}
                                />
                              ) : (
                                <span className="text-[9px] text-slate-300">
                                  -
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-[9px] font-black uppercase tracking-widest text-[#008CA8] mb-4">
                  ACCIÓN TÉCNICA
                </div>

                {esModoDiagnosticoInicial ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-4 gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setAnularGarantia(false);
                          setTipoCierre("SIN_REPUESTOS");
                          setMotivoGarantia("");
                        }}
                        className={`h-12 rounded-xl border text-[10px] font-black uppercase tracking-wide transition-all ${
                          tipoCierre === "SIN_REPUESTOS" && !anularGarantia
                            ? "bg-[#008CA8] text-white border-[#008CA8]"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        SIN REPUESTOS
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setAnularGarantia(false);
                          setTipoCierre("CON_REPUESTOS");
                          setMotivoGarantia("");
                        }}
                        className={`h-12 rounded-xl border text-[10px] font-black uppercase tracking-wide transition-all ${
                          tipoCierre === "CON_REPUESTOS" && !anularGarantia
                            ? "bg-[#008CA8] text-white border-[#008CA8]"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        CON REPUESTOS
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (bloqueoIrreparable) return;
                          setAnularGarantia(false);
                          setTipoCierre("IRREPARABLE");
                          setMotivoGarantia("");
                        }}
                        className={`h-12 rounded-xl border text-[10px] font-black uppercase tracking-wide transition-all ${
                          tipoCierre === "IRREPARABLE" && !anularGarantia
                            ? "bg-[#008CA8] text-white border-[#008CA8]"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                        } ${
                          bloqueoIrreparable
                            ? "opacity-40 cursor-not-allowed"
                            : ""
                        }`}
                      >
                        IRREPARABLE
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (bloqueoGarantia) return;
                          setAnularGarantia(true);
                          setTipoCierre("");
                        }}
                        className={`h-12 rounded-xl border text-[10px] font-black uppercase tracking-wide transition-all ${
                          anularGarantia
                            ? "bg-[#008CA8] text-white border-[#008CA8]"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                        } ${
                          bloqueoGarantia ? "opacity-40 cursor-not-allowed" : ""
                        }`}
                      >
                        SOLICITUD ANULACIÓN GARANTÍA
                      </button>
                    </div>

                    {(tipoCierre === "SIN_REPUESTOS" ||
                      tipoCierre === "CON_REPUESTOS") && (
                      <div className="rounded-xl border border-slate-200 p-4">
                        <div className="text-[8px] font-black uppercase text-slate-400 mb-2">
                          NOTAS PARA REPARACIÓN
                        </div>

                        <textarea
                          value={notasTecnico}
                          onChange={(e) => setNotasTecnico(e.target.value)}
                          className="w-full h-16 rounded-xl border border-slate-200 px-3 py-2 text-[11px] font-bold text-slate-800 uppercase resize-none outline-none"
                          placeholder="ESCRIBIR DIAGNÓSTICO / TRABAJO REALIZADO..."
                        />
                      </div>
                    )}

                    {tipoCierre === "IRREPARABLE" && (
                      <div className="rounded-xl border border-slate-200 p-4">
                        <div className="text-[8px] font-black uppercase text-slate-400 mb-2">
                          JUSTIFICACIÓN DE IRREPARABLE
                        </div>

                        <textarea
                          value={notasTecnico}
                          onChange={(e) => setNotasTecnico(e.target.value)}
                          className="w-full h-16 rounded-xl border border-slate-200 px-3 py-2 text-[11px] font-bold text-slate-800 uppercase resize-none outline-none"
                          placeholder="INDICAR DIAGNÓSTICO Y SUSTENTO..."
                        />
                      </div>
                    )}

                    {anularGarantia && (
                      <div className="rounded-xl border border-slate-200 p-4">
                        <div className="text-[8px] font-black uppercase text-slate-400 mb-2">
                          JUSTIFICACIÓN DE ANULACIÓN DE GARANTÍA
                        </div>

                        <textarea
                          value={motivoGarantia}
                          onChange={(e) => setMotivoGarantia(e.target.value)}
                          className="w-full h-16 rounded-xl border border-slate-200 px-3 py-2 text-[11px] font-bold text-slate-800 uppercase resize-none outline-none"
                          placeholder="INDICAR MOTIVO..."
                        />
                      </div>
                    )}

                    {tipoCierre === "CON_REPUESTOS" && (
                      <div className="rounded-xl border border-slate-200 p-4 space-y-4">
                        <div className="text-[8px] font-black uppercase text-slate-400">
                          REPUESTOS
                        </div>

                        <div className="space-y-3">
                          <input
                            value={nuevoRepuesto}
                            onChange={(e) => setNuevoRepuesto(e.target.value)}
                            type="text"
                            placeholder="BUSCAR O ESCRIBIR REPUESTO..."
                            className="w-full h-11 rounded-xl border border-slate-200 px-3 text-[11px] font-black uppercase text-slate-800 outline-none"
                          />

                          {nuevoRepuesto.trim() !== "" && (
                            <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl bg-white">
                              {inventarioRepuestos
                                .filter((r: any) =>
                                  `${r.codigo} ${r.descripcion}`
                                    .toLowerCase()
                                    .includes(nuevoRepuesto.toLowerCase()),
                                )
                                .slice(0, 8)
                                .map((r: any) => (
                                  <div
                                    key={r.id}
                                    onClick={() => {
                                      setNuevoRepuesto(
                                        `${r.codigo} - ${r.descripcion}`,
                                      );
                                    }}
                                    className="px-3 py-2 text-[11px] font-black uppercase cursor-pointer hover:bg-slate-100 flex items-center justify-between gap-3 border-b border-slate-100 last:border-b-0"
                                  >
                                    <span className="truncate">
                                      {r.codigo} - {r.descripcion}
                                    </span>
                                    <span className="shrink-0 text-slate-400">
                                      {r.cantidad}
                                    </span>
                                  </div>
                                ))}
                            </div>
                          )}

                          <div className="grid grid-cols-[1fr_140px] gap-3">
                            <input
                              value={cantidadRepuesto}
                              onChange={(e) =>
                                setCantidadRepuesto(Number(e.target.value) || 1)
                              }
                              type="number"
                              min="1"
                              className="h-11 rounded-xl border border-slate-200 px-3 text-[11px] font-black uppercase text-slate-800 outline-none"
                            />

                            <button
                              type="button"
                              onClick={() => {
                                const nombre = (nuevoRepuesto || "").trim();
                                const cantidad = Number(cantidadRepuesto) || 1;

                                if (!nombre) return;
                                if (cantidad < 1) return;

                                setRepuestos((prev: any[]) => [
                                  ...prev,
                                  { nombre, cantidad },
                                ]);
                                setNuevoRepuesto("");
                                setCantidadRepuesto(1);
                              }}
                              className="h-11 rounded-xl bg-slate-900 text-white text-[10px] font-black uppercase tracking-wide"
                            >
                              AGREGAR
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          {repuestos.length === 0 ? (
                            <div className="text-[10px] font-black uppercase text-slate-400">
                              SIN REPUESTOS AGREGADOS
                            </div>
                          ) : (
                            repuestos.map((rep: any, index: number) => (
                              <div
                                key={`${rep.nombre}-${index}`}
                                className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2"
                              >
                                <div className="text-[11px] font-black uppercase text-slate-800">
                                  {rep.nombre}
                                </div>

                                <div className="flex items-center gap-3">
                                  <span className="text-[10px] font-black uppercase text-slate-500">
                                    CANT: {rep.cantidad}
                                  </span>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRepuestos((prev: any[]) =>
                                        prev.filter(
                                          (_: any, i: number) => i !== index,
                                        ),
                                      )
                                    }
                                    className="text-[10px] font-black uppercase text-red-500"
                                  >
                                    QUITAR
                                  </button>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex justify-end">
                      <button
                        onClick={handleSiguientePaso}
                        className="px-6 py-3 bg-[#008CA8] text-white rounded-xl font-black text-[11px] uppercase tracking-[0.18em]"
                      >
                        SIGUIENTE PASO
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-slate-200 p-4">
                      <div className="text-[8px] font-black uppercase text-slate-400 mb-2">
                        NOTA COMPLEMENTARIA
                      </div>

                      <textarea
                        value={notaComplementaria}
                        onChange={(e) => setNotaComplementaria(e.target.value)}
                        className="w-full h-20 rounded-xl border border-slate-200 px-3 py-2 text-[11px] font-bold text-slate-800 uppercase resize-none outline-none"
                        placeholder="ESCRIBIR AVANCE, AJUSTE O RESULTADO..."
                      />
                    </div>

                    <div className="rounded-xl border border-slate-200 p-4 space-y-4">
                      <div className="text-[8px] font-black uppercase text-slate-400">
                        SOLICITAR REPUESTO ADICIONAL
                      </div>

                      <div className="space-y-3">
                        <input
                          value={nuevoRepuesto}
                          onChange={(e) => setNuevoRepuesto(e.target.value)}
                          type="text"
                          placeholder="BUSCAR O ESCRIBIR REPUESTO..."
                          className="w-full h-11 rounded-xl border border-slate-200 px-3 text-[11px] font-black uppercase text-slate-800 outline-none"
                        />

                        {nuevoRepuesto.trim() !== "" && (
                          <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl bg-white">
                            {inventarioRepuestos
                              .filter((r: any) =>
                                `${r.codigo} ${r.descripcion}`
                                  .toLowerCase()
                                  .includes(nuevoRepuesto.toLowerCase()),
                              )
                              .slice(0, 8)
                              .map((r: any) => (
                                <div
                                  key={r.id}
                                  onClick={() => {
                                    setNuevoRepuesto(
                                      `${r.codigo} - ${r.descripcion}`,
                                    );
                                  }}
                                  className="px-3 py-2 text-[11px] font-black uppercase cursor-pointer hover:bg-slate-100 flex items-center justify-between gap-3 border-b border-slate-100 last:border-b-0"
                                >
                                  <span className="truncate">
                                    {r.codigo} - {r.descripcion}
                                  </span>
                                  <span className="shrink-0 text-slate-400">
                                    {r.cantidad}
                                  </span>
                                </div>
                              ))}
                          </div>
                        )}

                        <div className="grid grid-cols-[1fr_140px] gap-3">
                          <input
                            value={cantidadRepuesto}
                            onChange={(e) =>
                              setCantidadRepuesto(Number(e.target.value) || 1)
                            }
                            type="number"
                            min="1"
                            className="h-11 rounded-xl border border-slate-200 px-3 text-[11px] font-black uppercase text-slate-800 outline-none"
                          />

                          <button
                            type="button"
                            onClick={() => {
                              const nombre = (nuevoRepuesto || "").trim();
                              const cantidad = Number(cantidadRepuesto) || 1;

                              if (!nombre) return;
                              if (cantidad < 1) return;

                              setRepuestos((prev: any[]) => [
                                ...prev,
                                { nombre, cantidad },
                              ]);
                              setNuevoRepuesto("");
                              setCantidadRepuesto(1);
                            }}
                            className="h-11 rounded-xl bg-slate-900 text-white text-[10px] font-black uppercase tracking-wide"
                          >
                            AGREGAR
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {repuestos.length === 0 ? (
                          <div className="text-[10px] font-black uppercase text-slate-400">
                            SIN REPUESTOS ADICIONALES
                          </div>
                        ) : (
                          repuestos.map((rep: any, index: number) => (
                            <div
                              key={`${rep.nombre}-${index}`}
                              className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2"
                            >
                              <div className="text-[11px] font-black uppercase text-slate-800">
                                {rep.nombre}
                              </div>

                              <div className="flex items-center gap-3">
                                <span className="text-[10px] font-black uppercase text-slate-500">
                                  CANT: {rep.cantidad}
                                </span>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setRepuestos((prev: any[]) =>
                                      prev.filter(
                                        (_: any, i: number) => i !== index,
                                      ),
                                    )
                                  }
                                  className="text-[10px] font-black uppercase text-red-500"
                                >
                                  QUITAR
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="flex justify-end gap-3">
                      <button
                        onClick={handleSolicitarRepuestoAdicional}
                        className="px-6 py-3 bg-slate-900 text-white rounded-xl font-black text-[11px] uppercase tracking-[0.18em]"
                      >
                        SOLICITAR REPUESTO ADICIONAL
                      </button>

                      <button
                        onClick={handleFinalizarPostRepuestos}
                        className="px-6 py-3 bg-[#008CA8] text-white rounded-xl font-black text-[11px] uppercase tracking-[0.18em]"
                      >
                        FINALIZAR REPARACIÓN
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-300 font-black italic uppercase tracking-widest opacity-30">
              SIN SELECCIÓN
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
