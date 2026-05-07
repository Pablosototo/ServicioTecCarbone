"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogIn, User, Lock } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();

  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const sesion = localStorage.getItem("usuario");

    if (sesion) {
      router.push("/");
    }
  }, [router]);

  const handleLogin = async () => {
    setError("");
    setLoading(true);

    try {
      const res = await fetch("http://localhost:3001/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ usuario, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Error al iniciar sesión");
        setLoading(false);
        return;
      }

      localStorage.setItem("usuario", JSON.stringify(data));
      router.push("/");
    } catch (err) {
      setError("No se pudo conectar con el servidor");
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950 flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-black px-8 py-6 border-b border-white/10">
          <div className="flex items-center gap-4">
            <img src="/Logo-negro.png" alt="Logo Carbone" />
            <div>
              <h1 className="text-cyan-400 text-lg font-black uppercase italic tracking-wide">
                Carbone Service
              </h1>
              <p className="text-white/70 text-xs font-bold uppercase tracking-[0.2em]">
                Ticket System
              </p>
            </div>
          </div>
        </div>

        <div className="px-8 py-8">
          <div className="mb-6">
            <h2 className="text-slate-900 text-2xl font-black uppercase">
              Iniciar sesión
            </h2>
            <p className="text-slate-500 text-sm mt-1">
              Ingresa con tu usuario y contraseña
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-black uppercase tracking-widest text-slate-500 mb-2">
                Usuario
              </label>
              <div className="flex items-center gap-3 border border-slate-300 rounded-xl px-4 py-3 bg-slate-50 focus-within:border-cyan-500 focus-within:bg-white">
                <User size={18} className="text-slate-400" />
                <input
                  type="text"
                  placeholder="Escribe tu usuario"
                  value={usuario}
                  onChange={(e) => setUsuario(e.target.value)}
                  className="w-full bg-transparent outline-none text-sm font-semibold text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-widest text-slate-500 mb-2">
                Contraseña
              </label>
              <div className="flex items-center gap-3 border border-slate-300 rounded-xl px-4 py-3 bg-slate-50 focus-within:border-cyan-500 focus-within:bg-white">
                <Lock size={18} className="text-slate-400" />
                <input
                  type="password"
                  placeholder="Escribe tu contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-transparent outline-none text-sm font-semibold text-slate-900"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleLogin();
                  }}
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-600">
                {error}
              </div>
            )}

            <button
              onClick={handleLogin}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#008CA8] hover:bg-[#00738a] disabled:bg-slate-400 text-white py-3.5 font-black uppercase tracking-[0.2em] text-sm shadow-lg transition"
            >
              <LogIn size={18} />
              {loading ? "Ingresando..." : "Entrar"}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
