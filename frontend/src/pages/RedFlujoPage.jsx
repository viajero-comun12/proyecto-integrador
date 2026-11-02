import React, { useState, useEffect } from 'react';
import { redService } from '../services/centroService';
import Card from '../components/atomos/Card';
import Button from '../components/atomos/Button';
import Input from '../components/atomos/Input';
import Modal from '../components/moleculas/Modal';
import { Network, Play, Plus, ArrowRight, CheckCircle2, TrendingUp, DollarSign, Layers } from 'lucide-react';

export function RedFlujoPage() {
  const [escenarios, setEscenarios] = useState([]);
  const [nodos, setNodos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [simulatingId, setSimulatingId] = useState(null);

  // Modal nuevo escenario
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [nombreEscenario, setNombreEscenario] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [escRes, nodRes] = await Promise.all([
        redService.getEscenarios(),
        redService.getNodos()
      ]);
      setEscenarios(escRes);
      setNodos(nodRes);
    } catch (err) {
      console.error('Error cargando red de flujo:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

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
      await loadData();
    } catch (err) {
      alert(err.message || 'Error al crear escenario');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Network className="w-7 h-7 text-purple-600" />
            Red Logística y Simulación de Flujo RAEE
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Optimización de rutas de transporte: cálculo de Flujo Máximo y Costo Mínimo Total entre centros y plantas.
          </p>
        </div>

        <Button
          variant="primary"
          icon={Plus}
          onClick={() => setIsModalOpen(true)}
        >
          Nuevo Escenario de Red
        </Button>
      </div>

      {/* Nodos de la Red (EER: Nodo) */}
      <Card
        title="Topología de Nodos de la Red EcoRAEE"
        subtitle="Centros clasificados como Nodos de Origen, Nodos Intermedios y Nodos Destino"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {nodos.map((n) => (
            <div key={n.IDNodo} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-slate-800">Nodo #{n.IDNodo}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold
                  ${n.TipoNodo?.includes('Origen') ? 'bg-emerald-100 text-emerald-800' :
                    n.TipoNodo?.includes('Intermedio') ? 'bg-blue-100 text-blue-800' :
                    'bg-purple-100 text-purple-800'}`}>
                  {n.TipoNodo}
                </span>
              </div>
              <p className="font-semibold text-slate-700 text-sm mt-1">{n.CentroNombre}</p>
              <p className="text-slate-400 mt-0.5 truncate">{n.Direccion}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Escenarios y Resultados de Flujo (EER: EscenarioRed, Arista, ResultadoFlujo) */}
      <div className="space-y-4">
        <h3 className="font-bold text-lg text-slate-900">Escenarios de Simulación y Optimización</h3>

        {escenarios.map((esc) => (
          <Card
            key={esc.IDEscenario}
            title={esc.NombreEscenario}
            subtitle={`Creado por: ${esc.Creador} · Última simulación: ${new Date(esc.FechaSimulacion).toLocaleString()}`}
            action={
              <Button
                variant="secondary"
                size="sm"
                icon={Play}
                loading={simulatingId === esc.IDEscenario}
                onClick={() => handleSimular(esc.IDEscenario)}
              >
                Ejecutar Algoritmo de Flujo
              </Button>
            }
          >
            <div className="space-y-4 text-xs">
              {/* Resultado Flujo (EER: ResultadoFlujo) */}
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

              {/* Aristas y Capacidades (EER: Arista) */}
              <div>
                <h5 className="font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-emerald-600" />
                  Rutas de Transporte y Conexiones (Aristas con Capacidad de Flujo)
                </h5>

                {(!esc.aristas || esc.aristas.length === 0) ? (
                  <p className="text-slate-400 italic">No hay aristas definidas para este escenario.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {esc.aristas.map((a) => (
                      <div
                        key={a.IDArista}
                        className="p-3 bg-white rounded-lg border border-slate-200 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="font-semibold text-slate-800">{a.CentroOrigen}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-semibold text-slate-800">{a.CentroDestino}</span>
                        </div>
                        <span className="font-mono text-emerald-700 font-bold px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 shrink-0">
                          {a.CapacidadFlujo} u
                        </span>
                      </div>
                    ))}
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
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={handleCreateEscenario}>
              Crear Escenario
            </Button>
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
    </div>
  );
}

export default RedFlujoPage;
