"use client";

import TicketForm from "@/components/TicketForm";

export default function PaginaOperativo() {
  return (
    <main className="min-h-screen bg-slate-950 p-0 md:p-0 flex flex-col items-center">
      <div className="w-full max-w-4xl">

        
        {/* Contenedor del formulario */}
        <div className="bg-slate-900 rounded-lg md:rounded-xl shadow-2xl border border-slate-800 overflow-hidden">
          <div className="p-4">
            <TicketForm 
              onSubmit={(data) => console.log("Datos recibidos:", data)} 
              onClose={() => {}} 
            />
          </div>
        </div>
      </div>
    </main>
  );
}