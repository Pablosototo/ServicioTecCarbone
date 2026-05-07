"use client";

import { use, useEffect, useState } from "react";

export default function TicketPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [ticket, setTicket] = useState<any>(null);

  useEffect(() => {
    fetch(`http://localhost:3001/ticket/${id}`)
      .then((res) => res.json())
      .then((data) => setTicket(data))
      .catch((err) => console.error(err));
  }, [id]);

  if (!ticket) {
    return (
      <div className="flex h-full items-center justify-center text-slate-400 font-black uppercase">
        Cargando ticket...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-50 p-4">
      
      {/* HEADER */}
      <div className="bg-black text-white px-6 py-3 rounded-t-xl flex justify-between items-center">
        <h1 className="font-black uppercase tracking-widest text-sm">
          Gestión Ticket {ticket.id}
        </h1>
        <span className="text-xs text-cyan-400 font-black uppercase">
          {ticket.estado}
        </span>
      </div>

      {/* CONTENIDO */}
      <div className="bg-white border border-slate-200 rounded-b-xl p-4 flex-1 grid grid-cols-2 gap-4 text-xs font-bold uppercase">

        <div>
          <label className="text-slate-400">Cliente</label>
          <div className="p-2 border rounded-lg">{ticket.cliente}</div>
        </div>

        <div>
          <label className="text-slate-400">Teléfono</label>
          <div className="p-2 border rounded-lg">{ticket.telefono}</div>
        </div>

        <div>
          <label className="text-slate-400">Marca</label>
          <div className="p-2 border rounded-lg">{ticket.brand}</div>
        </div>

        <div>
          <label className="text-slate-400">Código</label>
          <div className="p-2 border rounded-lg">{ticket.product_code}</div>
        </div>

        <div className="col-span-2">
          <label className="text-slate-400">Falla Reportada</label>
          <div className="p-2 border rounded-lg h-20">
            {ticket.falla}
          </div>
        </div>

        {/* ACCIONES */}
        <div className="col-span-2 flex gap-3 mt-2">

          <button className="flex-1 bg-[#008CA8] text-white py-3 rounded-xl font-black text-xs">
            INICIAR DIAGNÓSTICO
          </button>

          <button className="flex-1 bg-slate-800 text-white py-3 rounded-xl font-black text-xs">
            ASIGNAR TÉCNICO
          </button>

          <button className="flex-1 bg-green-600 text-white py-3 rounded-xl font-black text-xs">
            CERRAR CASO
          </button>

        </div>

      </div>

    </div>
  );
}