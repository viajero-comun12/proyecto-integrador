import React from 'react';

/**
 * Acceso rápido visual para guiar al usuario hacia las acciones principales
 * sin necesidad de descifrar el menú lateral.
 */
export function QuickActionTile({
  icon: Icon,
  title,
  subtitle,
  accent = 'maroon',
  badge = null,
  onClick
}) {
  const accentStyles = {
    maroon: 'bg-[#910048]/10 text-[#910048] group-hover:bg-[#910048] group-hover:text-white',
    navy: 'bg-[#001d4a]/10 text-[#001d4a] group-hover:bg-[#001d4a] group-hover:text-white',
    gold: 'bg-[#EAAA00]/20 text-amber-800 group-hover:bg-[#EAAA00] group-hover:text-slate-950',
    emerald: 'bg-emerald-100 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white'
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex flex-col items-center text-center gap-2.5 rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-2xs transition-all hover:border-[#910048]/40 hover:shadow-md hover:-translate-y-0.5 cursor-pointer"
    >
      {badge != null && (
        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-black bg-[#EAAA00] text-slate-950">
          {badge}
        </span>
      )}
      <div
        className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-200 group-hover:scale-105 ${
          accentStyles[accent] || accentStyles.maroon
        }`}
      >
        {Icon && <Icon className="w-6 h-6" />}
      </div>
      <span className="text-xs sm:text-sm font-extrabold text-[#001d4a] leading-snug">
        {title}
      </span>
      {subtitle && (
        <span className="text-[11px] text-slate-500 leading-tight max-w-[180px]">
          {subtitle}
        </span>
      )}
    </button>
  );
}

export default QuickActionTile;
