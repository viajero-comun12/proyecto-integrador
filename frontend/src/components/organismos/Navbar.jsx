import React from 'react';
import { Leaf, Bell, ShieldCheck, Database, HardDrive } from 'lucide-react';
import Badge from '../atomos/Badge';

export function Navbar({ onToggleSidebar, activeAlertsCount = 0 }) {
  return (
    <header className="h-16 bg-white border-b border-slate-200/80 px-6 flex items-center justify-between sticky top-0 z-30">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
          <Leaf className="w-6 h-6" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-emerald-800 to-teal-700 bg-clip-text text-transparent">
              EcoRAEE
            </span>
            <span className="text-xs px-2 py-0.5 rounded-md font-semibold bg-emerald-100 text-emerald-800 uppercase tracking-wider">
              Cloud
            </span>
          </div>
          <p className="text-[11px] text-slate-500">Sistema de Trazabilidad y Gestión RAEE</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Environment Badge */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-700">
          <Database className="w-3.5 h-3.5 text-emerald-600" />
          <span className="font-semibold">FastAPI + SQLite</span>
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        </div>

        {/* User Pill */}
        <div className="flex items-center gap-3 pl-3 border-l border-slate-200">
          <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center shadow-xs">
            CM
          </div>
          <div className="hidden md:block text-left">
            <p className="text-xs font-bold text-slate-800 leading-tight">Carlos Mendoza</p>
            <p className="text-[11px] text-slate-500">Administrador / EcoRAEE</p>
          </div>
        </div>
      </div>
    </header>
  );
}

export default Navbar;

