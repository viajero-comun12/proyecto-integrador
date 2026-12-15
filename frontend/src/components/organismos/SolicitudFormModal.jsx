import React, { useEffect, useMemo, useState } from 'react';
import Modal from '../moleculas/Modal';
import Input from '../atomos/Input';
import Select from '../atomos/Select';
import Button from '../atomos/Button';
import Alert from '../atomos/Alert';
import { Cpu, Scale, Tag, Layers } from 'lucide-react';
import { resolveMediaUrl } from '../../services/dispositivoService';

export function SolicitudFormModal({
  isOpen,
  onClose,
  onSubmit,
  centros = [],
  dispositivos = [],
  loading = false
}) {
  const [formData, setFormData] = useState({
    IDCentro: centros[0]?.IDCentro || '',
    IDDispositivo: '',
    Estado: 'Pendiente',
    CrearRecoleccion: true,
    FechaProgramada: new Date().toISOString().split('T')[0],
    DireccionRecoleccion: '',
    NombreTransportista: '',
    Observaciones: ''
  });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);

  useEffect(() => {
    if (isOpen && !formData.IDCentro && centros.length > 0) {
      setFormData((prev) => ({ ...prev, IDCentro: centros[0].IDCentro }));
    }
  }, [isOpen, centros]);

  const selectedDevice = useMemo(() => {
    if (!formData.IDDispositivo) return null;
    return dispositivos.find((d) => String(d.IDDispositivo) === String(formData.IDDispositivo)) || null;
  }, [formData.IDDispositivo, dispositivos]);

  const validate = () => {
    const errs = {};
    if (!formData.IDCentro) errs.IDCentro = 'Seleccione el centro que atenderá la solicitud.';
    if (formData.CrearRecoleccion) {
      if (!formData.DireccionRecoleccion.trim()) errs.DireccionRecoleccion = 'Indique la dirección de recolección.';
      if (!formData.NombreTransportista.trim()) errs.NombreTransportista = 'Indique la empresa o transportista asignado.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    try {
      setServerError(null);
      await onSubmit({
        ...formData,
        IDCentro: Number(formData.IDCentro),
        IDDispositivo: formData.IDDispositivo ? Number(formData.IDDispositivo) : null
      });
      onClose();
    } catch (err) {
      setServerError(err.message || 'Error al registrar solicitud');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Nueva Solicitud de Recolección RAEE"
      subtitle="Vincula el equipo RAEE a retirar y programa el movimiento logístico hacia un centro de acopio"
      maxWidth="max-w-xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={handleSubmit} loading={loading}>
            Crear Solicitud
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {serverError && <Alert type="error" message={serverError} />}

        <Select
          label="Dispositivo RAEE a Retirar (Recomendado para Trazabilidad)"
          value={formData.IDDispositivo}
          onChange={(e) => setFormData({ ...formData, IDDispositivo: e.target.value })}
          options={[
            { value: '', label: '— Sin equipo específico (retiro general) —' },
            ...dispositivos.map((d) => ({
              value: d.IDDispositivo,
              label: `${d.Clasificacion} · S/N: ${d.NumeroSerie}${d.NombreMarca ? ` (${d.NombreMarca})` : ''}`
            }))
          ]}
        />

        {/* Mini-display del dispositivo seleccionado */}
        {selectedDevice && (
          <div className="rounded-xl bg-[#EFF4FB] border border-[#001d4a]/20 p-3 flex items-center gap-3">
            <div className="w-16 h-16 rounded-lg bg-[#001d4a] overflow-hidden shrink-0 flex items-center justify-center border border-slate-200">
              {selectedDevice.ImagenURL ? (
                <img
                  src={resolveMediaUrl(selectedDevice.ImagenURL)}
                  alt={selectedDevice.Clasificacion}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Cpu className="w-7 h-7 text-[#EAAA00]" />
              )}
            </div>
            <div className="min-w-0 flex-1 text-xs space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <p className="font-extrabold text-[#001d4a] truncate">{selectedDevice.Clasificacion}</p>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white text-[#910048] font-bold border border-slate-200">
                  S/N: {selectedDevice.NumeroSerie}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-600">
                {selectedDevice.NombreMarca && (
                  <span className="inline-flex items-center gap-1">
                    <Tag className="w-3 h-3 text-[#910048]" />
                    {selectedDevice.NombreMarca}
                  </span>
                )}
                {selectedDevice.NombreCategoria && (
                  <span className="inline-flex items-center gap-1">
                    <Layers className="w-3 h-3 text-[#001d4a]" />
                    {selectedDevice.NombreCategoria}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 font-mono font-bold text-[#001d4a]">
                  <Scale className="w-3 h-3 text-emerald-600" />
                  {Number(selectedDevice.PesoKg || 0).toFixed(2)} kg
                </span>
              </div>
              {selectedDevice.UUID && (
                <p className="font-mono text-[10px] text-slate-500 truncate">UUID: {selectedDevice.UUID}</p>
              )}
            </div>
          </div>
        )}

        <Select
          label="Centro de Acopio Destino"
          required
          value={formData.IDCentro}
          onChange={(e) => setFormData({ ...formData, IDCentro: e.target.value })}
          options={centros.map(c => ({ value: c.IDCentro, label: `${c.Nombre} - ${c.Direccion}` }))}
          error={errors.IDCentro}
        />

        <div className="pt-2 border-t border-slate-100">
          <label className="flex items-center gap-2 cursor-pointer mb-3">
            <input
              type="checkbox"
              checked={formData.CrearRecoleccion}
              onChange={(e) => setFormData({ ...formData, CrearRecoleccion: e.target.checked })}
              className="rounded text-[#910048] focus:ring-[#910048] w-4 h-4"
            />
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Programar Movimiento Logístico de Recolección Inmediata
            </span>
          </label>

          {formData.CrearRecoleccion && (
            <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <Input
                label="Fecha Programada de Recolección"
                type="date"
                required
                value={formData.FechaProgramada}
                onChange={(e) => setFormData({ ...formData, FechaProgramada: e.target.value })}
              />

              <Input
                label="Dirección de Recolección (Origen en Quito)"
                required
                placeholder="Ej. Av. Simón Bolívar y Jorge Fernández, Campus UIDE"
                value={formData.DireccionRecoleccion}
                onChange={(e) => setFormData({ ...formData, DireccionRecoleccion: e.target.value })}
                error={errors.DireccionRecoleccion}
              />

              <Input
                label="Transportista / Empresa de Custodia Logística"
                required
                placeholder="Ej. EcoLogística Quito (Placa PBD-4821)"
                value={formData.NombreTransportista}
                onChange={(e) => setFormData({ ...formData, NombreTransportista: e.target.value })}
                error={errors.NombreTransportista}
              />

              <Input
                label="Observaciones Técnicas o de Seguridad"
                placeholder="Ej. Requiere montacargas, embalaje antiestático..."
                value={formData.Observaciones}
                onChange={(e) => setFormData({ ...formData, Observaciones: e.target.value })}
              />
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}

export default SolicitudFormModal;
