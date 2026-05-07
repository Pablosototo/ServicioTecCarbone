"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import html2canvas from "html2canvas";

type CotizacionItem = {
  id?: number;
  codigo?: string;
  descripcion: string;
  cantidad: number;
  precio_unitario: number;
  total_linea?: number;
};

type Props = {
  open: boolean;
  ticket: any;
  currentUser: any;
  onClose: () => void;
  onSuccess?: () => void;
};

export default function CotizacionModal({
  open,
  ticket,
  currentUser,
  onClose,
  onSuccess,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [copying, setCopying] = useState(false);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const [cotizacionId, setCotizacionId] = useState<number | null>(null);
  const [numeroCotizacion, setNumeroCotizacion] = useState("");
  const [estadoCotizacion, setEstadoCotizacion] = useState("BORRADOR");
  const [manoObra, setManoObra] = useState<string>("5000");
  const [nivelManoObra, setNivelManoObra] = useState<string>("N1");
  const [showPreview, setShowPreview] = useState(false);
  const [observaciones, setObservaciones] = useState("");
  const [items, setItems] = useState<CotizacionItem[]>([]);
  const [diagnostico, setDiagnostico] = useState("");
  const readonly =
    estadoCotizacion === "APROBADA" || estadoCotizacion === "RECHAZADA";

  useEffect(() => {
    if (!open || !ticket?.id) return;

    let activo = true;

    async function cargarTodo() {
      setLoading(true);

      try {
        // 1) Diagnóstico
        const resDiagnostico = await fetch(
          `http://localhost:3001/diagnostico/${ticket.id}`,
        );
        const dataDiagnostico = await resDiagnostico.json();

        if (activo) {
          setDiagnostico(dataDiagnostico?.diagnostico || "");
        }

        // 2) Cotización existente
        const resCot = await fetch(
          `http://localhost:3001/cotizaciones/ticket/${ticket.id}`,
        );
        const dataCot = await resCot.json();

        if (dataCot?.ok && dataCot?.data) {
          const cot = dataCot.data;

          if (!activo) return;

          setCotizacionId(cot.id || null);
          setNumeroCotizacion(cot.numero_cotizacion || "");
          setEstadoCotizacion(cot.estado || "BORRADOR");
          const manoObraCargada = String(cot.mano_obra ?? "5000");

          setManoObra(manoObraCargada);

          if (Number(manoObraCargada) === 5000) setNivelManoObra("N1");
          else if (Number(manoObraCargada) === 7500) setNivelManoObra("N2");
          else if (Number(manoObraCargada) === 10000) setNivelManoObra("N3");
          else setNivelManoObra("N1");

          setObservaciones(cot.observaciones || "");
          setItems(
            Array.isArray(cot.items)
              ? cot.items.map((it: any) => ({
                  id: it.id,
                  codigo: it.codigo || "",
                  descripcion: it.descripcion || "",
                  cantidad: Number(it.cantidad || 1),
                  precio_unitario: Number(it.precio_unitario || 0),
                  total_linea: Number(it.total_linea || 0),
                }))
              : [],
          );

          return;
        }

        // 3) Si no hay cotización, cargar repuestos solicitados
        const resRep = await fetch(
          "http://localhost:3001/api/repuestos/solicitudes",
        );
        const dataRep = await resRep.json();

        const lista = Array.isArray(dataRep) ? dataRep : [];
        const delTicket = lista.filter(
          (item: any) => String(item.ticket_id) === String(ticket.id),
        );

        if (!activo) return;

        setCotizacionId(null);
        setNumeroCotizacion("");
        setEstadoCotizacion("BORRADOR");
        setNivelManoObra("N1");
        setManoObra("5000");
        setObservaciones("");
        setItems(
          delTicket.map((rep: any) => ({
            codigo: rep.codigo || "",
            descripcion: rep.descripcion || rep.descripcion_manual || "",
            cantidad: Number(rep.cantidad || 1),
            precio_unitario: 0,
            total_linea: 0,
          })),
        );
      } catch (error) {
        console.error("Error cargando cotización:", error);
      } finally {
        if (activo) {
          setLoading(false);
        }
      }
    }

    cargarTodo();

    return () => {
      activo = false;
    };
  }, [open, ticket?.id]);

  const subtotalRepuestos = useMemo(() => {
    return items.reduce((acc, item) => {
      return (
        acc + Number(item.cantidad || 0) * Number(item.precio_unitario || 0)
      );
    }, 0);
  }, [items]);

  const subtotal = subtotalRepuestos + Number(manoObra || 0);
  const impuesto = subtotal * 0.13;
  const total = subtotal + impuesto;

  function actualizarPrecio(index: number, value: string) {
    setItems((prev) =>
      prev.map((item, i) =>
        i === index
          ? {
              ...item,
              precio_unitario: Number(value || 0),
            }
          : item,
      ),
    );
  }

  async function guardarCotizacion() {
    if (!ticket?.id) return;

    if (!manoObra || Number(manoObra) <= 0) {
      alert("DEBES INDICAR UNA MANO DE OBRA VÁLIDA");
      return;
    }

    try {
      setSaving(true);

      const payload = {
        ticket_id: ticket.id,
        mano_obra: Number(manoObra),
        observaciones,
        usuario: currentUser?.name || "ASISTENTE",
        items: items.map((it) => ({
          codigo: it.codigo || "",
          descripcion: it.descripcion || "",
          cantidad: Number(it.cantidad || 1),
          precio_unitario: Number(it.precio_unitario || 0),
        })),
      };

      const res = await fetch("http://localhost:3001/cotizaciones", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data?.error || "NO SE PUDO GUARDAR LA COTIZACIÓN");
        return;
      }

      // recargar para traer número / estado / datos persistidos
      const resCot = await fetch(
        `http://localhost:3001/cotizaciones/ticket/${ticket.id}`,
      );
      const dataCot = await resCot.json();

      if (dataCot?.ok && dataCot?.data) {
        const cot = dataCot.data;
        setCotizacionId(cot.id || null);
        setNumeroCotizacion(cot.numero_cotizacion || "");
        setEstadoCotizacion(cot.estado || "BORRADOR");
      }

      alert("COTIZACIÓN GUARDADA");
      onSuccess?.();
    } catch (error) {
      console.error(error);
      alert("ERROR DE CONEXIÓN AL GUARDAR");
    } finally {
      setSaving(false);
    }
  }

  async function enviarCotizacion() {
    if (!cotizacionId) {
      alert("PRIMERO DEBES GUARDAR LA COTIZACIÓN");
      return;
    }

    if (!manoObra || Number(manoObra) <= 0) {
      alert("DEBES INDICAR UNA MANO DE OBRA VÁLIDA");
      return;
    }

    try {
      setSending(true);

      const res = await fetch(
        `http://localhost:3001/cotizaciones/${cotizacionId}/enviar`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            usuario: currentUser?.name || "ASISTENTE",
          }),
        },
      );

      const data = await res.json();

      if (!res.ok) {
        alert(data?.error || "NO SE PUDO ENVIAR LA COTIZACIÓN");
        return;
      }

      alert("COTIZACIÓN ENVIADA");
      onSuccess?.();
      onClose();
    } catch (error) {
      console.error(error);
      alert("ERROR DE CONEXIÓN AL ENVIAR");
    } finally {
      setSending(false);
    }
  }

  async function copiarImagenPreview() {
    if (!previewRef.current) {
      alert("NO SE ENCONTRÓ EL CONTENEDOR DE VISTA PREVIA");
      return;
    }

    try {
      setCopying(true);

      const canvas = await html2canvas(previewRef.current, {
        backgroundColor: "#ffffff",
        scale: 2,
        useCORS: true,
        logging: true,
        removeContainer: true,
        onclone: (clonedDoc) => {
          const root = clonedDoc.querySelector("div");
          if (!root) return;

          const all = clonedDoc.querySelectorAll("*");

          all.forEach((el) => {
            const htmlEl = el as HTMLElement;
            const style = clonedDoc.defaultView?.getComputedStyle(htmlEl);

            if (!style) return;

            // Forzar colores simples para evitar "lab"
            htmlEl.style.color = style.color.includes("lab(")
              ? "#0f172a"
              : style.color;

            htmlEl.style.backgroundColor = style.backgroundColor.includes(
              "lab(",
            )
              ? "#ffffff"
              : style.backgroundColor;

            htmlEl.style.borderColor = style.borderColor.includes("lab(")
              ? "#cbd5e1"
              : style.borderColor;
          });
        },
      });

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((b) => resolve(b), "image/png");
      });

      if (!blob) {
        alert("NO SE PUDO GENERAR EL ARCHIVO PNG");
        return;
      }

      if (!navigator.clipboard || typeof ClipboardItem === "undefined") {
        alert("ESTE NAVEGADOR NO SOPORTA COPIAR IMÁGENES AL PORTAPAPELES");
        return;
      }

      await navigator.clipboard.write([
        new ClipboardItem({
          "image/png": blob,
        }),
      ]);

      alert("IMAGEN COPIADA. PUEDES PEGARLA EN WHATSAPP");
    } catch (error: any) {
      console.error("ERROR REAL COPIANDO IMAGEN:", error);
      alert(`ERROR GENERANDO IMAGEN: ${error?.message || error}`);
    } finally {
      setCopying(false);
    }
  }

  if (!open) return null;

  if (showPreview) {
    return (
      <div className="fixed inset-0 bg-white z-[9999] overflow-auto p-10">
        <div
          ref={previewRef}
          className="max-w-[600px] mx-auto bg-white border border-slate-300 shadow-lg p-6"
        >
          {/* HEADER */}
          <div className="border-b border-slate-300 pb-3 mb-6">
            {/* FILA 1: LOGO + TEXTO */}
            <div className="flex items-center">
              <div className="flex items-center gap-3">
                <img
                  src="/logo-carbone.png"
                  alt="Carbone"
                  className="h-12 object-contain"
                />

                <div className="leading-tight">
                  <div className="text-[18px] font-black uppercase text-[#008CA8]">
                    CARBONE CR
                  </div>
                  <div className="text-[9px] font-black uppercase text-slate-500 tracking-wide">
                    SERVICIO TÉCNICO ESPECIALIZADO
                  </div>
                </div>
              </div>
            </div>

            {/* FILA 2: TITULO */}
            <div className="text-center mt-4">
              <div className="text-[22px] font-black uppercase text-black tracking-wide">
                COTIZACIÓN
              </div>
            </div>
          </div>

          {/* INFO GENERAL */}
          <div className="grid grid-cols-2 gap-4 text-[11px] font-black uppercase mb-6">
            <div>Ticket: {ticket?.id}</div>
            <div>Cotización: {numeroCotizacion || "BORRADOR"}</div>
            <div>Cliente: {ticket?.cliente}</div>
            <div>Teléfono: {ticket?.telefono}</div>
            <div>Equipo: {ticket?.producto_descripcion}</div>
            <div>Fecha: {new Date().toLocaleDateString("es-CR")}</div>
          </div>

          {/* DIAGNOSTICO */}
          <div className="mb-6">
            <div className="text-[10px] font-black uppercase text-slate-500 mb-2">
              Diagnóstico
            </div>
            <div className="border border-slate-300 p-3 text-[11px] font-bold uppercase">
              {diagnostico || "---"}
            </div>
          </div>

          {/* DETALLE */}
          <div className="mb-6">
            <div className="text-[10px] font-black uppercase text-slate-500 mb-2">
              Detalle
            </div>

            <div className="border border-slate-300">
              <div className="grid grid-cols-[1fr_80px_120px_120px] bg-slate-100 px-3 py-2 text-[10px] font-black uppercase">
                <div>Descripción</div>
                <div className="text-center">Cant</div>
                <div className="text-right">Unitario</div>
                <div className="text-right">Total</div>
              </div>

              {items.map((item, i) => {
                const totalLinea =
                  Number(item.cantidad || 0) *
                  Number(item.precio_unitario || 0);

                return (
                  <div
                    key={i}
                    className="grid grid-cols-[1fr_80px_120px_120px] px-3 py-2 text-[10px] font-bold uppercase border-t border-slate-200"
                  >
                    <div>{item.descripcion}</div>
                    <div className="text-center">{item.cantidad}</div>
                    <div className="text-right">
                      ₡ {Number(item.precio_unitario).toFixed(2)}
                    </div>
                    <div className="text-right">₡ {totalLinea.toFixed(2)}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RESUMEN */}
          <div className="space-y-2 text-[11px] font-black uppercase mb-6">
            <div className="flex justify-between">
              <span>Subtotal repuestos</span>
              <span>₡ {subtotalRepuestos.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Mano de obra</span>
              <span>₡ {Number(manoObra).toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>₡ {subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>IVA 13%</span>
              <span>₡ {impuesto.toFixed(2)}</span>
            </div>

            <div className="flex justify-between bg-[#008CA8] text-white px-3 py-2 mt-2">
              <span>Total</span>
              <span>₡ {total.toFixed(2)}</span>
            </div>
          </div>

          {/* OBSERVACIONES */}
          <div className="mb-6">
            <div className="text-[10px] font-black uppercase text-slate-500 mb-2">
              Observaciones
            </div>
            <div className="border border-slate-300 p-3 text-[11px] font-bold uppercase">
              {observaciones || "---"}
            </div>
          </div>

          {/* BOTONES */}
          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => setShowPreview(false)}
              className="px-5 py-3 bg-slate-300 rounded-lg font-black text-[11px] uppercase"
            >
              Volver
            </button>

            <button
              disabled={copying}
              onClick={copiarImagenPreview}
              className="px-5 py-3 bg-slate-900 text-white rounded-lg font-black text-[11px] uppercase disabled:opacity-40"
            >
              {copying ? "Copiando..." : "Copiar imagen"}
            </button>

            <button
              onClick={() => window.print()}
              className="px-5 py-3 bg-[#008CA8] text-white rounded-lg font-black text-[11px] uppercase"
            >
              Imprimir / Capturar
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl w-200 max-h-[92vh] overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-[14px] font-black uppercase text-[#008CA8]">
              Cotización
            </h2>
            <div className="text-[11px] font-black uppercase text-slate-500 mt-1">
              Ticket: {ticket?.id || "---"}
              {numeroCotizacion ? ` · ${numeroCotizacion}` : ""}
              {estadoCotizacion ? ` · ${estadoCotizacion}` : ""}
            </div>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 rounded-lg text-[11px] font-black uppercase"
          >
            Cerrar
          </button>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center text-slate-400 font-black uppercase">
            Cargando cotización...
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 bg-slate-100">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Section title="1. Datos del cliente">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Cliente" value={ticket?.cliente || "---"} />
                    <Field label="Teléfono" value={ticket?.telefono || "---"} />
                    <Field
                      label="Email"
                      value={ticket?.cliente_email || "---"}
                    />
                    <Field
                      label="Fecha"
                      value={
                        ticket?.created_at
                          ? new Date(ticket.created_at).toLocaleDateString(
                              "es-CR",
                            )
                          : "---"
                      }
                    />
                  </div>
                </Section>

                <Section title="2. Equipo">
                  <div className="grid grid-cols-[100px_1fr] gap-3">
                    <Field label="Marca" value={ticket?.brand || "---"} />
                    <Field
                      label="Serial"
                      value={ticket?.serial_number || "---"}
                    />
                    <Field
                      label="Código"
                      value={ticket?.product_code || "---"}
                    />
                    <Field
                      label="Descripción"
                      value={ticket?.producto_descripcion || "---"}
                    />
                  </div>
                </Section>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Section title="3. Diagnóstico">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-[11px] font-bold uppercase text-slate-700 min-h-15">
                    {diagnostico || "SIN DIAGNÓSTICO REGISTRADO"}
                  </div>
                </Section>

                <Section title="4. Observaciones">
                  <textarea
                    value={observaciones}
                    disabled={readonly}
                    onChange={(e) => setObservaciones(e.target.value)}
                    className="w-full min-h-15 rounded-xl border border-slate-200 px-3 py-2 text-[11px] font-bold uppercase resize-none outline-none disabled:bg-slate-100"
                    placeholder="OBSERVACIONES DE LA COTIZACIÓN..."
                  />
                </Section>
              </div>

              <div className="grid grid-cols-2 gap-4 items-stretch">
                {/* REPUESTOS */}
                <Section title="5. Repuestos">
                  <div className="space-y-2 h-full">
                    {items.length === 0 ? (
                      <div className="text-[10px] font-black uppercase text-slate-400">
                        SIN REPUESTOS
                      </div>
                    ) : (
                      items.map((item, index) => {
                        const totalLinea =
                          Number(item.cantidad || 0) *
                          Number(item.precio_unitario || 0);

                        return (
                          <div
                            key={`${item.codigo}-${index}`}
                            className="grid grid-cols-[80px_1fr_60px_100px_100px] gap-2 items-center border border-slate-200 rounded-xl px-3 py-2 bg-white"
                          >
                            <div className="text-[10px] font-black uppercase text-[#008CA8] truncate">
                              {item.codigo || "---"}
                            </div>

                            <div className="text-[10px] font-black uppercase text-slate-700 truncate">
                              {item.descripcion || "---"}
                            </div>

                            <div className="text-[10px] font-black uppercase text-slate-500 text-center">
                              {item.cantidad}
                            </div>

                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              disabled={readonly}
                              value={item.precio_unitario}
                              onChange={(e) =>
                                actualizarPrecio(index, e.target.value)
                              }
                              className="h-9 rounded-lg border border-slate-200 px-2 text-[10px] font-black uppercase outline-none disabled:bg-slate-100"
                            />

                            <div className="text-[10px] font-black uppercase text-slate-700 text-right">
                              ₡ {totalLinea.toFixed(2)}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </Section>

                {/* RESUMEN */}
                <Section title="6. Resumen">
                  <div className="flex flex-col justify-between h-full">
                    <div className="space-y-2 text-[11px] font-black uppercase">
                      <ResumeRow
                        label="Subtotal repuestos"
                        value={`₡ ${subtotalRepuestos.toFixed(2)}`}
                      />

                      <div className="space-y-2">
                        <div className="text-[9px] font-black uppercase text-slate-400">
                          Mano de obra
                        </div>

                        <input
                          type="number"
                          disabled={readonly}
                          value={manoObra}
                          onChange={(e) => setManoObra(e.target.value)}
                          placeholder="Mano de obra"
                          className="w-full h-10 rounded-lg border border-slate-200 px-2 text-[11px] font-black uppercase outline-none disabled:bg-slate-100"
                        />
                      </div>

                      <ResumeRow
                        label="Subtotal"
                        value={`₡ ${subtotal.toFixed(2)}`}
                      />
                      <ResumeRow
                        label="IVA 13%"
                        value={`₡ ${impuesto.toFixed(2)}`}
                      />
                    </div>

                    <div className="pt-3">
                      <ResumeRow
                        label="TOTAL"
                        value={`₡ ${total.toFixed(2)}`}
                        strong
                      />
                    </div>
                  </div>
                </Section>
              </div>
            </div>
          </div>
        )}

        <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-3 bg-white">
          <button
            disabled={saving || sending}
            onClick={() => setShowPreview(true)}
            className="px-5 py-3 bg-slate-200 text-slate-700 rounded-xl font-black text-[11px] uppercase tracking-[0.18em]"
          >
            VER VISTA PREVIA
          </button>

          <button
            disabled={saving || sending || readonly}
            onClick={guardarCotizacion}
            className="px-5 py-3 bg-slate-900 text-white rounded-xl font-black text-[11px] uppercase tracking-[0.18em] disabled:opacity-40"
          >
            {saving ? "Guardando..." : "GUARDAR"}
          </button>

          <button
            disabled={saving || sending || readonly}
            onClick={enviarCotizacion}
            className="px-5 py-3 bg-[#008CA8] text-white rounded-xl font-black text-[11px] uppercase tracking-[0.18em] disabled:opacity-40"
          >
            {sending ? "Procesando..." : "ENVIADA AL CLIENTE"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <div className="px-4 py-2 border-b border-slate-100">
        <h3 className="text-[10px] font-black text-[#008CA8] uppercase tracking-[0.12em] italic">
          {title}
        </h3>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: any }) {
  return (
    <div className="space-y-1">
      <div className="text-[8px] font-black uppercase text-slate-400">
        {label}
      </div>
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-black uppercase text-slate-700">
        {value || "---"}
      </div>
    </div>
  );
}

function ResumeRow({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between rounded-lg px-3 py-2 ${
        strong ? "bg-[#008CA8] text-white" : "bg-slate-100 text-slate-700"
      }`}
    >
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
