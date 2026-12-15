import React, { useMemo, useState } from 'react';
import { Maximize2, Shield, Eye, Navigation, Lock } from 'lucide-react';
import Modal from '../moleculas/Modal';

/**
 * Calcula distancia vial aproximada (km) entre dos nodos usando sus coordenadas GPS
 * (fórmula de Haversine × factor vial urbano 1.28 en Quito) o una variación determinística
 * realista si los centros comparten/omiten coordenadas.
 */
function estimateApproxDistanceKm(nA, nB) {
  if (!nA || !nB || Number(nA.IDNodo) === Number(nB.IDNodo)) return 0;

  const lat1 = Number(nA.Latitud);
  const lon1 = Number(nA.Longitud);
  const lat2 = Number(nB.Latitud);
  const lon2 = Number(nB.Longitud);

  const hasValidGeo =
    Number.isFinite(lat1) &&
    Number.isFinite(lon1) &&
    Number.isFinite(lat2) &&
    Number.isFinite(lon2) &&
    (lat1 !== 0 || lon1 !== 0) &&
    (lat2 !== 0 || lon2 !== 0) &&
    (Math.abs(lat1 - lat2) > 0.0005 || Math.abs(lon1 - lon2) > 0.0005);

  if (hasValidGeo) {
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.max(2.2, Math.round(R * c * 1.28 * 10) / 10);
  }

  // Distancia aproximada diferenciada por par de nodos (varía según los dos nodos elegidos)
  const aId = Math.min(Number(nA.IDNodo), Number(nB.IDNodo));
  const bId = Math.max(Number(nA.IDNodo), Number(nB.IDNodo));
  const hash = (aId * 11 + bId * 17 + (aId + bId) * 5) % 21;
  return Math.round((5.8 + hash * 1.15) * 10) / 10;
}

/**
 * Grafo interactivo SVG de la Red Logística RAEE (Quito):
 * - Ubica los nodos con espaciado proporcional a sus distancias aproximadas / GPS reales
 * - Al seleccionar Punto 1 (Origen) y Punto 2 (Destino), los une dinámicamente con una línea
 *   punteada mostrando su distancia aproximada y costo estimado (no queda fija en N1-N2)
 * - Al ejecutar Dijkstra, ilumina la ruta óptima calculada respetando Vista Segura vs Auditoría
 */
export function DijkstraGraphCanvas({
  nodos = [],
  aristas = [],
  origenId,
  destinoId,
  dijkstraResult = null,
  modoSeguridad = true,
  onSelectNode
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Calcular posiciones espaciales dinámicas según GPS real o distancia relativa al origen
  const layoutNodes = useMemo(() => {
    const count = nodos.length;
    if (count === 0) return [];

    // 1. Verificar si hay al menos 2 coordenadas GPS distintas
    const geoPoints = nodos.map((n) => ({
      lat: Number(n.Latitud),
      lon: Number(n.Longitud),
      valid:
        Number.isFinite(Number(n.Latitud)) &&
        Number.isFinite(Number(n.Longitud)) &&
        (Number(n.Latitud) !== 0 || Number(n.Longitud) !== 0)
    }));
    const validGeo = geoPoints.filter((g) => g.valid);
    const lats = validGeo.map((g) => g.lat);
    const lons = validGeo.map((g) => g.lon);
    const latSpan = lats.length >= 2 ? Math.max(...lats) - Math.min(...lats) : 0;
    const lonSpan = lons.length >= 2 ? Math.max(...lons) - Math.min(...lons) : 0;

    let positioned;
    if (validGeo.length === count && (latSpan > 0.005 || lonSpan > 0.005)) {
      const minLat = Math.min(...lats);
      const minLon = Math.min(...lons);
      const padX = 76;
      const padY = 44;
      const usableW = 540 - padX * 2;
      const usableH = 216 - padY * 2 - 18;

      positioned = nodos.map((n, idx) => {
        const g = geoPoints[idx];
        const nx = lonSpan > 0.002 ? (g.lon - minLon) / lonSpan : (idx + 0.5) / count;
        const ny = latSpan > 0.002 ? 1 - (g.lat - minLat) / latSpan : 0.5;
        return {
          ...n,
          x: Math.round(padX + nx * usableW),
          y: Math.round(padY + ny * usableH)
        };
      });
    } else {
      // Distribución radial con radios variables según la distancia aproximada al primer nodo
      const cx = 270;
      const cy = 104;
      const refNode = nodos.find((n) => Number(n.IDNodo) === Number(origenId)) || nodos[0];
      const approxDists = nodos.map((n) => estimateApproxDistanceKm(refNode, n));
      const maxDist = Math.max(12, ...approxDists);

      positioned = nodos.map((n, idx) => {
        const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
        const distRatio = Number(n.IDNodo) === Number(refNode?.IDNodo) ? 0.65 : 0.55 + 0.45 * (approxDists[idx] / maxDist);
        const rx = 198 * distRatio;
        const ry = 70 * distRatio;
        return {
          ...n,
          x: Math.round(Math.max(66, Math.min(474, cx + rx * Math.cos(angle)))),
          y: Math.round(Math.max(40, Math.min(168, cy + ry * Math.sin(angle))))
        };
      });
    }

    // Separación mínima anti-solapamiento entre nodos cercanos (ej. misma dirección/campus)
    const minSep = 86;
    for (let iter = 0; iter < 12; iter++) {
      for (let i = 0; i < positioned.length; i++) {
        for (let j = i + 1; j < positioned.length; j++) {
          let dx = positioned[j].x - positioned[i].x;
          let dy = positioned[j].y - positioned[i].y;
          let d = Math.hypot(dx, dy);
          if (d < minSep) {
            if (d < 1) {
              dx = 1;
              dy = 0.5;
              d = Math.hypot(dx, dy);
            }
            const push = (minSep - d) / 2;
            const ux = dx / d;
            const uy = dy / d;
            positioned[i].x = Math.round(Math.max(66, Math.min(474, positioned[i].x - ux * push)));
            positioned[i].y = Math.round(Math.max(40, Math.min(168, positioned[i].y - uy * push)));
            positioned[j].x = Math.round(Math.max(66, Math.min(474, positioned[j].x + ux * push)));
            positioned[j].y = Math.round(Math.max(40, Math.min(168, positioned[j].y + uy * push)));
          }
        }
      }
    }

    return positioned;
  }, [nodos, origenId]);

  const nodeMap = useMemo(() => {
    const map = new Map();
    for (const n of layoutNodes) map.set(Number(n.IDNodo), n);
    return map;
  }, [layoutNodes]);

  // Determinar aristas que forman parte de la ruta óptima Dijkstra calculada
  const optimalEdgePairs = useMemo(() => {
    const set = new Set();
    if (!dijkstraResult?.success) return set;

    const auditNames = dijkstraResult.detalle_tecnico_auditoria?.nodos || [];
    if (auditNames.length >= 2) {
      const nameToId = new Map(nodos.map((n) => [String(n.CentroNombre || '').toLowerCase(), Number(n.IDNodo)]));
      for (let i = 0; i < auditNames.length - 1; i++) {
        const a = nameToId.get(String(auditNames[i]).toLowerCase());
        const b = nameToId.get(String(auditNames[i + 1]).toLowerCase());
        if (a && b) {
          set.add(`${a}-${b}`);
          set.add(`${b}-${a}`);
        }
      }
    } else if (origenId && destinoId) {
      set.add(`${Number(origenId)}-${Number(destinoId)}`);
      set.add(`${Number(destinoId)}-${Number(origenId)}`);
    }
    return set;
  }, [dijkstraResult, nodos, origenId, destinoId]);

  // Verificar si ya existe una arista directa en BD entre Origen y Destino
  const directEdgeSelected = useMemo(() => {
    if (!origenId || !destinoId || Number(origenId) === Number(destinoId)) return null;
    const o = Number(origenId);
    const d = Number(destinoId);
    return (
      aristas.find(
        (a) =>
          (Number(a.OrigNodoID) === o && Number(a.DestNodoID) === d) ||
          (Number(a.OrigNodoID) === d && Number(a.DestNodoID) === o)
      ) || null
    );
  }, [aristas, origenId, destinoId]);

  const renderSvg = (large = false) => {
    const origNode = nodeMap.get(Number(origenId));
    const destNode = nodeMap.get(Number(destinoId));
    const hasPairSelected = Boolean(origNode && destNode && Number(origenId) !== Number(destinoId));

    const resOrigId = dijkstraResult?.vista_segura?.origen?.id_nodo ?? dijkstraResult?.origen_id;
    const resDestId = dijkstraResult?.vista_segura?.destino?.id_nodo ?? dijkstraResult?.destino_id;
    const hasCalculatedResult =
      Boolean(dijkstraResult?.success) &&
      Number(resOrigId) === Number(origenId) &&
      Number(resDestId) === Number(destinoId);

    const showProtectedArc =
      modoSeguridad &&
      hasCalculatedResult &&
      hasPairSelected &&
      (dijkstraResult.vista_segura?.escalas_intermedias_ocultas || 0) > 0;

    // Distancia y costo dinámicos entre el Punto 1 y el Punto 2 seleccionados
    const approxKm = hasPairSelected
      ? directEdgeSelected
        ? Number(directEdgeSelected.DistanciaKM ?? 15)
        : estimateApproxDistanceKm(origNode, destNode)
      : 0;
    const unitTariff = directEdgeSelected ? Number(directEdgeSelected.CostoUnitario ?? 2.2) : 2.15;
    const approxUsd = Math.round(approxKm * unitTariff * 100) / 100;

    // Mostrar línea punteada dinámica entre Punto 1 y Punto 2 siempre que estén seleccionados
    const showDynamicSelectedLine = hasPairSelected && !showProtectedArc;

    // Punto medio de la línea seleccionada (con ligero offset perpendicular para que la etiqueta nunca tape los nodos)
    let selMidX = 270;
    let selMidY = 90;
    if (hasPairSelected) {
      selMidX = (origNode.x + destNode.x) / 2;
      selMidY = (origNode.y + destNode.y) / 2 - 14;
      if (selMidY < 24) selMidY = (origNode.y + destNode.y) / 2 + 18;
    }

    const calcDistKm = dijkstraResult?.distancia_total_km ?? dijkstraResult?.metricas_ruta?.distancia_total_km;
    const calcCostUsd = dijkstraResult?.costo_total_usd ?? dijkstraResult?.metricas_ruta?.costo_logistico_total_usd;
    const activeDistLabel =
      hasCalculatedResult && calcDistKm != null
        ? `${Number(calcDistKm).toFixed(1)} km · $${Number(calcCostUsd ?? approxUsd).toFixed(2)}`
        : `~${approxKm.toFixed(1)} km · ~$${approxUsd.toFixed(2)}`;

    return (
      <div className="relative rounded-xl bg-[#001333] border border-white/10 p-2 sm:p-3">
        <svg viewBox="0 0 540 216" className={`w-full ${large ? 'h-80 sm:h-96' : 'h-56'} overflow-visible`}>
          <defs>
            <filter id="dijkstraGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Cuadrícula táctica sutil */}
          {[40, 108, 176].map((y) => (
            <line key={`gh-${y}`} x1="16" y1={y} x2="524" y2={y} stroke="rgba(255,255,255,0.05)" />
          ))}
          {[90, 180, 270, 360, 450].map((x) => (
            <line key={`gv-${x}`} x1={x} y1="16" x2={x} y2="200" stroke="rgba(255,255,255,0.05)" />
          ))}

          {/* Aristas existentes de fondo (sutiles, sin etiquetas fijas estorbosas) */}
          {aristas.map((a) => {
            const p0 = nodeMap.get(Number(a.OrigNodoID));
            const p1 = nodeMap.get(Number(a.DestNodoID));
            if (!p0 || !p1) return null;

            const isOptimal = !showProtectedArc && hasCalculatedResult && optimalEdgePairs.has(`${a.OrigNodoID}-${a.DestNodoID}`);
            const isSelectedDirect =
              hasPairSelected &&
              ((Number(a.OrigNodoID) === Number(origenId) && Number(a.DestNodoID) === Number(destinoId)) ||
                (Number(a.OrigNodoID) === Number(destinoId) && Number(a.DestNodoID) === Number(origenId)));

            if (isSelectedDirect) return null; // La dibuja la línea dinámica activa para evitar duplicados

            return (
              <g key={a.IDArista}>
                <line
                  x1={p0.x}
                  y1={p0.y}
                  x2={p1.x}
                  y2={p1.y}
                  stroke={isOptimal ? '#EAAA00' : 'rgba(148,163,184,0.22)'}
                  strokeWidth={isOptimal ? 3.5 : 1.4}
                  strokeDasharray={isOptimal ? '7 4' : '3 5'}
                  filter={isOptimal ? 'url(#dijkstraGlow)' : undefined}
                />
                {isOptimal && !modoSeguridad && (
                  <>
                    <rect
                      x={(p0.x + p1.x) / 2 - 34}
                      y={(p0.y + p1.y) / 2 - 17}
                      width="68"
                      height="15"
                      rx="7"
                      fill="#001d4a"
                      stroke="#EAAA00"
                      strokeWidth="1"
                    />
                    <text
                      x={(p0.x + p1.x) / 2}
                      y={(p0.y + p1.y) / 2 - 6}
                      textAnchor="middle"
                      fill="#FDE68A"
                      fontSize="8"
                      fontWeight="800"
                    >
                      {Number(a.DistanciaKM ?? 15).toFixed(1)}km · ${Number(a.CostoUnitario ?? 2.5).toFixed(1)}
                    </text>
                  </>
                )}
              </g>
            );
          })}

          {/* Línea punteada DINÁMICA uniendo Punto 1 (Origen) ↔ Punto 2 (Destino) */}
          {showDynamicSelectedLine && (
            <g>
              <line
                x1={origNode.x}
                y1={origNode.y}
                x2={destNode.x}
                y2={destNode.y}
                stroke="#EAAA00"
                strokeWidth={hasCalculatedResult ? 3.6 : 2.8}
                strokeDasharray="7 5"
                strokeLinecap="round"
                filter="url(#dijkstraGlow)"
              />
              <rect
                x={Math.max(12, Math.min(416, selMidX - 56))}
                y={selMidY - 10}
                width="112"
                height="18"
                rx="9"
                fill={hasCalculatedResult ? '#EAAA00' : '#001d4a'}
                stroke="#EAAA00"
                strokeWidth="1.2"
              />
              <text
                x={Math.max(68, Math.min(472, selMidX))}
                y={selMidY + 2}
                textAnchor="middle"
                fill={hasCalculatedResult ? '#0f172a' : '#FDE68A'}
                fontSize="8.8"
                fontWeight="800"
              >
                {activeDistLabel}
              </text>
            </g>
          )}

          {/* Arco punteado protegido en Vista Segura cuando hay escalas intermedias ocultas */}
          {showProtectedArc && (
            <g>
              <path
                d={`M ${origNode.x} ${origNode.y} Q ${(origNode.x + destNode.x) / 2} ${Math.max(16, Math.min(origNode.y, destNode.y) - 48)} ${destNode.x} ${destNode.y}`}
                fill="none"
                stroke="#EAAA00"
                strokeWidth="3.6"
                strokeDasharray="7 5"
                strokeLinecap="round"
                filter="url(#dijkstraGlow)"
              />
              <rect x="195" y="10" width="150" height="20" rx="10" fill="#910048" stroke="#EAAA00" strokeWidth="1.2" />
              <text x="270" y="23" textAnchor="middle" fill="#FFFFFF" fontSize="8.8" fontWeight="800">
                🔒 {activeDistLabel} ({dijkstraResult.vista_segura.escalas_intermedias_ocultas} escala)
              </text>
            </g>
          )}

          {/* Nodos interactivos */}
          {layoutNodes.map((n) => {
            const isOrig = Number(origenId) === Number(n.IDNodo);
            const isDest = Number(destinoId) === Number(n.IDNodo);
            const fillColor = isOrig ? '#910048' : isDest ? '#EAAA00' : '#0f2b5c';
            const textColor = isDest ? '#0f172a' : '#FFFFFF';
            const ringColor = isOrig ? '#910048' : isDest ? '#EAAA00' : '#38bdf8';

            return (
              <g
                key={n.IDNodo}
                className="cursor-pointer"
                onClick={() => onSelectNode?.(n.IDNodo)}
              >
                {(isOrig || isDest) && (
                  <circle cx={n.x} cy={n.y} r="26" fill={ringColor} fillOpacity="0.22" className="animate-pulse" />
                )}
                <circle
                  cx={n.x}
                  cy={n.y}
                  r="19"
                  fill={fillColor}
                  stroke={isOrig ? '#EAAA00' : isDest ? '#FFFFFF' : 'rgba(255,255,255,0.45)'}
                  strokeWidth={isOrig || isDest ? '3' : '1.6'}
                />
                <text x={n.x} y={n.y + 4} textAnchor="middle" fill={textColor} fontSize="10.5" fontWeight="900">
                  N{n.IDNodo}
                </text>
                <text
                  x={n.x}
                  y={n.y + 32}
                  textAnchor="middle"
                  fill={isOrig || isDest ? '#FDE68A' : '#FFFFFF'}
                  fontSize="10"
                  fontWeight="800"
                >
                  {n.CentroNombre}
                </text>
                <text x={n.x} y={n.y + 44} textAnchor="middle" fill="rgba(203,213,225,0.8)" fontSize="8">
                  {isOrig ? 'ORIGEN (P1)' : isDest ? 'DESTINO (P2)' : n.TipoNodo}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  return (
    <>
      <div className="rounded-2xl bg-[#001d4a] p-4 sm:p-5 text-white border border-[#002d72] space-y-3 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <Navigation className="w-4 h-4 text-[#EAAA00]" />
            <span className="font-extrabold">Mapa Interactivo de Topología &amp; Ruta Óptima</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/10 border border-white/15">
              {modoSeguridad ? <Shield className="w-3 h-3 text-emerald-300" /> : <Eye className="w-3 h-3 text-[#EAAA00]" />}
              {modoSeguridad ? 'Vista Segura' : 'Auditoría'}
            </span>
            <button
              type="button"
              onClick={() => setIsExpanded(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-white/10 hover:bg-[#EAAA00] text-white hover:text-slate-950 border border-white/20 transition-colors cursor-pointer"
              title="Ampliar grafo de red"
            >
              <Maximize2 className="w-3 h-3" />
              Ampliar
            </button>
          </div>
        </div>

        {renderSvg(false)}

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
          <span>Selecciona Origen y Destino (o haz clic en dos nodos) para unirlos con ruta punteada y distancia variable.</span>
          <div className="flex items-center gap-3 text-[10px] font-bold">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#910048] border border-[#EAAA00]" /> Origen (P1)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EAAA00]" /> Destino (P2)
            </span>
          </div>
        </div>
      </div>

      {/* Modal Ampliado del Grafo */}
      <Modal
        isOpen={isExpanded}
        onClose={() => setIsExpanded(false)}
        title="Mapa de Topología Logística & Optimización Dijkstra (Quito)"
        subtitle={
          modoSeguridad
            ? 'Vista Segura activa — protege las paradas intermedias del traslado RAEE'
            : 'Modo Auditoría — muestra la ruta completa salto a salto'
        }
        maxWidth="max-w-4xl"
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#001d4a] p-5 text-white border border-[#002d72] space-y-3">
            {renderSvg(true)}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#EAAA00]" />
                {modoSeguridad
                  ? 'Privacidad logística activa: solo se exponen Origen y Destino.'
                  : 'Modo auditoría técnica: todos los saltos de la ruta óptima son visibles.'}
              </span>
              <span className="font-mono text-[#FDE68A]">
                {nodos.length} nodos · {aristas.length} rutas activas
              </span>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}

export default DijkstraGraphCanvas;
