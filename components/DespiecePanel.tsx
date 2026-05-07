"use client";

import React, { useEffect, useMemo, useState } from "react";

type SolicitudDespiece = {
  id: number;
  codigo_equipo: string;
  estado: string;
  fecha: string;
  creado_por?: string | null;
  created_at?: string;
  updated_at?: string;
};

type ExtraccionDespiece = {
  id: number;
  solicitud_despiece_id: number;
  codigo_repuesto: string;
  descripcion_repuesto: string;
  cantidad: number;
  fecha: string;
  created_at?: string;
};

const API_BASE = "http://localhost:3001/api/despiece";

const TRANSICIONES: Record<string, string[]> = {
  ACTIVO: ["RECUPERADO", "DESCARTADO"],
  RECUPERADO: [],
  DESCARTADO: [],
};

function normalizar(valor: string | null | undefined) {
  return (valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
}

function fechaCorta(valor?: string | null) {
  if (!valor) return "---";
  try {
    return new Date(valor).toLocaleDateString("es-CR");
  } catch {
    return valor;
  }
}

export default function DespiecePanel() {
  const [solicitudes, setSolicitudes] = useState<SolicitudDespiece[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detalle, setDetalle] = useState<SolicitudDespiece | null>(null);
  const [extracciones, setExtracciones] = useState<ExtraccionDespiece[]>([]);
  const [codigoEquipo, setCodigoEquipo] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingDetalle, setLoadingDetalle] = useState(false);

  async function cargarSolicitudes() {
    try {
      setLoading(true);

      const res = await fetch(API_BASE);
      const data = await res.json();

      if (!res.ok || !data.ok) {
        alert(data?.error || "NO SE PUDIERON CARGAR LAS SOLICITUDES");
        return;
      }

      const lista = Array.isArray(data.data) ? data.data : [];
      setSolicitudes(lista);

      setSelectedId((prevSelectedId) => {
        if (!prevSelectedId && lista.length > 0) {
          return lista[0].id;
        }

        if (
          prevSelectedId &&
          !lista.some((s: SolicitudDespiece) => s.id === prevSelectedId)
        ) {
          setDetalle(null);
          setExtracciones([]);
          return lista.length > 0 ? lista[0].id : null;
        }

        return prevSelectedId;
      });
    } catch (error) {
      console.error(error);
      alert("ERROR CARGANDO SOLICITUDES DE DESPIECE");
    } finally {
      setLoading(false);
    }
  }

  async function cargarDetalle(id: number) {
    try {
      setLoadingDetalle(true);

      const res = await fetch(`${API_BASE}/${id}`);
      const data = await res.json();

      if (!res.ok || !data.ok) {
        alert(data?.error || "NO SE PUDO CARGAR EL DETALLE");
        return;
      }

      setDetalle(data.solicitud || null);
      setExtracciones(
        Array.isArray(data.extracciones) ? data.extracciones : [],
      );
    } catch (error) {
      console.error(error);
      alert("ERROR CARGANDO DETALLE DE DESPIECE");
    } finally {
      setLoadingDetalle(false);
    }
  }

  useEffect(() => {
    cargarSolicitudes();
  }, [selectedId]);

  useEffect(() => {
    const intervalo = setInterval(() => {
      cargarSolicitudes();
    }, 5000);

    return () => clearInterval(intervalo);
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    cargarDetalle(selectedId);
  }, [selectedId]);

  const solicitudesActivasMismoCodigo = useMemo(() => {
    if (!detalle?.codigo_equipo) return [];

    return solicitudes.filter(
      (s) =>
        s.id !== detalle.id &&
        normalizar(s.codigo_equipo) === normalizar(detalle.codigo_equipo) &&
        normalizar(s.estado) !== "CERRADO",
    );
  }, [detalle, solicitudes]);

  const accionesDisponibles = useMemo(() => {
    if (!detalle?.estado) return [];
    return TRANSICIONES[normalizar(detalle.estado)] || [];
  }, [detalle]);

  async function crearSolicitud() {
    const codigo = codigoEquipo.trim().toUpperCase();

    if (!codigo) {
      alert("DEBES INGRESAR EL CÓDIGO DEL EQUIPO");
      return;
    }

    try {
      const res = await fetch(API_BASE, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          codigo_equipo: codigo,
          creado_por: "REPUESTOS",
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        alert(data?.error || "NO SE PUDO CREAR LA SOLICITUD");
        return;
      }

      if (data.alerta) {
        const existentes = Array.isArray(data.alerta.existentes)
          ? data.alerta.existentes
          : [];

        const resumen = existentes
          .map(
            (item: any) =>
              `#${item.id} | ${item.estado} | ${fechaCorta(item.fecha)}`,
          )
          .join("\n");

        alert(
          `${data.alerta.mensaje}\n\n${resumen || "REVISA LAS SOLICITUDES EXISTENTES"}`,
        );
      }

      setCodigoEquipo("");
      await cargarSolicitudes();

      if (data?.solicitud?.id) {
        setSelectedId(data.solicitud.id);
      }
    } catch (error) {
      console.error(error);
      alert("ERROR CREANDO SOLICITUD DE DESPIECE");
    }
  }

  async function cambiarEstado(nuevoEstado: string) {
    if (!detalle?.id) return;

    try {
      const res = await fetch(`${API_BASE}/${detalle.id}/estado`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          estado: nuevoEstado,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        alert(data?.error || "NO SE PUDO CAMBIAR EL ESTADO");
        return;
      }

      await cargarSolicitudes();
      await cargarDetalle(detalle.id);
    } catch (error) {
      console.error(error);
      alert("ERROR CAMBIANDO ESTADO");
    }
  }

  async function extraerRepuesto() {
    if (!detalle?.id) return;

    const codigo = prompt("CÓDIGO DEL REPUESTO:");
    if (!codigo) return;

    const descripcion = prompt("DESCRIPCIÓN DEL REPUESTO:");
    if (!descripcion) return;

    const cantidadRaw = prompt("CANTIDAD EXTRAÍDA:");
    if (!cantidadRaw || isNaN(Number(cantidadRaw)) || Number(cantidadRaw) < 1) {
      alert("CANTIDAD INVÁLIDA");
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/${detalle.id}/extraer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          codigo_repuesto: codigo.trim().toUpperCase(),
          descripcion_repuesto: descripcion.trim().toUpperCase(),
          cantidad: Number(cantidadRaw),
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        alert(data?.error || "NO SE PUDO EXTRAER EL REPUESTO");
        return;
      }

      alert("REPUESTO EXTRAÍDO E INGRESADO A INVENTARIO");
      await cargarDetalle(detalle.id);
    } catch (error) {
      console.error(error);
      alert("ERROR EXTRAYENDO REPUESTO");
    }
  }

  return (
    <div className="flex-1 flex overflow-hidden bg-white">
      <div className="w-[34%] min-w-[34%] flex flex-col border-r border-slate-200 bg-white overflow-hidden">
        <div className="h-[60px] bg-black flex items-center px-4 shrink-0">
          <div className="text-[10px] font-black text-white uppercase tracking-widest">
            Solicitudes despiece
          </div>
        </div>

        <div className="p-3 border-b border-slate-200 space-y-3">
          <div className="text-[9px] font-black uppercase tracking-widest text-slate-400">
            Nueva solicitud
          </div>

          <input
            value={codigoEquipo}
            onChange={(e) => setCodigoEquipo(e.target.value)}
            type="text"
            placeholder="CÓDIGO DEL EQUIPO..."
            className="w-full h-11 rounded-xl border border-slate-200 px-3 text-[11px] font-black uppercase text-slate-800 outline-none"
          />

          <button
            onClick={crearSolicitud}
            className="w-full h-11 rounded-xl bg-[#008CA8] text-white text-[10px] font-black uppercase tracking-widest"
          >
            Crear solicitud
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          {loading ? (
            <div className="text-[10px] text-slate-400 font-black uppercase text-center mt-4">
              Cargando...
            </div>
          ) : solicitudes.length === 0 ? (
            <div className="text-[10px] text-slate-400 font-black uppercase text-center mt-4">
              Sin solicitudes
            </div>
          ) : (
            solicitudes.map((item) => (
              <button
                key={item.id}
                onClick={() => setSelectedId(item.id)}
                className={`w-full text-left border rounded-xl p-3 ${
                  selectedId === item.id
                    ? "border-[#008CA8] bg-cyan-50/40"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-black uppercase text-[#008CA8]">
                    #{item.id}
                  </div>
                  <div className="text-[9px] font-black uppercase text-slate-400">
                    {fechaCorta(item.fecha)}
                  </div>
                </div>

                <div className="mt-1 text-[10px] font-black uppercase text-slate-700 truncate">
                  {item.codigo_equipo}
                </div>

                <div className="mt-1 text-[10px] uppercase text-slate-400 truncate">
                  {item.estado}
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-slate-50 overflow-hidden">
        <div className="h-[60px] bg-black text-white px-6 flex items-center justify-between shrink-0 border-b border-slate-200">
          <div className="text-[12px] font-black uppercase italic tracking-[0.14em]">
            {detalle ? `Detalle despiece: #${detalle.id}` : "Detalle despiece"}
          </div>

          <button
            onClick={extraerRepuesto}
            disabled={!detalle}
            className={`h-10 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest ${
              !detalle
                ? "bg-slate-300 text-slate-500 cursor-not-allowed"
                : "bg-[#008CA8] text-white hover:bg-[#007894]"
            }`}
          >
            Extraer repuesto
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {!detalle ? (
            <div className="text-[11px] font-black uppercase text-slate-400">
              Selecciona una solicitud
            </div>
          ) : loadingDetalle ? (
            <div className="text-[11px] font-black uppercase text-slate-400">
              Cargando detalle...
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="grid grid-cols-2 gap-4">
                  <Info label="Solicitud" value={`#${detalle.id}`} />
                  <Info label="Fecha" value={fechaCorta(detalle.fecha)} />
                  <Info label="Código equipo" value={detalle.codigo_equipo} />
                  <Info label="Estado" value={detalle.estado} />
                </div>
              </div>

              {solicitudesActivasMismoCodigo.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
                  <div className="text-[10px] font-black uppercase tracking-widest text-amber-700 mb-3">
                    Unidades activas del mismo código
                  </div>

                  <div className="space-y-2">
                    {solicitudesActivasMismoCodigo.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => setSelectedId(item.id)}
                        className="w-full text-left border border-amber-200 bg-white rounded-xl px-3 py-2 hover:bg-amber-100/40"
                      >
                        <div className="text-[10px] font-black uppercase text-amber-700">
                          #{item.id} | {item.estado}
                        </div>
                        <div className="text-[10px] uppercase text-slate-500">
                          {fechaCorta(item.fecha)}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-[10px] font-black uppercase tracking-widest text-[#008CA8] mb-4">
                  Resultado final
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {accionesDisponibles.length === 0 ? (
                    <div className="col-span-full text-[10px] font-black uppercase text-slate-400">
                      Solicitud finalizada
                    </div>
                  ) : (
                    accionesDisponibles.map((estado) => (
                      <button
                        key={estado}
                        onClick={() => cambiarEstado(estado)}
                        className={`h-11 rounded-xl border text-[10px] font-black uppercase px-2 ${
                          estado === "RECUPERADO"
                            ? "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700"
                            : "bg-red-600 text-white border-red-600 hover:bg-red-700"
                        }`}
                      >
                        {estado === "RECUPERADO" ? "RECUPERAR" : "DESCARTAR"}
                      </button>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="h-11 bg-black flex items-center px-4">
                  <div className="grid grid-cols-[120px_minmax(0,1fr)_80px_120px] gap-3 w-full text-[10px] font-black text-white uppercase tracking-widest">
                    <div>Código</div>
                    <div>Descripción</div>
                    <div>Cant.</div>
                    <div>Fecha</div>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {extracciones.length === 0 ? (
                    <div className="px-4 py-4 text-[10px] font-black uppercase text-slate-400">
                      Sin repuestos extraídos
                    </div>
                  ) : (
                    extracciones.map((item) => (
                      <div
                        key={item.id}
                        className="grid grid-cols-[120px_minmax(0,1fr)_80px_120px] gap-3 px-4 py-3 items-center"
                      >
                        <div className="text-[11px] font-black uppercase text-[#008CA8] truncate">
                          {item.codigo_repuesto}
                        </div>

                        <div className="text-[11px] font-black uppercase text-slate-700 truncate">
                          {item.descripcion_repuesto}
                        </div>

                        <div className="text-[11px] font-black uppercase text-slate-500">
                          {item.cantidad}
                        </div>

                        <div className="text-[10px] font-black uppercase text-slate-400">
                          {fechaCorta(item.fecha)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="text-[10px] font-black uppercase text-slate-400">
                Cada extracción ingresa o ajusta inventario y queda registrada
                para este equipo.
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
