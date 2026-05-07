"use client";

import React, { useEffect, useMemo, useState } from "react";

export default function CajaPanel() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [busqueda, setBusqueda] = useState<string>("");
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [numeroFactura, setNumeroFactura] = useState("");
  const [montoPagado, setMontoPagado] = useState("");
  const [cotizacion, setCotizacion] = useState<any>(null);
  const [historial, setHistorial] = useState<any[]>([]);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const normalizar = (valor: string) =>
    (valor || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toUpperCase();

  const estadosVisiblesCaja = [
    "PENDIENTE_PAGO",
    "PENDIENTE_NOTA_CREDITO",
    "PENDIENTE_TRASLADO",
  ];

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
    if (!currentUser?.name) return;

    async function cargarTickets() {
      try {
        const res = await fetch("http://localhost:3001/tickets-pendientes");
        const data = await res.json();

        const usuarioActual = normalizar(currentUser?.name || "");
        const usuarioActualConCodigo = normalizar(
          `${currentUser?.usuario || ""} - ${currentUser?.name || ""}`,
        );

        const visibles = (Array.isArray(data) ? data : []).filter((tk: any) => {
          const estado = normalizar(tk.estado_actual || tk.estado || "");
          const asignado = normalizar(tk.usuario_asignado || "");

          return (
            (asignado === usuarioActual ||
              asignado === usuarioActualConCodigo) &&
            estadosVisiblesCaja.includes(estado)
          );
        });

        setTickets(visibles);
      } catch (err) {
        console.error(err);
        setTickets([]);
      }
    }

    cargarTickets();
    const intervalo = setInterval(cargarTickets, 5000);

    return () => clearInterval(intervalo);
  }, [currentUser?.name]);

  useEffect(() => {
    if (!selectedTicket?.id) {
      setCotizacion(null);
      setHistorial([]);
      return;
    }

    fetch(`http://localhost:3001/cotizaciones/ticket/${selectedTicket.id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data?.ok) {
          setCotizacion(data.data);
        } else {
          setCotizacion(null);
        }
      })
      .catch(() => setCotizacion(null));

    fetch(`http://localhost:3001/historial/${selectedTicket.id}`)
      .then((res) => res.json())
      .then((data) => {
        setHistorial(Array.isArray(data) ? data : []);
      })
      .catch(() => setHistorial([]));
  }, [selectedTicket?.id]);

  const filteredTickets = useMemo(() => {
    const usuarioActual = normalizar(currentUser?.name || "");
    const usuarioActualConCodigo = normalizar(
      `${currentUser?.usuario || ""} - ${currentUser?.name || ""}`,
    );
    const term = busqueda.toLowerCase();

    return tickets.filter((t: any) => {
      const estado = normalizar(t.estado_actual || t.estado || "");
      const asignado = normalizar(t.usuario_asignado || "");

      const matchBusqueda =
        (t.id || "").toLowerCase().includes(term) ||
        (t.brand || "").toLowerCase().includes(term) ||
        (t.product_code || "").toLowerCase().includes(term);

      return (
        estadosVisiblesCaja.includes(estado) &&
        (asignado === usuarioActual || asignado === usuarioActualConCodigo) &&
        matchBusqueda
      );
    });
  }, [tickets, busqueda, currentUser]);

  const totalCotizacion = Number(cotizacion?.total || 0);

  const primerPago = historial.find((h: any) =>
    normalizar(h?.accion || "").includes("PAGO_REGISTRADO"),
  );

  let montoPagadoInicial = 0;
  let numeroFacturaPrimerPago = "";

  if (primerPago?.accion) {
    const matchMonto = primerPago.accion.match(/MONTO\s+([\d.,]+)/i);
    if (matchMonto) {
      montoPagadoInicial = Number(matchMonto[1].replace(/,/g, ""));
    }

    const matchFactura = primerPago.accion.match(/FACTURA\s+([^-]+)/i);
    if (matchFactura) {
      numeroFacturaPrimerPago = matchFactura[1].trim();
    }
  }

  const saldoPendiente = Math.max(0, totalCotizacion - montoPagadoInicial);
  const fotoFacturaSrc = selectedTicket?.foto_factura_url
    ? selectedTicket.foto_factura_url.startsWith("http")
      ? selectedTicket.foto_factura_url
      : `http://localhost:3001/${String(selectedTicket.foto_factura_url).replace(/^\/+/, "")}`
    : "";

  async function recargarTickets() {
    try {
      const res = await fetch("http://localhost:3001/tickets-pendientes");
      const data = await res.json();

      const usuarioActual = normalizar(currentUser?.name || "");
      const usuarioActualConCodigo = normalizar(
        `${currentUser?.usuario || ""} - ${currentUser?.name || ""}`,
      );

      const visibles = (Array.isArray(data) ? data : []).filter((tk: any) => {
        const estado = normalizar(tk.estado_actual || tk.estado || "");
        const asignado = normalizar(tk.usuario_asignado || "");

        return (
          (asignado === usuarioActual || asignado === usuarioActualConCodigo) &&
          estadosVisiblesCaja.includes(estado)
        );
      });

      setTickets(visibles);
    } catch (error) {
      console.error(error);
    }
  }

  const handleLogout = () => {
    localStorage.removeItem("usuario");
    window.location.href = "/login";
  };

  async function confirmarPago() {
    if (!selectedTicket) return;

    if (!numeroFactura.trim()) {
      alert("DEBES INGRESAR NÚMERO DE FACTURA");
      return;
    }

    if (!montoPagado || Number(montoPagado) <= 0) {
      alert("DEBES INGRESAR EL MONTO PAGADO");
      return;
    }

    try {
      const res = await fetch(
        `http://localhost:3001/ticket/${selectedTicket.id}/registrar-pago`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            numero_factura: numeroFactura.trim(),
            monto_pagado: Number(montoPagado || 0),
            usuario: normalizar(currentUser?.name || "CAJA"),
          }),
        },
      );

      const data = await res.json();

      if (!res.ok) {
        alert(data?.error || "NO SE PUDO REGISTRAR EL PAGO");
        return;
      }

      alert("PAGO REGISTRADO");

      setSelectedTicket(null);
      setNumeroFactura("");
      await recargarTickets();
    } catch (error) {
      console.error(error);
      alert("ERROR DE CONEXIÓN");
    }
  }

  return (
    <div className="flex h-screen w-full bg-[#F8FAFC] overflow-hidden font-sans text-slate-900">
      {/* SIDEBAR */}
      <aside className="w-72 bg-black flex flex-col shrink-0 text-slate-300">
        <div className="px-4 py-4 border-b border-white/10">
          <span className="text-cyan-400 font-black text-sm uppercase">
            CARBONE SERVICE
          </span>
        </div>

        <div className="px-4 py-3 border-b border-white/10">
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="BUSCAR..."
            className="w-full bg-[#111827] px-3 py-2 text-[11px] uppercase"
          />
        </div>

        <div className="p-4">
          <button className="w-full bg-[#008CA8] text-white py-3 font-black text-[11px] uppercase">
            MIS TICKETS
          </button>
        </div>

        <div className="mt-auto p-4">
          <div className="text-white text-[11px] font-black">
            {currentUser?.name}
          </div>

          <button
            onClick={handleLogout}
            className="w-full mt-3 bg-red-600 text-white py-2 font-black text-[11px]"
          >
            EXIT
          </button>
        </div>
      </aside>

      {/* CONTENIDO */}
      <main className="flex-1 flex overflow-hidden">
        {/* LISTA */}
        <div className="w-[38%] flex flex-col border-r border-slate-200 bg-white overflow-hidden">
          <div className="h-[70px] bg-black flex items-center px-5 shrink-0">
            <h2 className="text-[14px] font-black text-white uppercase tracking-[0.2em]">
              MIS TICKETS
            </h2>
          </div>

          <div className="flex-1 px-3 py-3 space-y-3 overflow-y-auto">
            {filteredTickets.length === 0 ? (
              <div className="text-[11px] font-black uppercase text-slate-400">
                SIN TICKETS
              </div>
            ) : (
              filteredTickets.map((t: any) => (
                <div
                  key={t.id}
                  onClick={async () => {
                    try {
                      const res = await fetch(
                        `http://localhost:3001/ticket/${t.id}`,
                      );
                      const data = await res.json();

                      if (!res.ok) {
                        alert(data?.error || "ERROR CARGANDO TICKET");
                        return;
                      }

                      setSelectedTicket(data);
                    } catch (error) {
                      console.error(error);
                      alert("ERROR DE CONEXIÓN");
                    }
                  }}
                  className={`p-3 border rounded cursor-pointer ${
                    selectedTicket?.id === t.id
                      ? "border-[#008CA8] bg-cyan-50"
                      : "border-slate-200"
                  }`}
                >
                  <div className="text-[12px] font-black text-[#008CA8]">
                    {t.id}
                  </div>

                  <div className="text-[11px] font-black uppercase">
                    {t.product_code || "---"}
                  </div>

                  <div className="text-[10px] text-slate-500 uppercase">
                    {t.tipo_servicio}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* DETALLE */}
        <div className="flex-1 flex flex-col bg-slate-100 overflow-hidden">
          <div className="h-[70px] bg-black shrink-0 grid grid-cols-[1fr_auto_1fr] items-center px-8">
            <div className="flex justify-start">
              <h2 className="text-[14px] font-black text-white italic uppercase tracking-[0.2em]">
                DETALLE{selectedTicket ? `: ${selectedTicket.id}` : ""}
              </h2>
            </div>

            <div className="flex justify-center">
              <span className="text-[12px] font-black uppercase text-cyan-400 tracking-widest">
                {selectedTicket
                  ? selectedTicket.estado_actual || selectedTicket.estado
                  : "SIN SELECCIÓN"}
              </span>
            </div>

            <div className="flex justify-end">
              <button
                onClick={confirmarPago}
                disabled={
                  !selectedTicket ||
                  !numeroFactura.trim() ||
                  !montoPagado ||
                  Number(montoPagado) <= 0
                }
                className={`h-11 px-5 rounded-xl font-black text-[11px] uppercase tracking-[0.18em] ${
                  selectedTicket &&
                  numeroFactura.trim() &&
                  montoPagado &&
                  Number(montoPagado) > 0
                    ? "bg-[#008CA8] text-white hover:bg-[#007894]"
                    : "bg-slate-300 text-slate-500 cursor-not-allowed"
                }`}
              >
                CONFIRMAR PAGO
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto bg-slate-200">
            <div className="p-4">
              {selectedTicket ? (
                <div className="space-y-4">
                  {/* FILA 1 */}
                  <div className="grid grid-cols-2 gap-4">
                    {/* 1. DATOS GENERALES */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                      <h3 className="text-[#008CA8] text-xs font-black uppercase border-b pb-1 mb-3 italic">
                        1. Datos Generales
                      </h3>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <div className="text-[8px] font-black uppercase text-slate-400">
                            Cliente
                          </div>
                          <div className="h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center text-[11px] font-black text-slate-700 uppercase">
                            {selectedTicket.cliente || "---"}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="text-[8px] font-black uppercase text-slate-400">
                            Teléfono
                          </div>
                          <div className="h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center text-[11px] font-black text-slate-700">
                            {selectedTicket.telefono || "---"}
                          </div>
                        </div>

                        <div className="space-y-1 col-span-2">
                          <div className="text-[8px] font-black uppercase text-slate-400">
                            Email
                          </div>
                          <div className="h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center text-[11px] font-black text-slate-700">
                            {selectedTicket.cliente_email || "---"}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 2. COTIZACIÓN */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                      <h3 className="text-[#008CA8] text-xs font-black uppercase border-b pb-1 mb-3 italic">
                        2. Cotización
                      </h3>

                      {cotizacion ? (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <div className="text-[8px] font-black uppercase text-slate-400">
                              Estado
                            </div>
                            <div className="h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center text-[11px] font-black text-slate-700 uppercase">
                              {cotizacion.estado || "---"}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="text-[8px] font-black uppercase text-slate-400">
                              Mano de obra
                            </div>
                            <div className="h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center text-[11px] font-black text-slate-700">
                              ₡ {Number(cotizacion.mano_obra || 0).toFixed(2)}
                            </div>
                          </div>

                          <div className="space-y-1 col-span-2">
                            <div className="text-[8px] font-black uppercase text-slate-400">
                              Observaciones
                            </div>
                            <div className="min-h-11 px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-[11px] font-black text-slate-700 uppercase">
                              {cotizacion.observaciones || "---"}
                            </div>
                          </div>

                          <div className="space-y-1 col-span-2">
                            <div className="text-[8px] font-black uppercase text-slate-400">
                              Total
                            </div>
                            <div className="h-11 px-4 rounded-xl border border-cyan-200 bg-cyan-50 flex items-center text-[13px] font-black text-[#008CA8]">
                              ₡ {Number(cotizacion.total || 0).toFixed(2)}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-[10px] font-black uppercase text-slate-400">
                          Sin cotización disponible
                        </div>
                      )}
                    </div>
                  </div>

                  {/* FILA 2 */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                    <h3 className="text-[#008CA8] text-xs font-black uppercase border-b pb-1 mb-3 italic">
                      3. Proforma y Factura
                    </h3>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <div className="text-[12px] font-black uppercase text-slate-400">
                          Proforma
                        </div>
                        <div className="h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center text-[11px] font-black text-slate-700 uppercase">
                          {selectedTicket.numero_proforma || "---"}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[12px] font-black uppercase text-[#008CA8]">
                          {normalizar(
                            selectedTicket?.estado_actual ||
                              selectedTicket?.estado ||
                              "",
                          ) === "PENDIENTE_NOTA_CREDITO"
                            ? "Número de nota de crédito *"
                            : "Número de factura *"}
                        </div>
                        <input
                          value={numeroFactura}
                          onChange={(e) => setNumeroFactura(e.target.value)}
                          className="w-full h-12 px-4 rounded-xl border-2 border-[#008CA8] bg-cyan-100 text-[12px] font-black uppercase outline-none focus:ring-2 focus:ring-[#008CA8]/30"
                          placeholder={
                            normalizar(
                              selectedTicket?.estado_actual ||
                                selectedTicket?.estado ||
                                "",
                            ) === "PENDIENTE_NOTA_CREDITO"
                              ? "EJ: NC-000123"
                              : "EJ: FAC-000123"
                          }
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="text-[12px] font-black uppercase text-[#008CA8]">
                          Monto pagado *
                        </div>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={montoPagado}
                          onChange={(e) => setMontoPagado(e.target.value)}
                          className="w-full h-12 px-4 rounded-xl border-2 border-[#008CA8] bg-cyan-100 text-[12px] font-black outline-none focus:ring-2 focus:ring-[#008CA8]/30"
                          placeholder="EJ: 25000"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3 mt-3">
                      <div className="space-y-1">
                        <div className="text-[12px] font-black uppercase text-slate-400">
                          Primer pago
                        </div>
                        <div className="h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center text-[11px] font-black text-slate-700">
                          ₡ {montoPagadoInicial.toFixed(2)}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[12px] font-black uppercase text-slate-400">
                          Factura primer pago
                        </div>
                        <div className="h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center text-[11px] font-black text-slate-700 uppercase">
                          {numeroFacturaPrimerPago || "---"}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[12px] font-black uppercase text-slate-400">
                          Saldo pendiente
                        </div>
                        <div className="h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center text-[11px] font-black text-slate-700">
                          ₡ {saldoPendiente.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  </div>
                  {normalizar(
                    selectedTicket?.estado_actual ||
                      selectedTicket?.estado ||
                      "",
                  ) === "PENDIENTE_NOTA_CREDITO" &&
                    selectedTicket?.foto_factura_url && (
                      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                        <h3 className="text-[#008CA8] text-xs font-black uppercase border-b pb-1 mb-3 italic">
                          4. Evidencias
                        </h3>

                        <div className="space-y-2">
                          <div className="text-[10px] font-black uppercase text-slate-400">
                            Foto factura
                          </div>

                          <img
                            src={fotoFacturaSrc}
                            alt="Factura"
                            onClick={() => setPreviewImage(fotoFacturaSrc)}
                            className="w-full max-h-64 object-contain border border-slate-200 rounded-lg cursor-zoom-in"
                          />
                        </div>
                      </div>
                    )}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-400 font-black uppercase text-[11px]">
                  Selecciona un ticket
                </div>
              )}
            </div>
          </div>
        </div>
        {previewImage && (
          <div
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
            onClick={() => setPreviewImage(null)}
          >
            <img
              src={previewImage}
              alt="Vista previa"
              className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
            />
          </div>
        )}
      </main>
    </div>
  );
}
