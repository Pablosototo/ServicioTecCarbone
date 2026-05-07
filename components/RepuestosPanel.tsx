"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Search, Upload, PlusCircle, Save, Trash2, Pencil } from "lucide-react";

type Repuesto = {
  id: number;
  codigo: string;
  descripcion: string;
  ubicacion: string;
  cantidad: number;
  created_at?: string;
  updated_at?: string;
};

const API = "http://localhost:3001/api/repuestos";

export default function RepuestosPanel() {
  const [repuestos, setRepuestos] = useState<Repuesto[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [loading, setLoading] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [modoEdicion, setModoEdicion] = useState(false);

  const [form, setForm] = useState({
    codigo: "",
    descripcion: "",
    ubicacion: "",
    cantidad: "0",
  });

  const cargarRepuestos = async () => {
    try {
      setLoading(true);
      const res = await fetch(API);
      const data = await res.json();
      const lista = Array.isArray(data) ? data : [];
      setRepuestos(lista);

      if (lista.length > 0 && !selectedId) {
        setSelectedId(lista[0].id);
      }
    } catch (error) {
      console.error(error);
      alert("No se pudo cargar el inventario de repuestos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarRepuestos();
  }, []);

  const filtrados = useMemo(() => {
    const term = busqueda.trim().toLowerCase();
    if (!term) return repuestos;

    return repuestos.filter(
      (r) =>
        r.codigo?.toLowerCase().includes(term) ||
        r.descripcion?.toLowerCase().includes(term) ||
        r.ubicacion?.toLowerCase().includes(term),
    );
  }, [repuestos, busqueda]);

  const seleccionado = useMemo(
    () => repuestos.find((r) => r.id === selectedId) || null,
    [repuestos, selectedId],
  );

  useEffect(() => {
    if (seleccionado) {
      setForm({
        codigo: seleccionado.codigo || "",
        descripcion: seleccionado.descripcion || "",
        ubicacion: seleccionado.ubicacion || "",
        cantidad: String(seleccionado.cantidad ?? 0),
      });
      setModoEdicion(false);
    }
  }, [seleccionado]);

  const handleUploadCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    try {
      setSubiendo(true);

      const res = await fetch(`${API}/upload-csv`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        throw new Error(data.error || "No se pudo cargar el CSV");
      }

      alert(`Inventario actualizado. Registros: ${data.registros}`);
      await cargarRepuestos();
      e.target.value = "";
    } catch (error: any) {
      console.error(error);
      alert(error.message || "Error cargando CSV");
    } finally {
      setSubiendo(false);
    }
  };

  const nuevoRepuesto = () => {
    setSelectedId(null);
    setModoEdicion(true);
    setForm({
      codigo: "",
      descripcion: "",
      ubicacion: "",
      cantidad: "0",
    });
  };

  const editar = () => {
    if (!selectedId) return;
    setModoEdicion(true);
  };

  const guardar = async () => {
    try {
      if (!form.codigo.trim() || !form.descripcion.trim()) {
        alert("Código y descripción son obligatorios.");
        return;
      }

      const payload = {
        codigo: form.codigo.trim().toUpperCase(),
        descripcion: form.descripcion.trim().toUpperCase(),
        ubicacion: form.ubicacion.trim().toUpperCase(),
        cantidad: Number(form.cantidad || 0),
      };

      if (Number.isNaN(payload.cantidad) || payload.cantidad < 0) {
        alert("La cantidad debe ser válida.");
        return;
      }

      setGuardando(true);

      if (selectedId) {
        const res = await fetch(`${API}/${selectedId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();

        if (!res.ok || !data.ok) {
          throw new Error(data.error || "No se pudo actualizar el repuesto");
        }

        setRepuestos((prev) =>
          prev.map((r) => (r.id === selectedId ? data.data : r)),
        );
        setModoEdicion(false);
        alert("Repuesto actualizado.");
      } else {
        const res = await fetch(API, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();

        if (!res.ok || !data.ok) {
          throw new Error(data.error || "No se pudo crear el repuesto");
        }

        setRepuestos((prev) => [data.data, ...prev]);
        setSelectedId(data.data.id);
        setModoEdicion(false);
        alert("Repuesto creado.");
      }
    } catch (error: any) {
      console.error(error);
      alert(error.message || "Error guardando repuesto");
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async () => {
    if (!selectedId) return;

    const confirmar = window.confirm(
      "¿Seguro que deseas eliminar este repuesto?",
    );
    if (!confirmar) return;

    try {
      const res = await fetch(`${API}/${selectedId}`, {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        throw new Error(data.error || "No se pudo eliminar");
      }

      const restantes = repuestos.filter((r) => r.id !== selectedId);
      setRepuestos(restantes);
      setSelectedId(restantes.length ? restantes[0].id : null);

      if (restantes.length === 0) {
        setForm({
          codigo: "",
          descripcion: "",
          ubicacion: "",
          cantidad: "0",
        });
      }

      setModoEdicion(false);
      alert("Repuesto eliminado.");
    } catch (error: any) {
      console.error(error);
      alert(error.message || "Error eliminando repuesto");
    }
  };

  const totalItems = repuestos.length;
  const totalUnidades = repuestos.reduce(
    (acc, item) => acc + Number(item.cantidad || 0),
    0,
  );

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white">
      <div className="px-4 py-3 border-b border-slate-200 bg-white shrink-0">
        <div className="grid grid-cols-[47%_53%] gap-0 items-center">
          <div className="grid grid-cols-[170px_minmax(0,1fr)] items-center gap-3 pr-4">
            <div className="text-[18px] font-black uppercase italic text-slate-900">
              Repuestos
            </div>

            <div className="flex justify-end">
              <div className="flex items-center gap-2 h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 w-85">
                <Search size={16} className="text-slate-300 shrink-0" />
                <input
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar..."
                  className="w-full bg-transparent outline-none text-[11px] font-black uppercase tracking-wide"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 pl-4">
            <TopMetric label="Ítems" value={String(totalItems)} />
            <TopMetric label="Unidades" value={String(totalUnidades)} />

            <label className="h-11 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-slate-200 text-slate-900 font-black text-[10px] uppercase tracking-widest cursor-pointer hover:bg-slate-50">
              <Upload size={15} />
              {subiendo ? "Cargando" : "CSV"}
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleUploadCsv}
                disabled={subiendo}
              />
            </label>

            <button
              onClick={nuevoRepuesto}
              className="h-11 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#008CA8] text-white font-black text-[10px] uppercase tracking-widest hover:bg-[#007894]"
            >
              <PlusCircle size={15} />
              Nuevo
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        
        <div className="w-[47%] min-w-[47%] flex flex-col border-r border-slate-200 bg-white overflow-hidden">
          <div className="h-12 bg-black flex items-center px-4 shrink-0 w-full">
            <div className="grid grid-cols-[18px_128px_minmax(0,1fr)_88px_68px] gap-3 w-full text-[10px] font-black text-white uppercase tracking-widest">
              <div></div>
              <div>Código</div>
              <div>Descripción</div>
              <div>Ubicación</div>
              <div className="text-center">Cant.</div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="p-6 text-center text-slate-400 font-black uppercase">
                Cargando inventario...
              </div>
            ) : filtrados.length === 0 ? (
              <div className="p-6 text-center text-slate-400 font-black uppercase">
                No hay repuestos
              </div>
            ) : (
              filtrados.map((r) => {
                const stock = Number(r.cantidad || 0);
                const stockClass =
                  stock === 0
                    ? "bg-red-500"
                    : stock <= 5
                      ? "bg-amber-400"
                      : "bg-emerald-500";

                return (
                  <div
                    key={r.id}
                    onClick={() => setSelectedId(r.id)}
                    className={`grid grid-cols-[18px_128px_minmax(0,1fr)_88px_68px] gap-3 px-3 py-2.5 border-b border-slate-100 cursor-pointer text-[11px] font-black uppercase items-center ${
                      selectedId === r.id
                        ? "bg-slate-100 border-l-4 border-l-[#008CA8]"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex justify-center">
                      <span className={`w-2 h-2 rounded-full ${stockClass}`} />
                    </div>

                    <div className="text-[#008CA8] truncate">{r.codigo}</div>
                    <div className="text-slate-700 truncate">
                      {r.descripcion}
                    </div>
                    <div className="text-slate-500 truncate">
                      {r.ubicacion || "---"}
                    </div>

                    <div className="flex justify-center">
                      <span
                        className={`inline-flex min-w-11.5 justify-center px-2 py-0.5 rounded text-[10px] ${
                          stock === 0
                            ? "bg-red-50 text-red-600"
                            : stock <= 5
                              ? "bg-amber-50 text-amber-700"
                              : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {stock}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="flex-1 flex flex-col bg-slate-50 overflow-hidden">
          <div className="h-12.25 bg-black text-white px-6 flex items-center justify-between shrink-0 border-b border-slate-200">
            <div className="text-[12px] font-black uppercase italic tracking-[0.14em]">
              {selectedId
                ? `Detalle: ${form.codigo || "---"}`
                : "Detalle: nuevo repuesto"}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={editar}
                disabled={!selectedId || modoEdicion}
                className={`h-10 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest inline-flex items-center gap-2 ${
                  !selectedId || modoEdicion
                    ? "bg-slate-700 text-slate-400 cursor-not-allowed"
                    : "bg-white text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Pencil size={14} />
                Editar
              </button>

              <button
                onClick={eliminar}
                disabled={!selectedId}
                className={`h-10 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest inline-flex items-center gap-2 ${
                  !selectedId
                    ? "bg-slate-700 text-slate-400 cursor-not-allowed"
                    : "bg-red-600 text-white hover:bg-red-700"
                }`}
              >
                <Trash2 size={14} />
                Eliminar
              </button>

              <button
                onClick={guardar}
                disabled={!modoEdicion || guardando}
                className={`h-10 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest inline-flex items-center gap-2 ${
                  !modoEdicion || guardando
                    ? "bg-[#0f6f84] text-cyan-100/60 cursor-not-allowed"
                    : "bg-[#008CA8] text-white hover:bg-[#007894]"
                }`}
              >
                <Save size={14} />
                {guardando ? "Guardando" : "Guardar"}
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="grid grid-cols-2 gap-4">
                <Field
                  label="Código"
                  value={form.codigo}
                  onChange={(v) => setForm((p) => ({ ...p, codigo: v }))}
                  disabled={!modoEdicion}
                />

                <Field
                  label="Ubicación"
                  value={form.ubicacion}
                  onChange={(v) => setForm((p) => ({ ...p, ubicacion: v }))}
                  disabled={!modoEdicion}
                />

                <div className="col-span-2">
                  <Field
                    label="Descripción"
                    value={form.descripcion}
                    onChange={(v) => setForm((p) => ({ ...p, descripcion: v }))}
                    disabled={!modoEdicion}
                  />
                </div>

                <Field
                  label="Cantidad disponible"
                  type="number"
                  value={form.cantidad}
                  onChange={(v) => setForm((p) => ({ ...p, cantidad: v }))}
                  disabled={!modoEdicion}
                />

                <div className="space-y-1">
                  <p className="text-[8px] font-black uppercase tracking-wider text-slate-400">
                    Estado
                  </p>
                  <div
                    className={`h-11 px-4 rounded-xl border flex items-center font-black uppercase text-sm ${
                      Number(form.cantidad || 0) === 0
                        ? "bg-red-50 border-red-200 text-red-600"
                        : Number(form.cantidad || 0) <= 5
                          ? "bg-amber-50 border-amber-200 text-amber-700"
                          : "bg-emerald-50 border-emerald-200 text-emerald-700"
                    }`}
                  >
                    {Number(form.cantidad || 0) === 0
                      ? "Agotado"
                      : Number(form.cantidad || 0) <= 5
                        ? "Bajo"
                        : "Disponible"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TopMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="h-11 w-full px-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
      <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">
        {label}
      </span>
      <span className="text-[18px] font-black text-slate-900">{value}</span>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  disabled = false,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  type?: string;
}) {
  return (
    <div className="space-y-1">
      <p className="text-[8px] font-black uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <input
        type={type}
        value={value}
        disabled={disabled}
        onChange={(e) =>
          onChange(
            type === "number" ? e.target.value : e.target.value.toUpperCase(),
          )
        }
        className={`w-full h-11 px-4 rounded-xl border font-black text-sm uppercase outline-none ${
          disabled
            ? "bg-slate-50 border-slate-200 text-slate-700"
            : "bg-white border-slate-300 text-slate-900 focus:border-[#008CA8]"
        }`}
      />
    </div>
  );
}
