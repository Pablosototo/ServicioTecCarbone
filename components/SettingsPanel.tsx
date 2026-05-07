"use client";

import { useState } from "react";
import {
  Users,
  Shield,
  SlidersHorizontal,
  ListChecks,
  Tags,
  Wrench,
  KeyRound,
} from "lucide-react";
import UsersPanel from "./UsersPanel";

type SettingsSection =
  | "Usuarios"
  | "Parámetros generales"
  | "Estados de tickets"
  | "Marcas"
  | "Tipos de servicio"
  | "Permisos";

export default function SettingsPanel() {
  const [activeSection, setActiveSection] =
    useState<SettingsSection>("Usuarios");

  const sections: {
    label: SettingsSection;
    icon: React.ReactNode;
  }[] = [
    { label: "Usuarios", icon: <Users size={18} /> },
    {
      label: "Parámetros generales",
      icon: <SlidersHorizontal size={18} />,
    },
  ];

  return (
    <div className="flex-1 flex overflow-hidden bg-slate-50">
      {/* SUBMENU IZQUIERDO */}
      <aside className="w-[280px] bg-white border-r border-slate-200 p-4 flex flex-col shrink-0">
        <div className="mb-4">
          <h2 className="text-lg font-black uppercase tracking-wide text-slate-900">
            Configuración
          </h2>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mt-1">
            Administración del sistema
          </p>
        </div>

        <div className="space-y-2">
          {sections.map((section) => (
            <button
              key={section.label}
              onClick={() => setActiveSection(section.label)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all ${
                activeSection === section.label
                  ? "bg-[#008CA8] text-white shadow-md"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span>{section.icon}</span>
              <span className="text-[12px] font-black uppercase tracking-wide leading-tight">
                {section.label}
              </span>
            </button>
          ))}
        </div>
      </aside>

      {/* CONTENIDO DERECHO */}
      <section className="flex-1 overflow-auto">
        {activeSection === "Usuarios" ? (
          <UsersPanel />
        ) : activeSection === "Parámetros generales" ? (
          <div className="p-6">
            <h3 className="text-[12px] font-black uppercase tracking-widest text-[#008CA8] mb-4">
              Parámetros generales
            </h3>

            <div className="space-y-3">
              <div className="border border-slate-200 rounded-xl p-4 bg-white">
                <div className="text-[11px] font-black uppercase text-slate-700">
                  Mano de obra
                </div>

                <div className="text-[10px] text-slate-400 mt-1">
                  Configuración pendiente
                </div>
              </div>
            </div>
          </div>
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
