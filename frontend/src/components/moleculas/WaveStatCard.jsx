import React from 'react';
import InfoTooltip from '../atomos/InfoTooltip';

const THEMES = {
  maroon: {
    iconBg: 'bg-[#910048]/10 text-[#910048] group-hover:bg-[#910048] group-hover:text-white',
    wave1: '#910048',
    wave2: '#c94c84',
    accentText: 'text-[#910048]',
    hoverBorder: 'hover:border-[#910048]/40'
  },
  navy: {
    iconBg: 'bg-[#001d4a]/10 text-[#001d4a] group-hover:bg-[#001d4a] group-hover:text-white',
    wave1: '#001d4a',
    wave2: '#3b66a8',
    accentText: 'text-[#001d4a]',
    hoverBorder: 'hover:border-[#001d4a]/40'
  },
  emerald: {
    iconBg: 'bg-emerald-100 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white',
    wave1: '#059669',
    wave2: '#34d399',
    accentText: 'text-emerald-700',
    hoverBorder: 'hover:border-emerald-400'
  },
  gold: {
    iconBg: 'bg-[#EAAA00]/20 text-amber-700 group-hover:bg-[#EAAA00] group-hover:text-slate-950',
    wave1: '#EAAA00',
    wave2: '#f59e0b',
    accentText: 'text-amber-700',
    hoverBorder: 'hover:border-[#EAAA00]'
  }
};

/**
 * Tarjeta KPI blanca con ícono circular pastel, cifra destacada y ondas inferiores
 * animadas que se deslizan y cobran intensidad de color progresivamente al pasar el mouse.
 */
export function WaveStatCard({
  icon: Icon,
  label,
  value,
  unit = '',
  subtext,
  tooltip = '',
  theme = 'maroon',
  onClick
}) {
  const t = THEMES[theme] || THEMES.maroon;
  const interactive = typeof onClick === 'function';

  return (
    <article
      onClick={onClick}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`group relative rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 pb-8 shadow-xs transition-all duration-300 ${
        interactive ? `cursor-pointer hover:-translate-y-0.5 hover:shadow-lg ${t.hoverBorder}` : ''
      }`}
    >
      {/* Tooltip en esquina superior derecha */}
      {tooltip && (
        <div className="absolute top-3 right-3 z-20">
          <InfoTooltip text={tooltip} label={`Información sobre ${label}`} />
        </div>
      )}

      <div className="relative z-10 flex items-center gap-3.5 sm:gap-4">
        <div
          className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 transition-colors duration-300 ${t.iconBg}`}
        >
          {Icon && <Icon className="w-6 h-6" />}
        </div>

        <div className="min-w-0 pr-5">
          <p className="text-xs font-bold text-slate-600 truncate">{label}</p>
          <p className="text-2xl sm:text-[26px] font-black text-[#001d4a] leading-tight mt-0.5 tracking-tight">
            {value}
            {unit && <span className="ml-1 text-sm font-extrabold text-slate-700">{unit}</span>}
          </p>
          {subtext && (
            <p className={`text-[11px] font-semibold mt-1 truncate ${t.accentText}`}>
              {subtext}
            </p>
          )}
        </div>
      </div>

      {/* Contenedor recortado solo para las ondas inferiores animadas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-8 overflow-hidden rounded-b-2xl"
      >
        {/* Onda trasera */}
        <svg
          viewBox="0 0 600 40"
          preserveAspectRatio="none"
          className="wave-card-track-back absolute bottom-0 left-0 h-8 opacity-20 group-hover:opacity-65 transition-all duration-500 ease-out group-hover:scale-y-115 origin-bottom"
        >
          <path
            d="M0,24 C75,40 150,8 225,22 C265,30 285,20 300,24 C375,40 450,8 525,22 C565,30 585,20 600,24 L600,40 L0,40 Z"
            fill={t.wave2}
          />
        </svg>

        {/* Onda delantera */}
        <svg
          viewBox="0 0 600 40"
          preserveAspectRatio="none"
          className="wave-card-track-front absolute bottom-0 left-0 h-7 opacity-25 group-hover:opacity-90 transition-all duration-500 ease-out group-hover:scale-y-125 origin-bottom"
        >
          <path
            d="M0,28 C75,12 150,38 225,24 C265,16 285,24 300,28 C375,12 450,38 525,24 C565,16 585,24 600,28 L600,40 L0,40 Z"
            fill={t.wave1}
          />
        </svg>
      </div>
    </article>
  );
}

export default WaveStatCard;
