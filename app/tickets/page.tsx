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
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("Ticket no encontrado");
        }
        return res.json();
      })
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
    <div className="p-6 bg-slate-50 h-full">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6">
        <h1 className="text-xl font-black uppercase mb-6">
          Gestión de Ticket {ticket.id}
        </h1>

        <div className="grid grid-cols-2 gap-6">
          <div>
            <label className="text-xs font-black uppercase text-slate-400">
              Cliente
            </label>
            <div className="p-3 border rounded-xl">{ticket.cliente}</div>
          </div>

          <div>
            <label className="text-xs font-black uppercase text-slate-400">
              Teléfono
            </label>
            <div className="p-3 border rounded-xl">{ticket.telefono}</div>
          </div>

          <div>
            <label className="text-xs font-black uppercase text-slate-400">
              Marca
            </label>
            <div className="p-3 border rounded-xl">{ticket.brand}</div>
          </div>

          <div>
            <label className="text-xs font-black uppercase text-slate-400">
              Código
            </label>
            <div className="p-3 border rounded-xl">{ticket.product_code}</div>
          </div>

          <div className="col-span-2">
            <label className="text-xs font-black uppercase text-slate-400">
              Falla Reportada
            </label>
            <div className="p-3 border rounded-xl">{ticket.falla}</div>
          </div>
        </div>
      </div>
    </div>
  );
}