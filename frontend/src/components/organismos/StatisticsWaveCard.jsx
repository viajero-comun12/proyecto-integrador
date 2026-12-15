import React, { useMemo, useState } from 'react';
import { BarChart3, Maximize2, X, GitCompare, Info } from 'lucide-react';
import Modal from '../moleculas/Modal';
import InfoTooltip from '../atomos/InfoTooltip';

const MODE_DESCRIPTIONS = {
  categoria: {
    title: 'Por Categoría',
    why: 'Muestra qué familias de aparatos electrónicos predominan en el inventario RAEE para planificar almacenamiento y reciclaje especializado.'
  },
  condicion: {
    title: 'Por Condición',
    why: 'Refleja el estado técnico de los equipos tras el diagnóstico: separa lo apto para donación/reúso de lo que requiere desensamble o reciclaje.'
  },
  centro: {
    title: 'Por Centro',
    why: 'Visualiza cómo se distribuye la carga física de dispositivos entre tus centros de acopio y plantas para detectar posibles saturaciones.'
  }
};

function explainPoint(mode, point, total, rank) {
  const pct = total > 0 ? Math.round((point.value / total) * 100) : 0;
  if (mode === 'categoria') {
    return `"${point.fullLabel}" representa el ${pct}% del total (${point.value} u, puesto #${rank}). Su volumen depende de los equipos registrados en esta categoría tecnológica.`;
  }
  if (mode === 'condicion') {
    const l = String(point.fullLabel || '').toLowerCase();
    if (l.includes('reúso') || l.includes('reuso') || l.includes('operativo')) {
      return `Son ${point.value} equipos (${pct}%) funcionales aptos para donación o segunda vida, aportando el mayor impacto social y climático (ODS 12 y 13).`;
    }
    if (l.includes('reparable') || l.includes('falla menor')) {
      return `Son ${point.value} equipos (${pct}%) recuperables con mantenimiento menor antes de reincorporarlos al uso.`;
    }
    return `"${point.fullLabel}" suma ${point.value} equipos (${pct}%) destinados a recuperación controlada de partes, metales y polímeros.`;
  }
  return `"${point.fullLabel}" concentra ${point.value} dispositivos (${pct}% de la red, puesto #${rank}). Permite balancear envíos y evitar cuellos de botella.`;
}

function ChartCanvas({
  series,
  mode,
  selectedIndices,
  onTogglePoint,
  hoveredIdx,
  onHover,
  large = false
}) {
  const width = large ? 680 : 340;
  const height = large ? 220 : 108;
  const padX = large ? 42 : 24;
  const padTop = large ? 28 : 18;
  const padBottom = large ? 24 : 16;

  const { points, linePath, areaPath, maxVal } = useMemo(() => {
    if (!series.length) {
      return { points: [], linePath: '', areaPath: '', maxVal: 1 };
    }
    const maxV = Math.max(...series.map((s) => s.value), 1);
    const stepX = series.length > 1 ? (width - padX * 2) / (series.length - 1) : 0;

    const pts = series.map((item, idx) => {
      const x = series.length > 1 ? padX + idx * stepX : width / 2;
      const ratio = item.value / maxV;
      const y = height - padBottom - ratio * (height - padTop - padBottom);
      return { ...item, x, y, idx };
    });

    if (pts.length === 1) {
      return { points: pts, linePath: '', areaPath: '', maxVal: maxV };
    }

    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }

    const area = `${d} L ${pts[pts.length - 1].x} ${height - padBottom} L ${pts[0].x} ${height - padBottom} Z`;
    return { points: pts, linePath: d, areaPath: area, maxVal: maxV };
  }, [series, width, height, padX, padTop, padBottom]);

  const pointA = selectedIndices[0] != null ? points[selectedIndices[0]] : null;
  const pointB = selectedIndices[1] != null ? points[selectedIndices[1]] : null;

  if (!points.length) {
    return <p className="text-xs text-slate-400 text-center py-8">Sin datos suficientes para graficar.</p>;
  }

  return (
    <div className="w-full">
      <svg
        key={`${mode}-${large ? 'lg' : 'sm'}-${series.map((s) => s.value).join('-')}`}
        viewBox={`0 0 ${width} ${height}`}
        className={`w-full ${large ? 'h-56' : 'h-24'} overflow-visible`}
      >
        <defs>
          <filter id={`ecoraeeGoldGlow-${large ? 'lg' : 'sm'}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Líneas guía sutiles en modo ampliado */}
        {large &&
          [0, 0.5, 1].map((frac) => {
            const y = height - padBottom - frac * (height - padTop - padBottom);
            const val = Math.round(maxVal * frac);
            return (
              <g key={frac}>
                <line
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  stroke="rgba(255,255,255,0.1)"
                  strokeDasharray="4 4"
                />
                <text x={padX - 8} y={y + 3} textAnchor="end" fill="rgba(203,213,225,0.75)" fontSize="10">
                  {val}
                </text>
              </g>
            );
          })}

        {areaPath && (
          <path
            d={areaPath}
            fill="#EAAA00"
            fillOpacity="0.16"
            className="transition-opacity duration-500"
          />
        )}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#EAAA00"
            strokeWidth={large ? 3.2 : 2.75}
            strokeLinecap="round"
            filter={`url(#ecoraeeGoldGlow-${large ? 'lg' : 'sm'})`}
            className="ecoraee-chart-line"
          />
        )}

        {/* Línea de comparación entre Punto A y Punto B */}
        {pointA && pointB && (
          <line
            x1={pointA.x}
            y1={pointA.y}
            x2={pointB.x}
            y2={pointB.y}
            stroke="#38BDF8"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
        )}

        {points.map((pt, idx) => {
          const selPos = selectedIndices.indexOf(idx);
          const isA = selPos === 0;
          const isB = selPos === 1;
          const isHover = hoveredIdx === idx;
          const strokeColor = isB ? '#38BDF8' : '#EAAA00';
          const haloColor = isB ? '#38BDF8' : '#EAAA00';

          return (
            <g
              key={idx}
              className="cursor-pointer"
              onMouseEnter={() => onHover(idx)}
              onMouseLeave={() => onHover(null)}
              onClick={() => onTogglePoint(idx)}
            >
              {/* Área táctil invisible más amplia para clic cómodo */}
              <circle cx={pt.x} cy={pt.y} r={large ? 16 : 12} fill="transparent" />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isA || isB ? (large ? 12 : 10) : isHover ? 9 : 6}
                fill={haloColor}
                fillOpacity={isA || isB ? 0.35 : isHover ? 0.3 : 0.18}
                className="transition-all duration-300"
              />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isA || isB ? (large ? 6 : 5) : isHover ? 4.5 : 3.5}
                fill={isB ? '#E0F2FE' : '#FFFBEB'}
                stroke={strokeColor}
                strokeWidth="2.2"
                className="transition-all duration-300"
              />
              {(isA || isB || large) && (
                <text
                  x={pt.x}
                  y={pt.y - (large ? 14 : 11)}
                  textAnchor="middle"
                  fill={isB ? '#7DD3FC' : '#FDE68A'}
                  fontSize={large ? '11' : '9'}
                  fontWeight="800"
                >
                  {isA ? `A (${pt.value})` : isB ? `B (${pt.value})` : `${pt.value}`}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className={`flex items-center justify-between ${large ? 'px-5 pt-2 text-xs' : 'px-2 pt-1 text-[10px]'} font-semibold text-slate-300/90`}>
        {points.map((pt, idx) => {
          const selPos = selectedIndices.indexOf(idx);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onTogglePoint(idx)}
              className={`truncate ${large ? 'max-w-[110px]' : 'max-w-[58px]'} text-center cursor-pointer transition-colors ${
                selPos === 0
                  ? 'text-[#EAAA00] font-black'
                  : selPos === 1
                    ? 'text-sky-300 font-black'
                    : 'hover:text-white'
              }`}
              title={pt.fullLabel}
            >
              {pt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Tarjeta oscura de «Estadísticas del Sistema» con:
 * - Curva dorada animada al cambiar de filtro
 * - Botón para ampliar en modal interactivo
 * - Explicación contextual al hacer clic en un punto
 * - Comparación A vs B al seleccionar 2 puntos en la gráfica
 */
export function StatisticsWaveCard({ charts = {} }) {
  const [mode, setMode] = useState('categoria');
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [selectedIndices, setSelectedIndices] = useState([]);
  const [isExpanded, setIsExpanded] = useState(false);

  const series = useMemo(() => {
    if (mode === 'condicion') {
      return (charts.porCondicion || []).slice(0, 6).map((c) => ({
        label: String(c.name || '').split(' ')[0],
        fullLabel: c.name,
        value: Number(c.value || 0)
      }));
    }
    if (mode === 'centro') {
      return (charts.porCentro || []).slice(0, 6).map((c) => ({
        label: String(c.name || '').split(' ').slice(-1)[0] || c.name,
        fullLabel: c.name,
        value: Number(c.total || 0)
      }));
    }
    return (charts.porCategoria || []).slice(0, 6).map((c) => ({
      label: String(c.name || '').split(' ')[0],
      fullLabel: c.name,
      value: Number(c.value || 0)
    }));
  }, [charts, mode]);

  const total = useMemo(() => series.reduce((acc, s) => acc + s.value, 0), [series]);

  const handleModeChange = (newMode) => {
    setMode(newMode);
    setHoveredIdx(null);
    setSelectedIndices([]);
  };

  const handleTogglePoint = (idx) => {
    setSelectedIndices((prev) => {
      if (prev.includes(idx)) {
        return prev.filter((i) => i !== idx);
      }
      if (prev.length >= 2) {
        return [prev[1], idx];
      }
      return [...prev, idx];
    });
  };

  const activeHover = hoveredIdx != null ? series[hoveredIdx] : null;
  const pointA = selectedIndices[0] != null ? series[selectedIndices[0]] : null;
  const pointB = selectedIndices[1] != null ? series[selectedIndices[1]] : null;

  const comparison = useMemo(() => {
    if (!pointA || !pointB) return null;
    const diff = pointB.value - pointA.value;
    const pctDiff = pointA.value > 0 ? Math.round((diff / pointA.value) * 100) : null;
    const higher = diff > 0 ? pointB.fullLabel : diff < 0 ? pointA.fullLabel : null;
    return { diff, pctDiff, higher };
  }, [pointA, pointB]);

  const renderSelectionFeedback = (compact = true) => {
    if (pointA && pointB && comparison) {
      return (
        <div className="mt-2.5 rounded-xl bg-white/10 border border-sky-300/30 p-2.5 text-[11px] space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-extrabold text-sky-200">
              <GitCompare className="w-3.5 h-3.5" />
              Comparativa A vs B
            </span>
            <button
              type="button"
              onClick={() => setSelectedIndices([])}
              className="text-[10px] text-slate-300 hover:text-white inline-flex items-center gap-0.5 cursor-pointer"
            >
              <X className="w-3 h-3" /> Limpiar
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-white">
            <span className="text-[#FDE68A] font-bold">A: {pointA.label} ({pointA.value} u)</span>
            <span className="text-slate-400">vs</span>
            <span className="text-sky-300 font-bold">B: {pointB.label} ({pointB.value} u)</span>
          </div>
          <p className="text-slate-200 leading-snug">
            Diferencia:{' '}
            <strong className="text-white font-mono">
              {comparison.diff > 0 ? `+${comparison.diff}` : comparison.diff} u
              {comparison.pctDiff !== null ? ` (${comparison.diff > 0 ? '+' : ''}${comparison.pctDiff}%)` : ''}
            </strong>
            {!compact && comparison.higher && ` · Mayor concentración en "${comparison.higher}".`}
          </p>
        </div>
      );
    }

    if (pointA) {
      return (
        <div className="mt-2.5 rounded-xl bg-white/10 border border-[#EAAA00]/35 p-2.5 text-[11px] space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-extrabold text-[#FDE68A] truncate">
              <Info className="w-3.5 h-3.5 shrink-0" />
              {pointA.fullLabel} ({pointA.value} u)
            </span>
            <button
              type="button"
              onClick={() => setSelectedIndices([])}
              className="text-[10px] text-slate-300 hover:text-white cursor-pointer shrink-0"
            >
              Limpiar
            </button>
          </div>
          <p className="text-slate-200 leading-snug">
            {explainPoint(mode, pointA, total, selectedIndices[0] + 1)}
          </p>
          <p className="text-[10px] text-sky-300 font-semibold">
            Tip: haz clic en un segundo nodo para comparar A vs B.
          </p>
        </div>
      );
    }

    return (
      <div className="mt-1.5 flex items-center justify-between text-[11px] min-h-[18px]">
        {activeHover ? (
          <span className="text-[#FDE68A] font-semibold truncate">
            {activeHover.fullLabel}: <strong className="text-white font-mono">{activeHover.value} u</strong>
          </span>
        ) : (
          <span className="text-slate-300/80 truncate">
            Haz clic en 1 punto para explicar o en 2 para comparar
          </span>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="relative rounded-2xl bg-[#001d4a] p-5 text-white shadow-md border border-[#002d72] flex flex-col justify-between min-h-[235px]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <BarChart3 className="w-4 h-4 text-[#EAAA00] shrink-0" />
            <h3 className="text-sm font-extrabold text-white truncate">Estadísticas del Sistema</h3>
            <InfoTooltip
              dark
              text={MODE_DESCRIPTIONS[mode].why}
              label="Por qué existe este gráfico"
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <select
              aria-label="Cambiar dimensión del gráfico"
              value={mode}
              onChange={(e) => handleModeChange(e.target.value)}
              className="rounded-full bg-white/10 hover:bg-white/15 border border-white/20 px-2.5 py-1 text-[11px] font-semibold text-white outline-none cursor-pointer"
            >
              <option value="categoria" className="text-slate-900">Por Categoría</option>
              <option value="condicion" className="text-slate-900">Por Condición</option>
              <option value="centro" className="text-slate-900">Por Centro</option>
            </select>
            <button
              type="button"
              onClick={() => setIsExpanded(true)}
              aria-label="Ampliar gráfico"
              title="Ampliar gráfico para mejor visibilidad"
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-[#EAAA00] hover:text-slate-950 border border-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Gráfico */}
        <div className="mt-2">
          <ChartCanvas
            series={series}
            mode={mode}
            selectedIndices={selectedIndices}
            onTogglePoint={handleTogglePoint}
            hoveredIdx={hoveredIdx}
            onHover={setHoveredIdx}
          />
        </div>

        {/* Feedback de selección o comparación */}
        {renderSelectionFeedback(true)}
      </div>

      {/* Modal Ampliado de Estadísticas */}
      <Modal
        isOpen={isExpanded}
        onClose={() => setIsExpanded(false)}
        title="Estadísticas del Sistema — Vista Ampliada"
        subtitle={`Dimensión actual: ${MODE_DESCRIPTIONS[mode].title} · Selecciona 1 nodo para explicar o 2 nodos para comparar`}
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          {/* Selector de dimensión en píldoras */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {Object.entries(MODE_DESCRIPTIONS).map(([key, info]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleModeChange(key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    mode === key
                      ? 'bg-[#910048] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {info.title}
                </button>
              ))}
            </div>
            {selectedIndices.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIndices([])}
                className="text-xs font-bold text-[#910048] hover:underline cursor-pointer"
              >
                Limpiar selección ({selectedIndices.length}/2)
              </button>
            )}
          </div>

          {/* Explicación del porqué del gráfico */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600">
            <strong className="text-[#001d4a]">¿Por qué este gráfico?</strong> {MODE_DESCRIPTIONS[mode].why}
          </div>

          {/* Contenedor oscuro ampliado */}
          <div className="rounded-2xl bg-[#001d4a] p-5 sm:p-6 text-white border border-[#002d72]">
            <ChartCanvas
              series={series}
              mode={mode}
              selectedIndices={selectedIndices}
              onTogglePoint={handleTogglePoint}
              hoveredIdx={hoveredIdx}
              onHover={setHoveredIdx}
              large
            />
            {renderSelectionFeedback(false)}
          </div>
        </div>
      </Modal>
    </>
  );
}

export default StatisticsWaveCard;
