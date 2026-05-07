"use client";

import { useMemo, useState } from "react";
import {
  Shield,
  Plus,
  Pencil,
  Save,
  X,
  KeyRound,
} from "lucide-react";

type Rol = {
  id: number;
  nombre_rol: string;
  descripcion: string;
  activo: boolean;
  permisos: string[];
};

type FormState = {
  nombre_rol: string;
  descripcion: string;
  activo: boolean;
  permisos: string[];
};

const ROLES_MOCK: Rol[] = [
  {
    id: 1,
    nombre_rol: "Administrador",
    descripcion: "Acceso total al sistema",
    activo: true,
    permisos: ["Usuarios", "Roles", "Tickets", "Configuración"],
  },
  {
    id: 2,
    nombre_rol: "Asistente",
    descripcion: "Gestión operativa y atención inicial",
    activo: true,
    permisos: ["Tickets", "Clientes", "Recepción"],
  },
  {
    id: 3,
    nombre_rol: "Técnico",
    descripcion: "Diagnóstico y reparación",
    activo: true,
    permisos: ["Mis tickets", "Diagnóstico", "Reparación"],
  },
  {
    id: 4,
    nombre_rol: "Consulta",
    descripcion: "Solo visualización",
    activo: false,
    permisos: ["Ver tickets"],
  },
];

const PERMISOS_DISPONIBLES = [
  "Usuarios",
  "Roles",
  "Tickets",
  "Configuración",
  "Clientes",
  "Recepción",
  "Mis tickets",
  "Diagnóstico",
  "Reparación",
  "Ver tickets",
];

const FORM_INICIAL: FormState = {
  nombre_rol: "",
  descripcion: "",
  activo: true,
  permisos: [],
};

export default function RolesPanel() {
  const [roles, setRoles] = useState<Rol[]>(ROLES_MOCK);
  const [guardando, setGuardando] = useState(false);
  const [busquedaRol, setBusquedaRol] = useState("");

  const [selectedRole, setSelectedRole] = useState<Rol | null>(
    ROLES_MOCK[0] || null,
  );
  const [modo, setModo] = useState<"view" | "edit" | "create">("view");
  const [form, setForm] = useState<FormState>(FORM_INICIAL);

  function iniciarNuevoRol() {
    setModo("create");
    setSelectedRole(null);
    setForm(FORM_INICIAL);
  }

  function seleccionarRol(rol: Rol) {
    setSelectedRole(rol);
    setModo("view");
    setForm(FORM_INICIAL);
  }

  function iniciarEdicion() {
    if (!selectedRole) return;

    setForm({
      nombre_rol: selectedRole.nombre_rol || "",
      descripcion: selectedRole.descripcion || "",
      activo: selectedRole.activo ?? true,
      permisos: selectedRole.permisos || [],
    });

    setModo("edit");
  }

  function cancelarEdicion() {
    setModo(selectedRole ? "view" : "create");
    setForm(FORM_INICIAL);
  }

  function togglePermiso(permiso: string) {
    setForm((prev) => ({
      ...prev,
      permisos: prev.permisos.includes(permiso)
        ? prev.permisos.filter((p) => p !== permiso)
        : [...prev.permisos, permiso],
    }));
  }

  async function guardarRol() {
    if (!form.nombre_rol.trim()) {
      alert("Debes ingresar el nombre del rol");
      return;
    }

    if (!form.descripcion.trim()) {
      alert("Debes ingresar una descripción");
      return;
    }

    try {
      setGuardando(true);

      if (modo === "create") {
        const nuevoRol: Rol = {
          id: Date.now(),
          nombre_rol: form.nombre_rol.trim(),
          descripcion: form.descripcion.trim(),
          activo: form.activo,
          permisos: form.permisos,
        };

        const nuevosRoles = [...roles, nuevoRol];
        setRoles(nuevosRoles);
        setSelectedRole(nuevoRol);
      }

      if (modo === "edit" && selectedRole) {
        const rolesActualizados = roles.map((r) =>
          r.id === selectedRole.id
            ? {
                ...r,
                nombre_rol: form.nombre_rol.trim(),
                descripcion: form.descripcion.trim(),
                activo: form.activo,
                permisos: form.permisos,
              }
            : r,
        );

        setRoles(rolesActualizados);

        const actualizado =
          rolesActualizados.find((r) => r.id === selectedRole.id) || null;
        setSelectedRole(actualizado);
      }

      setModo("view");
      setForm(FORM_INICIAL);
    } catch (error) {
      console.error("Error guardando rol:", error);
      alert("Ocurrió un error al guardar el rol");
    } finally {
      setGuardando(false);
    }
  }

  const totalRoles = roles.length;
  const rolesActivos = roles.filter((r) => r.activo).length;
  const rolesInactivos = roles.filter((r) => !r.activo).length;

  const rolesFiltrados = useMemo(() => {
    const texto = busquedaRol.trim().toLowerCase();

    if (!texto) return roles;

    return roles.filter((r) => {
      const nombreRol = (r.nombre_rol || "").toLowerCase();
      const descripcion = (r.descripcion || "").toLowerCase();

      return nombreRol.includes(texto) || descripcion.includes(texto);
    });
  }, [roles, busquedaRol]);

  const panelTitle = useMemo(() => {
    if (modo === "create") return "Nuevo rol";
    if (modo === "edit") return "Editar rol";
    return selectedRole ? "Detalle de rol" : "Roles";
  }, [modo, selectedRole]);

  return (
    <div className="p-4 md:p-5 bg-slate-50 min-h-full space-y-4">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm px-4 py-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-black uppercase tracking-wide text-slate-900">
              Roles
            </h2>
            <p className="text-[10px] md:text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400 mt-0.5">
              Perfiles, activación y permisos del sistema
            </p>
          </div>

          <div className="flex items-stretch gap-2 flex-wrap lg:flex-nowrap">
            <MiniStat label="Total" value={totalRoles} />
            <MiniStat label="Activos" value={rolesActivos} />
            <MiniStat label="Inactivos" value={rolesInactivos} />

            <button
              onClick={iniciarNuevoRol}
              className="ml-auto inline-flex items-center justify-center gap-2 px-5 h-[56px] rounded-xl bg-[#008CA8] text-white text-[11px] font-black uppercase tracking-[0.18em] shadow-sm min-w-[170px]"
            >
              <Plus size={15} />
              Nuevo rol
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[550px_minmax(0,1fr)] gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-white">
            <div className="flex items-center gap-3">
              <h3 className="text-[12px] font-black uppercase tracking-[0.18em] text-slate-800 whitespace-nowrap">
                Lista de roles
              </h3>

              <input
                value={busquedaRol}
                onChange={(e) => setBusquedaRol(e.target.value)}
                placeholder="Buscar nombre o descripción"
                className="flex-1 min-w-0 border border-slate-300 rounded-xl px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#008CA8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-[1.4fr_1.6fr_auto] gap-3 px-4 py-2 border-b border-slate-200 bg-slate-50 text-[9px] font-black uppercase tracking-[0.16em] text-slate-500">
            <div>Rol</div>
            <div>Descripción</div>
            <div className="text-right">Estado</div>
          </div>

          <div className="max-h-[720px] overflow-y-auto">
            {rolesFiltrados.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-[11px] font-black uppercase tracking-[0.18em]">
                {roles.length === 0
                  ? "No hay roles registrados"
                  : "No se encontraron roles"}
              </div>
            ) : (
              rolesFiltrados.map((r) => {
                const activo = selectedRole?.id === r.id && modo !== "create";

                return (
                  <button
                    key={r.id}
                    onClick={() => seleccionarRol(r)}
                    className={`w-full text-left px-4 py-2.5 border-b border-slate-100 transition ${
                      activo ? "bg-cyan-50" : "bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="grid grid-cols-[1.4fr_1.6fr_auto] items-center gap-3">
                      <div className="min-w-0 text-[12px] font-black uppercase text-slate-900 truncate">
                        {r.nombre_rol}
                      </div>

                      <div className="min-w-0 text-[11px] font-bold text-slate-500 truncate">
                        {r.descripcion}
                      </div>

                      <span
                        className={`shrink-0 px-2 py-1 rounded-full text-[9px] font-black uppercase tracking-wide ${
                          r.activo
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {r.activo ? "Activo" : "Inactivo"}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden min-h-[520px]">
          <div className="px-5 py-4 bg-black">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-white text-sm font-black uppercase tracking-[0.18em]">
                  {panelTitle}
                </h3>
                <p className="text-cyan-400 text-[10px] font-black uppercase tracking-[0.18em] mt-1">
                  {modo === "create"
                    ? "Creación de rol y preparación de permisos"
                    : modo === "edit"
                      ? "Modifica datos, estado y permisos del rol"
                      : "Consulta y administra el rol seleccionado"}
                </p>
              </div>

              {selectedRole && modo === "view" && (
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${
                    selectedRole.activo
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                      : "bg-slate-500/20 text-slate-300 border border-slate-500/30"
                  }`}
                >
                  {selectedRole.activo ? "Activo" : "Inactivo"}
                </span>
              )}
            </div>
          </div>

          <div className="p-5">
            {modo === "create" || modo === "edit" ? (
              <div className="space-y-5">
                <InfoBox />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <input
                    value={form.nombre_rol}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        nombre_rol: e.target.value,
                      }))
                    }
                    placeholder="Nombre del rol"
                    className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm font-semibold outline-none focus:border-[#008CA8]"
                  />

                  <input
                    value={form.descripcion}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        descripcion: e.target.value,
                      }))
                    }
                    placeholder="Descripción del rol"
                    className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm font-semibold outline-none focus:border-[#008CA8]"
                  />
                </div>

                <div className="space-y-3">
                  <FieldLabel
                    label="Permisos del rol"
                    icon={<KeyRound size={14} />}
                  />

                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 w-full">
                    {PERMISOS_DISPONIBLES.map((permiso) => {
                      const checked = form.permisos.includes(permiso);

                      return (
                        <label
                          key={permiso}
                          className={`flex items-center gap-3 rounded-xl border px-4 py-3 cursor-pointer transition ${
                            checked
                              ? "border-[#008CA8] bg-cyan-50"
                              : "border-slate-200 bg-white hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePermiso(permiso)}
                            className="h-4 w-4 accent-[#008CA8]"
                          />
                          <span className="text-[12px] font-black uppercase tracking-wide text-slate-700">
                            {permiso}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2 w-full">
                  <button
                    onClick={guardarRol}
                    disabled={guardando}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#008CA8] text-white text-[12px] font-black uppercase tracking-[0.18em] disabled:opacity-60"
                  >
                    <Save size={16} />
                    {guardando
                      ? "Guardando..."
                      : modo === "create"
                        ? "Crear rol"
                        : "Guardar cambios"}
                  </button>

                  <button
                    onClick={cancelarEdicion}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-200 text-slate-700 text-[12px] font-black uppercase tracking-[0.18em]"
                  >
                    <X size={16} />
                    Cancelar
                  </button>

                  {modo === "edit" && (
                    <label className="ml-auto inline-flex items-center gap-3 rounded-xl border border-slate-800 bg-black px-4 py-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.activo}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            activo: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 accent-[#008CA8]"
                      />
                      <div className="flex flex-col">
                        <span className="text-[12px] font-black uppercase tracking-wide text-white">
                          Rol activo
                        </span>
                      </div>
                    </label>
                  )}
                </div>
              </div>
            ) : selectedRole ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <DetailCard
                    label="Nombre del rol"
                    value={selectedRole.nombre_rol}
                  />
                  <DetailCard
                    label="Descripción"
                    value={selectedRole.descripcion}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <DetailCard
                    label="Estado"
                    value={selectedRole.activo ? "Activo" : "Inactivo"}
                    tone={selectedRole.activo ? "success" : "neutral"}
                  />
                  <DetailCard label="ID" value={String(selectedRole.id)} />
                </div>

                <div className="space-y-3">
                  <FieldLabel
                    label="Permisos asignados"
                    icon={<KeyRound size={14} />}
                  />
                  <div className="flex flex-wrap gap-2">
                    {(selectedRole.permisos || []).map((permiso) => (
                      <span
                        key={permiso}
                        className="px-3 py-1.5 rounded-full bg-slate-200 text-slate-700 text-[11px] font-black uppercase tracking-wide"
                      >
                        {permiso}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    onClick={iniciarEdicion}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-50 text-blue-700 text-[12px] font-black uppercase tracking-[0.18em]"
                  >
                    <Pencil size={16} />
                    Editar
                  </button>
                </div>
              </div>
            ) : (
              <div className="h-[420px] flex items-center justify-center text-center text-slate-400">
                <div>
                  <p className="text-sm font-black uppercase tracking-[0.18em] text-slate-500">
                    Selecciona un rol
                  </p>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] mt-2">
                    o crea uno nuevo desde el botón superior
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 h-[56px] min-w-[112px] flex flex-col justify-center">
      <div className="text-lg leading-none font-black text-slate-900">
        {value}
      </div>
      <div className="text-[9px] font-black uppercase tracking-[0.16em] text-slate-500 mt-1">
        {label}
      </div>
    </div>
  );
}

function FieldLabel({
  label,
  icon,
}: {
  label: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      {icon ? <span className="text-slate-400">{icon}</span> : null}
      <span className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-500">
        {label}
      </span>
    </div>
  );
}

function InfoBox() {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500 mb-2">
        Impacto en base de datos
      </p>
      <div className="space-y-1 text-[12px] font-semibold text-slate-600">
        <div>• Datos del rol → tabla `roles`</div>
        <div>• Estado del rol → tabla `roles`</div>
        <div>• Permisos del rol → integración futura</div>
      </div>
    </div>
  );
}

function DetailCard({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "success" | "neutral";
}) {
  const toneClass =
    tone === "success"
      ? "bg-emerald-50 border-emerald-200 text-emerald-700"
      : tone === "neutral"
        ? "bg-slate-50 border-slate-200 text-slate-700"
        : "bg-white border-slate-200 text-slate-900";

  return (
    <div className={`rounded-xl border p-4 ${toneClass}`}>
      <div className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 mb-2">
        {label}
      </div>
      <div className="text-sm font-black uppercase break-words">
        {value || "---"}
      </div>
    </div>
  );
}