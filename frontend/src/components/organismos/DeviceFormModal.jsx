import React, { useState, useEffect } from 'react';
import Modal from '../moleculas/Modal';
import Input from '../atomos/Input';
import Select from '../atomos/Select';
import Button from '../atomos/Button';
import Alert from '../atomos/Alert';

export function DeviceFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  catalogos = {},
  loading = false
}) {
  const [formData, setFormData] = useState({
    NumeroSerie: '',
    Clasificacion: '',
    IDCategoria: '',
    IDMarca: '',
    IDCondicion: '',
    IDLote: '',
    IDCentro: '',
    IDTratamiento: '',
    NuevoEstado: 'Registrado'
  });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);

  useEffect(() => {
    if (initialData) {
      setFormData({
        NumeroSerie: initialData.NumeroSerie || '',
        Clasificacion: initialData.Clasificacion || '',
        IDCategoria: initialData.IDCategoria || '',
        IDMarca: initialData.IDMarca || '',
        IDCondicion: initialData.IDCondicion || '',
        IDLote: initialData.IDLote || '',
        IDCentro: initialData.IDCentro || '',
        IDTratamiento: initialData.IDTratamiento || '',
        NuevoEstado: ''
      });
    } else {
      setFormData({
        NumeroSerie: '',
        Clasificacion: '',
        IDCategoria: catalogos.categorias?.[0]?.IDCategoria || '',
        IDMarca: catalogos.marcas?.[0]?.IDMarca || '',
        IDCondicion: catalogos.condiciones?.[0]?.IDCondicion || '',
        IDLote: catalogos.lotes?.[0]?.IDLote || '',
        IDCentro: catalogos.centros?.[0]?.IDCentro || '',
        IDTratamiento: '',
        NuevoEstado: 'Registrado'
      });
    }
    setErrors({});
    setServerError(null);
  }, [initialData, isOpen, catalogos]);

  const validate = () => {
    const newErrors = {};
    if (!formData.NumeroSerie.trim()) newErrors.NumeroSerie = 'El número de serie es obligatorio.';
    if (!formData.Clasificacion.trim()) newErrors.Clasificacion = 'La clasificación es obligatoria.';
    if (!formData.IDCategoria) newErrors.IDCategoria = 'Seleccione una categoría.';
    if (!formData.IDMarca) newErrors.IDMarca = 'Seleccione una marca.';
    if (!formData.IDCondicion) newErrors.IDCondicion = 'Seleccione una condición inicial.';
    if (!formData.IDLote) newErrors.IDLote = 'Asigne un lote de trazabilidad.';
    if (!formData.IDCentro) newErrors.IDCentro = 'Seleccione el centro de acopio o planta.';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      setServerError(null);
      await onSubmit(formData);
      onClose();
    } catch (err) {
      setServerError(err.message || 'Error al guardar el dispositivo.');
    }
  };

  const isEditing = Boolean(initialData);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Actualizar Dispositivo RAEE' : 'Registrar Nuevo Dispositivo RAEE'}
      subtitle={isEditing ? `Modificando equipo: ${initialData.NumeroSerie}` : 'Ingrese los datos técnicos para trazabilidad en el modelo EER'}
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={handleSubmit} loading={loading}>
            {isEditing ? 'Guardar Cambios' : 'Registrar Dispositivo'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {serverError && <Alert type="error" message={serverError} />}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Número de Serie / Código Único"
            required
            placeholder="Ej. RAEE-DELL-LAT-7490"
            value={formData.NumeroSerie}
            onChange={(e) => setFormData({ ...formData, NumeroSerie: e.target.value })}
            error={errors.NumeroSerie}
          />

          <Input
            label="Clasificación del Aparato"
            required
            placeholder="Ej. Línea Gris / Informática"
            value={formData.Clasificacion}
            onChange={(e) => setFormData({ ...formData, Clasificacion: e.target.value })}
            error={errors.Clasificacion}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Select
            label="Categoría RAEE"
            required
            value={formData.IDCategoria}
            onChange={(e) => setFormData({ ...formData, IDCategoria: e.target.value })}
            options={(catalogos.categorias || []).map(c => ({ value: c.IDCategoria, label: c.NombreCategoria }))}
            error={errors.IDCategoria}
          />

          <Select
            label="Marca"
            required
            value={formData.IDMarca}
            onChange={(e) => setFormData({ ...formData, IDMarca: e.target.value })}
            options={(catalogos.marcas || []).map(m => ({ value: m.IDMarca, label: m.NombreMarca }))}
            error={errors.IDMarca}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Select
            label="Condición del Aparato"
            required
            value={formData.IDCondicion}
            onChange={(e) => setFormData({ ...formData, IDCondicion: e.target.value })}
            options={(catalogos.condiciones || []).map(cd => ({ value: cd.IDCondicion, label: cd.NombreCondicion }))}
            error={errors.IDCondicion}
          />

          <Select
            label="Lote de Ingreso"
            required
            value={formData.IDLote}
            onChange={(e) => setFormData({ ...formData, IDLote: e.target.value })}
            options={(catalogos.lotes || []).map(l => ({ value: l.IDLote, label: `${l.CodigoLote} (${l.FechaRegistro})` }))}
            error={errors.IDLote}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Select
            label="Centro de Acopio / Planta"
            required
            value={formData.IDCentro}
            onChange={(e) => setFormData({ ...formData, IDCentro: e.target.value })}
            options={(catalogos.centros || []).map(ct => ({ value: ct.IDCentro, label: `${ct.Nombre} (${ct.TipoCentro || 'Centro'})` }))}
            error={errors.IDCentro}
          />

          <Select
            label="Tratamiento Asignado (Opcional)"
            placeholder="-- Ninguno por ahora --"
            value={formData.IDTratamiento}
            onChange={(e) => setFormData({ ...formData, IDTratamiento: e.target.value })}
            options={(catalogos.tratamientos || []).map(t => ({ value: t.IDTratamiento, label: t.NombreTratamiento }))}
          />
        </div>

        {isEditing && (
          <div className="pt-2 border-t border-slate-100">
            <Input
              label="Registrar Avance en Trazabilidad (Nuevo Estado Histórico)"
              placeholder="Ej. En Diagnóstico, Aprobado para Reúso, En Trituración..."
              value={formData.NuevoEstado}
              onChange={(e) => setFormData({ ...formData, NuevoEstado: e.target.value })}
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Si ingresa un estado, se añadirá automáticamente a la tabla histórica <code>Estado</code> para preservar la trazabilidad.
            </p>
          </div>
        )}
      </form>
    </Modal>
  );
}

export default DeviceFormModal;

