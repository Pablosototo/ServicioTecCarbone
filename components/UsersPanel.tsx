  "use client";

import { useEffect, useMemo, useState } from "react";
import {
  UserPlus,
  Pencil,
  Save,
  X,
  ShieldCheck,
} from "lucide-react";

type Rol = {
  id: number;
  nombre_rol: string;
};

type Usuario = {
  id: number;
  nombre_completo: string;
  nombre_usuario: string;
  email: string;
  activo: boolean;
  roles: Rol[];
};

type FormState = {
  nombre_completo: string;
  nombre_usuario: string;
  email: string;
  password: string;
  activo: boolean;
  roles: number[];
};

const FORM_INICIAL: FormState = {
  nombre_completo: "",
  nombre_usuario: "",
  email: "",
  password: "",
  activo: true,
  roles: [],
};

export default function UsersPanel() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [roles, setRoles] = useState<Rol[]>([]);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [busquedaUsuario, setBusquedaUsuario] = useState("");

  const [selectedUser, setSelectedUser] = useState<Usuario | null>(null);
  const [modo, setModo] = useState<"view" | "edit" | "create">("view");
  const [form, setForm] = useState<FormState>(FORM_INICIAL);

  useEffect(() => {
    cargarData();
  }, []);

  async function cargarData() {
    try {
      setLoading(true);

      const [usuariosRes, rolesRes] = await Promise.all([
        fetch("http://localhost:3001/usuarios"),
        fetch("http://localhost:3001/roles"),
      ]);

      const usuariosData = await usuariosRes.json();
      const rolesData = await rolesRes.json();

      setUsuarios(usuariosData);
      setRoles(rolesData);

      if (!selectedUser && usuariosData.length > 0) {
        setSelectedUser(usuariosData[0]);
      } else if (selectedUser) {
        const refreshedSelected = usuariosData.find(
          (u: Usuario) => u.id === selectedUser.id,
        );
        setSelectedUser(refreshedSelected || usuariosData[0] || null);
      }
    } catch (error) {
      console.error("Error cargando usuarios/roles:", error);
    } finally {
      setLoading(false);
    }
  }

  function iniciarNuevoUsuario() {
    setModo("create");
    setSelectedUser(null);
    setForm(FORM_INICIAL);
  }

  function seleccionarUsuario(usuario: Usuario) {
    setSelectedUser(usuario);
    setModo("view");
    setForm(FORM_INICIAL);
  }

  function iniciarEdicion() {
    if (!selectedUser) return;

    setForm({
      nombre_completo: selectedUser.nombre_completo || "",
      nombre_usuario: selectedUser.nombre_usuario || "",
      email: selectedUser.email || "",
      password: "",
      activo: selectedUser.activo ?? true,
      roles: (selectedUser.roles || []).map((r) => r.id),
    });

    setModo("edit");
  }

  function cancelarEdicion() {
    setModo(selectedUser ? "view" : "create");
    setForm(FORM_INICIAL);
  }

  const rolAsistente = roles.find((r) => r.nombre_rol === "Asistente");
  const rolAdministrador = roles.find((r) => r.nombre_rol === "Administrador");

  const usuarioConRolAsistente = usuarios.find((u) =>
    u.roles?.some((r) => r.nombre_rol === "Asistente"),
  );

  const puedeUsarRolAsistente = (usuarioId?: number | null) => {
    if (!rolAsistente) return true;
    if (!usuarioConRolAsistente) return true;
    return usuarioConRolAsistente.id === usuarioId;
  };

  const usuarioConRolAdministrador = usuarios.find((u) =>
    u.roles?.some((r) => r.nombre_rol === "Administrador"),
  );

  const puedeUsarRolAdministrador = (usuarioId?: number | null) => {
    if (!rolAdministrador) return true;
    if (!usuarioConRolAdministrador) return true;
    return usuarioConRolAdministrador.id === usuarioId;
  };

  function toggleRol(rolId: number) {
    const esRolAsistente = rolAsistente?.id === rolId;
    const esRolAdministrador = rolAdministrador?.id === rolId;
    const usuarioEditandoId = modo === "edit" ? selectedUser?.id : null;

    if (esRolAsistente && !puedeUsarRolAsistente(usuarioEditandoId)) {
      alert("Ya existe un usuario con el rol Asistente");
      return;
    }

    if (esRolAdministrador && !puedeUsarRolAdministrador(usuarioEditandoId)) {
      alert("Ya existe un usuario con el rol Administrador");
      return;
    }

    setForm((prev) => ({
      ...prev,
      roles: prev.roles.includes(rolId)
        ? prev.roles.filter((id) => id !== rolId)
        : [...prev.roles, rolId],
    }));
  }

  async function guardarUsuario() {
    if (!form.nombre_usuario.trim()) {
      alert("Debes ingresar el nombre de usuario");
      return;
    }

    if (!form.email.trim()) {
      alert("Debes ingresar el email");
      return;
    }

    if (modo === "create" && !form.password.trim()) {
      alert("Debes ingresar la contraseña para el usuario nuevo");
      return;
    }

    if (form.roles.length === 0) {
      alert("Debes asignar al menos un rol");
      return;
    }

    try {
      setGuardando(true);

      let res: Response;

      if (modo === "create") {
        res = await fetch("http://localhost:3001/usuarios", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            nombre_completo: form.nombre_completo,
            nombre_usuario: form.nombre_usuario,
            email: form.email,
            password: form.password,
            roles: form.roles,
          }),
        });
      } else if (modo === "edit" && selectedUser) {
        res = await fetch(`http://localhost:3001/usuarios/${selectedUser.id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            nombre_completo: form.nombre_completo,
            nombre_usuario: form.nombre_usuario,
            email: form.email,
            password: form.password,
            activo: form.activo,
            roles: form.roles,
          }),
        });
      } else {
        return;
      }

      if (!res.ok) {
        const errorText = await res.text();
        console.error("Error guardando usuario:", errorText);
        alert("No se pudo guardar el usuario");
        return;
      }

      await cargarData();

      if (modo === "create") {
        const usuariosActualizados = await fetch(
          "http://localhost:3001/usuarios",
        );
        const data = await usuariosActualizados.json();
        setUsuarios(data);
        const nuevo = data[data.length - 1];
        if (nuevo) setSelectedUser(nuevo);
      }

      setModo("view");
      setForm(FORM_INICIAL);
    } catch (error) {
      console.error("Error guardando usuario:", error);
      alert("Ocurrió un error al guardar");
    } finally {
      setGuardando(false);
    }
  }

  const totalUsuarios = usuarios.length;
  const usuariosActivos = usuarios.filter((u) => u.activo).length;
  const usuariosInactivos = usuarios.filter((u) => !u.activo).length;

  const usuariosFiltrados = useMemo(() => {
    const texto = busquedaUsuario.trim().toLowerCase();

    if (!texto) return usuarios;

    return usuarios.filter((u) => {
      const nombreCompleto = (u.nombre_completo || "").toLowerCase();
      const nombreUsuario = (u.nombre_usuario || "").toLowerCase();

      return (
        nombreCompleto.includes(texto) || nombreUsuario.includes(texto)
      );
    });
  }, [usuarios, busquedaUsuario]);

  const panelTitle = useMemo(() => {
    if (modo === "create") return "Nuevo usuario";
    if (modo === "edit") return "Editar usuario";
    return selectedUser ? "Detalle de usuario" : "Usuarios";
  }, [modo, selectedUser]);

  return (
    <div className="p-4 md:p-5 bg-slate-50 min-h-full space-y-4">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm px-4 py-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-black uppercase tracking-wide text-slate-900">
              Usuarios
            </h2>
            <p className="text-[10px] md:text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400 mt-0.5">
              Accesos, roles y estado del sistema
            </p>
          </div>

          <div className="flex items-stretch gap-2 flex-wrap lg:flex-nowrap">
            <MiniStat label="Total" value={totalUsuarios} />
            <MiniStat label="Activos" value={usuariosActivos} />
            <MiniStat label="Inactivos" value={usuariosInactivos} />

            <button
              onClick={iniciarNuevoUsuario}
              className="ml-auto inline-flex items-center justify-center gap-2 px-5 h-[56px] rounded-xl bg-[#008CA8] text-white text-[11px] font-black uppercase tracking-[0.18em] shadow-sm min-w-[170px]"
            >
              <UserPlus size={15} />
              Nuevo usuario
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[550px_minmax(0,1fr)] gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-white">
            <div className="flex items-center gap-3">
              <h3 className="text-[12px] font-black uppercase tracking-[0.18em] text-slate-800 whitespace-nowrap">
                Lista de usuarios
              </h3>

              <input
                value={busquedaUsuario}
                onChange={(e) => setBusquedaUsuario(e.target.value)}
                placeholder="Buscar nombre o usuario"
                className="flex-1 min-w-0 border border-slate-300 rounded-xl px-3 py-2 text-[12px] font-semibold outline-none focus:border-[#008CA8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-[1.6fr_1.2fr_1fr_auto] gap-3 px-4 py-2 border-b border-slate-200 bg-slate-50 text-[9px] font-black uppercase tracking-[0.16em] text-slate-500">
            <div>Nombre</div>
            <div>Usuario</div>
            <div>Rol</div>
            <div className="text-right">Estado</div>
          </div>

          <div className="max-h-[720px] overflow-y-auto">
            {loading ? (
              <div className="p-6 text-center text-slate-400 text-[11px] font-black uppercase tracking-[0.18em]">
                Cargando usuarios...
              </div>
            ) : usuariosFiltrados.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-[11px] font-black uppercase tracking-[0.18em]">
                {usuarios.length === 0
                  ? "No hay usuarios registrados"
                  : "No se encontraron usuarios"}
              </div>
            ) : (
              usuariosFiltrados.map((u) => {
                const activo = selectedUser?.id === u.id && modo !== "create";
                const rolPrincipal = u.roles?.[0]?.nombre_rol || "Sin rol";

                return (
                  <button
                    key={u.id}
                    onClick={() => seleccionarUsuario(u)}
                    className={`w-full text-left px-4 py-2.5 border-b border-slate-100 transition ${
                      activo ? "bg-cyan-50" : "bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="grid grid-cols-[1.6fr_1.2fr_1fr_auto] items-center gap-3">
                      <div className="min-w-0 text-[12px] font-black uppercase text-slate-900 truncate">
                        {u.nombre_completo || u.nombre_usuario}
                      </div>

                      <div className="min-w-0 text-[11px] font-bold uppercase text-slate-500 truncate">
                        {u.nombre_usuario}
                      </div>

                      <div className="min-w-0 text-[11px] font-black uppercase text-slate-600 truncate">
                        {rolPrincipal}
                      </div>

                      <span
                        className={`shrink-0 px-2 py-1 rounded-full text-[9px] font-black uppercase tracking-wide ${
                          u.activo
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {u.activo ? "Activo" : "Inactivo"}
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
                    ? "Creación de usuario y asignación de roles"
                    : modo === "edit"
                      ? "Modifica roles, estado y datos del usuario"
                      : "Consulta y administra el usuario seleccionado"}
                </p>
              </div>

              {selectedUser && modo === "view" && (
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${
                    selectedUser.activo
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                      : "bg-slate-500/20 text-slate-300 border border-slate-500/30"
                  }`}
                >
                  {selectedUser.activo ? "Activo" : "Inactivo"}
                </span>
              )}
            </div>
          </div>

          <div className="p-5">
            {modo === "create" || modo === "edit" ? (
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <FieldLabel label="Nombre completo" />
                    <input
                      value={form.nombre_completo}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          nombre_completo: e.target.value,
                        }))
                      }
                      placeholder="Nombre completo"
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm font-semibold outline-none focus:border-[#008CA8]"
                    />
                  </div>

                  <div className="space-y-2">
                    <FieldLabel label="Usuario" />
                    <input
                      value={form.nombre_usuario}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          nombre_usuario: e.target.value,
                        }))
                      }
                      placeholder="Nombre de usuario"
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm font-semibold outline-none focus:border-[#008CA8]"
                    />
                  </div>

                  <div className="space-y-2">
                    <FieldLabel label="Email" />
                    <input
                      value={form.email}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          email: e.target.value,
                        }))
                      }
                      placeholder="correo@empresa.com"
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm font-semibold outline-none focus:border-[#008CA8]"
                    />
                  </div>

                  <div className="space-y-2">
                    <FieldLabel
                      label={
                        modo === "edit" ? "Password (opcional)" : "Password"
                      }
                    />
                    <input
                      type="password"
                      value={form.password}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          password: e.target.value,
                        }))
                      }
                      placeholder={
                        modo === "edit"
                          ? "Dejar vacío para conservar la actual"
                          : "Contraseña"
                      }
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm font-semibold outline-none focus:border-[#008CA8]"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <FieldLabel
                    label="Roles de acceso"
                    icon={<ShieldCheck size={14} />}
                  />

                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 w-full">
                    {roles.map((rol) => {
                      const checked = form.roles.includes(rol.id);
                      const esRolAsistente = rol.nombre_rol === "Asistente";
                      const esRolAdministrador =
                        rol.nombre_rol === "Administrador";
                      const usuarioEditandoId =
                        modo === "edit" ? selectedUser?.id : null;

                      const bloqueadoAsistente =
                        esRolAsistente &&
                        !checked &&
                        !puedeUsarRolAsistente(usuarioEditandoId);

                      const bloqueadoAdministrador =
                        esRolAdministrador &&
                        !checked &&
                        !puedeUsarRolAdministrador(usuarioEditandoId);

                      const bloqueado =
                        bloqueadoAsistente || bloqueadoAdministrador;

                      return (
                        <label
                          key={rol.id}
                          className={`flex items-center gap-3 rounded-xl border px-4 py-3 transition ${
                            bloqueado
                              ? "border-red-200 bg-red-50 opacity-60 cursor-not-allowed"
                              : checked
                                ? "border-[#008CA8] bg-cyan-50 cursor-pointer"
                                : "border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={bloqueado}
                            onChange={() => toggleRol(rol.id)}
                            className="h-4 w-4 accent-[#008CA8]"
                          />
                          <div className="flex flex-col leading-tight">
                            <span className="text-[12px] font-black uppercase tracking-wide text-slate-700">
                              {rol.nombre_rol}
                            </span>

                            {bloqueadoAsistente && (
                              <span className="text-[9px] font-black uppercase tracking-wide text-red-500">
                                Asistente ya asignado
                              </span>
                            )}

                            {bloqueadoAdministrador && (
                              <span className="text-[9px] font-black uppercase tracking-wide text-red-500">
                                Administrador ya asignado
                              </span>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {usuarioConRolAsistente && (
                  <div className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
                    Asistente actual:{" "}
                    {usuarioConRolAsistente.nombre_completo ||
                      usuarioConRolAsistente.nombre_usuario}
                  </div>
                )}

                {usuarioConRolAdministrador && (
                  <div className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
                    Administrador actual:{" "}
                    {usuarioConRolAdministrador.nombre_completo ||
                      usuarioConRolAdministrador.nombre_usuario}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-2 w-full">
                  <button
                    onClick={guardarUsuario}
                    disabled={guardando}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#008CA8] text-white text-[12px] font-black uppercase tracking-[0.18em] disabled:opacity-60"
                  >
                    <Save size={16} />
                    {guardando
                      ? "Guardando..."
                      : modo === "create"
                        ? "Crear usuario"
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
                          Usuario activo
                        </span>
                      </div>
                    </label>
                  )}
                </div>
              </div>
            ) : selectedUser ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <DetailCard
                    label="Usuario"
                    value={selectedUser.nombre_usuario}
                  />
                  <DetailCard label="Email" value={selectedUser.email} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <DetailCard
                    label="Estado"
                    value={selectedUser.activo ? "Activo" : "Inactivo"}
                    tone={selectedUser.activo ? "success" : "neutral"}
                  />
                  <DetailCard label="ID" value={String(selectedUser.id)} />
                </div>

                <div className="space-y-3">
                  <FieldLabel
                    label="Roles asignados"
                    icon={<ShieldCheck size={14} />}
                  />
                  <div className="flex flex-wrap gap-2">
                    {(selectedUser.roles || []).map((r) => (
                      <span
                        key={r.id}
                        className="px-3 py-1.5 rounded-full bg-slate-200 text-slate-700 text-[11px] font-black uppercase tracking-wide"
                      >
                        {r.nombre_rol}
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
                    Selecciona un usuario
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