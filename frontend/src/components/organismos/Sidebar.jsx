import React, { useEffect } from 'react';
import {
  LayoutDashboard,
  Cpu,
  Truck,
  ClipboardCheck,
  Warehouse,
  PackageSearch,
  Network,
  ShieldAlert,
  ChevronRight,
  X
} from 'lucide-react';

export function Sidebar({
  currentTab,
  onSelectTab,
  alertsCount = 0,
  isOpen = false,
  onClose
}) {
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

  // Bloquear scroll del body cuando el drawer móvil está abierto
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onEsc = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onEsc);
    };
  }, [isOpen, onClose]);

  return (
    <>
      {/* Backdrop oscuro solo en móvil/tablet cuando el drawer está abierto */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Drawer deslizable en móvil/tablet (< lg) y columna fija en PC (>= lg) */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-[#001d4a] text-slate-200
          flex flex-col justify-between p-4 border-r border-[#002d72]/60 shadow-2xl
          transform transition-transform duration-200 ease-out overflow-y-auto
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:static lg:translate-x-0 lg:w-64 lg:max-w-none lg:min-h-[calc(100vh-4.25rem)] lg:shadow-lg lg:z-20 shrink-0
        `}
      >
        <div className="space-y-1">
          {/* Cabecera exclusiva para móvil dentro del drawer */}
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#002d72] lg:hidden">
            <div className="flex items-center gap-2.5">
              <img
                src="/isotipo-uide.png"
                alt="UIDE"
                className="w-6 h-6 object-contain"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
              <div>
                <p className="font-black text-white text-sm leading-none">EcoRAEE Cloud</p>
                <p className="text-[10px] text-[#EAAA00] font-bold mt-0.5">UIDE · AWS</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-[#002d72] transition-colors cursor-pointer"
              aria-label="Cerrar menú"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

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
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all group cursor-pointer
                  ${isActive
                    ? 'bg-[#910048] text-white shadow-md shadow-[#910048]/40 border-l-4 border-[#EAAA00]'
                    : 'hover:bg-[#002d72] text-slate-300 hover:text-white'}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-[#EAAA00]' : 'text-slate-400 group-hover:text-[#EAAA00] transition-colors'}`} />
                  <span className="font-semibold truncate">{item.label}</span>
                </div>

                {item.badge ? (
                  <span className="px-2 py-0.5 text-xs font-black rounded-full bg-[#EAAA00] text-slate-950 animate-pulse shrink-0">
                    {item.badge}
                  </span>
                ) : (
                  <ChevronRight className={`w-4 h-4 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity ${isActive ? 'opacity-100 text-[#EAAA00]' : ''}`} />
                )}
              </button>
            );
          })}
        </div>

        {/* Info card footer con Isotipo UIDE */}
        <div className="mt-6 p-3.5 rounded-xl bg-[#002d72] border border-[#0d4394] text-xs">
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
          <div className="mt-2.5 pt-2 border-t border-[#0d4394] flex items-center justify-between text-[11px] text-[#EAAA00] font-bold">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#EAAA00] animate-pulse" />
              Plataforma Activa
            </span>
            <span>AWS Cloud</span>
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
