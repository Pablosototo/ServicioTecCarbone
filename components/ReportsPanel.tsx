"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FileText,
  Package,
  CalendarDays,
  Building2,
  BarChart3,
  ChevronDown,
  ChevronRight,
  Download,
  Search,
} from "lucide-react";

/* ==============================
   REPORTE GENERAL COMPONENTE
============================== */
function ReporteGeneral() {
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  function formatearFecha(valor: string | null) {
    if (!valor) return "---";

    try {
      return new Date(valor).toLocaleDateString("es-CR");
    } catch {
      return valor;
    }
  }

  async function consultar() {
    if (!desde || !hasta) {
      alert("Selecciona rango de fechas");
      return;
    }

    try {
      setLoading(true);

      const res = await fetch(
        `http://localhost:3001/api/reportes/tickets-general?desde=${desde}&hasta=${hasta}`,
      );

      const json = await res.json();

      if (!res.ok || !json?.ok) {
        alert(json?.error || "Error consultando reporte");
        return;
      }

      setData(Array.isArray(json.data) ? json.data : []);
    } catch (error) {
      console.error(error);
      alert("Error de conexión");
    } finally {
      setLoading(false);
    }
  }

  function exportarCSV() {
    if (data.length === 0) return;

    const headers = [
      "ID",
      "Fecha",
      "Estado",
      "Cliente",
      "Telefono",
      "Email",
      "Equipo",
      "Serie",
      "Marca",
      "Tipo Servicio",
      "Tipo Salida",
      "Falla",
      "Tipo Solucion",
      "Dias Abierto",
      "Ultimo Movimiento",
      "Tecnico",
    ];

    const rows = data.map((r) => [
      r.id,
      r.created_at ? new Date(r.created_at).toLocaleDateString() : "",
      r.estado_actual,
      r.cliente,
      r.telefono,
      r.cliente_email,
      r.equipo,
      r.serial_number,
      r.brand,
      r.tipo_servicio,
      r.tipo_salida,
      r.falla,
      r.tipo_solucion,
      r.dias_abierto,
      r.ultimo_movimiento_fecha
        ? new Date(r.ultimo_movimiento_fecha).toLocaleDateString()
        : "",
      r.tecnico_asignado,
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map((v) => `"${v ?? ""}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "reporte_tickets.csv";
    a.click();

    window.URL.revokeObjectURL(url);
  }

  return (
    <div className="h-full p-6 overflow-hidden">
      <div className="h-full bg-white border border-slate-200 rounded-xl p-4 flex flex-col overflow-hidden">
        <div className="flex flex-wrap gap-3 items-end shrink-0">
          <div>
            <label className="text-xs font-bold">Desde</label>
            <input
              type="date"
              value={desde}
              onChange={(e) => setDesde(e.target.value)}
              className="block border px-2 py-1 rounded"
            />
          </div>

          <div>
            <label className="text-xs font-bold">Hasta</label>
            <input
              type="date"
              value={hasta}
              onChange={(e) => setHasta(e.target.value)}
              className="block border px-2 py-1 rounded"
            />
          </div>

          <button
            onClick={consultar}
            className="px-4 py-2 bg-[#008CA8] text-white rounded"
          >
            Consultar
          </button>

          <button onClick={exportarCSV} className="px-4 py-2 border rounded">
            Exportar CSV
          </button>
        </div>

        <div className="mt-4 flex-1 min-h-0 overflow-y-auto overflow-x-hidden border border-slate-200 rounded-lg">
          <div className="overflow-x-auto overflow-y-visible h-full">
            <table className="min-w-[1900px] text-xs whitespace-nowrap">
              <thead className="bg-slate-100 sticky top-0 z-10">
                <tr>
                  <th className="p-2 text-left whitespace-nowrap">ID</th>
                  <th className="p-2 text-left whitespace-nowrap">Fecha</th>
                  <th className="p-2 text-left whitespace-nowrap">Estado</th>
                  <th className="p-2 text-left whitespace-nowrap">Cliente</th>
                  <th className="p-2 text-left whitespace-nowrap">Teléfono</th>
                  <th className="p-2 text-left whitespace-nowrap">Email</th>
                  <th className="p-2 text-left whitespace-nowrap">Equipo</th>
                  <th className="p-2 text-left whitespace-nowrap">Serie</th>
                  <th className="p-2 text-left whitespace-nowrap">Marca</th>
                  <th className="p-2 text-left whitespace-nowrap">Tipo</th>
                  <th className="p-2 text-left whitespace-nowrap">Salida</th>
                  <th className="p-2 text-left whitespace-nowrap">Falla</th>
                  <th className="p-2 text-left whitespace-nowrap">Solución</th>
                  <th className="p-2 text-left whitespace-nowrap">Días</th>
                  <th className="p-2 text-left whitespace-nowrap">
                    Últ. Mov.
                  </th>
                  <th className="p-2 text-left whitespace-nowrap">Técnico</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={16} className="text-center p-4">
                      Cargando...
                    </td>
                  </tr>
                ) : data.length === 0 ? (
                  <tr>
                    <td colSpan={16} className="text-center p-4">
                      Sin datos
                    </td>
                  </tr>
                ) : (
                  data.map((r, i) => (
                    <tr key={i} className="border-b align-top">
                      <td className="p-2 whitespace-nowrap">{r.id}</td>

                      <td className="p-2 whitespace-nowrap">
                        {r.created_at ? formatearFecha(r.created_at) : "---"}
                      </td>

                      <td className="p-2 whitespace-nowrap">
                        {r.estado_actual}
                      </td>

                      <td className="p-2 whitespace-nowrap">{r.cliente}</td>

                      <td className="p-2 whitespace-nowrap">
                        {r.telefono || "---"}
                      </td>

                      <td className="p-2 whitespace-nowrap">
                        {r.cliente_email || "---"}
                      </td>

                      <td className="p-2 whitespace-nowrap">
                        {r.equipo || "---"}
                      </td>

                      <td className="p-2 whitespace-nowrap">
                        {r.serial_number || "---"}
                      </td>

                      <td className="p-2 whitespace-nowrap">
                        {r.brand || "---"}
                      </td>

                      <td className="p-2 whitespace-nowrap">
                        {r.tipo_servicio}
                      </td>

                      <td className="p-2 whitespace-nowrap">
                        {r.tipo_salida || "---"}
                      </td>

                      <td className="p-2 whitespace-nowrap">
                        {r.falla || "---"}
                      </td>

                      <td className="p-2 whitespace-nowrap">
                        {r.tipo_solucion || "---"}
                      </td>

                      <td className="p-2 whitespace-nowrap">
                        {r.dias_abierto ?? "---"}
                      </td>

                      <td className="p-2 whitespace-nowrap">
                        {r.ultimo_movimiento_fecha
                          ? formatearFecha(r.ultimo_movimiento_fecha)
                          : "---"}
                      </td>

                      <td className="p-2 whitespace-nowrap">
                        {r.tecnico_asignado}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

type ReportsSection =
  | "Reporte Garantía"
  | "Reporte Panamá"
  | "Reporte General"
  | "Repuestos usados";

type ReporteConsumoItem = {
  id: number;
  codigo: string | null;
  brand?: string | null;
  descripcion: string | null;
  cantidad: number;
  ticket_id: string | null;
  created_at: string | null;
  estado_ajuste_erp: string | null;
  numero_ajuste_erp: string | null;
  fecha_ajuste_erp: string | null;
  enviado_a_operaciones_por?: string | null;
  fecha_envio_operaciones?: string | null;
};

type MarcaGarantia = "CARBONE" | "HOTECHE" | "YATO";
type ModoFechaGarantia = "MES_ANIO" | "RANGO";

type ReporteGarantiaItem = {
  id: string;
  claim_month: string | null;
  tipo_llamada: string;
  brand: string | null;
  product_code: string | null;
  serial_number: string | null;
  producto_descripcion: string | null;
  falla: string | null;
  diagnostico: string | null;
  solucion: string;
  fecha_cierre_reporte: string | null;
  foto_equipo_url: string | null;
};

export default function ReportsPanel() {
  const [activeSection, setActiveSection] =
    useState<ReportsSection>("Repuestos usados");
  const [menuMarcasAbierto, setMenuMarcasAbierto] = useState(false);
  const [reporteConsumo, setReporteConsumo] = useState<ReporteConsumoItem[]>(
    [],
  );
  const [seleccionados, setSeleccionados] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [numeroAjuste, setNumeroAjuste] = useState("");

  const hoy = new Date();
  const anioActual = hoy.getFullYear();
  const mesActual = String(hoy.getMonth() + 1).padStart(2, "0");
  const fechaHoy = hoy.toISOString().slice(0, 10);

  const [marcaGarantia, setMarcaGarantia] = useState<MarcaGarantia>("HOTECHE");
  const [modoFechaGarantia, setModoFechaGarantia] =
    useState<ModoFechaGarantia>("MES_ANIO");
  const [mesGarantia, setMesGarantia] = useState(mesActual);
  const [anioGarantia, setAnioGarantia] = useState(String(anioActual));
  const [fechaDesdeGarantia, setFechaDesdeGarantia] = useState("");
  const [fechaHastaGarantia, setFechaHastaGarantia] = useState(fechaHoy);
  const [previewGarantia, setPreviewGarantia] = useState<ReporteGarantiaItem[]>(
    [],
  );
  const [loadingPreviewGarantia, setLoadingPreviewGarantia] = useState(false);

  const currentUser =
    typeof window !== "undefined"
      ? JSON.parse(localStorage.getItem("currentUser") || "null")
      : null;

  const roles: string[] = Array.isArray(currentUser?.roles)
    ? currentUser.roles
    : [];

  const esOperaciones = useMemo(() => {
    return roles.some((r) => String(r).toUpperCase() === "OPERACIONES");
  }, [roles]);

  const aniosDisponibles = useMemo(() => {
    const base = anioActual - 3;
    return Array.from({ length: 6 }, (_, i) => String(base + i));
  }, [anioActual]);

  const mesesDisponibles = [
    { value: "01", label: "Enero" },
    { value: "02", label: "Febrero" },
    { value: "03", label: "Marzo" },
    { value: "04", label: "Abril" },
    { value: "05", label: "Mayo" },
    { value: "06", label: "Junio" },
    { value: "07", label: "Julio" },
    { value: "08", label: "Agosto" },
    { value: "09", label: "Septiembre" },
    { value: "10", label: "Octubre" },
    { value: "11", label: "Noviembre" },
    { value: "12", label: "Diciembre" },
  ];

  async function cargarReporteConsumo() {
    try {
      setLoading(true);
      const res = await fetch(
        "http://localhost:3001/api/repuestos/reporte-consumo",
      );
      const data = await res.json();
      setReporteConsumo(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error cargando reporte:", error);
      setReporteConsumo([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (activeSection !== "Repuestos usados") return;
    cargarReporteConsumo();
  }, [activeSection]);

  const itemsVisibles = useMemo(() => {
    if (esOperaciones) {
      return reporteConsumo.filter(
        (item) => item.estado_ajuste_erp === "ENVIADO_A_OPERACIONES",
      );
    }
    return reporteConsumo;
  }, [reporteConsumo, esOperaciones]);

  const todosSeleccionablesIds = useMemo(() => {
    if (esOperaciones) {
      return itemsVisibles
        .filter((item) => item.estado_ajuste_erp === "ENVIADO_A_OPERACIONES")
        .map((item) => item.id);
    }

    return itemsVisibles
      .filter((item) => item.estado_ajuste_erp === "SIN_AJUSTE")
      .map((item) => item.id);
  }, [itemsVisibles, esOperaciones]);

  function toggleSeleccion(id: number) {
    setSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function toggleSeleccionarTodos() {
    const mismos =
      seleccionados.length === todosSeleccionablesIds.length &&
      todosSeleccionablesIds.every((id) => seleccionados.includes(id));

    if (mismos) {
      setSeleccionados([]);
    } else {
      setSeleccionados(todosSeleccionablesIds);
    }
  }

  async function enviarAOperaciones() {
    if (seleccionados.length === 0) {
      alert("Selecciona al menos un consumo");
      return;
    }

    const marcas = reporteConsumo
      .filter((item) => seleccionados.includes(item.id))
      .map((item) => item.brand);

    const marcasUnicas = [...new Set(marcas)];

    if (marcasUnicas.length > 1) {
      alert("No puedes enviar diferentes marcas en una sola solicitud");
      return;
    }

    try {
      setEnviando(true);

      const res = await fetch(
        "http://localhost:3001/api/repuestos/movimientos/enviar-a-operaciones",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            movimiento_ids: seleccionados,
            enviado_por:
              currentUser?.nombre_completo ||
              currentUser?.usuario ||
              "REPUESTOS",
          }),
        },
      );

      const data = await res.json();

      if (!res.ok || !data?.ok) {
        alert(data?.error || "No se pudo enviar a Operaciones");
        return;
      }

      setSeleccionados([]);
      await cargarReporteConsumo();
      alert("Enviado a Operaciones");
    } catch (error) {
      console.error(error);
      alert("Error enviando a Operaciones");
    } finally {
      setEnviando(false);
    }
  }

  async function confirmarAjusteERP() {
    if (seleccionados.length === 0) {
      alert("Selecciona al menos un consumo");
      return;
    }

    if (!numeroAjuste.trim()) {
      alert("Debes indicar el número de ajuste");
      return;
    }

    try {
      setConfirmando(true);

      const res = await fetch(
        "http://localhost:3001/api/repuestos/movimientos/confirmar-ajuste",
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            movimiento_ids: seleccionados,
            numero_ajuste: numeroAjuste.trim(),
          }),
        },
      );

      const data = await res.json();

      if (!res.ok || !data?.ok) {
        alert(data?.error || "No se pudo confirmar el ajuste ERP");
        return;
      }

      setSeleccionados([]);
      setNumeroAjuste("");
      await cargarReporteConsumo();
      alert("Ajuste ERP confirmado");
    } catch (error) {
      console.error(error);
      alert("Error confirmando ajuste ERP");
    } finally {
      setConfirmando(false);
    }
  }

  async function consultarReporteGarantia() {
    try {
      const params = new URLSearchParams();
      params.append("marca", marcaGarantia);
      params.append("modoFecha", modoFechaGarantia);

      if (modoFechaGarantia === "MES_ANIO") {
        params.append("mes", mesGarantia);
        params.append("anio", anioGarantia);
      } else {
        if (!fechaDesdeGarantia || !fechaHastaGarantia) {
          alert("Debes indicar fecha desde y fecha hasta");
          return;
        }

        params.append("desde", fechaDesdeGarantia);
        params.append("hasta", fechaHastaGarantia);
      }

      setLoadingPreviewGarantia(true);

      const res = await fetch(
        `http://localhost:3001/api/reportes/garantia/preview?${params.toString()}`,
      );

      const data = await res.json();

      if (!res.ok || !data?.ok) {
        alert(data?.error || "No se pudo consultar el reporte");
        setPreviewGarantia([]);
        return;
      }

      setPreviewGarantia(Array.isArray(data.data) ? data.data : []);
    } catch (error) {
      console.error("Error consultando reporte garantía:", error);
      setPreviewGarantia([]);
      alert("Error consultando reporte garantía");
    } finally {
      setLoadingPreviewGarantia(false);
    }
  }

  async function descargarReporteGarantia() {
    try {
      const params = new URLSearchParams();

      params.append("marca", marcaGarantia);
      params.append("modoFecha", modoFechaGarantia);

      if (modoFechaGarantia === "MES_ANIO") {
        params.append("mes", mesGarantia);
        params.append("anio", anioGarantia);
      } else {
        if (!fechaDesdeGarantia || !fechaHastaGarantia) {
          alert("Debes indicar fecha desde y fecha hasta");
          return;
        }

        params.append("desde", fechaDesdeGarantia);
        params.append("hasta", fechaHastaGarantia);
      }

      const url = `http://localhost:3001/api/reportes/garantia/exportar?${params.toString()}`;

      const response = await fetch(url);

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        alert(data?.error || "No se pudo descargar el reporte");
        return;
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);

      const contentDisposition =
        response.headers.get("Content-Disposition") || "";
      const match = contentDisposition.match(/filename="(.+)"/);
      const fileName = match?.[1] || "reporte-garantia.xlsx";

      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();

      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error("Error descargando reporte garantía:", error);
      alert("Error descargando reporte garantía");
    }
  }

  function formatearFecha(fecha: string | null) {
    if (!fecha) return "---";

    try {
      return new Date(fecha).toLocaleDateString("es-CR");
    } catch {
      return fecha;
    }
  }

  function puedeSeleccionarse(item: ReporteConsumoItem) {
    if (esOperaciones) {
      return item.estado_ajuste_erp === "ENVIADO_A_OPERACIONES";
    }

    return item.estado_ajuste_erp === "SIN_AJUSTE";
  }

  function claseEstado(estado: string | null) {
    const valor = String(estado || "").toUpperCase();

    if (valor === "SIN_AJUSTE") {
      return "bg-slate-100 text-slate-600";
    }

    if (valor === "ENVIADO_A_OPERACIONES") {
      return "bg-amber-100 text-amber-700";
    }

    if (valor === "AJUSTADO_ERP") {
      return "bg-emerald-100 text-emerald-700";
    }

    return "bg-slate-100 text-slate-600";
  }

  return (
    <div className="flex-1 flex overflow-hidden bg-slate-50">
      <aside className="w-[280px] bg-white border-r border-slate-200 p-4 flex flex-col shrink-0">
        <div className="mb-4">
          <h2 className="text-lg font-black uppercase tracking-wide text-slate-900">
            Reportes
          </h2>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mt-1">
            Análisis y control
          </p>
        </div>

        <div className="space-y-2">
          <button
            onClick={() => setActiveSection("Reporte Garantía")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all ${
              activeSection === "Reporte Garantía"
                ? "bg-[#008CA8] text-white shadow-md"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <FileText size={18} />
            <span className="text-[12px] font-black uppercase tracking-wide leading-tight">
              Reporte Garantía
            </span>
          </button>

          <button
            onClick={() => setActiveSection("Reporte Panamá")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all ${
              activeSection === "Reporte Panamá"
                ? "bg-[#008CA8] text-white shadow-md"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <FileText size={18} />
            <span className="text-[12px] font-black uppercase tracking-wide leading-tight">
              Reporte Panamá
            </span>
          </button>

          <button
            onClick={() => setActiveSection("Reporte General")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all ${
              activeSection === "Reporte General"
                ? "bg-[#008CA8] text-white shadow-md"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <BarChart3 size={18} />
            <span className="text-[12px] font-black uppercase tracking-wide leading-tight">
              Reporte General
            </span>
          </button>

          <button
            onClick={() => setActiveSection("Repuestos usados")}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all ${
              activeSection === "Repuestos usados"
                ? "bg-[#008CA8] text-white shadow-md"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Package size={18} />
            <span className="text-[12px] font-black uppercase tracking-wide leading-tight">
              Repuestos usados
            </span>
          </button>
        </div>
      </aside>

      <section className="flex-1 overflow-auto">
        {activeSection === "Repuestos usados" ? (
          <div className="p-6">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div>
                  <h3 className="text-xl font-black uppercase tracking-[0.2em] italic text-slate-600">
                    Repuestos usados
                  </h3>
                  <p className="mt-2 text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">
                    {esOperaciones
                      ? "Pendientes de ajuste ERP"
                      : "Consumo registrado últimas 2 semanas"}
                  </p>
                </div>

                <div className="flex flex-col gap-3 xl:items-end">
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={toggleSeleccionarTodos}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-[11px] font-black uppercase tracking-wide text-slate-600 hover:bg-slate-100"
                    >
                      Seleccionar todos
                    </button>

                    {!esOperaciones && (
                      <button
                        onClick={enviarAOperaciones}
                        disabled={enviando || seleccionados.length === 0}
                        className="px-4 py-2 rounded-xl bg-[#008CA8] text-white text-[11px] font-black uppercase tracking-wide disabled:opacity-50"
                      >
                        {enviando ? "Enviando..." : "Enviar a Operaciones"}
                      </button>
                    )}
                  </div>

                  {esOperaciones && (
                    <div className="flex flex-wrap gap-2 xl:justify-end">
                      <input
                        type="text"
                        value={numeroAjuste}
                        onChange={(e) => setNumeroAjuste(e.target.value)}
                        placeholder="Número ajuste ERP"
                        className="h-10 min-w-[220px] rounded-xl border border-slate-300 px-3 text-[12px] font-semibold uppercase text-slate-700 outline-none focus:border-[#008CA8]"
                      />

                      <button
                        onClick={confirmarAjusteERP}
                        disabled={
                          confirmando ||
                          seleccionados.length === 0 ||
                          !numeroAjuste.trim()
                        }
                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-[11px] font-black uppercase tracking-wide disabled:opacity-50"
                      >
                        {confirmando
                          ? "Confirmando..."
                          : "Confirmar ajuste ERP"}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-6">
                <div className="mb-3">
                  <select
                    onChange={(e) => {
                      const value = e.target.value;

                      fetch(
                        `http://localhost:3001/api/repuestos/reporte-consumo?estado=${value}`,
                      )
                        .then((res) => res.json())
                        .then(setReporteConsumo);
                    }}
                    className="border border-slate-300 rounded px-2 py-1 text-xs font-semibold"
                  >
                    <option value="">Todos</option>
                    <option value="SIN_AJUSTE">SIN_AJUSTE</option>
                    <option value="ENVIADO_A_OPERACIONES">ENVIADO</option>
                    <option value="AJUSTADO_ERP">AJUSTADO</option>
                  </select>
                </div>

                <div className="grid grid-cols-[50px_130px_90px_minmax(260px,1.4fr)_70px_120px_190px_170px_150px_140px] gap-3 px-3 py-2 border-b bg-slate-100 text-[9px] font-black uppercase text-slate-400">
                  <div className="flex items-center justify-center">
                    <input
                      type="checkbox"
                      checked={
                        todosSeleccionablesIds.length > 0 &&
                        seleccionados.length === todosSeleccionablesIds.length
                      }
                      onChange={toggleSeleccionarTodos}
                    />
                  </div>
                  <div>Código</div>
                  <div>Marca</div>
                  <div>Descripción</div>
                  <div>Cant.</div>
                  <div>Ticket</div>
                  <div>Estado conciliación</div>
                  <div>Número ajuste</div>
                  <div>Fecha ajuste</div>
                  <div>Fecha consumo</div>
                </div>

                <div className="divide-y divide-slate-100">
                  {loading ? (
                    <div className="p-6 text-center text-[11px] font-black uppercase text-slate-400">
                      Cargando...
                    </div>
                  ) : itemsVisibles.length > 0 ? (
                    itemsVisibles.map((item) => {
                      const checked = seleccionados.includes(item.id);
                      const habilitado = puedeSeleccionarse(item);

                      return (
                        <div
                          key={item.id}
                          className="grid grid-cols-[50px_130px_90px_minmax(260px,1.4fr)_70px_120px_190px_170px_150px_140px] gap-3 px-3 py-3 text-[11px] font-black uppercase text-slate-700 items-center"
                        >
                          <div className="flex items-center justify-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={!habilitado}
                              onChange={() => toggleSeleccion(item.id)}
                            />
                          </div>

                          <div className="text-[#008CA8]">
                            {item.codigo || "---"}
                          </div>

                          <div className="text-center">
                            {item.brand || "---"}
                          </div>

                          <div className="truncate min-w-0">
                            {item.descripcion || "---"}
                          </div>

                          <div className="text-center">{item.cantidad}</div>

                          <div>{item.ticket_id || "---"}</div>

                          <div>
                            <span
                              className={`inline-flex px-2 py-1 rounded-lg text-[10px] font-black ${claseEstado(
                                item.estado_ajuste_erp,
                              )}`}
                            >
                              {item.estado_ajuste_erp || "---"}
                            </span>
                          </div>

                          <div>{item.numero_ajuste_erp || "---"}</div>

                          <div className="whitespace-nowrap">
                            {formatearFecha(item.fecha_ajuste_erp)}
                          </div>

                          <div className="whitespace-nowrap">
                            {formatearFecha(item.created_at)}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-6 text-center text-[11px] font-black uppercase text-slate-400">
                      Sin datos de consumo
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : activeSection === "Reporte Garantía" ? (
          <div className="p-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div>
                  <h3 className="text-xl font-black uppercase tracking-[0.2em] italic text-slate-600">
                    Reporte garantía
                  </h3>
                  <p className="mt-2 text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">
                    Consulta y exportación por marca y período
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={consultarReporteGarantia}
                    disabled={loadingPreviewGarantia}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-[#008CA8] text-[#008CA8] text-[11px] font-black uppercase tracking-wide hover:bg-[#008CA8]/5 disabled:opacity-50"
                  >
                    <Search size={16} />
                    {loadingPreviewGarantia ? "Consultando..." : "Consultar"}
                  </button>

                  <button
                    onClick={descargarReporteGarantia}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#008CA8] text-white text-[11px] font-black uppercase tracking-wide hover:opacity-95"
                  >
                    <Download size={16} />
                    Descargar
                  </button>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="border border-slate-200 rounded-xl p-4">
                  <h4 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-500 mb-4">
                    Filtros principales
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block mb-2 text-[11px] font-black uppercase tracking-wide text-slate-500">
                        Marca
                      </label>
                      <select
                        value={marcaGarantia}
                        onChange={(e) =>
                          setMarcaGarantia(e.target.value as MarcaGarantia)
                        }
                        className="w-full h-11 rounded-xl border border-slate-300 px-3 text-[12px] font-semibold uppercase text-slate-700 outline-none focus:border-[#008CA8]"
                      >
                        <option value="CARBONE">Carbone</option>
                        <option value="HOTECHE">Hoteche</option>
                        <option value="YATO">Yato</option>
                      </select>
                    </div>

                    <div>
                      <label className="block mb-2 text-[11px] font-black uppercase tracking-wide text-slate-500">
                        Modo fecha
                      </label>
                      <select
                        value={modoFechaGarantia}
                        onChange={(e) =>
                          setModoFechaGarantia(
                            e.target.value as ModoFechaGarantia,
                          )
                        }
                        className="w-full h-11 rounded-xl border border-slate-300 px-3 text-[12px] font-semibold uppercase text-slate-700 outline-none focus:border-[#008CA8]"
                      >
                        <option value="MES_ANIO">Mes / Año</option>
                        <option value="RANGO">Rango</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-4">
                  <h4 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-500 mb-4">
                    Período
                  </h4>

                  {modoFechaGarantia === "MES_ANIO" ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block mb-2 text-[11px] font-black uppercase tracking-wide text-slate-500">
                          Mes
                        </label>
                        <select
                          value={mesGarantia}
                          onChange={(e) => setMesGarantia(e.target.value)}
                          className="w-full h-11 rounded-xl border border-slate-300 px-3 text-[12px] font-semibold uppercase text-slate-700 outline-none focus:border-[#008CA8]"
                        >
                          {mesesDisponibles.map((mes) => (
                            <option key={mes.value} value={mes.value}>
                              {mes.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block mb-2 text-[11px] font-black uppercase tracking-wide text-slate-500">
                          Año
                        </label>
                        <select
                          value={anioGarantia}
                          onChange={(e) => setAnioGarantia(e.target.value)}
                          className="w-full h-11 rounded-xl border border-slate-300 px-3 text-[12px] font-semibold uppercase text-slate-700 outline-none focus:border-[#008CA8]"
                        >
                          {aniosDisponibles.map((anio) => (
                            <option key={anio} value={anio}>
                              {anio}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block mb-2 text-[11px] font-black uppercase tracking-wide text-slate-500">
                          Desde
                        </label>
                        <input
                          type="date"
                          value={fechaDesdeGarantia}
                          onChange={(e) =>
                            setFechaDesdeGarantia(e.target.value)
                          }
                          className="w-full h-11 rounded-xl border border-slate-300 px-3 text-[12px] font-semibold uppercase text-slate-700 outline-none focus:border-[#008CA8]"
                        />
                      </div>

                      <div>
                        <label className="block mb-2 text-[11px] font-black uppercase tracking-wide text-slate-500">
                          Hasta
                        </label>
                        <input
                          type="date"
                          value={fechaHastaGarantia}
                          onChange={(e) =>
                            setFechaHastaGarantia(e.target.value)
                          }
                          className="w-full h-11 rounded-xl border border-slate-300 px-3 text-[12px] font-semibold uppercase text-slate-700 outline-none focus:border-[#008CA8]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-6 border border-dashed border-slate-300 rounded-xl p-5 bg-slate-50">
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 text-[11px] font-black uppercase tracking-wide text-slate-500">
                  <div>
                    <span className="block text-slate-400 mb-1">Marca</span>
                    <span className="text-slate-700">{marcaGarantia}</span>
                  </div>

                  <div>
                    <span className="block text-slate-400 mb-1">Modo</span>
                    <span className="text-slate-700">
                      {modoFechaGarantia === "MES_ANIO" ? "MES / AÑO" : "RANGO"}
                    </span>
                  </div>

                  <div>
                    <span className="block text-slate-400 mb-1">Mes / Año</span>
                    <span className="text-slate-700">
                      {modoFechaGarantia === "MES_ANIO"
                        ? `${mesGarantia}/${anioGarantia}`
                        : "---"}
                    </span>
                  </div>

                  <div>
                    <span className="block text-slate-400 mb-1">
                      Desde / Hasta
                    </span>
                    <span className="text-slate-700">
                      {modoFechaGarantia === "RANGO"
                        ? `${fechaDesdeGarantia || "---"} / ${fechaHastaGarantia || "---"}`
                        : "---"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b bg-slate-100 flex items-center justify-between">
                  <h4 className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-500">
                    Vista previa
                  </h4>
                  <span className="text-[11px] font-black uppercase tracking-wide text-slate-400">
                    {previewGarantia.length} registros
                  </span>
                </div>

                {loadingPreviewGarantia ? (
                  <div className="p-8 text-center text-[11px] font-black uppercase text-slate-400">
                    Consultando...
                  </div>
                ) : previewGarantia.length === 0 ? (
                  <div className="p-8 text-center text-[11px] font-black uppercase text-slate-400">
                    Sin datos para mostrar
                  </div>
                ) : (
                  <div className="overflow-auto">
                    <div className="min-w-[1500px]">
                      <div className="grid grid-cols-[80px_90px_60px_90px_100px_170px_100px_190px_160px_100px] gap-1 px-2 py-2 border-b bg-slate-100 text-[9px] font-black uppercase text-slate-500 leading-tight">
                        <div># Caso</div>
                        <div>Tipo llamada</div>
                        <div>Marca</div>
                        <div>Código equipo</div>
                        <div>Número serie</div>
                        <div>Descripción equipo</div>
                        <div>Issue</div>
                        <div>Diagnóstico</div>
                        <div>Solución</div>
                        <div>Foto</div>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {previewGarantia.map((item, index) => (
                          <div
                            key={`${item.id}-${index}`}
                            className="grid grid-cols-[80px_90px_60px_90px_100px_170px_100px_190px_160px_100px] gap-1 px-2 py-2 text-[10px] font-semibold text-slate-700 items-center leading-tight"
                          >
                            <div className="font-black text-[#008CA8]">
                              {item.id || "---"}
                            </div>

                            <div>{item.tipo_llamada || "GARANTIA"}</div>

                            <div>{item.brand || "---"}</div>

                            <div>{item.product_code || "---"}</div>

                            <div>{item.serial_number || "---"}</div>

                            <div>{item.producto_descripcion || "---"}</div>

                            <div>{item.falla || "---"}</div>

                            <div>{item.diagnostico || "---"}</div>

                            <div>{item.solucion || "---"}</div>

                            <div className="flex justify-end">
                              {item.foto_equipo_url ? (
                                <img
                                  src={`http://localhost:3001/${String(item.foto_equipo_url).replace(/^\/+/, "")}`}
                                  alt={item.id}
                                  className="w-[72px] h-[54px] object-cover rounded-md border border-slate-200 bg-slate-50"
                                />
                              ) : (
                                <div className="w-[72px] h-[54px] rounded-md border border-dashed border-slate-200 bg-slate-50 flex items-center justify-center text-[8px] font-black uppercase text-slate-300">
                                  Sin foto
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : activeSection === "Reporte General" ? (
          <ReporteGeneral />
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 px-6">
            <h3 className="text-xl font-black uppercase tracking-[0.2em] italic text-slate-600 text-center">
              {activeSection}
            </h3>
            <p className="mt-3 text-[11px] font-black uppercase tracking-[0.25em] opacity-50 text-center">
              módulo en desarrollo
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
