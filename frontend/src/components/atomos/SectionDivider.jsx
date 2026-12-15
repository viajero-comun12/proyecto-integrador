import React from 'react';

/**
 * Divisor editorial con píldora institucional UIDE (#001d4a + acento dorado #EAAA00)
 * para estructurar el tablero por bloques claros y fáciles de escanear.
 */
export function SectionDivider({ label, subtitle = '', className = '' }) {
  return (
    <div className={`space-y-1.5 my-2 ${className}`}>
      <div className="flex items-center gap-4">
        <div className="h-px flex-1 bg-slate-300/80" aria-hidden="true" />
        <span className="inline-flex items-center gap-2 rounded-full bg-[#001d4a] px-5 py-1.5 text-xs sm:text-sm font-extrabold text-white shadow-sm border border-[#EAAA00]/40 tracking-wide">
          <span className="h-2 w-2 rounded-full bg-[#EAAA00]" aria-hidden="true" />
          {label}
        </span>
        <div className="h-px flex-1 bg-slate-300/80" aria-hidden="true" />
      </div>
      {subtitle && (
        <p className="text-center text-xs text-slate-500 font-medium">{subtitle}</p>
      )}
    </div>
  );
}

export default SectionDivider;
