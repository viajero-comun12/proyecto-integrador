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
    <aside className="w-64 bg-[#001d4a] text-slate-200 min-h-[calc(100vh-4.25rem)] flex flex-col justify-between p-4 shrink-0 border-r border-[#002d72]/60 shadow-lg">
      <div className="space-y-1">
        <p className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-[#EAAA00] mb-2 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#EAAA00]" />
          Módulos EcoRAEE Cloud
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
                  ? 'bg-[#910048] text-white shadow-md shadow-[#910048]/40 border-l-4 border-[#EAAA00]' 
                  : 'hover:bg-[#002d72] text-slate-300 hover:text-white'}`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-[#EAAA00]' : 'text-slate-400 group-hover:text-[#EAAA00] transition-colors'}`} />
                <span className="font-semibold">{item.label}</span>
              </div>
              
              {item.badge ? (
                <span className="px-2 py-0.5 text-xs font-black rounded-full bg-[#EAAA00] text-slate-950 animate-pulse">
                  {item.badge}
                </span>
              ) : (
                <ChevronRight className={`w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity ${isActive ? 'opacity-100 text-[#EAAA00]' : ''}`} />
              )}
            </button>
          );
        })}
      </div>

      {/* Info card footer con Isotipo UIDE */}
      <div className="p-3.5 rounded-xl bg-[#002d72]/70 border border-[#002d72] text-xs">
        <div className="flex items-center gap-2.5 mb-2">
          <img 
            src="/isotipo-uide.png" 
            alt="UIDE" 
            className="w-5 h-5 object-contain"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
          <div>
            <p className="font-extrabold text-white text-xs leading-none">EcoRAEE Cloud</p>
            <p className="text-[10px] text-[#EAAA00] font-bold mt-0.5">UIDE · Powered by ASU®</p>
          </div>
        </div>
        <p className="text-[11px] text-slate-300">Arquitectura Cloud en AWS</p>
        <div className="mt-2.5 pt-2 border-t border-[#002d72] flex items-center justify-between text-[11px] text-[#EAAA00] font-bold">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#EAAA00] animate-pulse" />
            Servidor Activo
          </span>
          <span>Puerto 5000</span>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;

