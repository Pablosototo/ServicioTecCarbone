"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, PackageCheck } from "lucide-react";

type Solicitud = {
  id: number;
  ticket_id: string;
  repuesto_id?: number | null;
  codigo?: string | null;
  descripcion?: string | null;
  descripcion_manual?: string | null;
  cantidad: number;
  origen?: string | null;
  tecnico_id?: number | null;
  tecnico_nombre?: string | null;
  ticket_estado?: string | null;
  estado_actual?: string | null;
  producto_descripcion?: string | null;
  brand?: string | null;
  product_code?: string | null;
  cliente?: string | null;
  usuario_asignado?: string | null;
  estado_preparacion?: string | null;
};

type TicketAgrupado = {
  ticket_id: string;
  cliente: string;
  tecnico_nombre: string;
  producto: string;
  estado_ticket: string;
  usuario_asignado: string;
  items: Solicitud[];
};

const SOLICITUDES_API = "http://localhost:3001/api/repuestos/solicitudes";

const normalizar = (valor: string | null | undefined) =>
  (valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();

export default function RepuestosOperativoPanel() {
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [solicitudesDetalle, setSolicitudesDetalle] = useState<Solicitud[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function cargarSolicitudes() {
    try {
      setLoading(true);
      const res = await fetch(SOLICITUDES_API);
      const data = await res.json();
      const lista = Array.isArray(data) ? data : [];

      const filtradas = lista.filter((s: Solicitud) => {
        const estado = normalizar(s.estado_actual || s.ticket_estado || "");
        const estadoPreparacion = normalizar(s.estado_preparacion || "");

        return (
          estado === "PENDIENTE_REPUESTOS" && estadoPreparacion !== "ENTREGADO"
        );
      });

      setSolicitudes(filtradas);
      setSolicitudesDetalle(lista);

      if (!selectedTicketId && filtradas.length > 0) {
        setSelectedTicketId(String(filtradas[0].ticket_id));
      }

      if (
        selectedTicketId &&
        !lista.some(
          (s: Solicitud) => String(s.ticket_id) === String(selectedTicketId),
        )
      ) {
        setSelectedTicketId(null);
      }
    } catch (error) {
      console.error("Error cargando solicitudes:", error);
      alert("No se pudieron cargar las solicitudes.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargarSolicitudes();
    const intervalo = setInterval(cargarSolicitudes, 5000);

    return () => clearInterval(intervalo);
  }, [selectedTicketId]);

  const ticketsAgrupados = useMemo<TicketAgrupado[]>(() => {
    const mapa = new Map<string, TicketAgrupado>();

    solicitudes.forEach((s) => {
      const key = String(s.ticket_id);

      if (!mapa.has(key)) {
        mapa.set(key, {
          ticket_id: key,
          cliente: s.cliente || "---",
          tecnico_nombre: s.tecnico_nombre || "---",
          producto:
            s.product_code && s.producto_descripcion
              ? `${s.product_code} - ${s.producto_descripcion}`
              : s.producto_descripcion || s.product_code || "---",
          estado_ticket:
            s.estado_actual || s.ticket_estado || "PENDIENTE_REPUESTOS",
          usuario_asignado: s.usuario_asignado || "---",
          items: [],
        });
      }

      mapa.get(key)!.items.push({
        ...s,
        estado_preparacion: s.estado_preparacion || "PENDIENTE",
      });
    });

    return Array.from(mapa.values()).sort((a, b) =>
      a.ticket_id.localeCompare(b.ticket_id),
    );
  }, [solicitudes]);

  const ticketsDevolucion = useMemo<TicketAgrupado[]>(() => {
    const mapa = new Map<string, TicketAgrupado>();

    solicitudesDetalle
      .filter(
        (s) =>
          normalizar(s.estado_preparacion || "") === "DEVOLUCION_PENDIENTE",
      )
      .forEach((s) => {
        const key = String(s.ticket_id);

        if (!mapa.has(key)) {
          mapa.set(key, {
            ticket_id: key,
            cliente: s.cliente || "---",
            tecnico_nombre: s.tecnico_nombre || "---",
            producto:
              s.product_code && s.producto_descripcion
                ? `${s.product_code} - ${s.producto_descripcion}`
                : s.producto_descripcion || s.product_code || "---",
            estado_ticket:
              s.estado_actual || s.ticket_estado || "REPARACION_FINALIZADA",
            usuario_asignado: s.usuario_asignado || "---",
            items: [],
          });
        }

        mapa.get(key)!.items.push({
          ...s,
          estado_preparacion: s.estado_preparacion || "DEVOLUCION_PENDIENTE",
        });
      });

    return Array.from(mapa.values()).sort((a, b) =>
      a.ticket_id.localeCompare(b.ticket_id),
    );
  }, [solicitudesDetalle]);

  const ticketSeleccionado = useMemo<TicketAgrupado | null>(() => {
    if (!selectedTicketId) return null;

    const base = ticketsAgrupados.find((t) => t.ticket_id === selectedTicketId);

    const itemsDetalle = solicitudesDetalle
      .filter((s) => String(s.ticket_id) === String(selectedTicketId))
      .map((s) => ({
        ...s,
        estado_preparacion: s.estado_preparacion || "PENDIENTE",
      }))
      .sort((a, b) => a.id - b.id);

    if (base) {
      return {
        ...base,
        items: itemsDetalle,
      };
    }

    if (itemsDetalle.length === 0) return null;

    const ref = itemsDetalle[0];

    return {
      ticket_id: String(selectedTicketId),
      cliente: ref.cliente || "---",
      tecnico_nombre: ref.tecnico_nombre || "---",
      producto:
        ref.product_code && ref.producto_descripcion
          ? `${ref.product_code} - ${ref.producto_descripcion}`
          : ref.producto_descripcion || ref.product_code || "---",
      estado_ticket:
        ref.estado_actual || ref.ticket_estado || "PENDIENTE_REPUESTOS",
      usuario_asignado: ref.usuario_asignado || "---",
      items: itemsDetalle,
    };
  }, [ticketsAgrupados, solicitudesDetalle, selectedTicketId]);

  const esTicketDevolucion = useMemo(() => {
    if (!ticketSeleccionado) return false;

    return ticketSeleccionado.items.some(
      (item) => normalizar(item.estado_preparacion) === "DEVOLUCION_PENDIENTE",
    );
  }, [ticketSeleccionado]);

  const itemsPendientesActuales = useMemo(() => {
    if (!selectedTicketId) return [];

    return solicitudes.filter(
      (item) => String(item.ticket_id) === String(selectedTicketId),
    );
  }, [solicitudes, selectedTicketId]);

  const todosPreparados = useMemo(() => {
    if (!selectedTicketId) return false;

    const pendientesActuales = solicitudes.filter(
      (item) => String(item.ticket_id) === String(selectedTicketId),
    );

    if (pendientesActuales.length === 0) return false;

    return pendientesActuales.every(
      (item) => normalizar(item.estado_preparacion) === "PREPARADO",
    );
  }, [solicitudes, selectedTicketId]);

  async function pasarAProcura(item: Solicitud) {
    try {
      const res = await fetch(
        `http://localhost:3001/api/repuestos/solicitudes/${item.id}/preparacion`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            estado_preparacion: "EN_PROCURA",
          }),
        },
      );

      const data = await res.json();

      if (!res.ok || !data.ok) {
        alert(data?.error || "NO SE PUDO MARCAR EN PROCURA");
        return;
      }

      await cargarSolicitudes();
    } catch (error) {
      console.error(error);
      alert("ERROR CAMBIANDO A EN PROCURA");
    }
  }

  async function recibirRepuesto(item: Solicitud) {
    const codigo = prompt("CÓDIGO DEL REPUESTO:");
    if (!codigo) return;

    const descripcion = prompt("DESCRIPCIÓN:");
    if (!descripcion) return;

    const cantidad = prompt("CANTIDAD RECIBIDA:");
    if (!cantidad || isNaN(Number(cantidad))) {
      alert("CANTIDAD INVÁLIDA");
      return;
    }

    try {
      const res = await fetch("http://localhost:3001/api/repuestos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          codigo: codigo.trim().toUpperCase(),
          descripcion: descripcion.trim().toUpperCase(),
          ubicacion: "",
          cantidad: Number(cantidad),
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        alert(data?.error || "NO SE PUDO CREAR EL REPUESTO");
        return;
      }

      const nuevoId = data.data.id;

      const resUpdate = await fetch(
        `http://localhost:3001/api/repuestos/solicitudes/${item.id}/preparacion`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            estado_preparacion: "PENDIENTE",
            repuesto_id: nuevoId,
            codigo: codigo.trim().toUpperCase(),
            descripcion: descripcion.trim().toUpperCase(),
          }),
        },
      );

      const dataUpdate = await resUpdate.json();

      if (!resUpdate.ok || !dataUpdate.ok) {
        alert(dataUpdate?.error || "ERROR ACTUALIZANDO SOLICITUD");
        return;
      }

      alert("REPUESTO RECIBIDO E INGRESADO A INVENTARIO");
      await cargarSolicitudes();
    } catch (error) {
      console.error(error);
      alert("ERROR RECIBIENDO REPUESTO");
    }
  }

  async function togglePreparado(item: Solicitud) {
    if (normalizar(item.estado_preparacion) === "ENTREGADO") {
      return;
    }

    const nuevoEstado =
      normalizar(item.estado_preparacion) === "PREPARADO"
        ? "PENDIENTE"
        : "PREPARADO";

    try {
      const res = await fetch(`${SOLICITUDES_API}/${item.id}/preparacion`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estado_preparacion: nuevoEstado,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        alert(data?.error || "No se pudo actualizar el repuesto");
        return;
      }

      setSolicitudes((prev) =>
        prev.map((s) =>
          s.id === item.id ? { ...s, estado_preparacion: nuevoEstado } : s,
        ),
      );

      setSolicitudesDetalle((prev) =>
        prev.map((s) =>
          s.id === item.id ? { ...s, estado_preparacion: nuevoEstado } : s,
        ),
      );
    } catch (error) {
      console.error("Error actualizando preparación:", error);
      alert("Error actualizando preparación");
    }
  }

  async function entregarCompleto() {
    if (!ticketSeleccionado) return;

    const itemsValidar = ticketSeleccionado.items.filter((item) => {
      const estadoPrep = normalizar(item.estado_preparacion);
      return estadoPrep === "PENDIENTE" || estadoPrep === "PREPARADO";
    });

    const noListos = itemsValidar.filter((item) => {
      const estadoPrep = normalizar(item.estado_preparacion);
      return estadoPrep !== "PREPARADO" && estadoPrep !== "ENTREGADO";
    });

    if (noListos.length > 0) {
      alert(
        "Todos los repuestos pendientes deben estar PREPARADOS antes de entregar",
      );
      return;
    }

    try {
      const res = await fetch(
        `${SOLICITUDES_API}/ticket/${ticketSeleccionado.ticket_id}/entregar`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            usuario: "REPUESTOS",
          }),
        },
      );

      const data = await res.json();

      if (!res.ok || !data.ok) {
        alert(data?.error || "No se pudo entregar");
        return;
      }

      alert("Entrega completa realizada");
      await cargarSolicitudes();
      setSelectedTicketId(null);
    } catch (error) {
      console.error("Error entregando:", error);
      alert("Error entregando repuestos");
    }
  }

  async function confirmarDevolucion() {
    if (!ticketSeleccionado) return;

    const devolucionesPendientes = ticketSeleccionado.items.filter(
      (item) => normalizar(item.estado_preparacion) === "DEVOLUCION_PENDIENTE",
    );

    if (devolucionesPendientes.length === 0) {
      alert("NO HAY REPUESTOS PENDIENTES DE DEVOLUCIÓN");
      return;
    }

    try {
      for (const item of devolucionesPendientes) {
        const res = await fetch(`${SOLICITUDES_API}/${item.id}/estado-final`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            estado_preparacion: "DEVUELTO",
          }),
        });

        const data = await res.json();

        if (!res.ok || !data.ok) {
          alert(data?.error || "NO SE PUDO CONFIRMAR LA DEVOLUCIÓN");
          return;
        }
      }

      alert("DEVOLUCIÓN CONFIRMADA");
      await cargarSolicitudes();
      setSelectedTicketId(null);
    } catch (error) {
      console.error("Error confirmando devolución:", error);
      alert("ERROR CONFIRMANDO DEVOLUCIÓN");
    }
  }

  return (
    <div className="flex-1 flex overflow-hidden bg-white">
      <div className="w-[34%] min-w-[34%] flex flex-col border-r border-slate-200 bg-white overflow-hidden">
        <div className="h-[60px] bg-black flex items-center px-4 shrink-0">
          <div className="text-[10px] font-black text-white uppercase tracking-widest">
            Solicitudes repuestos
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          {loading ? (
            <div className="text-[10px] text-slate-400 font-black uppercase text-center mt-4">
              Cargando...
            </div>
          ) : ticketsAgrupados.length === 0 &&
            ticketsDevolucion.length === 0 ? (
            <div className="text-[10px] text-slate-400 font-black uppercase text-center mt-4">
              Sin solicitudes
            </div>
          ) : (
            <div className="space-y-4">
              {ticketsAgrupados.length > 0 && (
                <div className="space-y-2">
                  <div className="px-1 text-[9px] font-black uppercase tracking-widest text-slate-400">
                    PREPARACIÓN / ENTREGA
                  </div>

                  {ticketsAgrupados.map((t) => {
                    const pendientes = t.items.filter(
                      (i) => normalizar(i.estado_preparacion) !== "ENTREGADO",
                    );

                    const preparados = pendientes.filter(
                      (i) => normalizar(i.estado_preparacion) === "PREPARADO",
                    ).length;

                    return (
                      <button
                        key={`prep-${t.ticket_id}`}
                        onClick={() => setSelectedTicketId(t.ticket_id)}
                        className={`w-full text-left border rounded-xl p-3 ${
                          selectedTicketId === t.ticket_id
                            ? "border-[#008CA8] bg-cyan-50/40"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-[11px] font-black uppercase text-[#008CA8]">
                            {t.ticket_id}
                          </div>
                          <div className="text-[9px] font-black uppercase text-slate-400">
                            {preparados}/{pendientes.length}
                          </div>
                        </div>

                        <div className="mt-1 text-[10px] font-black uppercase text-slate-700 truncate">
                          {t.producto}
                        </div>

                        <div className="mt-1 text-[10px] uppercase text-slate-400 truncate">
                          {t.cliente}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {ticketsDevolucion.length > 0 && (
                <div className="space-y-2">
                  <div className="px-1 text-[9px] font-black uppercase tracking-widest text-amber-600">
                    DEVOLUCIONES PENDIENTES
                  </div>

                  {ticketsDevolucion.map((t) => (
                    <button
                      key={`dev-${t.ticket_id}`}
                      onClick={() => setSelectedTicketId(t.ticket_id)}
                      className={`w-full text-left border rounded-xl p-3 ${
                        selectedTicketId === t.ticket_id
                          ? "border-amber-500 bg-amber-50"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[11px] font-black uppercase text-amber-600">
                          {t.ticket_id}
                        </div>
                        <div className="text-[9px] font-black uppercase text-slate-400">
                          {t.items.length} PEND.
                        </div>
                      </div>

                      <div className="mt-1 text-[10px] font-black uppercase text-slate-700 truncate">
                        {t.producto}
                      </div>

                      <div className="mt-1 text-[10px] uppercase text-slate-400 truncate">
                        {t.cliente}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-slate-50 overflow-hidden">
        <div className="h-[60px] bg-black text-white px-6 flex items-center justify-between shrink-0 border-b border-slate-200">
          <div className="text-[12px] font-black uppercase italic tracking-[0.14em]">
            {ticketSeleccionado
              ? `Detalle: ${ticketSeleccionado.ticket_id}`
              : "Detalle solicitud"}
          </div>

          <button
            onClick={
              esTicketDevolucion ? confirmarDevolucion : entregarCompleto
            }
            disabled={
              !ticketSeleccionado || (!esTicketDevolucion && !todosPreparados)
            }
            className={`h-10 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest inline-flex items-center gap-2 ${
              !ticketSeleccionado || (!esTicketDevolucion && !todosPreparados)
                ? "bg-slate-300 text-slate-500 cursor-not-allowed"
                : esTicketDevolucion
                  ? "bg-amber-500 text-white hover:bg-amber-600"
                  : "bg-[#008CA8] text-white hover:bg-[#007894]"
            }`}
          >
            <PackageCheck size={14} />
            {esTicketDevolucion
              ? "Confirmar devolución"
              : "Entregar al técnico"}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {!ticketSeleccionado ? (
            <div className="text-[11px] font-black uppercase text-slate-400">
              Selecciona un ticket
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="grid grid-cols-2 gap-4">
                  <Info label="Caso" value={ticketSeleccionado.ticket_id} />
                  <Info
                    label="Estado ticket"
                    value={ticketSeleccionado.estado_ticket}
                  />
                  <Info label="Cliente" value={ticketSeleccionado.cliente} />
                  <Info
                    label="Asignado"
                    value={ticketSeleccionado.usuario_asignado}
                  />
                  <div className="col-span-2">
                    <Info
                      label="Producto"
                      value={ticketSeleccionado.producto}
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="h-11 bg-black flex items-center px-4">
                  <div className="grid grid-cols-[100px_minmax(0,1fr)_70px_100px_110px] gap-3 w-full text-[10px] font-black text-white uppercase tracking-widest">
                    <div>Código</div>
                    <div>Descripción</div>
                    <div>Cant.</div>
                    <div>Origen</div>
                    <div className="text-center">Estado</div>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {ticketSeleccionado.items.map((item) => {
                    const estadoPrep = normalizar(item.estado_preparacion);
                    const esEntregado = estadoPrep === "ENTREGADO";
                    const esPreparado = estadoPrep === "PREPARADO";
                    const esEnProcura = estadoPrep === "EN_PROCURA";
                    const esDevolucionPendiente =
                      estadoPrep === "DEVOLUCION_PENDIENTE";
                    const esDevuelto = estadoPrep === "DEVUELTO";
                    const esUsado = estadoPrep === "USADO";
                    return (
                      <div
                        key={item.id}
                        className="grid grid-cols-[100px_minmax(0,1fr)_70px_100px_110px] gap-3 px-4 py-3 items-center"
                      >
                        <div className="text-[11px] font-black uppercase text-[#008CA8] truncate">
                          {item.codigo || "---"}
                        </div>

                        <div className="text-[11px] font-black uppercase text-slate-700 truncate">
                          {item.descripcion || item.descripcion_manual || "---"}
                        </div>

                        <div className="text-[11px] font-black uppercase text-slate-500">
                          {item.cantidad}
                        </div>

                        <div className="text-[10px] font-black uppercase text-slate-400">
                          {item.origen || "---"}
                        </div>

                        <div className="flex justify-center">
                          {!item.repuesto_id &&
                          normalizar(item.origen) === "COMPRA" ? (
                            esEnProcura ? (
                              <button
                                onClick={() => recibirRepuesto(item)}
                                className="px-2 py-1 rounded-md bg-[#008CA8] text-white text-[10px] font-black uppercase"
                              >
                                Recibir
                              </button>
                            ) : (
                              <button
                                onClick={() => pasarAProcura(item)}
                                className="px-2 py-1 rounded-md bg-amber-500 text-white text-[10px] font-black uppercase"
                              >
                                En procura
                              </button>
                            )
                          ) : esDevolucionPendiente ? (
                            <div className="px-2 py-1 rounded-md bg-amber-500 text-white text-[10px] font-black uppercase">
                              Devolución
                            </div>
                          ) : esDevuelto ? (
                            <div className="px-2 py-1 rounded-md bg-slate-700 text-white text-[10px] font-black uppercase">
                              Devuelto
                            </div>
                          ) : esUsado ? (
                            <div className="px-2 py-1 rounded-md bg-cyan-600 text-white text-[10px] font-black uppercase">
                              Usado
                            </div>
                          ) : esEntregado ? (
                            <div className="px-2 py-1 rounded-md bg-emerald-600 text-white text-[10px] font-black uppercase">
                              Entregado
                            </div>
                          ) : (
                            <button
                              onClick={() => togglePreparado(item)}
                              className={`w-7 h-7 rounded-md border flex items-center justify-center ${
                                esPreparado
                                  ? "bg-emerald-600 border-emerald-600 text-white"
                                  : "bg-white border-slate-300 text-slate-400"
                              }`}
                            >
                              <Check size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="text-[10px] font-black uppercase text-slate-400">
                La entrega total solo se habilita cuando todos los repuestos
                pendientes del ciclo actual estén preparados.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-[8px] font-black uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <div className="h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center text-[11px] font-black uppercase text-slate-700">
        {value || "---"}
      </div>
    </div>
  );
}
