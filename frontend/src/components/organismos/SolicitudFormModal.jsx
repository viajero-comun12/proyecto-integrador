import React, { useState } from 'react';
import Modal from '../moleculas/Modal';
import Input from '../atomos/Input';
import Select from '../atomos/Select';
import Button from '../atomos/Button';
import Alert from '../atomos/Alert';

export function SolicitudFormModal({
  isOpen,
  onClose,
  onSubmit,
  centros = [],
  loading = false
}) {
  const [formData, setFormData] = useState({
    IDCentro: centros[0]?.IDCentro || '',
    Estado: 'Pendiente',
    CrearRecoleccion: true,
    FechaProgramada: new Date().toISOString().split('T')[0],
    DireccionRecoleccion: '',
    NombreTransportista: '',
    Observaciones: ''
  });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);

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
      await onSubmit(formData);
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
      subtitle="Genera una solicitud y programa el movimiento logístico de traslado a centro de acopio"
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
              className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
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
                label="Dirección de Recolección (Cliente / Empresa)"
                required
                placeholder="Ej. Av. Javier Prado Este 2400, San Borja"
                value={formData.DireccionRecoleccion}
                onChange={(e) => setFormData({ ...formData, DireccionRecoleccion: e.target.value })}
                error={errors.DireccionRecoleccion}
              />

              <Input
                label="Transportista / Empresa de Custodia Logística"
                required
                placeholder="Ej. EcoLogística Express (Placa ABC-123)"
                value={formData.NombreTransportista}
                onChange={(e) => setFormData({ ...formData, NombreTransportista: e.target.value })}
                error={errors.NombreTransportista}
              />

              <Input
                label="Observaciones Técnicas o de Seguridad"
                placeholder="Ej. Requiere montacargas, 3 pallets de computadoras..."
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

