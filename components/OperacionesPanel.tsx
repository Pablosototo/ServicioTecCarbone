"use client";

import React, { useEffect, useMemo, useState } from "react";

type OperacionesSection = "MIS_TICKETS" | "AJUSTE_ERP_REPUESTOS";

type MovimientoERP = {
  id: number;
  codigo: string | null;
  brand?: string | null;
  descripcion: string | null;
  cantidad: number;
  ticket_id: string | null;
  created_at: string | null;
  estado_ajuste_erp: string | null;
  numero_ajuste_erp: string | null;
  fecha_ajuste_erp: string | null;
};

export default function OperacionesPanel() {
  const [activeSection, setActiveSection] =
    useState<OperacionesSection>("MIS_TICKETS");

  const [tickets, setTickets] = useState<any[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [historial, setHistorial] = useState<any[]>([]);
  const [procesandoAccion, setProcesandoAccion] = useState(false);
  const [usuarios, setUsuarios] = useState<any[]>([]);
  const [cajeroSeleccionado, setCajeroSeleccionado] = useState("");
  const [showCajaModal, setShowCajaModal] = useState(false);
  const [showTrasladoModal, setShowTrasladoModal] = useState(false);
  const [numeroTraslado, setNumeroTraslado] = useState("");
  const [previewImage, setPreviewImage] = useState<{
    src: string;
    label: string;
  } | null>(null);

  const [movimientosERP, setMovimientosERP] = useState<MovimientoERP[]>([]);
  const [selectedMovimientoIds, setSelectedMovimientoIds] = useState<number[]>(
    [],
  );
  const [loadingERP, setLoadingERP] = useState(false);
  const [confirmandoERP, setConfirmandoERP] = useState(false);
  const [showProcesarERPModal, setShowProcesarERPModal] = useState(false);
  const [numeroTrasladoERP, setNumeroTrasladoERP] = useState("");

  const TICKET_GRID =
    "grid grid-cols-[16px_84px_minmax(0,1fr)_74px_88px_88px_52px_84px] items-center w-full";

  const ERP_GRID =
    "grid grid-cols-[48px_96px_minmax(0,1.3fr)_72px_120px_190px_130px_130px] items-center w-full";

  const normalizar = (valor: string) =>
    (valor || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toUpperCase();

  const estadosOperaciones = [
    "PENDIENTE_ASIGNACION_CAJA",
    "PENDIENTE_NOTA_CREDITO",
    "PENDIENTE_CAMBIO",
    "PENDIENTE_TRASLADO",
  ];

  const selectedEstadoNormalized = normalizar(
    selectedTicket?.estado_actual || selectedTicket?.estado || "",
  );

  const flujoOperaciones = useMemo(() => {
    const tieneCambio = historial.some((h: any) =>
      normalizar(h?.accion || "").includes(
        "IRREPARABLE_APROBADO_CAMBIO_PRODUCTO",
      ),
    );

    if (tieneCambio) return "CAMBIO";

    const tieneNotaCredito = historial.some((h: any) =>
      normalizar(h?.accion || "").includes("IRREPARABLE_APROBADO_NOTA_CREDITO"),
    );

    if (tieneNotaCredito) return "NOTA_CREDITO";

    return "";
  }, [historial]);

  const selectedEstadoBadgeClass = (() => {
    const estado = normalizar(
      selectedTicket?.estado_actual || selectedTicket?.estado || "",
    );

    if (["PENDIENTE_NOTA_CREDITO", "PENDIENTE_CAMBIO"].includes(estado)) {
      return "text-cyan-400";
    }

    return "text-cyan-400";
  })();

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

      setCurrentUser({
        id: parsedUser.id || null,
        usuario: parsedUser.usuario || "",
        name: parsedUser.nombre_completo || parsedUser.usuario || "",
        role: parsedUser.rol || "",
      });
    }
  }, []);

  useEffect(() => {
    fetch("http://localhost:3001/usuarios")
      .then((res) => res.json())
      .then((data) => setUsuarios(Array.isArray(data) ? data : []))
      .catch(() => setUsuarios([]));
  }, []);

  useEffect(() => {
    let activo = true;

    async function cargarTickets() {
      try {
        const res = await fetch("http://localhost:3001/tickets-pendientes");
        if (!res.ok) return;

        const data = await res.json();

        const filtrados = (Array.isArray(data) ? data : []).filter((t: any) => {
          const estado = normalizar(t.estado_actual || t.estado || "");
          const asignado = normalizar(t.usuario_asignado || "");

          return (
            estadosOperaciones.includes(estado) && asignado === "OPERACIONES"
          );
        });

        if (activo) {
          setTickets(filtrados);
        }
      } catch {
        // silencioso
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
    let activo = true;

    async function cargarMovimientosERP() {
      try {
        setLoadingERP(true);

        const res = await fetch(
          "http://localhost:3001/api/repuestos/reporte-consumo?estado=ENVIADO_A_OPERACIONES",
        );

        if (!res.ok) {
          if (activo) setMovimientosERP([]);
          return;
        }

        const data = await res.json();

        if (activo) {
          setMovimientosERP(Array.isArray(data) ? data : []);
        }
      } catch {
        if (activo) {
          setMovimientosERP([]);
        }
      } finally {
        if (activo) {
          setLoadingERP(false);
        }
      }
    }

    if (activeSection !== "AJUSTE_ERP_REPUESTOS") return;

    cargarMovimientosERP();

    const intervalo = setInterval(cargarMovimientosERP, 8000);

    return () => {
      activo = false;
      clearInterval(intervalo);
    };
  }, [activeSection]);

  const filteredTickets = useMemo(() => {
    const term = busqueda.toLowerCase();

    return tickets.filter((t: any) => {
      return (
        (t.id || "").toLowerCase().includes(term) ||
        (t.cliente || "").toLowerCase().includes(term) ||
        (t.product_code || "").toLowerCase().includes(term) ||
        (t.brand || "").toLowerCase().includes(term)
      );
    });
  }, [tickets, busqueda]);

  const filteredMovimientosERP = useMemo(() => {
    const term = busqueda.toLowerCase();

    return movimientosERP.filter((m) => {
      return (
        String(m.id || "")
          .toLowerCase()
          .includes(term) ||
        String(m.codigo || "")
          .toLowerCase()
          .includes(term) ||
        String(m.descripcion || "")
          .toLowerCase()
          .includes(term) ||
        String(m.ticket_id || "")
          .toLowerCase()
          .includes(term) ||
        String(m.brand || "")
          .toLowerCase()
          .includes(term)
      );
    });
  }, [movimientosERP, busqueda]);

  useEffect(() => {
    if (activeSection !== "MIS_TICKETS") return;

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
      actualizado.usuario_asignado !== selectedTicket.usuario_asignado
    ) {
      setSelectedTicket(actualizado);
    }
  }, [filteredTickets, selectedTicket, activeSection]);

  useEffect(() => {
    if (activeSection !== "MIS_TICKETS") return;

    if (!selectedTicket?.id) {
      setHistorial([]);
      return;
    }

    fetch(`http://localhost:3001/historial/${selectedTicket.id}`)
      .then((res) => res.json())
      .then((data) => setHistorial(Array.isArray(data) ? data : []))
      .catch(() => {
        setHistorial([]);
      });
  }, [selectedTicket?.id, activeSection]);

  useEffect(() => {
    if (activeSection !== "AJUSTE_ERP_REPUESTOS") return;
    setSelectedMovimientoIds([]);
    setNumeroTrasladoERP("");
    setShowProcesarERPModal(false);
  }, [activeSection, busqueda]);

  const movimientosPorMarca = useMemo(() => {
    const orden = ["HOTECHE", "YATO", "CARBONE"];
    const grupos: Record<string, MovimientoERP[]> = {
      HOTECHE: [],
      YATO: [],
      CARBONE: [],
    };

    filteredMovimientosERP.forEach((m) => {
      const marca = normalizar(m.brand || "");
      if (orden.includes(marca)) {
        grupos[marca].push(m);
      } else {
        if (!grupos.OTROS) grupos.OTROS = [];
        grupos.OTROS.push(m);
      }
    });

    return grupos;
  }, [filteredMovimientosERP]);

  const movimientosSeleccionablesIds = useMemo(() => {
    return filteredMovimientosERP
      .filter(
        (m) => normalizar(m.estado_ajuste_erp || "") === "ENVIADO_A_OPERACIONES",
      )
      .map((m) => m.id);
  }, [filteredMovimientosERP]);

  const allMovimientosSelected =
    movimientosSeleccionablesIds.length > 0 &&
    movimientosSeleccionablesIds.every((id) =>
      selectedMovimientoIds.includes(id),
    );

  const handleToggleMovimiento = (id: number) => {
    setSelectedMovimientoIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleToggleTodosMovimientos = () => {
    if (allMovimientosSelected) {
      setSelectedMovimientoIds([]);
      return;
    }

    setSelectedMovimientoIds(movimientosSeleccionablesIds);
  };

  const handleToggleGrupoMarca = (idsGrupo: number[]) => {
    const todosGrupoSeleccionados = idsGrupo.every((id) =>
      selectedMovimientoIds.includes(id),
    );

    if (todosGrupoSeleccionados) {
      setSelectedMovimientoIds((prev) =>
        prev.filter((id) => !idsGrupo.includes(id)),
      );
      return;
    }

    setSelectedMovimientoIds((prev) => [...new Set([...prev, ...idsGrupo])]);
  };

  const formatearFecha = (fecha?: string | null) => {
    if (!fecha) return "---";

    try {
      return new Date(fecha).toLocaleDateString("es-CR");
    } catch {
      return fecha;
    }
  };

  const handleAbrirProcesarERP = () => {
    if (selectedMovimientoIds.length === 0) {
      alert("SELECCIONA AL MENOS UN MOVIMIENTO");
      return;
    }

    const marcasSeleccionadas = [
      ...new Set(
        movimientosERP
          .filter((m) => selectedMovimientoIds.includes(m.id))
          .map((m) => normalizar(m.brand || "")),
      ),
    ].filter(Boolean);

    if (marcasSeleccionadas.length > 1) {
      alert("NO PUEDES PROCESAR DIFERENTES MARCAS A LA VEZ");
      return;
    }

    setNumeroTrasladoERP("");
    setShowProcesarERPModal(true);
  };

  const handleConfirmarProcesarERP = async () => {
    if (selectedMovimientoIds.length === 0) {
      alert("SELECCIONA AL MENOS UN MOVIMIENTO");
      return;
    }

    if (!numeroTrasladoERP.trim()) {
      alert("INGRESA EL NÚMERO DE TRASLADO");
      return;
    }

    const marcasSeleccionadas = [
      ...new Set(
        movimientosERP
          .filter((m) => selectedMovimientoIds.includes(m.id))
          .map((m) => normalizar(m.brand || "")),
      ),
    ].filter(Boolean);

    if (marcasSeleccionadas.length > 1) {
      alert("NO PUEDES PROCESAR DIFERENTES MARCAS A LA VEZ");
      return;
    }

    try {
      setConfirmandoERP(true);

      const res = await fetch(
        "http://localhost:3001/api/repuestos/movimientos/confirmar-ajuste",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            movimiento_ids: selectedMovimientoIds,
            numero_ajuste: numeroTrasladoERP.trim(),
          }),
        },
      );

      const data = await res.json();

      if (!res.ok || !data?.ok) {
        alert(data?.error || "NO SE PUDO PROCESAR");
        return;
      }

      setSelectedMovimientoIds([]);
      setNumeroTrasladoERP("");
      setShowProcesarERPModal(false);

      const recarga = await fetch(
        "http://localhost:3001/api/repuestos/reporte-consumo?estado=ENVIADO_A_OPERACIONES",
      );
      const recargaData = await recarga.json();
      setMovimientosERP(Array.isArray(recargaData) ? recargaData : []);

      alert("TRASLADO REGISTRADO Y PROCESO CONFIRMADO");
    } catch (error) {
      console.error(error);
      alert("ERROR PROCESANDO");
    } finally {
      setConfirmandoERP(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("usuario");
    window.location.href = "/login";
  };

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
              OPERACIONES
            </span>
          </div>
        </div>

        <div className="px-4 py-3 border-b border-white/10 shrink-0">
          <div className="h-10 bg-[#111827] flex items-center px-4 rounded-xl border border-white/10">
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              type="text"
              placeholder={
                activeSection === "MIS_TICKETS"
                  ? "BUSCAR TICKETS..."
                  : "BUSCAR AJUSTES ERP..."
              }
              className="w-full bg-transparent outline-none text-[11px] text-slate-200 placeholder:text-slate-500 font-black uppercase tracking-[0.18em]"
            />
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          <button
            onClick={() => {
              setActiveSection("MIS_TICKETS");
              setBusqueda("");
            }}
            className={`w-full flex items-center px-4 py-3.5 rounded-xl transition-all gap-4 ${
              activeSection === "MIS_TICKETS"
                ? "bg-[#008CA8] text-white shadow-lg shadow-[#008CA8]/20"
                : "bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
          >
            <span className="text-[12px] font-black uppercase tracking-widest leading-none">
              MIS TICKETS
            </span>
          </button>

          <button
            onClick={() => {
              setActiveSection("AJUSTE_ERP_REPUESTOS");
              setBusqueda("");
            }}
            className={`w-full flex items-center px-4 py-3.5 rounded-xl transition-all gap-4 ${
              activeSection === "AJUSTE_ERP_REPUESTOS"
                ? "bg-[#008CA8] text-white shadow-lg shadow-[#008CA8]/20"
                : "bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
          >
            <span className="text-[12px] font-black uppercase tracking-widest leading-none">
              AJUSTE ERP REPUESTOS
            </span>
          </button>
        </nav>

        <div className="mt-auto px-4 py-4 flex flex-col gap-3 border-t border-white/10 shrink-0">
          <div className="flex items-center gap-3 text-white font-black uppercase text-[11px]">
            <div className="w-10 h-10 rounded-full bg-slate-700 border-2 border-cyan-400 flex items-center justify-center shrink-0">
              <span>O</span>
            </div>

            <div className="flex flex-col truncate min-w-0">
              <span className="truncate">
                {currentUser?.name || "OPERACIONES"}
              </span>
              <span className="text-[9px] text-slate-400 uppercase truncate">
                {currentUser?.role || "OPERACIONES"}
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
        {activeSection === "MIS_TICKETS" ? (
          <>
            <div className="flex-1 flex overflow-hidden">
              <div className="w-[43%] flex flex-col border-r-2 border-slate-500 bg-white overflow-hidden">
                <div className="h-20 bg-black px-2 shrink-0 flex flex-col justify-center gap-2">
                  <div
                    className={`${TICKET_GRID} gap-x-2 text-[12px] font-black text-white uppercase`}
                  >
                    <div className="text-center">I</div>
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
                      <span className="min-w-0 truncate block">
                        {t.cliente}
                      </span>

                      <span
                        className={`inline-flex justify-center items-center w-16 mx-auto px-1.5 py-[1px] rounded text-[9px] font-black uppercase whitespace-nowrap ${(() => {
                          const marca = normalizar(t.brand || "");

                          if (marca === "YATO")
                            return "bg-red-600 text-white";
                          if (marca === "HOTECHE")
                            return "bg-orange-400 text-black";
                          if (marca === "YILMAZ")
                            return "bg-blue-900 text-white";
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
                    <button
                      disabled
                      className="px-5 py-2 bg-slate-200 text-slate-700 rounded-lg font-black text-[11px] uppercase tracking-[0.2em] disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      EDITAR
                    </button>

                    <button
                      disabled
                      className="px-5 py-2 bg-red-600 text-white rounded-lg font-black text-[11px] uppercase tracking-[0.2em] disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      ELIMINAR
                    </button>

                    <button
                      onClick={async () => {
                        if (!selectedTicket || procesandoAccion) return;

                        if (
                          selectedEstadoNormalized ===
                          "PENDIENTE_ASIGNACION_CAJA"
                        ) {
                          setShowCajaModal(true);
                          return;
                        }

                        try {
                          setProcesandoAccion(true);

                          let nuevoEstado = "";
                          let nuevoAsignado = "";

                          if (
                            selectedEstadoNormalized ===
                            "PENDIENTE_NOTA_CREDITO"
                          ) {
                            nuevoEstado = "PENDIENTE_TRASLADO";
                            nuevoAsignado = "OPERACIONES";
                            selectedTicket._flujo = "NOTA_CREDITO";
                          }

                          if (selectedEstadoNormalized === "PENDIENTE_CAMBIO") {
                            nuevoEstado = "PENDIENTE_TRASLADO";
                            nuevoAsignado = "OPERACIONES";
                            selectedTicket._flujo = "CAMBIO";
                          }

                          if (
                            selectedEstadoNormalized === "PENDIENTE_TRASLADO"
                          ) {
                            setShowTrasladoModal(true);
                            return;
                          }

                          if (!nuevoEstado) return;

                          const res = await fetch(
                            `http://localhost:3001/ticket/${selectedTicket.id}/estado`,
                            {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                estado: nuevoEstado,
                                usuario: "OPERACIONES",
                                accion: `OPERACIONES_${nuevoEstado}`,
                                usuario_asignado: nuevoAsignado,
                              }),
                            },
                          );

                          const data = await res.json();

                          if (!res.ok) {
                            alert(data?.error || "NO SE PUDO ACTUALIZAR");
                            return;
                          }

                          setSelectedTicket((prev: any) =>
                            prev
                              ? {
                                  ...prev,
                                  estado_actual: nuevoEstado,
                                  usuario_asignado: nuevoAsignado,
                                }
                              : prev,
                          );
                        } catch (error) {
                          console.error(error);
                          alert("ERROR EN OPERACIÓN");
                        } finally {
                          setProcesandoAccion(false);
                        }
                      }}
                      disabled={
                        !selectedTicket ||
                        procesandoAccion ||
                        ![
                          "PENDIENTE_ASIGNACION_CAJA",
                          "PENDIENTE_NOTA_CREDITO",
                          "PENDIENTE_CAMBIO",
                          "PENDIENTE_TRASLADO",
                        ].includes(selectedEstadoNormalized)
                      }
                      className="px-5 py-2 bg-[#008CA8] text-white rounded-lg font-black text-[11px] uppercase tracking-[0.2em] disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {procesandoAccion ? "PROCESANDO..." : "SIGUIENTE PASO"}
                    </button>
                  </div>
                </div>

                {selectedTicket ? (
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
                                selectedTicket.foto_equipo_url &&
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
                                selectedTicket.foto_factura_url &&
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
                                selectedTicket.foto_serial_url &&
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
                                  value={
                                    selectedTicket.falla || "SIN REGISTRO"
                                  }
                                />
                              </div>
                            </div>
                          </CompactSection>
                        </div>
                      </div>
                    </div>

                    <CompactSection title="4. HISTORIAL DEL CASO">
                      <div className="h-[420px] overflow-y-auto text-[10px] font-bold uppercase text-slate-600">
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
                ) : (
                  <div className="flex-1 flex items-center justify-center text-slate-300 font-black italic uppercase tracking-widest opacity-30">
                    SIN TICKETS DISPONIBLES
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col bg-slate-100 overflow-hidden">
            <div className="h-[80px] bg-black shrink-0 grid grid-cols-[1fr_auto] items-center px-8">
              <div className="flex flex-col justify-center">
                <h2 className="text-[14px] font-black text-white italic uppercase tracking-[0.2em]">
                  AJUSTE ERP REPUESTOS
                </h2>
                <span className="text-[11px] font-black uppercase tracking-widest mt-1 text-cyan-400">
                  MOVIMIENTOS ENVIADOS A OPERACIONES
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleAbrirProcesarERP}
                  disabled={
                    confirmandoERP || selectedMovimientoIds.length === 0
                  }
                  className="px-5 py-2 bg-[#008CA8] text-white rounded-lg font-black text-[11px] uppercase tracking-[0.2em] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  PROCESAR
                </button>
              </div>
            </div>

            <div className="flex-1 p-3 overflow-hidden">
              <div className="h-full bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div className="text-[11px] font-black uppercase tracking-widest text-slate-500">
                    PENDIENTES ERP
                  </div>

                  <button
                    onClick={handleToggleTodosMovimientos}
                    className="px-4 py-2 bg-slate-200 rounded-lg text-[11px] font-black uppercase"
                  >
                    {allMovimientosSelected
                      ? "DESELECCIONAR TODOS"
                      : "SELECCIONAR TODOS"}
                  </button>
                </div>

                <div className="px-3 py-3 border-b border-slate-100 bg-white">
                  <div
                    className={`${ERP_GRID} gap-x-3 text-[10px] font-black uppercase text-slate-400`}
                  >
                    <div className="text-center">Sel</div>
                    <div>Código</div>
                    <div>Descripción</div>
                    <div className="text-center">Cant.</div>
                    <div>Ticket</div>
                    <div>Estado</div>
                    <div>Fecha Consumo</div>
                    <div>Fecha Ajuste</div>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto">
                  {loadingERP ? (
                    <div className="h-full flex items-center justify-center text-slate-300 font-black italic uppercase tracking-widest opacity-60">
                      CARGANDO...
                    </div>
                  ) : (
                    <>
                      {["HOTECHE", "YATO", "CARBONE", "OTROS"].map((marca) => {
                        const grupo = movimientosPorMarca[marca] || [];
                        if (grupo.length === 0) return null;

                        const idsGrupo = grupo.map((m) => m.id);
                        const todosGrupoSeleccionados = idsGrupo.every((id) =>
                          selectedMovimientoIds.includes(id),
                        );

                        return (
                          <div key={marca} className="border-b border-slate-200">
                            <div className="px-4 py-2 bg-slate-100 flex items-center justify-between">
                              <div className="text-[11px] font-black uppercase text-slate-600">
                                {marca}
                              </div>

                              <button
                                onClick={() => handleToggleGrupoMarca(idsGrupo)}
                                className="text-[10px] font-black uppercase text-[#008CA8]"
                              >
                                {todosGrupoSeleccionados
                                  ? "DESELECCIONAR"
                                  : "SELECCIONAR"}
                              </button>
                            </div>

                            {grupo.map((m) => (
                              <div
                                key={m.id}
                                className={`${ERP_GRID} gap-x-3 px-3 py-4 border-b border-slate-50 text-[11px] font-black uppercase text-slate-700`}
                              >
                                <div className="flex items-center justify-center">
                                  <input
                                    type="checkbox"
                                    checked={selectedMovimientoIds.includes(m.id)}
                                    onChange={() => handleToggleMovimiento(m.id)}
                                    className="w-4 h-4"
                                  />
                                </div>

                                <div className="text-[#008CA8]">
                                  {m.codigo || "---"}
                                </div>

                                <div className="truncate min-w-0">
                                  {m.descripcion || "---"}
                                </div>

                                <div className="text-center">{m.cantidad}</div>

                                <div>{m.ticket_id || "---"}</div>

                                <div>
                                  <span className="inline-flex px-2 py-1 rounded-md text-[10px] font-black bg-amber-100 text-amber-700">
                                    {m.estado_ajuste_erp || "---"}
                                  </span>
                                </div>

                                <div>{formatearFecha(m.created_at)}</div>

                                <div>{formatearFecha(m.fecha_ajuste_erp)}</div>
                              </div>
                            ))}
                          </div>
                        );
                      })}

                      {filteredMovimientosERP.length === 0 && (
                        <div className="h-full flex items-center justify-center text-slate-300 font-black italic uppercase tracking-widest opacity-60">
                          SIN MOVIMIENTOS PENDIENTES
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {previewImage && (
          <div
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-[9999] p-6"
            onClick={() => setPreviewImage(null)}
          >
            <div className="max-w-[90vw] max-h-[90vh] flex flex-col items-center gap-3">
              <div className="text-white font-black uppercase tracking-widest text-sm">
                {previewImage.label}
              </div>
              <img
                src={`http://localhost:3001/${previewImage.src}`}
                alt={previewImage.label}
                className="max-w-full max-h-[82vh] object-contain rounded-xl"
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          </div>
        )}

        {showCajaModal && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[9999]">
            <div className="bg-white rounded-xl p-6 w-[400px] space-y-4">
              <div className="text-[12px] font-black uppercase text-[#008CA8]">
                Seleccionar Caja
              </div>

              <select
                value={cajeroSeleccionado}
                onChange={(e) => setCajeroSeleccionado(e.target.value)}
                className="w-full h-11 border border-slate-200 rounded-lg px-3 text-[11px] font-black uppercase"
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
                      value={normalizar(
                        `${u.nombre_usuario || ""} - ${u.nombre_completo || ""}`,
                      )}
                    >
                      {u.nombre_completo}
                    </option>
                  ))}
              </select>

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowCajaModal(false)}
                  className="px-4 py-2 bg-slate-200 rounded-lg text-[11px] font-black uppercase"
                >
                  Cancelar
                </button>

                <button
                  onClick={async () => {
                    if (!cajeroSeleccionado || !selectedTicket) {
                      alert("SELECCIONA UNA CAJA");
                      return;
                    }

                    try {
                      setProcesandoAccion(true);

                      const res = await fetch(
                        `http://localhost:3001/ticket/${selectedTicket.id}/estado`,
                        {
                          method: "PUT",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            estado: "PENDIENTE_NOTA_CREDITO",
                            usuario: "OPERACIONES",
                            accion: "OPERACIONES_ASIGNA_CAJA",
                            usuario_asignado: cajeroSeleccionado,
                          }),
                        },
                      );

                      const data = await res.json();

                      if (!res.ok) {
                        alert(data?.error || "NO SE PUDO ASIGNAR CAJA");
                        return;
                      }

                      setSelectedTicket((prev: any) =>
                        prev
                          ? {
                              ...prev,
                              estado_actual: "PENDIENTE_NOTA_CREDITO",
                              usuario_asignado: cajeroSeleccionado,
                            }
                          : prev,
                      );

                      setShowCajaModal(false);
                    } catch (error) {
                      console.error(error);
                      alert("ERROR ASIGNANDO CAJA");
                    } finally {
                      setProcesandoAccion(false);
                    }
                  }}
                  className="px-4 py-2 bg-[#008CA8] text-white rounded-lg text-[11px] font-black uppercase"
                >
                  Confirmar
                </button>
              </div>
            </div>
          </div>
        )}

        {showTrasladoModal && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[9999]">
            <div className="bg-white rounded-xl p-6 w-[420px] space-y-4">
              <div className="text-[12px] font-black uppercase text-[#008CA8]">
                Registrar traslado
              </div>

              <input
                value={numeroTraslado}
                onChange={(e) => setNumeroTraslado(e.target.value)}
                placeholder="NÚMERO DE TRASLADO"
                className="w-full h-11 border border-slate-200 rounded-lg px-3 text-[11px] font-black uppercase"
              />

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowTrasladoModal(false)}
                  className="px-4 py-2 bg-slate-200 rounded-lg text-[11px] font-black uppercase"
                >
                  Cancelar
                </button>

                <button
                  onClick={async () => {
                    if (!numeroTraslado || !selectedTicket) {
                      alert("INGRESA NÚMERO DE TRASLADO");
                      return;
                    }

                    try {
                      setProcesandoAccion(true);

                      let nuevoEstado = "";
                      let nuevoAsignado = "";

                      if (flujoOperaciones === "CAMBIO") {
                        nuevoEstado = "PENDIENTE_ENVIO_TALLER";
                        nuevoAsignado = "RUTAS";
                      } else {
                        nuevoEstado = "PENDIENTE_NOTIFICACION";
                        nuevoAsignado = "ASISTENTE";
                      }

                      const res = await fetch(
                        `http://localhost:3001/ticket/${selectedTicket.id}/estado`,
                        {
                          method: "PUT",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            estado: nuevoEstado,
                            usuario: "OPERACIONES",
                            accion: `TRASLADO_REGISTRADO - ${numeroTraslado}`,
                            usuario_asignado: nuevoAsignado,
                          }),
                        },
                      );

                      const data = await res.json();

                      if (!res.ok) {
                        alert(data?.error || "NO SE PUDO REGISTRAR TRASLADO");
                        return;
                      }

                      setSelectedTicket((prev: any) =>
                        prev
                          ? {
                              ...prev,
                              estado_actual: nuevoEstado,
                              usuario_asignado: nuevoAsignado,
                            }
                          : prev,
                      );

                      setNumeroTraslado("");
                      setShowTrasladoModal(false);
                    } catch (error) {
                      console.error(error);
                      alert("ERROR REGISTRANDO TRASLADO");
                    } finally {
                      setProcesandoAccion(false);
                    }
                  }}
                  className="px-4 py-2 bg-[#008CA8] text-white rounded-lg text-[11px] font-black uppercase"
                >
                  Confirmar
                </button>
              </div>
            </div>
          </div>
        )}

        {showProcesarERPModal && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[9999]">
            <div className="bg-white rounded-xl p-6 w-[420px] space-y-4">
              <div className="text-[12px] font-black uppercase text-[#008CA8]">
                Procesar ajuste ERP
              </div>

              <input
                value={numeroTrasladoERP}
                onChange={(e) => setNumeroTrasladoERP(e.target.value)}
                placeholder="NÚMERO DE TRASLADO"
                className="w-full h-11 border border-slate-200 rounded-lg px-3 text-[11px] font-black uppercase"
              />

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setNumeroTrasladoERP("");
                    setShowProcesarERPModal(false);
                  }}
                  className="px-4 py-2 bg-slate-200 rounded-lg text-[11px] font-black uppercase"
                >
                  Cancelar
                </button>

                <button
                  onClick={handleConfirmarProcesarERP}
                  disabled={confirmandoERP || !numeroTrasladoERP.trim()}
                  className="px-4 py-2 bg-[#008CA8] text-white rounded-lg text-[11px] font-black uppercase disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {confirmandoERP ? "Procesando..." : "Confirmar"}
                </button>
              </div>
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
    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
      <h3 className="text-[#008CA8] text-xs font-black uppercase border-b pb-1 mb-3 italic">
        {title}
      </h3>
      {children}
    </div>
  );
}

function CompactDetail({
  label,
  value,
  highlight = false,
  isRed = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  isRed?: boolean;
}) {
  return (
    <div className="space-y-1">
      <div
        className={`text-[8px] font-black uppercase ${
          isRed ? "text-red-500" : "text-slate-400"
        }`}
      >
        {label}
      </div>
      <div
        className={`h-11 px-4 rounded-xl border flex items-center text-[11px] font-black uppercase ${
          highlight
            ? "border-cyan-200 bg-cyan-50 text-[#008CA8]"
            : "border-slate-200 bg-slate-50 text-slate-700"
        }`}
      >
        {value || "---"}
      </div>
    </div>
  );
}

function PhotoThumb({
  label,
  src,
  onClick,
}: {
  label: string;
  src?: string | null;
  onClick?: () => void;
}) {
  return (
    <div className="space-y-1">
      <div className="text-[8px] font-black uppercase text-slate-400">
        {label}
      </div>
      <div
        onClick={src ? onClick : undefined}
        className={`h-[88px] rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center ${
          src ? "cursor-zoom-in" : ""
        }`}
      >
        {src ? (
          <img
            src={`http://localhost:3001/${src}`}
            alt={label}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-[9px] font-black uppercase text-slate-300">
            Sin imagen
          </span>
        )}
      </div>
    </div>
  );
}