"use client";
import React from "react";

type GuiaEnvioPrintProps = {
  guia: any;
  preview?: boolean;
};

export default function GuiaEnvioPrint({
  guia,
  preview = false,
}: GuiaEnvioPrintProps) {
  if (!guia) return null;

  return (
    <div
      className={
        preview
          ? "w-full text-black bg-white"
          : "hidden print:block w-full text-black"
      }
    >
      <div className="print-page p-6 flex flex-col items-center">
        <div className="w-[520px]">
          {/* ======================
            TALON SUPERIOR (75%)
        ====================== */}
          <div className="border border-black p-4 mb-4">
            {/* ENCABEZADO */}
            <div className="flex justify-between items-start mb-3">
              <div>
                <div className="text-[16px] font-black tracking-wide text-[#008CA8]">
                  CARBONE CR
                </div>
                <div className="text-[9px] uppercase tracking-widest text-slate-500">
                  Servicio técnico especializado
                </div>
              </div>

              <div className="text-[10px] text-right font-bold">
                {guia.fecha}
              </div>
            </div>

            {/* TITULO */}
            <div className="text-center font-bold text-lg mb-2">
              GUÍA DE ENVÍO
            </div>

            {/* NUMERO GUIA */}
            <div className="text-center text-2xl font-bold mb-3">
              {guia.numero_guia}
            </div>

            {/* NOMBRE / TELEFONO / TICKET */}
            <div className="grid grid-cols-3 gap-2 text-sm mb-2">
              <div>
                <b>Cliente:</b> {guia.cliente_nombre}
              </div>
              <div>
                <b>Tel:</b> {guia.telefono}
              </div>
              <div>
                <b>Ticket:</b> {guia.ticket_id}
              </div>
            </div>

            {/* CODIGO / DESCRIPCION */}
            <div className="text-sm mb-2">
              <b>Código:</b> {guia.product_code || "-"}
            </div>

            <div className="text-sm mb-2">
              <b>Descripción:</b> {guia.producto_descripcion || "-"}
            </div>

            {/* DIRECCION */}
            <div className="text-sm mb-2">
              <b>Dirección:</b> {guia.direccion}
            </div>

            {/* MEDIO + GUIA EXTERNA */}
            <div className="grid grid-cols-2 gap-2 text-sm mb-2">
              <div>
                <b>Medio:</b> {guia.medio_envio}
              </div>
              <div>
                <b>Guía Ext:</b> {guia.numero_guia_externa || "-"}
              </div>
            </div>

            {/* OBSERVACIONES */}
            <div className="text-sm mb-4">
              <b>Observaciones:</b>
              <div className="border border-black min-h-[64px] mt-1 px-2 py-2 whitespace-pre-wrap">
                {guia.observaciones || "-"}
              </div>
            </div>

            {/* FIRMA */}
            <div className="mt-6">
              <div className="border-t border-black w-1/2"></div>
              <div className="text-xs mt-1">Recibido por</div>
            </div>
          </div>
        </div>

        {/* LINEA DE CORTE */}
        <div className="border-t-2 border-dashed border-black my-4"></div>

        {/* ======================
            TALON INFERIOR (25%)
        ====================== */}
        <div className="border border-black p-3">
          <div className="text-center font-bold text-lg mb-2">
            {guia.numero_guia}
          </div>

          <div className="text-sm mb-1">
            <b>Cliente:</b> {guia.cliente_nombre}
          </div>

          <div className="text-sm mb-1">
            <b>Tel:</b> {guia.telefono}
          </div>

          <div className="text-sm mb-1">
            <b>Código:</b> {guia.product_code || "-"}
          </div>

          <div className="text-sm mb-1">
            <b>Descripción:</b> {guia.producto_descripcion || "-"}
          </div>

          <div className="text-sm mb-1">
            <b>Dirección:</b> {guia.direccion}
          </div>

          <div className="text-sm">
            <b>Medio:</b> {guia.medio_envio} | <b>Guía:</b>{" "}
            {guia.numero_guia_externa || "-"}
          </div>
        </div>
      </div>
    </div>
  );
}
