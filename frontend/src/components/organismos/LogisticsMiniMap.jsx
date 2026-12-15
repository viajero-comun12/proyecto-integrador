import React, { useEffect, useMemo, useState } from 'react';
import { MapPin, CheckCircle2, Clock, Navigation, Maximize2 } from 'lucide-react';
import Modal from '../moleculas/Modal';

const CHECKPOINTS = [
  {
    id: 'solicitud',
    label: 'Solicitud',
    short: 'Origen',
    x: 28,
    y: 72,
    detail: 'Registro inicial del retiro en el punto generador con código de solicitud.'
  },
  {
    id: 'recoleccion',
    label: 'Recolección',
    short: 'Ruta',
    x: 92,
    y: 40,
    detail: 'Unidad de transporte asignada retirando los equipos RAEE en sitio.'
  },
  {
    id: 'acopio',
    label: 'Acopio',
    short: 'Centro',
    x: 162,
    y: 66,
    detail: 'Consolidación temporal en centro de acopio primario y pesaje inicial.'
  },
  {
    id: 'recepcion',
    label: 'Recepción',
    short: 'Planta',
    x: 232,
    y: 34,
    detail: 'Confirmación física de ingreso en planta de desensamble y diagnóstico técnico.'
  },
  {
    id: 'circular',
    label: 'Cierre ODS',
    short: 'Destino',
    x: 294,
    y: 56,
    detail: 'Asignación definitiva a donación, reúso o reciclaje certificado con acta.'
  }
];

function resolveCurrentStep(tipo = '', estado = '') {
  const e = String(estado || '').trim().toLowerCase();
  const t = String(tipo || '').trim().toLowerCase();
  // Prioridad absoluta al estado actual de la solicitud para sincronizar cambios manuales al instante
  if (e) {
    if (e.includes('complet') || e.includes('finaliz') || e.includes('cerrad')) return 4;
    if (e.includes('recep')) return 3;
    if (e.includes('acopio')) return 2;
    if (e.includes('recolec') || e.includes('ruta') || e.includes('proceso')) return 1;
    if (e.includes('pendient')) return 0;
  }
  if (t.includes('recep')) return 3;
  if (t.includes('acopio')) return 2;
  if (t.includes('recolec')) return 1;
  return 0;
}

function RouteSvg({ segments, currentStep, selectedStep, onSelectStep, large = false }) {
  return (
    <div className={`relative rounded-xl bg-[#001333]/85 border border-white/10 ${large ? 'p-4' : 'px-1 py-1.5'}`}>
      <svg viewBox="0 0 322 100" className={`w-full ${large ? 'h-56' : 'h-24'} overflow-visible`}>
        {/* Cuadrícula cartográfica sutil */}
        {[22, 48, 74].map((y) => (
          <line key={`h-${y}`} x1="8" y1={y} x2="314" y2={y} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        ))}
        {[64, 128, 192, 256].map((x) => (
          <line key={`v-${x}`} x1={x} y1="8" x2={x} y2="90" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        ))}

        {/* Segmentos de ruta */}
        {segments.map((seg, idx) => (
          <path
            key={idx}
            d={seg.d}
            fill="none"
            stroke={seg.completed ? '#EAAA00' : 'rgba(148,163,184,0.45)'}
            strokeWidth={seg.completed ? (large ? '3.5' : '3') : '2'}
            strokeDasharray={seg.completed ? undefined : '5 4'}
            strokeLinecap="round"
          />
        ))}

        {/* Nodos clicables */}
        {CHECKPOINTS.map((cp, idx) => {
          const isDone = idx < currentStep;
          const isCurrent = idx === currentStep;
          const isSelected = idx === selectedStep;

          return (
            <g
              key={cp.id}
              className="cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onSelectStep(idx);
              }}
            >
              <circle cx={cp.x} cy={cp.y} r="14" fill="transparent" />
              {isCurrent && (
                <circle cx={cp.x} cy={cp.y} r="11" fill="#EAAA00" fillOpacity="0.28" className="animate-pulse" />
              )}
              {isSelected && (
                <circle cx={cp.x} cy={cp.y} r="9" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="3 2" />
              )}
              <circle
                cx={cp.x}
                cy={cp.y}
                r={isCurrent ? '5.5' : '4.5'}
                fill={isCurrent ? '#EAAA00' : isDone ? '#10b981' : '#334155'}
                stroke={isCurrent ? '#FFFBEB' : isDone ? '#A7F3D0' : '#94A3B8'}
                strokeWidth="1.8"
              />
              <text
                x={cp.x}
                y={cp.y > 55 ? cp.y + 16 : cp.y - 11}
                textAnchor="middle"
                fill={isSelected ? '#FDE68A' : isCurrent ? '#FFFFFF' : 'rgba(203,213,225,0.85)'}
                fontSize={large ? '9.5' : '8.5'}
                fontWeight={isSelected || isCurrent ? '800' : '600'}
              >
                {large ? `${idx + 1}. ${cp.label}` : cp.short}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * Minimapa interactivo esquemático de seguimiento logístico (5 hitos de cadena de custodia)
 * con vista ampliada en modal. Preparado para evolucionar a coordenadas GPS reales.
 */
export function LogisticsMiniMap({ movimiento }) {
  const currentStep = useMemo(
    () => resolveCurrentStep(movimiento?.Tipo, movimiento?.EstadoSolicitud),
    [movimiento?.Tipo, movimiento?.EstadoSolicitud]
  );

  const [selectedStep, setSelectedStep] = useState(currentStep);
  const [isExpanded, setIsExpanded] = useState(false);

  // Sincronizar automáticamente el punto activo del minimapa cuando cambia el estado manualmente
  useEffect(() => {
    setSelectedStep(currentStep);
  }, [currentStep]);

  const remaining = Math.max(0, CHECKPOINTS.length - 1 - currentStep);
  const inspected = CHECKPOINTS[selectedStep] || CHECKPOINTS[currentStep];

  const getStepStatus = (idx) => {
    if (idx < currentStep) return 'Completado';
    if (idx === currentStep) return 'En curso';
    return 'Pendiente';
  };

  const segments = useMemo(() => {
    const segs = [];
    for (let i = 0; i < CHECKPOINTS.length - 1; i++) {
      const p0 = CHECKPOINTS[i];
      const p1 = CHECKPOINTS[i + 1];
      const cx = (p0.x + p1.x) / 2;
      segs.push({
        d: `M ${p0.x} ${p0.y} C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`,
        completed: i < currentStep
      });
    }
    return segs;
  }, [currentStep]);

  return (
    <>
      <div className="mt-2 rounded-xl bg-[#001d4a] p-3 text-white border border-[#002d72] space-y-2.5">
        {/* Encabezado del minimapa */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
          <span className="inline-flex items-center gap-1 font-extrabold text-[#EAAA00]">
            <Navigation className="w-3 h-3" />
            Seguimiento de Ruta · Etapa {currentStep + 1}/{CHECKPOINTS.length}
          </span>
          <div className="flex items-center gap-1.5">
            <span
              className={`px-2 py-0.5 rounded-full font-bold ${
                remaining === 0
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : 'bg-white/10 text-sky-200 border border-white/15'
              }`}
            >
              {remaining === 0
                ? '✓ Ruta completada'
                : `Falta${remaining === 1 ? '' : 'n'} ${remaining} punto${remaining === 1 ? '' : 's'}`}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsExpanded(true);
              }}
              aria-label="Ampliar mapa de seguimiento"
              title="Ampliar mapa de seguimiento"
              className="w-6 h-6 rounded-full bg-white/10 hover:bg-[#EAAA00] hover:text-slate-950 border border-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Lienzo SVG compacto */}
        <RouteSvg
          segments={segments}
          currentStep={currentStep}
          selectedStep={selectedStep}
          onSelectStep={setSelectedStep}
        />

        {/* Detalle del punto seleccionado */}
        <div className="rounded-lg bg-white/10 border border-white/15 px-2.5 py-2 text-[11px] space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-extrabold text-[#FDE68A]">
              <MapPin className="w-3 h-3 shrink-0" />
              {selectedStep + 1}. {inspected.label}
            </span>
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-bold ${
                selectedStep < currentStep
                  ? 'text-emerald-300'
                  : selectedStep === currentStep
                    ? 'text-[#EAAA00]'
                    : 'text-slate-300'
              }`}
            >
              {selectedStep < currentStep ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <Clock className="w-3 h-3" />
              )}
              {getStepStatus(selectedStep)}
            </span>
          </div>
          <p className="text-slate-200 leading-snug">{inspected.detail}</p>
          <p className="text-[9.5px] text-slate-400">
            Haz clic en cada punto del mapa para inspeccionarlo · Vista esquemática lista para GPS real
          </p>
        </div>
      </div>

      {/* Modal Ampliado del Mapa de Seguimiento */}
      <Modal
        isOpen={isExpanded}
        onClose={() => setIsExpanded(false)}
        title={`Seguimiento Logístico — Movimiento #${movimiento?.IDMovimiento ?? ''}`}
        subtitle={`Solicitud #${movimiento?.IDSolicitud ?? ''} · ${movimiento?.Tipo ?? ''} (${movimiento?.EstadoSolicitud ?? ''}) · ${
          remaining === 0
            ? 'Ruta completada'
            : `Falta${remaining === 1 ? '' : 'n'} ${remaining} punto${remaining === 1 ? '' : 's'} para completar`
        }`}
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          {/* Mapa ampliado */}
          <div className="rounded-2xl bg-[#001d4a] p-5 text-white border border-[#002d72] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-[#EAAA00]">
                <Navigation className="w-4 h-4" />
                Cadena de Custodia RAEE · Etapa {currentStep + 1} de {CHECKPOINTS.length}
              </span>
              <span className="px-3 py-1 rounded-full font-bold bg-white/10 border border-white/15 text-sky-200">
                {remaining === 0
                  ? '✓ Todos los hitos completados'
                  : `Falta${remaining === 1 ? '' : 'n'} ${remaining} hito${remaining === 1 ? '' : 's'} para el cierre ODS`}
              </span>
            </div>

            <RouteSvg
              segments={segments}
              currentStep={currentStep}
              selectedStep={selectedStep}
              onSelectStep={setSelectedStep}
              large
            />

            {/* Detalle del nodo activo */}
            <div className="rounded-xl bg-white/10 border border-white/15 p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-[#FDE68A] text-sm">
                  <MapPin className="w-4 h-4 shrink-0" />
                  Etapa {selectedStep + 1}: {inspected.label} ({inspected.short})
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    selectedStep < currentStep
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : selectedStep === currentStep
                        ? 'bg-[#EAAA00]/20 text-[#EAAA00]'
                        : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {selectedStep < currentStep ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <Clock className="w-3.5 h-3.5" />
                  )}
                  {getStepStatus(selectedStep)}
                </span>
              </div>
              <p className="text-slate-200 leading-relaxed">{inspected.detail}</p>
            </div>
          </div>

          {/* Lista interactiva de los 5 hitos */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            {CHECKPOINTS.map((cp, idx) => {
              const isSelected = idx === selectedStep;
              const isDone = idx < currentStep;
              const isCurrent = idx === currentStep;
              return (
                <button
                  key={cp.id}
                  type="button"
                  onClick={() => setSelectedStep(idx)}
                  className={`rounded-xl p-2.5 text-left border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#001d4a] text-white border-[#001d4a] shadow-sm'
                      : 'bg-slate-50 hover:bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-extrabold">
                    <span className={isSelected ? 'text-[#EAAA00]' : 'text-slate-400'}>0{idx + 1}</span>
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isCurrent ? 'bg-[#EAAA00]' : isDone ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    />
                  </div>
                  <p className="text-xs font-extrabold mt-1 truncate">{cp.label}</p>
                  <p className={`text-[10px] mt-0.5 ${isSelected ? 'text-slate-200' : 'text-slate-500'}`}>
                    {getStepStatus(idx)}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </Modal>
    </>
  );
}

export default LogisticsMiniMap;
