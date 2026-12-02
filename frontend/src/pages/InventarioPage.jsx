import React, { useState, useEffect } from 'react';
import { inventarioService } from '../services/centroService';
import { catalogoService } from '../services/catalogoService';
import Card from '../components/atomos/Card';
import Button from '../components/atomos/Button';
import Input from '../components/atomos/Input';
import Select from '../components/atomos/Select';
import StatusBadge from '../components/moleculas/StatusBadge';
import Modal from '../components/moleculas/Modal';
import { 
  PackageSearch, 
  AlertTriangle, 
  BarChart, 
  Plus, 
  CheckCircle2, 
  XCircle, 
  MapPin, 
  Trash2,
  Activity
} from 'lucide-react';

export function InventarioPage() {
  const [inventario, setInventario] = useState([]);
  const [alertas, setAlertas] = useState([]);
  const [indicadores, setIndicadores] = useState([]);
  const [catalogos, setCatalogos] = useState({});
  const [loading, setLoading] = useState(true);

  // Modales
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [newAlert, setNewAlert] = useState({ Nombre: '', Tipo: 'Capacidad Máxima', IDInventario: '' });
  const [snsBanner, setSnsBanner] = useState(null);
  const [isSlotModalOpen, setIsSlotModalOpen] = useState(false);
  const [newSlot, setNewSlot] = useState({ IDCentro: '', Estante_Pasillo: '' });

  const loadData = async () => {
    try {
      setLoading(true);
      const [invRes, altRes, indRes, catRes] = await Promise.all([
        inventarioService.getAll(),
        inventarioService.getAlertas(),
        inventarioService.getIndicadores(),
        catalogoService.getAll()
      ]);
      setInventario(invRes);
      setAlertas(altRes);
      setIndicadores(indRes);
      setCatalogos(catRes);
    } catch (err) {
      console.error('Error cargando inventario:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleAlerta = async (id) => {
    try {
      const res = await inventarioService.toggleAlerta(id);
      if (res?.sns?.published) {
        setSnsBanner({
          type: 'success',
          message: `${res.message} y notificación enviada por Amazon SNS (MessageId: ${res.sns.message_id}). Revisa tu correo.`
        });
      } else if (res?.sns) {
        setSnsBanner({
          type: 'warning',
          message: `${res.message} en BD, pero SNS reportó: ${res.sns.error || 'No enviado'}`
        });
      }
      await loadData();
    } catch (err) {
      alert(err.message || 'Error al cambiar estado de alerta');
    }
  };

  const handleCreateAlerta = async (e) => {
    e.preventDefault();
    if (!newAlert.Nombre.trim()) return;
    try {
      const payload = {
        ...newAlert,
        IDInventario: newAlert.IDInventario ? Number(newAlert.IDInventario) : null
      };
      const res = await inventarioService.createAlerta(payload);
      setIsAlertModalOpen(false);
      setNewAlert({ Nombre: '', Tipo: 'Capacidad Máxima', IDInventario: '' });

      if (res?.sns?.published) {
        setSnsBanner({
          type: 'success',
          message: `Alerta guardada en BD y enviada por Amazon SNS (MessageId: ${res.sns.message_id}). Revisa tu correo electrónico.`
        });
      } else if (res?.sns) {
        setSnsBanner({
          type: 'warning',
          message: `Alerta guardada en BD, pero Amazon SNS no pudo enviarla: ${res.sns.error || 'Topic ARN o permisos IAM pendientes'}`
        });
      }
      await loadData();
    } catch (err) {
      alert(err.message || 'Error al registrar alerta');
    }
  };

  const handleCreateSlot = async (e) => {
    e.preventDefault();
    if (!newSlot.IDCentro || !newSlot.Estante_Pasillo.trim()) return;
    try {
      await inventarioService.create(newSlot);
      setIsSlotModalOpen(false);
      setNewSlot({ IDCentro: '', Estante_Pasillo: '' });
      await loadData();
    } catch (err) {
      alert(err.message || 'Error al asignar posición');
    }
  };

  const handleDeleteSlot = async (id) => {
    try {
      await inventarioService.delete(id);
      await loadData();
    } catch (err) {
      alert(err.message || 'Error al eliminar');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <PackageSearch className="w-6 h-6 sm:w-7 sm:h-7 text-[#910048] shrink-0" />
            Inventario Físico, Alertas e Indicadores
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Ubicaciones en estantes/pasillos, semáforo de alertas ambientales e indicadores de economía circular.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            icon={AlertTriangle}
            className="flex-1 sm:flex-none justify-center"
            onClick={() => setIsAlertModalOpen(true)}
          >
            Nueva Alerta
          </Button>
          <Button
            variant="primary"
            icon={Plus}
            className="flex-1 sm:flex-none justify-center"
            onClick={() => {
              setNewSlot({ IDCentro: catalogos.centros?.[0]?.IDCentro || '', Estante_Pasillo: '' });
              setIsSlotModalOpen(true);
            }}
          >
            Nueva Posición
          </Button>
        </div>
      </div>

      {snsBanner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-start justify-between gap-3 ${
            snsBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            {snsBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <span className="font-medium break-words">{snsBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setSnsBanner(null)}
            className="text-slate-500 hover:text-slate-800 shrink-0 cursor-pointer"
          >
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Indicadores de Economía Circular */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {indicadores.map((ind) => (
          <Card key={ind.IDIndicador} className="border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">{ind.Tipo}</p>
                <h4 className="font-bold text-slate-800 text-sm mt-0.5">{ind.Nombre}</h4>
                <div className="text-2xl font-black text-emerald-600 mt-2 font-mono">
                  {ind.Valor} <span className="text-xs font-normal text-slate-500">unid.</span>
                </div>
              </div>
              <div className="p-3 bg-emerald-100 text-emerald-700 rounded-xl">
                <Activity className="w-5 h-5" />
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Alertas del Sistema (EER: Alerta) */}
      <Card
        title="Centro de Alertas & Umbrales de Seguridad"
        subtitle="Monitoreo de materiales peligrosos y límites de capacidad en almacén"
      >
        {alertas.length === 0 ? (
          <p className="text-slate-400 italic text-xs py-4 text-center">No hay alertas activas en este momento.</p>
        ) : (
          <div className="space-y-2.5">
            {alertas.map((a) => (
              <div
                key={a.IDAlerta}
                className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 transition-all
                  ${a.Activa 
                    ? 'bg-rose-50/80 border-rose-200 text-rose-900' 
                    : 'bg-slate-50 border-slate-200 text-slate-500 opacity-60'}`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`p-2 rounded-lg shrink-0 ${a.Activa ? 'bg-rose-100 text-rose-600' : 'bg-slate-200 text-slate-500'}`}>
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm break-words">{a.Nombre}</span>
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-white/80 border shrink-0">
                        {a.Tipo}
                      </span>
                    </div>
                    <p className="text-xs mt-0.5 opacity-80">
                      Ubicación: {a.CentroNombre || 'Almacén General'} {a.Estante_Pasillo ? `· ${a.Estante_Pasillo}` : ''} · {new Date(a.FechaCreacion).toLocaleString()}
                    </p>
                  </div>
                </div>

                <Button
                  size="sm"
                  variant={a.Activa ? 'outline' : 'ghost'}
                  onClick={() => handleToggleAlerta(a.IDAlerta)}
                  className="w-full sm:w-auto justify-center shrink-0 text-xs"
                >
                  {a.Activa ? 'Resolver Alerta' : 'Reactivar'}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Tabla de Posiciones Físicas (EER: Inventario) */}
      <Card
        title="Ubicaciones en Almacén (Estante / Pasillo)"
        subtitle="Posicionamiento físico de los lotes y dispositivos RAEE"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {inventario.map((item) => (
            <div
              key={item.IDInventario}
              className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-emerald-300 transition-all text-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-emerald-800 font-mono text-sm">
                    {item.Estante_Pasillo}
                  </span>
                  <button
                    onClick={() => handleDeleteSlot(item.IDInventario)}
                    className="text-slate-300 hover:text-rose-500 transition-colors"
                    title="Liberar espacio"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="font-semibold text-slate-700">{item.NombreCentro}</p>
                {item.NumeroSerie ? (
                  <div className="mt-2 pt-2 border-t border-slate-100">
                    <p className="text-[11px] text-slate-400">Equipo alojado:</p>
                    <p className="font-bold text-slate-800 font-mono">{item.NumeroSerie}</p>
                    <p className="text-slate-500 text-[11px]">{item.NombreMarca} · {item.Clasificacion}</p>
                  </div>
                ) : (
                  <span className="inline-block mt-2 text-[11px] text-slate-400 italic">Espacio disponible</span>
                )}
              </div>
              <span className="text-[10px] text-slate-400 mt-2 block font-mono">
                Ingreso: {new Date(item.FechaIngreso).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* Modal Nueva Alerta */}
      <Modal
        isOpen={isAlertModalOpen}
        onClose={() => setIsAlertModalOpen(false)}
        title="Generar Alerta de Almacenamiento RAEE"
        subtitle="Registra incidentes de capacidad, baterías defectuosas o seguridad de datos"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsAlertModalOpen(false)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={handleCreateAlerta}>
              Registrar Alerta
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateAlerta} className="space-y-4">
          <Input
            label="Nombre o Motivo de la Alerta"
            required
            placeholder="Ej. Batería de litio sobrecalentada / hinchada"
            value={newAlert.Nombre}
            onChange={(e) => setNewAlert({ ...newAlert, Nombre: e.target.value })}
          />

          <Select
            label="Tipo de Alerta"
            required
            value={newAlert.Tipo}
            onChange={(e) => setNewAlert({ ...newAlert, Tipo: e.target.value })}
            options={[
              { value: 'Material Peligroso', label: 'Material Peligroso (Baterías / Químicos)' },
              { value: 'Capacidad Máxima', label: 'Capacidad Máxima de Almacén' },
              { value: 'Seguridad de Datos', label: 'Seguridad de Datos (Discos sin formateo)' },
              { value: 'Tiempo Excedido', label: 'Tiempo Excedido de Permanencia' }
            ]}
          />

          <Select
            label="Asignar a Posición de Inventario (Opcional)"
            placeholder="-- General del Centro --"
            value={newAlert.IDInventario}
            onChange={(e) => setNewAlert({ ...newAlert, IDInventario: e.target.value })}
            options={inventario.map(i => ({ value: i.IDInventario, label: `${i.NombreCentro} - ${i.Estante_Pasillo}` }))}
          />
        </form>
      </Modal>

      {/* Modal Nueva Posición */}
      <Modal
        isOpen={isSlotModalOpen}
        onClose={() => setIsSlotModalOpen(false)}
        title="Asignar Nueva Posición de Inventario"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsSlotModalOpen(false)}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={handleCreateSlot}>
              Guardar Posición
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateSlot} className="space-y-4">
          <Select
            label="Centro"
            required
            value={newSlot.IDCentro}
            onChange={(e) => setNewSlot({ ...newSlot, IDCentro: e.target.value })}
            options={(catalogos.centros || []).map(c => ({ value: c.IDCentro, label: c.Nombre }))}
          />

          <Input
            label="Identificador de Estante / Pasillo"
            required
            placeholder="Ej. Estante C3 - Bahía 08"
            value={newSlot.Estante_Pasillo}
            onChange={(e) => setNewSlot({ ...newSlot, Estante_Pasillo: e.target.value })}
          />
        </form>
      </Modal>
    </div>
  );
}

export default InventarioPage;
