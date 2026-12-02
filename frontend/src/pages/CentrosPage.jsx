import React, { useState, useEffect } from 'react';
import { centroService } from '../services/centroService';
import { catalogoService } from '../services/catalogoService';
import Card from '../components/atomos/Card';
import Button from '../components/atomos/Button';
import Input from '../components/atomos/Input';
import Select from '../components/atomos/Select';
import Modal from '../components/moleculas/Modal';
import ConfirmDialog from '../components/moleculas/ConfirmDialog';
import { Warehouse, Plus, MapPin, Gauge, Send, Trash2, Edit2 } from 'lucide-react';

export function CentrosPage() {
  const [centros, setCentros] = useState([]);
  const [catalogos, setCatalogos] = useState({});
  const [loading, setLoading] = useState(true);
  const [serviceError, setServiceError] = useState(null);

  // Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formData, setFormData] = useState({
    Nombre: '',
    Direccion: '',
    IDTipoCentro: '',
    IDUbicacion: '',
    IDCapacidad: '',
    IDDestino: ''
  });
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [centroToDelete, setCentroToDelete] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      setServiceError(null);
      const [cRes, catRes] = await Promise.all([
        centroService.getAll(),
        catalogoService.getAll()
      ]);
      setCentros(cRes);
      setCatalogos(catRes);
    } catch (err) {
      console.error('Error cargando centros:', err);
      setServiceError(err.message || 'El microservicio de Centros (Node.js 20) no está disponible temporalmente.');
      setCentros([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      await centroService.create(formData);
      setIsFormOpen(false);
      setFormData({
        Nombre: '',
        Direccion: '',
        IDTipoCentro: '',
        IDUbicacion: '',
        IDCapacidad: '',
        IDDestino: ''
      });
      await loadData();
    } catch (err) {
      alert(err.message || 'Error al guardar centro');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!centroToDelete) return;
    try {
      setActionLoading(true);
      setActionFeedback(null);
      await centroService.delete(centroToDelete.IDCentro);
      setIsConfirmOpen(false);
      setCentroToDelete(null);
      setActionFeedback({ type: 'success', message: `Centro "${centroToDelete.Nombre}" eliminado correctamente.` });
      await loadData();
    } catch (err) {
      setIsConfirmOpen(false);
      setCentroToDelete(null);
      setActionFeedback({ type: 'warning', message: err.message || 'No se pudo eliminar el centro.' });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Warehouse className="w-6 h-6 sm:w-7 sm:h-7 text-[#910048] shrink-0" />
            Centros de Acopio y Plantas de Tratamiento
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Red de infraestructuras para almacenamiento temporal, desensamble y transferencia a destinos finales.
          </p>
        </div>

        <Button
          variant="primary"
          icon={Plus}
          className="w-full sm:w-auto justify-center"
          onClick={() => {
            setFormData({
              Nombre: '',
              Direccion: '',
              IDTipoCentro: catalogos.tiposCentro?.[0]?.IDTipoCentro || '',
              IDUbicacion: catalogos.ubicaciones?.[0]?.IDUbicacion || '',
              IDCapacidad: catalogos.capacidades?.[0]?.IDCapacidad || '',
              IDDestino: catalogos.destinos?.[0]?.IDDestino || ''
            });
            setIsFormOpen(true);
          }}
        >
          Nuevo Centro
        </Button>
      </div>

      {/* Aislamiento de fallos si el microservicio Node.js está caído */}
      {serviceError && (
        <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-300 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-extrabold text-sm">Aislamiento de Fallos Activo — Microservicio Node.js (Centros) Detenido</p>
            <p className="mt-1 opacity-90">{serviceError}</p>
          </div>
          <Button variant="primary" size="sm" onClick={loadData}>
            Reintentar conexión
          </Button>
        </div>
      )}

      {/* Feedback de acciones (ej. protección de integridad referencial) */}
      {actionFeedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-start justify-between gap-3 ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <span className="font-semibold leading-relaxed">{actionFeedback.message}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="text-slate-500 hover:text-slate-800 font-bold cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* Grid of Centros */}
      {loading ? (
        <div className="py-16 text-center text-slate-400">Cargando centros...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {centros.map((centro) => {
            const almacenados = Number(centro.TotalDispositivosAlmacenados || 0);
            const capacidad = Number(centro.Capacidad || 0);
            const rawPct = capacidad > 0 ? Math.min(100, (almacenados / capacidad) * 100) : 0;
            const ocupacionLabel =
              rawPct === 0
                ? '0%'
                : rawPct < 0.1
                ? `${rawPct.toFixed(2)}%`
                : rawPct < 10
                ? `${rawPct.toFixed(1)}%`
                : `${Math.round(rawPct)}%`;
            const barWidth = almacenados > 0 ? Math.max(rawPct, 3) : 0;

            return (
              <Card
                key={centro.IDCentro}
                title={centro.Nombre}
                subtitle={centro.TipoCentro}
                action={
                  <button
                    onClick={() => {
                      setCentroToDelete(centro);
                      setIsConfirmOpen(true);
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                    title="Eliminar Centro"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                }
              >
                <div className="space-y-4 text-xs">
                  <div className="flex items-start gap-2 text-slate-600">
                    <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-800">{centro.Direccion}</p>
                      <p className="text-slate-400">{centro.UbicacionNombre}</p>
                    </div>
                  </div>

                  {/* Capacidad y Ocupación */}
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between font-semibold">
                      <span className="flex items-center gap-1.5 text-slate-700">
                        <Gauge className="w-4 h-4 text-emerald-600" />
                        Capacidad de Almacenamiento:
                      </span>
                      <span className="text-slate-900 font-mono">
                        {capacidad.toLocaleString()} {centro.UnidadMedida}
                      </span>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                        <span>
                          Ocupación Actual: <strong className="text-slate-900">{almacenados.toLocaleString()}</strong> / {capacidad.toLocaleString()} RAEE
                        </span>
                        <span className="font-bold font-mono text-[#910048]">{ocupacionLabel}</span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                        <div
                          className={`h-2.5 rounded-full transition-all duration-500 ${
                            rawPct > 85 ? 'bg-rose-500' : rawPct > 60 ? 'bg-amber-500' : 'bg-[#910048]'
                          }`}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Destino Final */}
                  {centro.DestinoNombre && (
                    <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Send className="w-4 h-4 text-blue-600" />
                        <div>
                          <p className="font-bold text-[11px] uppercase tracking-wider text-blue-700">Transfiere a Destino:</p>
                          <p className="font-semibold">{centro.DestinoNombre}</p>
                        </div>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold">
                        {centro.TipoDestino}
                      </span>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Form Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title="Registrar Nuevo Centro de Acopio"
        subtitle="Configuración de centro, capacidad y ubicación según el modelo EER"
        maxWidth="max-w-xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsFormOpen(false)} disabled={actionLoading}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={handleCreateSubmit} loading={actionLoading}>
              Crear Centro
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <Input
            label="Nombre del Centro / Planta"
            required
            placeholder="Ej. Centro de Acopio y Clasificación Sur"
            value={formData.Nombre}
            onChange={(e) => setFormData({ ...formData, Nombre: e.target.value })}
          />

          <Input
            label="Dirección Física"
            required
            placeholder="Ej. Av. Industrial 1234, Parque Industrial"
            value={formData.Direccion}
            onChange={(e) => setFormData({ ...formData, Direccion: e.target.value })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Tipo de Centro"
              required
              value={formData.IDTipoCentro}
              onChange={(e) => setFormData({ ...formData, IDTipoCentro: e.target.value })}
              options={(catalogos.tiposCentro || []).map(t => ({ value: t.IDTipoCentro, label: t.Nombre }))}
            />

            <Select
              label="Ubicación Geográfica"
              required
              value={formData.IDUbicacion}
              onChange={(e) => setFormData({ ...formData, IDUbicacion: e.target.value })}
              options={(catalogos.ubicaciones || []).map(u => ({ value: u.IDUbicacion, label: `${u.Nombre}` }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Capacidad Diseñada"
              required
              value={formData.IDCapacidad}
              onChange={(e) => setFormData({ ...formData, IDCapacidad: e.target.value })}
              options={(catalogos.capacidades || []).map(c => ({ value: c.IDCapacidad, label: `${c.Capacidad} ${c.UnidadMedida}` }))}
            />

            <Select
              label="Destino Final Asignado"
              placeholder="-- Sin destino final directo --"
              value={formData.IDDestino}
              onChange={(e) => setFormData({ ...formData, IDDestino: e.target.value })}
              options={(catalogos.destinos || []).map(d => ({ value: d.IDDestino, label: `${d.Nombre} (${d.TipoDestino})` }))}
            />
          </div>
        </form>
      </Modal>

      {/* Confirm Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="¿Eliminar Centro?"
        message={`¿Está seguro de eliminar el centro ${centroToDelete?.Nombre}? Solo se puede eliminar si no contiene dispositivos asociados.`}
        loading={actionLoading}
      />
    </div>
  );
}

export default CentrosPage;
