import React, { useState } from 'react';
import Modal from '../moleculas/Modal';
import StatusBadge from '../moleculas/StatusBadge';
import Button from '../atomos/Button';
import Input from '../atomos/Input';
import { Clock, ShieldCheck, Wrench, MapPin, Tag, PlusCircle } from 'lucide-react';

export function DeviceDetailDrawer({
  isOpen,
  onClose,
  device,
  onAddEstado,
  loading = false
}) {
  const [nuevoEstado, setNuevoEstado] = useState('');
  const [submittingEstado, setSubmittingEstado] = useState(false);

  if (!device) return null;

  const handleAddEstadoSubmit = async (e) => {
    e.preventDefault();
    if (!nuevoEstado.trim()) return;
    try {
      setSubmittingEstado(true);
      await onAddEstado(device.IDDispositivo, nuevoEstado.trim());
      setNuevoEstado('');
    } finally {
      setSubmittingEstado(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Trazabilidad RAEE: ${device.NumeroSerie}`}
      subtitle={`Registrado el ${new Date(device.FechaRegistro).toLocaleString()}`}
      maxWidth="max-w-3xl"
      footer={
        <Button variant="outline" onClick={onClose}>
          Cerrar Detalle
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Identificador Único Universal (UUID) */}
        {device.UUID && (
          <div className="p-3 rounded-xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded bg-[#EAAA00] text-slate-950 font-extrabold text-[10px] shrink-0">UUID v4</span>
              <span className="font-mono text-[#EAAA00] font-bold select-all break-all">{device.UUID}</span>
            </div>
            <span className="text-[10px] text-slate-400 hidden sm:inline shrink-0">Identificador Criptográfico de Trazabilidad</span>
          </div>
        )}

        {/* Resumen de Atributos del EER */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <div>
            <span className="text-slate-400 font-medium">Clasificación:</span>
            <p className="font-semibold text-slate-800 text-sm">{device.Clasificacion}</p>
          </div>
          <div>
            <span className="text-slate-400 font-medium">Categoría:</span>
            <p className="font-semibold text-slate-800 text-sm">{device.NombreCategoria}</p>
          </div>
          <div>
            <span className="text-slate-400 font-medium">Marca:</span>
            <p className="font-semibold text-slate-800 text-sm">{device.NombreMarca}</p>
          </div>
          <div>
            <span className="text-slate-400 font-medium">Condición:</span>
            <div className="mt-1"><StatusBadge status={device.NombreCondicion} /></div>
          </div>
          <div>
            <span className="text-slate-400 font-medium">Lote Asignado:</span>
            <p className="font-semibold text-slate-800 text-sm font-mono">{device.CodigoLote}</p>
          </div>
          <div>
            <span className="text-slate-400 font-medium">Centro Actual:</span>
            <p className="font-semibold text-slate-800 text-sm">{device.NombreCentro}</p>
          </div>
        </div>

        {/* Ubicación Física en Inventario */}
        {device.inventario && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2.5 text-emerald-900">
              <MapPin className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold">Ubicación en Estantería / Inventario:</p>
                <p className="text-emerald-700">{device.inventario.Estante_Pasillo} — {device.inventario.Centro}</p>
              </div>
            </div>
            <span className="text-[11px] text-emerald-600 font-mono">
              Ingreso: {new Date(device.inventario.FechaIngreso).toLocaleDateString()}
            </span>
          </div>
        )}

        {/* Línea de Tiempo de Estados Históricos (Tabla Estado del EER) */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-600" />
              Línea de Tiempo de Trazabilidad (Historial de Estados)
            </h4>
            <span className="text-xs text-slate-400">
              {device.historial?.length || 0} eventos registrados
            </span>
          </div>

          <div className="space-y-3 relative pl-6 border-l-2 border-emerald-200 my-2">
            {(device.historial || []).map((h, idx) => (
              <div key={h.IDHistorial || idx} className="relative">
                <span className="absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full bg-emerald-600 ring-4 ring-white" />
                <div className="p-3 bg-white rounded-lg border border-slate-200 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 text-sm">{h.Estado}</span>
                    <span className="text-slate-400 font-mono text-[11px]">
                      {new Date(h.FechaCreacion).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Formulario rápido para avanzar estado */}
          <form onSubmit={handleAddEstadoSubmit} className="mt-4 flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="flex-1 min-w-0">
              <Input
                placeholder="Registrar nuevo evento en la trazabilidad (ej. En Transporte a Planta BEF)..."
                value={nuevoEstado}
                onChange={(e) => setNuevoEstado(e.target.value)}
                className="text-xs"
              />
            </div>
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              icon={PlusCircle}
              loading={submittingEstado}
              className="w-full sm:w-auto justify-center shrink-0"
            >
              Añadir Evento
            </Button>
          </form>
        </div>

        {/* Evaluaciones Técnicas Asociadas */}
        {device.evaluaciones && device.evaluaciones.length > 0 && (
          <div>
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-2">
              <Wrench className="w-4 h-4 text-indigo-600" />
              Evaluaciones Técnicas Realizadas
            </h4>
            <div className="space-y-2">
              {device.evaluaciones.map(ev => (
                <div key={ev.IDEvaluacion} className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-slate-800">Evaluación #{ev.IDEvaluacion} por {ev.Evaluador}</span>
                    <span className="text-emerald-700 font-bold">Costo Est: ${Number(ev.CostoEstimado).toFixed(2)}</span>
                  </div>
                  <p className="text-slate-600">{ev.Diagnostico}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default DeviceDetailDrawer;

