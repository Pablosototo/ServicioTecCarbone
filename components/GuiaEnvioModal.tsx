"use client";

import React, { useEffect, useState } from "react";
import GuiaEnvioPrint from "./GuiaEnvioPrint";

type GuiaEnvioModalProps = {
  open: boolean;
  ticket: any;
  currentUser: any;
  guiaExistente?: any;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
};

export default function GuiaEnvioModal({
  open,
  ticket,
  currentUser,
  guiaExistente,
  onClose,
  onSuccess,
}: GuiaEnvioModalProps) {
  const [direccion, setDireccion] = useState("");
  const [medioEnvio, setMedioEnvio] = useState("RUTA");
  const [numeroGuiaExterna, setNumeroGuiaExterna] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [mostrarPreview, setMostrarPreview] = useState(false);
  const [imprimiendo, setImprimiendo] = useState(false);
  const [guiaLocal, setGuiaLocal] = useState<any>(null);

  useEffect(() => {
    if (!open) return;
    setGuiaLocal(guiaExistente || null);
  }, [open, guiaExistente]);

  useEffect(() => {
    if (!open || !ticket) return;

    const guiaBase = guiaLocal || guiaExistente || null;

    setDireccion(guiaBase?.direccion || ticket?.direccion || "");
    setMedioEnvio(guiaBase?.medio_envio || "RUTA");
    setNumeroGuiaExterna(guiaBase?.numero_guia_externa || "");
    setObservaciones(guiaBase?.observaciones || "");
  }, [open, ticket, guiaExistente, guiaLocal]);

  if (!open || !ticket) return null;

  const guiaActiva = guiaLocal || guiaExistente || null;

  const guiaPreview = {
    id: guiaActiva?.id || null,
    numero_guia: guiaActiva?.numero_guia || "VISTA PREVIA",
    fecha: guiaActiva?.fecha || new Date().toISOString().slice(0, 10),
    ticket_id: ticket.id,
    cliente_nombre: ticket.cliente || "",
    telefono: ticket.telefono || "",
    product_code: ticket.product_code || "",
    producto_descripcion: ticket.producto_descripcion || "",
    direccion: direccion.trim(),
    medio_envio: medioEnvio,
    numero_guia_externa:
      medioEnvio === "ENCOMIENDA" ? numeroGuiaExterna.trim() : null,
    observaciones: observaciones.trim(),
    product_code: ticket.product_code || "",
    producto_descripcion: ticket.producto_descripcion || "",
  };

  async function guardarGuia() {
    if (!direccion.trim()) {
      alert("DEBES INGRESAR LA DIRECCIÓN");
      return;
    }

    if (medioEnvio === "ENCOMIENDA" && !numeroGuiaExterna.trim()) {
      alert("DEBES INGRESAR EL NÚMERO DE GUÍA EXTERNA");
      return;
    }

    try {
      setGuardando(true);

      const esEdicion = Boolean(guiaActiva?.id);

      const payload = esEdicion
        ? {
            direccion: direccion.trim(),
            medio_envio: medioEnvio,
            numero_guia_externa:
              medioEnvio === "ENCOMIENDA" ? numeroGuiaExterna.trim() : null,
            observaciones: observaciones.trim(),
          }
        : {
            ticket_id: ticket.id,
            fecha: new Date().toISOString().slice(0, 10),
            cliente_nombre: ticket.cliente || "",
            product_code: ticket.product_code || "",
            producto_descripcion: ticket.producto_descripcion || "",
            telefono: ticket.telefono || "",
            direccion: direccion.trim(),
            medio_envio: medioEnvio,
            numero_guia_externa:
              medioEnvio === "ENCOMIENDA" ? numeroGuiaExterna.trim() : null,
            creada_por: (currentUser?.name || "ASISTENTE").trim().toUpperCase(),
            ruta_pdf: null,
            observaciones: observaciones.trim(),
          };

      const res = await fetch(
        esEdicion
          ? `http://localhost:3001/guias-envio/${guiaActiva.id}`
          : "http://localhost:3001/guias-envio",
        {
          method: esEdicion ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
      );

      const data = await res.json();

      if (!res.ok) {
        alert(
          data?.error ||
            (esEdicion
              ? "NO SE PUDO ACTUALIZAR LA GUÍA"
              : "NO SE PUDO CREAR LA GUÍA"),
        );
        return;
      }

      if (data?.data) {
        setGuiaLocal(data.data);
        setDireccion(data.data.direccion || direccion.trim());
        setMedioEnvio(data.data.medio_envio || medioEnvio);
        setNumeroGuiaExterna(data.data.numero_guia_externa || "");
        setObservaciones(data.data.observaciones || observaciones.trim());
      }

      await onSuccess();

      if (esEdicion) {
        alert("GUÍA ACTUALIZADA CORRECTAMENTE");
      } else {
        alert("GUÍA CREADA CORRECTAMENTE. AHORA PUEDES REVISAR E IMPRIMIR.");
      }
    } catch (error) {
      console.error(
        guiaActiva?.id ? "ERROR ACTUALIZANDO GUIA:" : "ERROR CREANDO GUIA:",
        error,
      );
      alert(
        guiaActiva?.id
          ? "ERROR DE CONEXIÓN AL ACTUALIZAR LA GUÍA"
          : "ERROR DE CONEXIÓN AL CREAR LA GUÍA",
      );
    } finally {
      setGuardando(false);
    }
  }

  async function confirmarImpresion() {
    if (!guiaActiva?.id) {
      alert("DEBES GUARDAR LA GUÍA ANTES DE IMPRIMIR");
      return;
    }

    if (!direccion.trim()) {
      alert("DEBES INGRESAR LA DIRECCIÓN");
      return;
    }

    if (medioEnvio === "ENCOMIENDA" && !numeroGuiaExterna.trim()) {
      alert("DEBES INGRESAR EL NÚMERO DE GUÍA EXTERNA");
      return;
    }

    try {
      setImprimiendo(true);

      window.print();

      const res = await fetch(
        `http://localhost:3001/guias-envio/${guiaActiva.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            direccion: direccion.trim(),
            medio_envio: medioEnvio,
            numero_guia_externa:
              medioEnvio === "ENCOMIENDA" ? numeroGuiaExterna.trim() : null,
            observaciones: observaciones.trim(),
            confirmar_impresion: true,
            usuario: (currentUser?.name || "FRONT DESK").trim().toUpperCase(),
          }),
        },
      );

      const data = await res.json();

      if (!res.ok) {
        alert(data?.error || "NO SE PUDO CONFIRMAR LA IMPRESIÓN");
        return;
      }

      if (data?.data) {
        setGuiaLocal(data.data);
      }

      await onSuccess();
      setMostrarPreview(false);
      onClose();
    } catch (error) {
      console.error("ERROR AL IMPRIMIR:", error);
      alert("ERROR AL IMPRIMIR");
    } finally {
      setImprimiendo(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      {mostrarPreview ? (
        <div className="bg-white w-[800px] max-h-[90vh] overflow-auto rounded-xl p-4">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-[13px] font-black uppercase">
              Vista previa de guía
            </h3>

            <button
              onClick={() => setMostrarPreview(false)}
              className="text-[10px] font-black uppercase text-slate-500"
            >
              Volver
            </button>
          </div>

          <GuiaEnvioPrint guia={guiaPreview} preview />

          <div className="mt-4 flex gap-2">
            <button
              onClick={confirmarImpresion}
              disabled={imprimiendo}
              className="flex-1 py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px] disabled:opacity-50"
            >
              {imprimiendo ? "IMPRIMIENDO..." : "IMPRIMIR GUÍA"}
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-xl w-[520px] p-6 space-y-4">
          <h3 className="text-[14px] font-black uppercase">
            {guiaActiva ? "Revisar / editar guía de envío" : "Guía de envío"}
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase text-slate-500">
                Cliente
              </label>
              <div className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[11px] uppercase bg-slate-50 font-black">
                {ticket.cliente || "---"}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase text-slate-500">
                Fecha
              </label>
              <div className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[11px] uppercase bg-slate-50 font-black">
                {(guiaActiva?.fecha || new Date().toISOString().slice(0, 10))
                  .split("T")[0]
                  .split("-")
                  .reverse()
                  .join("-")}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase text-slate-500">
                Código
              </label>
              <div className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[11px] uppercase bg-slate-50 font-black">
                {ticket.product_code || "---"}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase text-slate-500">
                Descripción
              </label>
              <div className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[11px] uppercase bg-slate-50 font-black break-words">
                {ticket.producto_descripcion || "---"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase text-slate-500">
                Teléfono
              </label>
              <div className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[11px] uppercase bg-slate-50 font-black">
                {ticket.telefono || "---"}
              </div>
            </div>

            <div className="space-y-2" col-span-1>
              <label className="text-[10px] font-black uppercase text-slate-500">
                Medio de envío
              </label>
              <select
                value={medioEnvio}
                onChange={(e) => setMedioEnvio(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-[11px] uppercase font-black"
              >
                <option value="RUTA">RUTA</option>
                <option value="ENCOMIENDA">ENCOMIENDA</option>
              </select>
            </div>
          </div>

          <div className="space-y-2" col-span-1>
            <label className="text-[10px] font-black uppercase text-slate-500">
              Dirección
            </label>
            <textarea
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              rows={3}
              placeholder="INGRESA LA DIRECCIÓN DE ENTREGA"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-[11px] uppercase"
            />
          </div>

          {medioEnvio === "ENCOMIENDA" && (
            <div className="space-y-2" col-span-1>
              <label className="text-[10px] font-black uppercase text-slate-500">
                Número de guía externa
              </label>
              <input
                value={numeroGuiaExterna}
                onChange={(e) => setNumeroGuiaExterna(e.target.value)}
                placeholder="INGRESA EL NÚMERO DE GUÍA EXTERNA"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-[11px] uppercase"
              />
            </div>
          )}

          <div className="space-y-2" col-span-1>
            <label className="text-[10px] font-black uppercase text-slate-500">
              Observaciones
            </label>
            <textarea
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              rows={3}
              placeholder="OBSERVACIONES"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-[11px] uppercase"
            />
          </div>

          <div className="text-[11px] text-slate-600">
            Al guardar, la guía se registra y el ticket pasa a
            PENDIENTE_IMPRESION_GUIA asignado a FRONT DESK. La impresión se
            realiza después de revisar la guía.
          </div>

          <button
            onClick={guardarGuia}
            disabled={guardando}
            className="w-full py-3 bg-[#008CA8] text-white rounded-lg font-black uppercase text-[11px] disabled:opacity-50"
          >
            {guardando
              ? "GUARDANDO..."
              : guiaActiva
                ? "GUARDAR CAMBIOS"
                : "GUARDAR GUÍA"}
          </button>

          {guiaActiva && (
            <button
              onClick={() => setMostrarPreview(true)}
              className="w-full py-3 bg-slate-900 text-white rounded-lg font-black uppercase text-[11px]"
            >
              VER / IMPRIMIR GUÍA
            </button>
          )}

          <button
            onClick={() => {
              setDireccion("");
              setMedioEnvio("RUTA");
              setNumeroGuiaExterna("");
              setObservaciones("");
              setMostrarPreview(false);
              setGuiaLocal(null);
              onClose();
            }}
            className="w-full py-2 text-slate-500 text-[10px] font-black uppercase"
          >
            CANCELAR
          </button>
        </div>
      )}
    </div>
  );
}
