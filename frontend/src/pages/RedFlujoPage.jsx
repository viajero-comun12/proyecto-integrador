import React, { useState, useEffect } from 'react';
import { redService } from '../services/centroService';
import Card from '../components/atomos/Card';
import Button from '../components/atomos/Button';
import Input from '../components/atomos/Input';
import Modal from '../components/moleculas/Modal';
import {
  Network, Play, Plus, ArrowRight, TrendingUp, DollarSign, Layers,
  Shield, Navigation, MapPin, Lock, Gauge, Eye, Edit2, Trash2, SlidersHorizontal, CheckCircle2
} from 'lucide-react';

export function RedFlujoPage() {
  const [escenarios, setEscenarios] = useState([]);
  const [nodos, setNodos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [serviceError, setServiceError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [simulatingId, setSimulatingId] = useState(null);
  const [calibrating, setCalibrating] = useState(false);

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

  const loadData = async () => {
    try {
      setLoading(true);
      setServiceError(null);
      const [escRes, nodRes] = await Promise.all([
        redService.getEscenarios(),
        redService.getNodos()
      ]);
      setEscenarios(escRes);
      setNodos(nodRes);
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

  const handleCalcularDijkstra = async (e) => {
    if (e) e.preventDefault();
    if (!dijkstraOrigen || !dijkstraDestino) {
      alert('Seleccione tanto el nodo de origen como el nodo de destino');
      return;
    }
    try {
      setDijkstraLoading(true);
      const payload = {
        origen_id: Number(dijkstraOrigen),
        destino_id: Number(dijkstraDestino),
        criterio: dijkstraCriterio,
        modo_seguridad: dijkstraModoSeguridad
      };
      if (dijkstraEscenario) {
        payload.escenario_id = Number(dijkstraEscenario);
      }
      const res = await redService.calcularDijkstra(payload);
      setDijkstraResult(res);
    } catch (err) {
      alert(err.message || 'Error al calcular algoritmo de Dijkstra');
    } finally {
      setDijkstraLoading(false);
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
      DistanciaKM: '16.0',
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
      if (editingArista) {
        await redService.updateArista(editingArista.IDArista, {
          DistanciaKM: Number(aristaForm.DistanciaKM),
          CostoUnitario: Number(aristaForm.CostoUnitario),
          CapacidadFlujo: Number(aristaForm.CapacidadFlujo)
        });
        setFeedback(`Ruta #${editingArista.IDArista} actualizada (${aristaForm.DistanciaKM} km · $${aristaForm.CostoUnitario}/km). Vuelve a calcular Dijkstra para ver el nuevo resultado.`);
      } else {
        await redService.addArista({
          IDEscenario: Number(aristaForm.IDEscenario),
          IDNodo: Number(aristaForm.IDNodo),
          IDNodoDestino: Number(aristaForm.IDNodoDestino),
          DistanciaKM: Number(aristaForm.DistanciaKM),
          CostoUnitario: Number(aristaForm.CostoUnitario),
          CapacidadFlujo: Number(aristaForm.CapacidadFlujo)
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Network className="w-6 h-6 sm:w-7 sm:h-7 text-[#910048] shrink-0" />
            Red Logística y Simulación de Flujo RAEE
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Optimización de rutas con Algoritmo de Dijkstra (Microservicio Go 1.22): edita nodos, distancias y costos por km.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            icon={SlidersHorizontal}
            loading={calibrating}
            className="flex-1 sm:flex-none justify-center"
            onClick={handleCalibrarPesos}
            title="Aplica distancias y tarifas diferenciadas para contrastar Mínima Distancia vs Mínimo Costo"
          >
            Calibrar Pesos Realistas
          </Button>
          <Button
            variant="primary"
            icon={Plus}
            className="flex-1 sm:flex-none justify-center"
            onClick={() => setIsModalOpen(true)}
          >
            Nuevo Escenario de Red
          </Button>
        </div>
      </div>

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

      {/* Nodos de la Red (EER: Nodo) — Ahora editables */}
      <Card
        title="Topología de Nodos de la Red EcoRAEE"
        subtitle="Centros clasificados como Origen, Intermedios o Destino (haz clic en editar para ajustar su rol en la red)"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {nodos.map((n) => (
            <div key={n.IDNodo} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="font-bold text-slate-800">Nodo #{n.IDNodo}</span>
                  <div className="flex items-center gap-1">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold
                      ${n.TipoNodo?.includes('Origen') ? 'bg-emerald-100 text-emerald-800' :
                        n.TipoNodo?.includes('Intermedio') ? 'bg-blue-100 text-blue-800' :
                        'bg-purple-100 text-purple-800'}`}>
                      {n.TipoNodo}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNodo(n);
                        setNodoTipo(n.TipoNodo || '');
                      }}
                      className="p-1 text-slate-400 hover:text-[#910048] rounded transition-colors cursor-pointer"
                      title="Editar rol del nodo"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="font-semibold text-slate-700 text-sm mt-1">{n.CentroNombre}</p>
                <p className="text-slate-400 mt-0.5 truncate">{n.Direccion}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* 🚀 Algoritmo de Dijkstra con Vista Segura (Privacidad de Rutas) */}
      <Card
        title="Optimizador de Rutas con Algoritmo de Dijkstra"
        subtitle="Mínima Distancia = suma de km | Mínimo Costo = suma de (km × tarifa USD/km). Edita las aristas abajo para ver variar la ruta."
        action={
          <button
            type="button"
            onClick={() => setDijkstraModoSeguridad(!dijkstraModoSeguridad)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              dijkstraModoSeguridad
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                : 'bg-amber-100 text-amber-800 border border-amber-300'
            }`}
            title="Alternar filtro de privacidad para visualización de rutas"
          >
            {dijkstraModoSeguridad ? <Shield className="w-3.5 h-3.5 text-emerald-700" /> : <Eye className="w-3.5 h-3.5 text-amber-700" />}
            {dijkstraModoSeguridad ? 'Privacidad Activa (Origen/Destino)' : 'Modo Auditoría (Desglose)'}
          </button>
        }
      >
        <div className="space-y-5">
          {/* Formulario de selección de nodos, escenario y criterio */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                Nodo Origen:
              </label>
              <select
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium"
                value={dijkstraOrigen}
                onChange={(e) => setDijkstraOrigen(e.target.value)}
              >
                {nodos.map((n) => (
                  <option key={n.IDNodo} value={n.IDNodo}>
                    #{n.IDNodo} - {n.CentroNombre}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-purple-600" />
                Nodo Destino:
              </label>
              <select
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium"
                value={dijkstraDestino}
                onChange={(e) => setDijkstraDestino(e.target.value)}
              >
                {nodos.map((n) => (
                  <option key={n.IDNodo} value={n.IDNodo}>
                    #{n.IDNodo} - {n.CentroNombre}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-[#910048]" />
                Escenario de Red:
              </label>
              <select
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium"
                value={dijkstraEscenario}
                onChange={(e) => setDijkstraEscenario(e.target.value)}
              >
                <option value="">Toda la Red (Global)</option>
                {escenarios.map((esc) => (
                  <option key={esc.IDEscenario} value={esc.IDEscenario}>
                    #{esc.IDEscenario} - {esc.NombreEscenario}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Gauge className="w-3.5 h-3.5 text-blue-600" />
                Criterio Dijkstra:
              </label>
              <select
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-medium"
                value={dijkstraCriterio}
                onChange={(e) => setDijkstraCriterio(e.target.value)}
              >
                <option value="distancia">Mínima Distancia (km)</option>
                <option value="costo">Mínimo Costo Logístico (USD)</option>
              </select>
            </div>

            <div className="flex items-end">
              <Button
                variant="primary"
                icon={Navigation}
                className="w-full justify-center"
                loading={dijkstraLoading}
                onClick={handleCalcularDijkstra}
              >
                Calcular Dijkstra
              </Button>
            </div>
          </div>

          {/* Resultado Visual de Ruta Segura */}
          {dijkstraResult && dijkstraResult.success && (
            <div className="space-y-4">
              <div className="p-4 sm:p-5 rounded-2xl bg-white border-2 border-[#910048]/30 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-200/60">
                  <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#910048]">
                    <Shield className="w-4 h-4 text-[#910048] shrink-0" />
                    Vista Segura de Ruta Logística (Confidencialidad de Tránsito UIDE)
                  </span>
                  <span className="text-[11px] font-mono font-bold bg-white px-2.5 py-1 rounded-full text-[#002d72] border border-[#002d72]/20 self-start sm:self-auto">
                    {dijkstraResult.algoritmo || 'Dijkstra'} · {dijkstraResult.criterio === 'costo' ? 'Costo Mínimo' : 'Distancia Mínima'}
                  </span>
                </div>

                {/* Conector Gráfico Origen ➔ Tránsito Protegido ➔ Destino */}
                <div className="grid grid-cols-1 md:grid-cols-7 gap-3 items-center">
                  <div className="md:col-span-3 p-4 rounded-xl bg-white border-2 border-[#910048] shadow-sm">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#910048] animate-pulse"></span>
                      <span className="text-[10px] font-extrabold uppercase text-[#910048] tracking-wider">
                        Origen Seguro
                      </span>
                    </div>
                    <h4 className="font-extrabold text-slate-900 text-sm">
                      {dijkstraResult.vista_segura.origen.centro}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {dijkstraResult.vista_segura.origen.tipo} · {dijkstraResult.vista_segura.origen.zona || 'Zona Autorizada'}
                    </p>
                  </div>

                  <div className="md:col-span-1 flex flex-col items-center justify-center text-center py-2">
                    <div className="w-9 h-9 rounded-full bg-[#fffbeb] border border-[#EAAA00] flex items-center justify-center text-[#EAAA00] shadow-inner mb-1">
                      <Lock className="w-4 h-4 text-[#EAAA00]" />
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#EAAA00] hidden md:block" />
                    <span className="text-[10px] font-bold text-slate-700 leading-tight mt-1">
                      {dijkstraResult.vista_segura.escalas_intermedias_ocultas > 0 ? (
                        <span className="text-[#910048] font-bold">
                          🛡️ {dijkstraResult.vista_segura.escalas_intermedias_ocultas} parada(s) protegida(s)
                        </span>
                      ) : (
                        <span className="text-slate-500">Conexión Directa</span>
                      )}
                    </span>
                  </div>

                  <div className="md:col-span-3 p-4 rounded-xl bg-white border-2 border-[#002d72] shadow-sm">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#002d72]"></span>
                      <span className="text-[10px] font-extrabold uppercase text-[#002d72] tracking-wider">
                        Destino Autorizado
                      </span>
                    </div>
                    <h4 className="font-extrabold text-slate-900 text-sm">
                      {dijkstraResult.vista_segura.destino.centro}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {dijkstraResult.vista_segura.destino.tipo} · {dijkstraResult.vista_segura.destino.zona || 'Planta de Tratamiento'}
                    </p>
                  </div>
                </div>

                {/* Métricas Optimizadas por Dijkstra */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-200/60 text-xs">
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-500 text-[11px] block">Distancia Óptima</span>
                    <span className="text-lg font-black font-mono text-slate-900">
                      {dijkstraResult.distancia_total_km} <span className="text-xs font-normal">km</span>
                    </span>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-500 text-[11px] block">Costo Logístico Total</span>
                    <span className="text-lg font-black font-mono text-[#910048]">
                      ${dijkstraResult.costo_total_usd} <span className="text-xs font-normal">USD</span>
                    </span>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-500 text-[11px] block">Tiempo Estimado</span>
                    <span className="text-lg font-black font-mono text-[#002d72]">
                      {dijkstraResult.tiempo_estimado_minutos} <span className="text-xs font-normal">min</span>
                    </span>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-500 text-[11px] block">Capacidad Cuello Botella</span>
                    <span className="text-lg font-black font-mono text-[#996f00]">
                      {dijkstraResult.cuello_botella_capacidad} <span className="text-xs font-normal">u</span>
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-start gap-2 text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  <Shield className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <p>
                    <strong>Política de Privacidad y Seguridad RAEE:</strong> {dijkstraResult.vista_segura.politica_privacidad}
                  </p>
                </div>

                {dijkstraResult.detalle_tecnico_auditoria && (
                  <div className="mt-3 p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-900">
                    <strong className="block mb-1">🔓 Desglose Interno para Inspectores y Auditores:</strong>
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                      {dijkstraResult.detalle_tecnico_auditoria.nodos.map((nom, idx) => (
                        <React.Fragment key={idx}>
                          <span className="px-2 py-0.5 bg-amber-100 rounded border border-amber-300 font-semibold">{nom}</span>
                          {idx < dijkstraResult.detalle_tecnico_auditoria.nodos.length - 1 && <span>➔</span>}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Escenarios y Aristas Editables */}
      <div className="space-y-4">
        <h3 className="font-bold text-lg text-slate-900">Escenarios de Simulación y Gestión de Rutas (Aristas)</h3>

        {escenarios.map((esc) => (
          <Card
            key={esc.IDEscenario}
            title={`#${esc.IDEscenario} · ${esc.NombreEscenario}`}
            subtitle={`Creado por: ${esc.Creador} · Última simulación: ${esc.FechaSimulacion ? new Date(esc.FechaSimulacion).toLocaleString() : 'Pendiente'}`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon={Plus}
                  onClick={() => openNewAristaModal(esc.IDEscenario)}
                >
                  Agregar Ruta
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Play}
                  loading={simulatingId === esc.IDEscenario}
                  onClick={() => handleSimular(esc.IDEscenario)}
                >
                  Simular Flujo
                </Button>
              </div>
            }
          >
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-purple-50/70 border border-purple-200">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-purple-100 text-purple-700 rounded-xl">
                    <TrendingUp className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700">Flujo Máximo de RAEE</span>
                    <p className="text-2xl font-black text-purple-900 font-mono mt-0.5">
                      {esc.FlujoMax ? Number(esc.FlujoMax).toLocaleString() : '0'} <span className="text-xs font-normal">unidades/mes</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="p-3 bg-teal-100 text-teal-700 rounded-xl">
                    <DollarSign className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">Costo Mínimo Total Logístico</span>
                    <p className="text-2xl font-black text-teal-900 font-mono mt-0.5">
                      ${esc.CostoMinTotal ? Number(esc.CostoMinTotal).toLocaleString(undefined, { minimumFractionDigits: 2 }) : '0.00'} <span className="text-xs font-normal">USD</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Aristas Editables con Distancia, Costo/km y Capacidad */}
              <div>
                <h5 className="font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#910048]" />
                  Rutas de Transporte (Aristas con Distancia, Costo/km y Capacidad)
                </h5>

                {(!esc.aristas || esc.aristas.length === 0) ? (
                  <p className="text-slate-400 italic bg-slate-50 border border-dashed border-slate-200 rounded-lg p-3 text-center">
                    No hay aristas definidas en este escenario. Presiona &ldquo;Agregar Ruta&rdquo; para conectar nodos.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                    {esc.aristas.map((a) => {
                      const dist = Number(a.DistanciaKM ?? 15);
                      const costU = Number(a.CostoUnitario ?? 2.5);
                      const totalTramo = (dist * costU).toFixed(2);
                      return (
                        <div
                          key={a.IDArista}
                          className="p-3 bg-white rounded-xl border border-slate-200 hover:border-[#910048]/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-slate-800">{a.CentroOrigen}</span>
                              <ArrowRight className="w-3.5 h-3.5 text-[#910048] shrink-0" />
                              <span className="font-bold text-slate-800">{a.CentroDestino}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 mt-1.5 font-mono text-[11px]">
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                                {dist} km
                              </span>
                              <span className="px-2 py-0.5 rounded bg-[#fdf2f6] text-[#910048] font-bold">
                                ${costU.toFixed(2)}/km (= ${totalTramo})
                              </span>
                              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                                {a.CapacidadFlujo} u
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditAristaModal(a, esc.IDEscenario)}
                              className="p-1.5 text-slate-500 hover:text-[#002d72] hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                              title="Editar Distancia, Costo/km y Capacidad"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteArista(a.IDArista)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              title="Eliminar Ruta"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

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
            placeholder="Ej. Plan de Recolección Verano 2026"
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
                    <option key={n.IDNodo} value={n.IDNodo}>#{n.IDNodo} - {n.CentroNombre}</option>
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
                    <option key={n.IDNodo} value={n.IDNodo}>#{n.IDNodo} - {n.CentroNombre}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Distancia (km)"
              type="number"
              step="0.1"
              min="0.1"
              required
              value={aristaForm.DistanciaKM}
              onChange={(e) => setAristaForm({ ...aristaForm, DistanciaKM: e.target.value })}
            />
            <Input
              label="Costo (USD / km)"
              type="number"
              step="0.1"
              min="0.1"
              required
              value={aristaForm.CostoUnitario}
              onChange={(e) => setAristaForm({ ...aristaForm, CostoUnitario: e.target.value })}
            />
            <Input
              label="Capacidad (unid.)"
              type="number"
              step="10"
              min="1"
              required
              value={aristaForm.CapacidadFlujo}
              onChange={(e) => setAristaForm({ ...aristaForm, CapacidadFlujo: e.target.value })}
            />
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-700">
            Costo total calculado para este tramo: <strong>${(Number(aristaForm.DistanciaKM || 0) * Number(aristaForm.CostoUnitario || 0)).toFixed(2)} USD</strong>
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
              <option value="Destino - Hub Principal">Destino - Hub Principal</option>
            </select>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default RedFlujoPage;
