"use client";

import React, { useEffect, useMemo, useState } from "react";

export default function RutasPanel() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [busqueda, setBusqueda] = useState("");
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [historial, setHistorial] = useState<any[]>([]);
  const [procesandoAccion, setProcesandoAccion] = useState(false);
  const [previewImage, setPreviewImage] = useState<{
    src: string;
    label: string;
  } | null>(null);

  const TICKET_GRID =
    "grid grid-cols-[16px_84px_minmax(0,1fr)_74px_88px_88px_52px_84px] items-center w-full";

  const normalizar = (valor: string) =>
    (valor || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toUpperCase();

  const estadosRutas = ["PENDIENTE_ENVIO_TALLER", "EN_RUTA"];

  const selectedEstadoNormalized = normalizar(
    selectedTicket?.estado_actual || selectedTicket?.estado || "",
  );

  const selectedEstadoBadgeClass = (() => {
    const estado = normalizar(
      selectedTicket?.estado_actual || selectedTicket?.estado || "",
    );

    if (["PENDIENTE_ENVIO_TALLER", "EN_RUTA"].includes(estado)) {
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
    let activo = true;

    async function cargarTickets() {
      try {
        const res = await fetch("http://localhost:3001/tickets-pendientes");
        if (!res.ok) return;

        const data = await res.json();

        const filtrados = (Array.isArray(data) ? data : []).filter((t: any) => {
          const estado = normalizar(t.estado_actual || t.estado || "");
          const asignado = normalizar(t.usuario_asignado || "");

          return estadosRutas.includes(estado) && asignado === "RUTAS";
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
      actualizado.usuario_asignado !== selectedTicket.usuario_asignado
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
      .then((data) => setHistorial(Array.isArray(data) ? data : []))
      .catch(() => {
        setHistorial([]);
      });
  }, [selectedTicket?.id]);

  const handleLogout = () => {
    localStorage.removeItem("usuario");
    window.location.href = "/login";
  };

  async function cambiarEstado(id: string, estado: string) {
    const usuarioAsignado = estado === "EN_RUTA" ? "FRONT DESK" : "RUTAS";

    const res = await fetch(`http://localhost:3001/ticket/${id}/estado`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        estado,
        usuario: "RUTAS",
        accion: `RUTAS_${estado}`,
        usuario_asignado: usuarioAsignado,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data?.error || "NO SE PUDO ACTUALIZAR EL ESTADO");
    }

    const ticketsRes = await fetch("http://localhost:3001/tickets-pendientes");
    const ticketsData = await ticketsRes.json();
    const lista = Array.isArray(ticketsData) ? ticketsData : [];

    const filtrados = lista.filter((t: any) => {
      const estadoActual = normalizar(t.estado_actual || t.estado || "");
      const asignado = normalizar(t.usuario_asignado || "");

      return estadosRutas.includes(estadoActual) && asignado === "RUTAS";
    });

    setTickets(filtrados);

    const actualizado = lista.find((tk: any) => tk.id === id);

    if (
      actualizado &&
      estadosRutas.includes(
        normalizar(actualizado.estado_actual || actualizado.estado || ""),
      )
    ) {
      setSelectedTicket(actualizado);
    } else {
      setSelectedTicket(null);
    }

    const historialRes = await fetch(`http://localhost:3001/historial/${id}`);
    const historialData = await historialRes.json();
    setHistorial(Array.isArray(historialData) ? historialData : []);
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
              RUTAS
            </span>
          </div>
        </div>

        <div className="px-4 py-3 border-b border-white/10 shrink-0">
          <div className="h-10 bg-[#111827] flex items-center px-4 rounded-xl border border-white/10">
            <input
              value={busqueda}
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
              <span>R</span>
            </div>

            <div className="flex flex-col truncate min-w-0">
              <span className="truncate">{currentUser?.name || "RUTAS"}</span>
              <span className="text-[9px] text-slate-400 uppercase truncate">
                {currentUser?.role || "RUTAS"}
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
                  <span className="min-w-0 truncate block">{t.cliente}</span>

                  <span
                    className={`inline-flex justify-center items-center w-16 mx-auto px-1.5 py-[1px] rounded text-[9px] font-black uppercase whitespace-nowrap ${(() => {
                      const marca = normalizar(t.brand || "");

                      if (marca === "YATO") return "bg-red-600 text-white";
                      if (marca === "HOTECHE")
                        return "bg-orange-400 text-black";
                      if (marca === "YILMAZ") return "bg-blue-900 text-white";
                      if (marca === "CARBONE") return "bg-[#008CA8] text-white";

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

                    try {
                      setProcesandoAccion(true);

                      if (
                        selectedEstadoNormalized === "PENDIENTE_ENVIO_TALLER"
                      ) {
                        await cambiarEstado(selectedTicket.id, "EN_RUTA");
                        return;
                      }
                    } catch (error: any) {
                      console.error(error);
                      alert(error?.message || "ERROR EN OPERACIÓN");
                    } finally {
                      setProcesandoAccion(false);
                    }
                  }}
                  disabled={
                    !selectedTicket ||
                    procesandoAccion ||
                    !["PENDIENTE_ENVIO_TALLER"].includes(
                      selectedEstadoNormalized,
                    )
                  }
                  className="px-5 py-2 bg-[#008CA8] text-white rounded-lg font-black text-[11px] uppercase tracking-[0.2em] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {procesandoAccion
                    ? "PROCESANDO..."
                    : selectedEstadoNormalized === "PENDIENTE_ENVIO_TALLER"
                      ? "INICIAR RUTA"
                      : "SIN ACCIÓN"}{" "}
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
                              value={selectedTicket.factura_tienda || "CARBONE"}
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
