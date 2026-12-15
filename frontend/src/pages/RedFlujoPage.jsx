import React, { useState, useEffect, useMemo } from 'react';
import { redService } from '../services/centroService';
import Button from '../components/atomos/Button';
import Input from '../components/atomos/Input';
import InfoTooltip from '../components/atomos/InfoTooltip';
import WaveStatCard from '../components/moleculas/WaveStatCard';
import Modal from '../components/moleculas/Modal';
import DijkstraGraphCanvas from '../components/organismos/DijkstraGraphCanvas';
import { Spinner } from '../components/atomos/Alert';
import {
  Network,
  Play,
  Plus,
  ArrowRight,
  TrendingUp,
  DollarSign,
  Layers,
  Shield,
  Navigation,
  MapPin,
  Lock,
  Gauge,
  Eye,
  Edit2,
  Trash2,
  SlidersHorizontal,
  CheckCircle2,
  GitCompare,
  Sparkles
} from 'lucide-react';

export function RedFlujoPage() {
  const [escenarios, setEscenarios] = useState([]);
  const [nodos, setNodos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [serviceError, setServiceError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [simulatingId, setSimulatingId] = useState(null);
  const [calibrating, setCalibrating] = useState(false);

  // Filtro visual de escenario
  const [activeEscenarioTab, setActiveEscenarioTab] = useState('all');

  // Modal nuevo escenario
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [nombreEscenario, setNombreEscenario] = useState('');

  // Modal agregar / editar arista
  const [isAristaModalOpen, setIsAristaModalOpen] = useState(false);
  const [editingArista, setEditingArista] = useState(null);
  const [aristaForm, setAristaForm] = useState({
    IDEscenario: '',
    IDNodo: '',
    IDNodoDestino: '',
    DistanciaKM: '15.0',
    CostoUnitario: '2.50',
    CapacidadFlujo: '1800'
  });

  // Modal editar nodo
  const [editingNodo, setEditingNodo] = useState(null);
  const [nodoTipo, setNodoTipo] = useState('');

  // Dijkstra Algoritmo & Vista Segura (Privacidad de Rutas)
  const [dijkstraOrigen, setDijkstraOrigen] = useState('');
  const [dijkstraDestino, setDijkstraDestino] = useState('');
  const [dijkstraEscenario, setDijkstraEscenario] = useState('');
  const [dijkstraCriterio, setDijkstraCriterio] = useState('distancia');
  const [dijkstraModoSeguridad, setDijkstraModoSeguridad] = useState(true);
  const [dijkstraLoading, setDijkstraLoading] = useState(false);
  const [dijkstraResult, setDijkstraResult] = useState(null);
  const [compareResult, setCompareResult] = useState(null);
  const [comparing, setComparing] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      setServiceError(null);
      const [escRes, nodRes] = await Promise.all([
        redService.getEscenarios(),
        redService.getNodos()
      ]);
      setEscenarios(escRes || []);
      setNodos(nodRes || []);
      if (nodRes && nodRes.length >= 2) {
        if (!dijkstraOrigen) setDijkstraOrigen(nodRes[0].IDNodo);
        if (!dijkstraDestino) setDijkstraDestino(nodRes[nodRes.length - 1].IDNodo);
      }
    } catch (err) {
      console.error('Error cargando red de flujo:', err);
      setServiceError(err.message || 'El microservicio de Red y Dijkstra (Go 1.22) no está disponible temporalmente.');
      setEscenarios([]);
      setNodos([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const stats = useMemo(() => {
    const totalAristas = escenarios.reduce((acc, e) => acc + (e.aristas?.length || 0), 0);
    const totalFlujo = escenarios.reduce((acc, e) => acc + Number(e.FlujoMax || 0), 0);
    return {
      totalNodos: nodos.length,
      totalEscenarios: escenarios.length,
      totalAristas,
      totalFlujo
    };
  }, [nodos, escenarios]);

  // Aristas visibles en el grafo interactivo según escenario seleccionado
  const graphAristas = useMemo(() => {
    if (dijkstraEscenario) {
      const found = escenarios.find((e) => String(e.IDEscenario) === String(dijkstraEscenario));
      return found?.aristas || [];
    }
    return escenarios[0]?.aristas || [];
  }, [escenarios, dijkstraEscenario]);

  const visibleEscenarios = useMemo(() => {
    if (activeEscenarioTab === 'all') return escenarios;
    return escenarios.filter((e) => String(e.IDEscenario) === String(activeEscenarioTab));
  }, [escenarios, activeEscenarioTab]);

  const runDijkstra = async (overrides = {}) => {
    const orig = Number(overrides.origen_id ?? dijkstraOrigen);
    const dest = Number(overrides.destino_id ?? dijkstraDestino);
    const crit = overrides.criterio ?? dijkstraCriterio;
    const escId = overrides.escenario_id !== undefined ? overrides.escenario_id : dijkstraEscenario;
    const seg = overrides.modo_seguridad !== undefined ? overrides.modo_seguridad : dijkstraModoSeguridad;

    if (!orig || !dest) {
      alert('Seleccione tanto el nodo de origen como el nodo de destino');
      return;
    }
    try {
      setDijkstraLoading(true);
      setCompareResult(null);
      const payload = {
        origen_id: orig,
        destino_id: dest,
        criterio: crit,
        modo_seguridad: seg
      };
      if (escId) payload.escenario_id = Number(escId);
      const res = await redService.calcularDijkstra(payload);
      setDijkstraResult(res);
    } catch (err) {
      alert(err.message || 'Error al calcular algoritmo de Dijkstra');
    } finally {
      setDijkstraLoading(false);
    }
  };

  const handleCompareCriteria = async () => {
    if (!dijkstraOrigen || !dijkstraDestino) return;
    try {
      setComparing(true);
      const base = {
        origen_id: Number(dijkstraOrigen),
        destino_id: Number(dijkstraDestino),
        modo_seguridad: dijkstraModoSeguridad,
        ...(dijkstraEscenario ? { escenario_id: Number(dijkstraEscenario) } : {})
      };
      const [resDist, resCost] = await Promise.all([
        redService.calcularDijkstra({ ...base, criterio: 'distancia' }),
        redService.calcularDijkstra({ ...base, criterio: 'costo' })
      ]);
      setCompareResult({ distancia: resDist, costo: resCost });
      setDijkstraResult(dijkstraCriterio === 'costo' ? resCost : resDist);
    } catch (err) {
      alert(err.message || 'Error comparando criterios Dijkstra');
    } finally {
      setComparing(false);
    }
  };

  // Selección intuitiva de Origen / Destino haciendo clic directo en el grafo
  const handleGraphNodeClick = (nodeId) => {
    const idStr = String(nodeId);
    if (String(dijkstraOrigen) === idStr) return;
    if (!dijkstraOrigen) {
      setDijkstraOrigen(idStr);
    } else if (String(dijkstraDestino) === idStr) {
      // Intercambiar origen y destino
      setDijkstraDestino(dijkstraOrigen);
      setDijkstraOrigen(idStr);
    } else {
      setDijkstraDestino(idStr);
    }
  };

  const handleCalibrarPesos = async () => {
    try {
      setCalibrating(true);
      const res = await redService.calibrarPesos();
      setFeedback(res?.message || 'Pesos calibrados correctamente.');
      await loadData();
    } catch (err) {
      alert(err.message || 'Error calibrando pesos');
    } finally {
      setCalibrating(false);
    }
  };

  const handleSimular = async (idEscenario) => {
    try {
      setSimulatingId(idEscenario);
      await redService.simularFlujo(idEscenario);
      setFeedback(`Simulación de flujo máximo ejecutada para Escenario #${idEscenario}.`);
      await loadData();
    } catch (err) {
      alert(err.message || 'Error al ejecutar simulación');
    } finally {
      setSimulatingId(null);
    }
  };

  const handleCreateEscenario = async (e) => {
    e.preventDefault();
    if (!nombreEscenario.trim()) return;
    try {
      await redService.createEscenario({ NombreEscenario: nombreEscenario.trim() });
      setIsModalOpen(false);
      setNombreEscenario('');
      setFeedback('Nuevo escenario creado. Ahora puedes agregar rutas (aristas) con sus distancias y costos.');
      await loadData();
    } catch (err) {
      alert(err.message || 'Error al crear escenario');
    }
  };

  const openNewAristaModal = (idEscenario) => {
    setEditingArista(null);
    setAristaForm({
      IDEscenario: idEscenario,
      IDNodo: nodos[0]?.IDNodo || '',
      IDNodoDestino: nodos[nodos.length - 1]?.IDNodo || '',
      DistanciaKM: '14.5',
      CostoUnitario: '2.20',
      CapacidadFlujo: '1800'
    });
    setIsAristaModalOpen(true);
  };

  const openEditAristaModal = (arista, idEscenario) => {
    setEditingArista(arista);
    setAristaForm({
      IDEscenario: idEscenario,
      IDNodo: arista.OrigNodoID,
      IDNodoDestino: arista.DestNodoID,
      DistanciaKM: String(arista.DistanciaKM ?? 15.0),
      CostoUnitario: String(arista.CostoUnitario ?? 2.5),
      CapacidadFlujo: String(arista.CapacidadFlujo ?? 1500)
    });
    setIsAristaModalOpen(true);
  };

  const handleSaveArista = async (e) => {
    e.preventDefault();
    try {
      const distVal = parseFloat(String(aristaForm.DistanciaKM).replace(',', '.'));
      const costVal = parseFloat(String(aristaForm.CostoUnitario).replace(',', '.'));
      const capVal = parseFloat(String(aristaForm.CapacidadFlujo).replace(',', '.'));

      if (editingArista) {
        await redService.updateArista(editingArista.IDArista, {
          DistanciaKM: distVal,
          CostoUnitario: costVal,
          CapacidadFlujo: capVal
        });
        setFeedback(`Ruta #${editingArista.IDArista} actualizada (${distVal} km · $${costVal}/km). Vuelve a calcular Dijkstra para ver el nuevo resultado.`);
      } else {
        await redService.addArista({
          IDEscenario: Number(aristaForm.IDEscenario),
          IDNodo: Number(aristaForm.IDNodo),
          IDNodoDestino: Number(aristaForm.IDNodoDestino),
          DistanciaKM: distVal,
          CostoUnitario: costVal,
          CapacidadFlujo: capVal
        });
        setFeedback('Nueva ruta (arista) agregada al escenario correctamente.');
      }
      setIsAristaModalOpen(false);
      await loadData();
    } catch (err) {
      alert(err.message || 'Error guardando la ruta');
    }
  };

  const handleDeleteArista = async (idArista) => {
    if (!window.confirm(`¿Eliminar la ruta #${idArista} de este escenario?`)) return;
    try {
      await redService.deleteArista(idArista);
      setFeedback(`Ruta #${idArista} eliminada.`);
      await loadData();
    } catch (err) {
      alert(err.message || 'Error eliminando la ruta');
    }
  };

  const handleSaveNodo = async (e) => {
    e.preventDefault();
    if (!editingNodo || !nodoTipo.trim()) return;
    try {
      await redService.updateNodo(editingNodo.IDNodo, { TipoNodo: nodoTipo.trim() });
      setEditingNodo(null);
      setFeedback(`Nodo #${editingNodo.IDNodo} actualizado a "${nodoTipo.trim()}".`);
      await loadData();
    } catch (err) {
      alert(err.message || 'Error actualizando nodo');
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* 1. BANNER HERO COMPACTO UIDE */}
      <section className="relative overflow-hidden rounded-3xl bg-[#001d4a] px-6 py-6 sm:px-8 sm:py-7 text-white shadow-lg">
        <svg
          viewBox="0 0 600 180"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <polygon points="360,180 600,95 600,122 415,180" fill="#EAAA00" fillOpacity="0.95" />
          <polygon points="400,180 600,115 600,180" fill="#910048" fillOpacity="0.95" />
        </svg>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#EAAA00] text-slate-950 uppercase tracking-wider">
              <Network className="w-3 h-3" />
              Microservicio Go 1.22 · Algoritmo Dijkstra &amp; Flujo
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
              Red Logística y <span className="text-[#EAAA00]">Simulación Dijkstra</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/95">
              Explora la topología interactiva de Quito, compara rutas por distancia vs costo con privacidad de tránsito y gestiona escenarios.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={calibrating}
              onClick={handleCalibrarPesos}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-extrabold bg-white/15 hover:bg-white text-white hover:text-[#001d4a] border border-white/25 transition-colors cursor-pointer disabled:opacity-50"
            >
              <SlidersHorizontal className="w-4 h-4" />
              {calibrating ? 'Calibrando...' : 'Calibrar Pesos'}
            </button>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold bg-[#EAAA00] hover:bg-[#d99b00] text-slate-950 shadow-md transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nuevo Escenario
            </button>
          </div>
        </div>
      </section>

      {/* 2. 4 TARJETAS WAVE STAT CARDS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <WaveStatCard
          icon={MapPin}
          theme="maroon"
          label="Nodos de Red"
          value={stats.totalNodos}
          unit="plantas"
          subtext="Conectados en Quito"
          tooltip="Sedes de acopio, tratamiento y distribución que forman los vértices del grafo Dijkstra."
        />
        <WaveStatCard
          icon={Layers}
          theme="navy"
          label="Escenarios Activos"
          value={stats.totalEscenarios}
          unit="modelos"
          subtext="Simulaciones configuradas"
          tooltip="Escenarios de red que agrupan distintas capacidades y costos de transporte."
        />
        <WaveStatCard
          icon={Navigation}
          theme="gold"
          label="Rutas (Aristas)"
          value={stats.totalAristas}
          unit="tramos"
          subtext="Editables en km y USD/km"
          tooltip="Conexiones dirigidas entre nodos con distancia, tarifa y capacidad máxima."
        />
        <WaveStatCard
          icon={TrendingUp}
          theme="emerald"
          label="Flujo Máx. Acumulado"
          value={stats.totalFlujo.toLocaleString()}
          unit="u/mes"
          subtext="Capacidad simulada total"
          tooltip="Suma del flujo máximo calculado entre todos los escenarios activos."
        />
      </section>

      {/* Feedback */}
      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span className="font-semibold">{feedback}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="font-bold text-slate-500 hover:text-slate-800 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* Aislamiento de fallos si el microservicio Go está caído */}
      {serviceError && (
        <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-300 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-extrabold text-sm">Aislamiento de Fallos Activo — Microservicio Go (Red y Dijkstra) Detenido</p>
            <p className="mt-1 opacity-90">{serviceError}</p>
          </div>
          <Button variant="primary" size="sm" onClick={loadData}>
            Reintentar conexión
          </Button>
        </div>
      )}

      {/* 3. OPTIMIZADOR INTERACTIVO DE RUTAS DIJKSTRA + GRAFO VISUAL */}
      <section className="rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 bg-[#FDF2F7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-1.5 h-7 rounded-full bg-[#910048] shrink-0" aria-hidden="true" />
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm sm:text-base font-extrabold text-[#001d4a]">
                  Optimizador Interactivo de Rutas (Algoritmo de Dijkstra)
                </h2>
                <InfoTooltip text="Calcula la ruta óptima en tiempo real desde el microservicio Go. Puedes seleccionar nodos haciendo clic directo en el grafo o con los selectores." />
              </div>
              <p className="text-[11px] text-slate-500">
                Contrasta Mínima Distancia (km) frente a Mínimo Costo Logístico (USD) con Vista Segura
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDijkstraModoSeguridad(!dijkstraModoSeguridad)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer shrink-0 border ${
              dijkstraModoSeguridad
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-amber-50 text-amber-900 border-amber-300'
            }`}
          >
            {dijkstraModoSeguridad ? <Shield className="w-3.5 h-3.5 text-emerald-700" /> : <Eye className="w-3.5 h-3.5 text-amber-700" />}
            {dijkstraModoSeguridad ? 'Privacidad Activa (Vista Segura)' : 'Modo Auditoría (Ruta Completa)'}
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-5">
          {/* Controles + Grafo en 2 columnas en pantallas grandes */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Panel de control Dijkstra */}
            <div className="xl:col-span-5 space-y-3.5 rounded-2xl bg-slate-50 border border-slate-200/85 p-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-extrabold text-[#001d4a] mb-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#910048]" />
                    Nodo Origen
                  </label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-800 font-semibold"
                    value={dijkstraOrigen}
                    onChange={(e) => setDijkstraOrigen(e.target.value)}
                  >
                    {nodos.map((n) => (
                      <option key={n.IDNodo} value={n.IDNodo}>
                        N{n.IDNodo} · {n.CentroNombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-extrabold text-[#001d4a] mb-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-amber-600" />
                    Nodo Destino
                  </label>
                  <select
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-800 font-semibold"
                    value={dijkstraDestino}
                    onChange={(e) => setDijkstraDestino(e.target.value)}
                  >
                    {nodos.map((n) => (
                      <option key={n.IDNodo} value={n.IDNodo}>
                        N{n.IDNodo} · {n.CentroNombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-extrabold text-[#001d4a] mb-1 flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 text-[#001d4a]" />
                  Escenario de Red
                </label>
                <select
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-800 font-semibold"
                  value={dijkstraEscenario}
                  onChange={(e) => setDijkstraEscenario(e.target.value)}
                >
                  <option value="">Toda la Red (Global)</option>
                  {escenarios.map((esc) => (
                    <option key={esc.IDEscenario} value={esc.IDEscenario}>
                      #{esc.IDEscenario} · {esc.NombreEscenario}
                    </option>
                  ))}
                </select>
              </div>

              {/* Píldoras de criterio */}
              <div>
                <label className="block font-extrabold text-[#001d4a] mb-1.5 flex items-center gap-1">
                  <Gauge className="w-3.5 h-3.5 text-[#910048]" />
                  Criterio de Optimización
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'distancia', label: 'Mínima Distancia (km)' },
                    { id: 'costo', label: 'Mínimo Costo (USD)' }
                  ].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setDijkstraCriterio(c.id)}
                      className={`px-3 py-2 rounded-xl text-[11px] font-extrabold border transition-all cursor-pointer ${
                        dijkstraCriterio === c.id
                          ? 'bg-[#001d4a] text-[#EAAA00] border-[#001d4a] shadow-2xs'
                          : 'bg-white text-slate-600 border-slate-300 hover:border-[#001d4a]/40'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Botones de acción */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <Button
                  variant="primary"
                  icon={Navigation}
                  className="w-full justify-center"
                  loading={dijkstraLoading}
                  onClick={() => runDijkstra()}
                >
                  Calcular Dijkstra
                </Button>
                <Button
                  variant="outline"
                  icon={GitCompare}
                  className="w-full justify-center"
                  loading={comparing}
                  onClick={handleCompareCriteria}
                >
                  Comparar Dist. vs Costo
                </Button>
              </div>
            </div>

            {/* Grafo Interactivo Visual */}
            <div className="xl:col-span-7">
              <DijkstraGraphCanvas
                nodos={nodos}
                aristas={graphAristas}
                origenId={dijkstraOrigen}
                destinoId={dijkstraDestino}
                dijkstraResult={dijkstraResult}
                modoSeguridad={dijkstraModoSeguridad}
                onSelectNode={handleGraphNodeClick}
              />
            </div>
          </div>

          {/* Comparativa lado a lado si el usuario presionó "Comparar Dist. vs Costo" */}
          {compareResult?.distancia?.success && compareResult?.costo?.success && (
            <div className="rounded-2xl bg-[#EFF4FB] border border-[#001d4a]/20 p-4 text-xs space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-[#001d4a] text-sm">
                  <Sparkles className="w-4 h-4 text-[#EAAA00]" />
                  Comparativa en Vivo: Mínima Distancia vs Mínimo Costo
                </span>
                <button
                  type="button"
                  onClick={() => setCompareResult(null)}
                  className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1">
                  <span className="text-[10px] font-black uppercase text-[#001d4a] tracking-wider">
                    Opción A · Mínima Distancia
                  </span>
                  <p className="text-base font-black font-mono text-[#001d4a]">
                    {compareResult.distancia.distancia_total_km} km{' '}
                    <span className="text-xs font-bold text-slate-500">
                      · ${compareResult.distancia.costo_total_usd} USD · {compareResult.distancia.tiempo_estimado_minutos} min
                    </span>
                  </p>
                </div>
                <div className="rounded-xl bg-white border border-[#910048]/30 p-3 space-y-1">
                  <span className="text-[10px] font-black uppercase text-[#910048] tracking-wider">
                    Opción B · Mínimo Costo Logístico
                  </span>
                  <p className="text-base font-black font-mono text-[#910048]">
                    ${compareResult.costo.costo_total_usd} USD{' '}
                    <span className="text-xs font-bold text-slate-500">
                      · {compareResult.costo.distancia_total_km} km · {compareResult.costo.tiempo_estimado_minutos} min
                    </span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Resultado detallado de Vista Segura */}
          {dijkstraResult && dijkstraResult.success && (
            <div className="p-4 sm:p-5 rounded-2xl bg-white border-2 border-[#910048]/25 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#910048]">
                  <Shield className="w-4 h-4 shrink-0" />
                  Vista Segura de Ruta Logística (Confidencialidad de Tránsito UIDE)
                </span>
                <span className="text-[11px] font-mono font-bold bg-[#001d4a] px-3 py-1 rounded-full text-[#EAAA00] self-start sm:self-auto">
                  {dijkstraResult.algoritmo || 'Dijkstra'} · {dijkstraResult.criterio === 'costo' ? 'Costo Mínimo' : 'Distancia Mínima'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-7 gap-3 items-center">
                <div className="md:col-span-3 p-4 rounded-xl bg-[#FDF2F7]/50 border-2 border-[#910048]">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#910048] animate-pulse" />
                    <span className="text-[10px] font-extrabold uppercase text-[#910048] tracking-wider">Origen Seguro</span>
                  </div>
                  <h4 className="font-black text-[#001d4a] text-sm">{dijkstraResult.vista_segura.origen.centro}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {dijkstraResult.vista_segura.origen.tipo} · {dijkstraResult.vista_segura.origen.zona || 'Zona Autorizada'}
                  </p>
                </div>

                <div className="md:col-span-1 flex flex-col items-center justify-center text-center py-1">
                  <div className="w-9 h-9 rounded-full bg-[#FEF9E7] border border-[#EAAA00] flex items-center justify-center shadow-inner mb-1">
                    <Lock className="w-4 h-4 text-amber-700" />
                  </div>
                  <span className="text-[10px] font-bold text-slate-700 leading-tight">
                    {dijkstraResult.vista_segura.escalas_intermedias_ocultas > 0 ? (
                      <span className="text-[#910048]">
                        {dijkstraResult.vista_segura.escalas_intermedias_ocultas} parada(s) protegida(s)
                      </span>
                    ) : (
                      'Conexión Directa'
                    )}
                  </span>
                </div>

                <div className="md:col-span-3 p-4 rounded-xl bg-[#EFF4FB]/60 border-2 border-[#001d4a]">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#001d4a]" />
                    <span className="text-[10px] font-extrabold uppercase text-[#001d4a] tracking-wider">Destino Autorizado</span>
                  </div>
                  <h4 className="font-black text-[#001d4a] text-sm">{dijkstraResult.vista_segura.destino.centro}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {dijkstraResult.vista_segura.destino.tipo} · {dijkstraResult.vista_segura.destino.zona || 'Planta de Tratamiento'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-slate-500 text-[11px] block">Distancia Óptima</span>
                  <span className="text-lg font-black font-mono text-[#001d4a]">
                    {dijkstraResult.distancia_total_km} <span className="text-xs font-normal">km</span>
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-slate-500 text-[11px] block">Costo Logístico</span>
                  <span className="text-lg font-black font-mono text-[#910048]">
                    ${dijkstraResult.costo_total_usd} <span className="text-xs font-normal">USD</span>
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-slate-500 text-[11px] block">Tiempo Estimado</span>
                  <span className="text-lg font-black font-mono text-[#001d4a]">
                    {dijkstraResult.tiempo_estimado_minutos} <span className="text-xs font-normal">min</span>
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-slate-500 text-[11px] block">Cuello de Botella</span>
                  <span className="text-lg font-black font-mono text-amber-700">
                    {dijkstraResult.cuello_botella_capacidad} <span className="text-xs font-normal">u</span>
                  </span>
                </div>
              </div>

              {dijkstraResult.detalle_tecnico_auditoria && (
                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-950">
                  <strong className="block mb-1">🔓 Desglose Completo (Modo Auditoría):</strong>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                    {dijkstraResult.detalle_tecnico_auditoria.nodos.map((nom, idx) => (
                      <React.Fragment key={idx}>
                        <span className="px-2 py-0.5 bg-white rounded border border-amber-300 font-bold">{nom}</span>
                        {idx < dijkstraResult.detalle_tecnico_auditoria.nodos.length - 1 && <span>➔</span>}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 4. TOPOLOGÍA DE NODOS EDITABLES */}
      <section className="rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 bg-[#EFF4FB] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-1.5 h-6 rounded-full bg-[#001d4a]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-extrabold text-[#001d4a]">Topología de Nodos (Sedes en Quito)</h2>
              <p className="text-[11px] text-slate-500">Edita el rol de cada nodo o haz clic para definirlo como origen en Dijkstra</p>
            </div>
          </div>
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {nodos.map((n) => (
            <div
              key={n.IDNodo}
              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-[#910048]/40 transition-all text-xs flex items-start justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-[#001d4a] text-[#EAAA00] font-mono font-black text-[10px]">
                    N{n.IDNodo}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-[#910048]/10 text-[#910048]">
                    {n.TipoNodo}
                  </span>
                </div>
                <p className="font-extrabold text-[#001d4a] text-sm mt-1.5 truncate">{n.CentroNombre}</p>
                <p className="text-slate-500 mt-0.5 truncate">{n.Direccion}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingNodo(n);
                  setNodoTipo(n.TipoNodo || '');
                }}
                className="p-1.5 text-slate-400 hover:text-[#910048] hover:bg-rose-50 rounded-lg transition-colors cursor-pointer shrink-0"
                title="Editar rol del nodo"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 5. ESCENARIOS DE SIMULACIÓN Y GESTIÓN DE RUTAS (ARISTAS) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-1.5 h-6 rounded-full bg-[#EAAA00]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-extrabold text-[#001d4a]">
                Escenarios de Simulación y Gestión de Rutas (Aristas)
              </h2>
              <p className="text-[11px] text-slate-500">
                Edita distancias, tarifas y capacidades, o prueba cualquier tramo directamente en Dijkstra
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveEscenarioTab('all')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                activeEscenarioTab === 'all' ? 'bg-[#910048] text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              Todos ({escenarios.length})
            </button>
            {escenarios.map((esc) => (
              <button
                key={esc.IDEscenario}
                type="button"
                onClick={() => setActiveEscenarioTab(String(esc.IDEscenario))}
                className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                  String(activeEscenarioTab) === String(esc.IDEscenario)
                    ? 'bg-[#001d4a] text-[#EAAA00]'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Escenario #{esc.IDEscenario}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <Spinner className="h-40" />
        ) : (
          visibleEscenarios.map((esc) => {
            const maxCap = Math.max(...(esc.aristas || []).map((a) => Number(a.CapacidadFlujo || 0)), 1);
            return (
              <article
                key={esc.IDEscenario}
                className="rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-slate-100 bg-[#001d4a] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-[#EAAA00] text-slate-950 font-mono text-[10px] font-black">
                        ESCENARIO #{esc.IDEscenario}
                      </span>
                      <h3 className="text-sm sm:text-base font-black">{esc.NombreEscenario}</h3>
                    </div>
                    <p className="text-[11px] text-slate-200/85 mt-0.5">
                      Creado por {esc.Creador} · Última simulación:{' '}
                      {esc.FechaSimulacion ? new Date(esc.FechaSimulacion).toLocaleString() : 'Pendiente'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openNewAristaModal(esc.IDEscenario)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/15 hover:bg-white text-white hover:text-[#001d4a] border border-white/25 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Agregar Ruta
                    </button>
                    <button
                      type="button"
                      disabled={simulatingId === esc.IDEscenario}
                      onClick={() => handleSimular(esc.IDEscenario)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-[#EAAA00] hover:bg-[#d99b00] text-slate-950 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {simulatingId === esc.IDEscenario ? 'Simulando...' : 'Simular Flujo'}
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-4 text-xs">
                  {/* KPIs del Escenario */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="p-3.5 rounded-xl bg-[#FDF2F7]/70 border border-[#910048]/20 flex items-center gap-3">
                      <div className="p-2.5 bg-[#910048] text-white rounded-xl">
                        <TrendingUp className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#910048]">
                          Flujo Máximo de RAEE
                        </span>
                        <p className="text-xl font-black text-[#001d4a] font-mono">
                          {esc.FlujoMax ? Number(esc.FlujoMax).toLocaleString() : '0'}{' '}
                          <span className="text-xs font-semibold text-slate-500">kg/mes</span>
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          Factor operativo 72% sobre capacidad instalada
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#EFF4FB]/80 border border-[#001d4a]/20 flex items-center gap-3">
                      <div className="p-2.5 bg-[#001d4a] text-[#EAAA00] rounded-xl">
                        <DollarSign className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#001d4a]">
                          Costo Mínimo Total Logístico
                        </span>
                        <p className="text-xl font-black text-[#001d4a] font-mono">
                          ${esc.CostoMinTotal ? Number(esc.CostoMinTotal).toLocaleString(undefined, { minimumFractionDigits: 2 }) : '0.00'}{' '}
                          <span className="text-xs font-semibold text-slate-500">USD</span>
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          Viajes (1,500 kg/camión) × (Distancia km × Tarifa $/km)
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Aristas interactivas */}
                  {!esc.aristas || esc.aristas.length === 0 ? (
                    <p className="text-slate-400 italic bg-slate-50 border border-dashed border-slate-200 rounded-xl p-4 text-center">
                      No hay rutas definidas en este escenario. Presiona «Agregar Ruta» para conectar nodos.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      {esc.aristas.map((a) => {
                        const dist = Number(a.DistanciaKM ?? 15);
                        const costU = Number(a.CostoUnitario ?? 2.5);
                        const cap = Number(a.CapacidadFlujo ?? 0);
                        const capPct = Math.round((cap / maxCap) * 100);
                        const totalTramo = (dist * costU).toFixed(2);

                        return (
                          <div
                            key={a.IDArista}
                            className="p-3.5 bg-slate-50/70 hover:bg-white rounded-xl border border-slate-200 hover:border-[#910048]/40 transition-all space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5 font-extrabold text-[#001d4a]">
                                <span>{a.CentroOrigen}</span>
                                <ArrowRight className="w-3.5 h-3.5 text-[#910048] shrink-0" />
                                <span>{a.CentroDestino}</span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDijkstraOrigen(String(a.OrigNodoID));
                                    setDijkstraDestino(String(a.DestNodoID));
                                    setDijkstraEscenario(String(esc.IDEscenario));
                                    runDijkstra({
                                      origen_id: a.OrigNodoID,
                                      destino_id: a.DestNodoID,
                                      escenario_id: esc.IDEscenario
                                    });
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                  }}
                                  className="px-2 py-1 rounded-lg bg-[#001d4a]/10 hover:bg-[#001d4a] text-[#001d4a] hover:text-[#EAAA00] text-[10px] font-extrabold transition-colors cursor-pointer"
                                  title="Probar esta ruta en el optimizador Dijkstra"
                                >
                                  Probar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditAristaModal(a, esc.IDEscenario)}
                                  className="p-1.5 text-slate-500 hover:text-[#001d4a] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                                  title="Editar Distancia, Costo/km y Capacidad"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteArista(a.IDArista)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                  title="Eliminar Ruta"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                              <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-bold">
                                {dist} km
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-[#FDF2F7] text-[#910048] font-bold">
                                ${costU.toFixed(2)}/km (= ${totalTramo})
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                                {cap.toLocaleString()} u
                              </span>
                            </div>

                            <div className="w-full bg-slate-200/80 rounded-full h-1.5 overflow-hidden">
                              <div
                                className="bg-[#001d4a] h-1.5 rounded-full"
                                style={{ width: `${Math.max(10, capPct)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Modal Nuevo Escenario */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Crear Nuevo Escenario de Red"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" onClick={handleCreateEscenario}>Crear Escenario</Button>
          </>
        }
      >
        <form onSubmit={handleCreateEscenario} className="space-y-4">
          <Input
            label="Nombre del Escenario"
            required
            maxLength={120}
            placeholder="ej. plan de recolección quito 2026"
            value={nombreEscenario}
            onChange={(e) => setNombreEscenario(e.target.value)}
          />
        </form>
      </Modal>

      {/* Modal Agregar / Editar Arista (Pesos de Dijkstra) */}
      <Modal
        isOpen={isAristaModalOpen}
        onClose={() => setIsAristaModalOpen(false)}
        title={editingArista ? `Editar Ruta #${editingArista.IDArista}` : 'Agregar Nueva Ruta (Arista) al Escenario'}
        subtitle="Ajusta la distancia en kilómetros y el costo por km para modificar el cálculo de Dijkstra"
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsAristaModalOpen(false)}>Cancelar</Button>
            <Button variant="primary" onClick={handleSaveArista}>
              {editingArista ? 'Guardar Cambios' : 'Agregar Ruta'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveArista} className="space-y-4 text-xs">
          {!editingArista && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nodo Origen</label>
                <select
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                  value={aristaForm.IDNodo}
                  onChange={(e) => setAristaForm({ ...aristaForm, IDNodo: e.target.value })}
                >
                  {nodos.map((n) => (
                    <option key={n.IDNodo} value={n.IDNodo}>N{n.IDNodo} · {n.CentroNombre}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nodo Destino</label>
                <select
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                  value={aristaForm.IDNodoDestino}
                  onChange={(e) => setAristaForm({ ...aristaForm, IDNodoDestino: e.target.value })}
                >
                  {nodos.map((n) => (
                    <option key={n.IDNodo} value={n.IDNodo}>N{n.IDNodo} · {n.CentroNombre}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Distancia (km)"
              decimal
              required
              value={aristaForm.DistanciaKM}
              onChange={(e) => setAristaForm({ ...aristaForm, DistanciaKM: e.target.value })}
            />
            <Input
              label="Costo (USD / km)"
              decimal
              required
              value={aristaForm.CostoUnitario}
              onChange={(e) => setAristaForm({ ...aristaForm, CostoUnitario: e.target.value })}
            />
            <Input
              label="Capacidad (unid.)"
              decimal
              required
              value={aristaForm.CapacidadFlujo}
              onChange={(e) => setAristaForm({ ...aristaForm, CapacidadFlujo: e.target.value })}
            />
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-[11px] text-[#001d4a]">
            Costo total calculado para este tramo:{' '}
            <strong className="text-[#910048]">
              ${(parseFloat(String(aristaForm.DistanciaKM || 0).replace(',', '.')) * parseFloat(String(aristaForm.CostoUnitario || 0).replace(',', '.')) || 0).toFixed(2)} USD
            </strong>
          </div>
        </form>
      </Modal>

      {/* Modal Editar Rol de Nodo */}
      <Modal
        isOpen={Boolean(editingNodo)}
        onClose={() => setEditingNodo(null)}
        title={`Editar Nodo #${editingNodo?.IDNodo} — ${editingNodo?.CentroNombre}`}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditingNodo(null)}>Cancelar</Button>
            <Button variant="primary" onClick={handleSaveNodo}>Guardar Rol</Button>
          </>
        }
      >
        <form onSubmit={handleSaveNodo} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Tipo / Rol del Nodo en la Red</label>
            <select
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-800"
              value={nodoTipo}
              onChange={(e) => setNodoTipo(e.target.value)}
            >
              <option value="Origen - Acopio">Origen - Acopio</option>
              <option value="Origen - Regional">Origen - Regional</option>
              <option value="Intermedio - Tratamiento">Intermedio - Tratamiento</option>
              <option value="Destino - Distribución Valle">Destino - Distribución Valle</option>
              <option value="Destino - Hub Principal">Destino - Hub Principal</option>
            </select>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default RedFlujoPage;
