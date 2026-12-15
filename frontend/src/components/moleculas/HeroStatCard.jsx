import React from 'react';
import InfoTooltip from '../atomos/InfoTooltip';

/**
 * Tarjeta de cifra estrella para el Hero «EcoRAEE Cloud en cifras».
 * - featured: tarjeta blanca de alto contraste con texto azul marino #001d4a y punto vino #910048.
 * - glass: tarjeta translúcida sobre el banner vino UIDE con cifra blanca y punto dorado #EAAA00.
 */
export function HeroStatCard({
  label,
  value,
  unit = '',
  caption,
  tooltip = '',
  featured = false,
  onClick
}) {
  const interactive = typeof onClick === 'function';

  if (featured) {
    return (
      <article
        onClick={onClick}
        role={interactive ? 'button' : undefined}
        tabIndex={interactive ? 0 : undefined}
        onKeyDown={interactive ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined}
        className={`relative rounded-2xl bg-white p-5 text-[#001d4a] shadow-lg shadow-slate-950/20 flex flex-col justify-between min-h-[144px] border border-white/80 transition-all ${
          interactive ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-xl' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#910048] leading-snug">
            {label}
          </p>
          <div className="flex items-center gap-1.5 shrink-0">
            {tooltip && <InfoTooltip text={tooltip} label={`Explicación de ${label}`} />}
            <span className="h-2.5 w-2.5 rounded-full bg-[#910048] ring-4 ring-[#910048]/15" aria-hidden="true" />
          </div>
        </div>
        <p className="my-2 text-3xl sm:text-4xl font-black tracking-tight text-[#001d4a] leading-none">
          {value}
          {unit && <span className="ml-1.5 text-sm sm:text-base font-bold text-[#910048]">{unit}</span>}
        </p>
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 font-medium">
          <span className="truncate">{caption}</span>
          {interactive && <span className="text-[11px] font-bold text-[#910048] shrink-0">Ver →</span>}
        </div>
      </article>
    );
  }

  return (
    <article
      onClick={onClick}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={interactive ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined}
      className={`relative rounded-2xl bg-white/10 border border-white/20 backdrop-blur-sm p-5 text-white flex flex-col justify-between min-h-[144px] transition-all ${
        interactive ? 'cursor-pointer hover:bg-white/15 hover:-translate-y-0.5' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FDE68A] leading-snug">
          {label}
        </p>
        <div className="flex items-center gap-1.5 shrink-0">
          {tooltip && <InfoTooltip text={tooltip} label={`Explicación de ${label}`} dark />}
          <span className="h-2.5 w-2.5 rounded-full bg-[#EAAA00] ring-4 ring-[#EAAA00]/20" aria-hidden="true" />
        </div>
      </div>
      <p className="my-2 text-3xl sm:text-4xl font-black tracking-tight text-white leading-none">
        {value}
        {unit && <span className="ml-1.5 text-sm sm:text-base font-bold text-[#EAAA00]">{unit}</span>}
      </p>
      <div className="flex items-center justify-between gap-2 text-xs text-rose-100/90 font-medium">
        <span className="truncate">{caption}</span>
        {interactive && <span className="text-[11px] font-bold text-[#EAAA00] shrink-0">Detalle →</span>}
      </div>
    </article>
  );
}

export default HeroStatCard;
