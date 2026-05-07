"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import DashboardUniversal from "../components/DashboardUniversal";
import TecnicoPanel from "../components/TecnicoPanel";
import CajaPanel from "../components/CajaPanel";
import OperacionesPanel from "../components/OperacionesPanel";
import RutasPanel from "../components/RutasPanel";

export default function Home() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    const usuario = localStorage.getItem("usuario");

    if (!usuario) {
      router.push("/login");
      return;
    }

    setAuthorized(true);
  }, [router]);

  if (!authorized) {
    return (
      <main className="h-screen w-full flex items-center justify-center bg-white">
        <span className="text-slate-500 font-black uppercase">Cargando...</span>
      </main>
    );
  }

  const usuario = JSON.parse(localStorage.getItem("usuario") || "{}");
  const rol = (usuario?.rol || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();

  return (
    <main className="h-screen w-full overflow-hidden bg-white">
      {rol === "TECNICO" ? (
        <TecnicoPanel />
      ) : rol === "CAJA" ? (
        <CajaPanel />
      ) : rol === "OPERACIONES" ? (
        <OperacionesPanel />
      ) : rol === "RUTAS" ? (
        <RutasPanel />
      ) : (
        <DashboardUniversal />
      )}
    </main>
  );
}
