import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * Tooltip informativo accesible renderizado en document.body mediante Portal
 * para que nunca quede recortado por overflow-hidden de tarjetas o contenedores.
 */
export function InfoTooltip({ text, label = 'Más información', dark = false }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, placement: 'top' });
  const btnRef = useRef(null);

  const updatePosition = () => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const tooltipWidth = 264;
    const margin = 12;

    // Centrar horizontalmente respecto al botón, sin salirse de la pantalla
    let left = rect.left + rect.width / 2 - tooltipWidth / 2;
    left = Math.max(margin, Math.min(window.innerWidth - tooltipWidth - margin, left));

    // Si hay poco espacio arriba, mostrar debajo del botón
    const showBelow = rect.top < 120;
    const top = showBelow ? rect.bottom + 8 : rect.top - 8;

    setCoords({ top, left, placement: showBelow ? 'bottom' : 'top' });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onScrollOrResize = () => updatePosition();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open]);

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => {
        updatePosition();
        setOpen(true);
      }}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        ref={btnRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        onFocus={() => {
          updatePosition();
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          updatePosition();
          setOpen((v) => !v);
        }}
        className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black transition-colors cursor-pointer ${
          dark
            ? 'bg-white/20 text-white hover:bg-[#EAAA00] hover:text-slate-950'
            : 'bg-[#910048]/10 text-[#910048] hover:bg-[#910048] hover:text-white'
        }`}
      >
        i
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: '264px',
              transform: coords.placement === 'top' ? 'translateY(-100%)' : 'translateY(0)'
            }}
            className="z-[9999] rounded-xl bg-[#001d4a] px-3.5 py-2.5 text-xs font-medium leading-relaxed text-white shadow-2xl border border-[#EAAA00]/40 text-left pointer-events-none"
          >
            {text}
          </div>,
          document.body
        )}
    </span>
  );
}

export default InfoTooltip;
