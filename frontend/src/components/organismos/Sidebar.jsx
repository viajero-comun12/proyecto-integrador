import React from 'react';
import { 
  LayoutDashboard, 
  Cpu, 
  Truck, 
  ClipboardCheck, 
  Warehouse, 
  PackageSearch, 
  Network, 
  ShieldAlert,
  ChevronRight
} from 'lucide-react';

export function Sidebar({ currentTab, onSelectTab, alertsCount = 0 }) {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard General', icon: LayoutDashboard },
    { id: 'dispositivos', label: 'Dispositivos RAEE', icon: Cpu },
    { id: 'solicitudes', label: 'Solicitudes y Logística', icon: Truck },
    { id: 'evaluaciones', label: 'Evaluaciones Técnicas', icon: ClipboardCheck },
    { id: 'centros', label: 'Centros de Acopio', icon: Warehouse },
    { id: 'inventario', label: 'Inventario & Alertas', icon: PackageSearch, badge: alertsCount > 0 ? alertsCount : null },
    { id: 'red', label: 'Red y Simulación Flujo', icon: Network },
    { id: 'auditoria', label: 'Auditoría del Sistema', icon: ShieldAlert },
  ];

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 min-h-[calc(100vh-4rem)] flex flex-col justify-between p-4 shrink-0">
      <div className="space-y-1">
        <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
          Módulos del Sistema
        </p>

        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all group cursor-pointer
                ${isActive 
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/40' 
                  : 'hover:bg-slate-800 text-slate-400 hover:text-slate-100'}`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-emerald-400 transition-colors'}`} />
                <span>{item.label}</span>
              </div>
              
              {item.badge ? (
                <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-rose-500 text-white animate-pulse">
                  {item.badge}
                </span>
              ) : (
                <ChevronRight className={`w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity ${isActive ? 'opacity-100' : ''}`} />
              )}
            </button>
          );
        })}
      </div>

      {/* Info card footer */}
      <div className="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700/50 text-xs">
        <p className="font-semibold text-slate-200">EcoRAEE Cloud v1.0</p>
        <p className="text-[11px] text-slate-400 mt-0.5">Integrador Parte II: Desarrollo Local</p>
        <div className="mt-2.5 pt-2 border-t border-slate-700 flex items-center justify-between text-[11px] text-emerald-400 font-medium">
          <span>Servidor Activo</span>
          <span>Puerto 5000</span>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;

