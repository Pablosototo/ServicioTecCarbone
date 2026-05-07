"use client";

import React, { useMemo } from "react";

type TicketLike = {
  id?: string;
  created_at?: string;
  estado?: string;
  estado_actual?: string;
  tipo_servicio?: string;
  brand?: string;
};

function normalizar(valor: string | null | undefined) {
  return (valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
}

function getMonthLabel(date: Date) {
  return date.toLocaleDateString("es-CR", { month: "short" }).toUpperCase();
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("es-CR").format(value || 0);
}

export default function DashboardKPIPanel({
  tickets,
}: {
  tickets: TicketLike[];
}) {
  const resumen = useMemo(() => {
    const abiertos = tickets.filter((t) => {
      const estado = normalizar(t.estado_actual || t.estado || "");
      return !["CERRADO", "ENTREGADO", "CERRADO_ELIMINADO"].includes(estado);
    }).length;

    const cerrados = tickets.filter((t) => {
      const estado = normalizar(t.estado_actual || t.estado || "");
      return ["CERRADO", "ENTREGADO"].includes(estado);
    }).length;

    const irreparables = tickets.filter((t) => {
      const estado = normalizar(t.estado_actual || t.estado || "");
      return estado.includes("IRREPARABLE");
    }).length;

    const pendientes = tickets.filter((t) => {
      const estado = normalizar(t.estado_actual || t.estado || "");
      return estado.startsWith("PENDIENTE");
    }).length;

    return { abiertos, cerrados, irreparables, pendientes };
  }, [tickets]);

  const estadosResumen = useMemo(() => {
    const mapa = new Map<string, number>();

    tickets.forEach((t) => {
      const estado =
        normalizar(t.estado_actual || t.estado || "") || "SIN_ESTADO";
      mapa.set(estado, (mapa.get(estado) || 0) + 1);
    });

    return Array.from(mapa.entries())
      .map(([estado, total]) => ({ estado, total }))
      .sort((a, b) => b.total - a.total);
  }, [tickets]);

  const serie12Meses = useMemo(() => {
    const ahora = new Date();
    const salida: { label: string; garantia: number; reparacion: number }[] =
      [];

    for (let i = 11; i >= 0; i--) {
      const base = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1);
      const month = base.getMonth();
      const year = base.getFullYear();

      let garantia = 0;
      let reparacion = 0;

      tickets.forEach((t) => {
        if (!t.created_at) return;

        const fecha = new Date(t.created_at);
        if (Number.isNaN(fecha.getTime())) return;

        if (fecha.getMonth() !== month || fecha.getFullYear() !== year) return;

        const tipo = normalizar(t.tipo_servicio || "");
        if (tipo === "GARANTIA") garantia += 1;
        if (tipo === "REPARACION") reparacion += 1;
      });

      salida.push({
        label: getMonthLabel(base),
        garantia,
        reparacion,
      });
    }

    return salida;
  }, [tickets]);

  const maxValorGrafica = useMemo(() => {
    let max = 1;
    serie12Meses.forEach((item) => {
      const total = item.garantia + item.reparacion;
      if (total > max) max = total;
    });
    return max;
  }, [serie12Meses]);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <KPICard title="Abiertos" value={resumen.abiertos} />
          <KPICard title="Cerrados" value={resumen.cerrados} />
          <KPICard title="Pendientes" value={resumen.pendientes} />
          <KPICard title="Irreparables" value={resumen.irreparables} />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_0.8fr] gap-6">
          <section className="bg-white border border-slate-200 rounded-2xl shadow-sm">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-[12px] font-black uppercase tracking-[0.2em] text-slate-700">
                Tickets últimos 12 meses
              </h2>
            </div>

            <div className="p-5">
              <div className="flex items-center justify-center gap-6 text-[10px] font-black uppercase tracking-widest mb-5">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-sm bg-slate-400 inline-block" />
                  <span className="text-slate-600">REP</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-sm bg-cyan-500 inline-block" />
                  <span className="text-slate-600">GAR</span>
                </div>
              </div>

              <div className="relative h-[320px] border border-slate-200 rounded-xl bg-slate-50 px-4 pt-6 pb-10">
                <div className="absolute inset-x-4 top-6 bottom-10 flex flex-col justify-between pointer-events-none">
                  {[5, 10, 15, 20, 25].reverse().map((valor) => (
                    <div
                      key={valor}
                      className="relative border-t border-slate-200"
                    >
                      <span className="absolute -top-3 -left-2 text-[10px] font-black text-slate-400 bg-slate-50 px-1">
                        {valor}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="relative z-10 h-full flex items-end justify-between gap-2">
                  {serie12Meses.map((item) => {
                    const total = item.garantia + item.reparacion;
                    const totalHeight = Math.max(
                      total > 0 ? 12 : 0,
                      (total / maxValorGrafica) * 240,
                    );
                    const garantiaHeight =
                      total > 0 ? (item.garantia / total) * totalHeight : 0;
                    const reparacionHeight =
                      total > 0 ? (item.reparacion / total) * totalHeight : 0;

                    return (
                      <div
                        key={item.label}
                        className="flex-1 min-w-0 h-full flex flex-col justify-end items-center"
                      >
                        <div className="w-full flex justify-center items-end h-[240px]">
                          <div className="w-10 max-w-full flex flex-col justify-end rounded-t-sm overflow-hidden">
                            {item.reparacion > 0 && (
                              <div
                                className="bg-slate-400 flex items-center justify-center text-white text-[9px] font-black"
                                style={{ height: `${reparacionHeight}px` }}
                                title={`REP: ${item.reparacion}`}
                              >
                                {reparacionHeight > 16 ? item.reparacion : ""}
                              </div>
                            )}

                            {item.garantia > 0 && (
                              <div
                                className="bg-cyan-500 flex items-center justify-center text-white text-[9px] font-black"
                                style={{ height: `${garantiaHeight}px` }}
                                title={`GAR: ${item.garantia}`}
                              >
                                {garantiaHeight > 16 ? item.garantia : ""}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 text-[11px] font-black text-slate-600 whitespace-nowrap">
                          {item.label}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-2xl shadow-sm">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-[12px] font-black uppercase tracking-[0.2em] text-slate-700">
                Estados actuales
              </h2>
            </div>

            <div className="p-4 space-y-2">
              {estadosResumen.length === 0 ? (
                <div className="text-[11px] font-black uppercase text-slate-400">
                  Sin datos
                </div>
              ) : (
                estadosResumen.map((item) => (
                  <div
                    key={item.estado}
                    className="flex items-center justify-between gap-3 px-3 py-3 rounded-xl bg-slate-50 border border-slate-100"
                  >
                    <div className="text-[10px] font-black uppercase tracking-wide text-slate-600">
                      {item.estado}
                    </div>
                    <div className="text-[18px] font-black text-slate-900">
                      {formatNumber(item.total)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function KPICard({ title, value }: { title: string; value: number }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
      <div className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
        {title}
      </div>
      <div className="mt-3 text-4xl leading-none font-black text-slate-900">
        {formatNumber(value)}
      </div>
    </div>
  );
}
