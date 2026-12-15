import React, { useState, useEffect, useRef } from 'react';
import Modal from '../moleculas/Modal';
import Input from '../atomos/Input';
import Select from '../atomos/Select';
import Button from '../atomos/Button';
import Alert from '../atomos/Alert';
import dispositivoService, { resolveMediaUrl } from '../../services/dispositivoService';
import { Camera, UploadCloud, Trash2, CheckCircle2 } from 'lucide-react';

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
    PesoKg: '',
    ImagenURL: '',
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
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadNotice, setUploadNotice] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (initialData) {
      setFormData({
        NumeroSerie: initialData.NumeroSerie || '',
        Clasificacion: initialData.Clasificacion || '',
        PesoKg: initialData.PesoKg != null && initialData.PesoKg !== '' ? String(initialData.PesoKg) : '',
        ImagenURL: initialData.ImagenURL || '',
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
        PesoKg: '',
        ImagenURL: '',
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
    setUploadNotice(null);
  }, [initialData, isOpen, catalogos]);

  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setServerError('Solo se permiten archivos de imagen (JPG, PNG, WEBP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setServerError('La imagen no debe superar los 10 MB.');
      return;
    }

    try {
      setUploadingImage(true);
      setServerError(null);
      setUploadNotice(null);
      const uploaded = await dispositivoService.uploadImage(file);
      const savedUrl = uploaded?.presigned_url || uploaded?.url || '';
      setFormData((prev) => ({ ...prev, ImagenURL: uploaded?.url || savedUrl }));
      setUploadNotice(
        uploaded?.storage === 's3'
          ? 'Imagen subida correctamente a Amazon S3.'
          : 'Imagen cargada en almacenamiento del servidor.'
      );
    } catch (err) {
      setServerError(err.message || 'No se pudo subir la imagen del dispositivo.');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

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
      const payload = {
        ...formData,
        PesoKg: formData.PesoKg !== '' ? parseFloat(String(formData.PesoKg).replace(',', '.')) || 0 : 0,
        IDCategoria: Number(formData.IDCategoria),
        IDMarca: Number(formData.IDMarca),
        IDCondicion: Number(formData.IDCondicion),
        IDLote: Number(formData.IDLote),
        IDCentro: Number(formData.IDCentro),
        IDTratamiento: formData.IDTratamiento ? Number(formData.IDTratamiento) : null
      };
      await onSubmit(payload);
      onClose();
    } catch (err) {
      setServerError(err.message || 'Error al guardar el dispositivo.');
    }
  };

  const isEditing = Boolean(initialData);
  const previewSrc = resolveMediaUrl(formData.ImagenURL);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Actualizar Dispositivo RAEE' : 'Registrar Nuevo Dispositivo RAEE'}
      subtitle={
        isEditing
          ? `Modificando equipo: ${initialData.NumeroSerie}`
          : 'Ingrese los datos técnicos y fotografía de evidencia para trazabilidad'
      }
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading || uploadingImage}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={handleSubmit} loading={loading} disabled={uploadingImage}>
            {isEditing ? 'Guardar Cambios' : 'Registrar Dispositivo'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {serverError && <Alert type="error" message={serverError} />}

        {/* Sección de Imagen / Evidencia Fotográfica del Dispositivo */}
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-3.5 sm:p-4">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="w-24 h-24 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0 shadow-2xs">
              {previewSrc ? (
                <img
                  src={previewSrc}
                  alt="Vista previa del dispositivo"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center text-slate-400 p-2">
                  <Camera className="w-6 h-6 mx-auto mb-1" />
                  <span className="text-[10px] font-semibold block leading-tight">Sin foto</span>
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
              <div>
                <p className="text-xs font-extrabold text-[#001d4a] uppercase tracking-wider">
                  Fotografía / Evidencia del Dispositivo (Opcional)
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Sube una imagen (JPG, PNG o WEBP, máx. 10 MB). Se mostrará en la tarjeta del equipo y en su ficha de detalle.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleImageFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#910048] hover:bg-[#700037] text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  {uploadingImage
                    ? 'Subiendo imagen...'
                    : previewSrc
                      ? 'Cambiar imagen'
                      : 'Subir imagen'}
                </button>

                {previewSrc && (
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => {
                      setFormData((prev) => ({ ...prev, ImagenURL: '' }));
                      setUploadNotice(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Quitar
                  </button>
                )}
              </div>

              {uploadNotice && (
                <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {uploadNotice}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Input
            label="Número de Serie"
            required
            maxLength={60}
            placeholder="ej. sn-31"
            value={formData.NumeroSerie}
            onChange={(e) => setFormData({ ...formData, NumeroSerie: e.target.value })}
            error={errors.NumeroSerie}
          />

          <Input
            label="Clasificación"
            required
            maxLength={100}
            placeholder="ej. reutilizable / reciclable"
            value={formData.Clasificacion}
            onChange={(e) => setFormData({ ...formData, Clasificacion: e.target.value })}
            error={errors.Clasificacion}
          />

          <Input
            label="Peso Real (kg)"
            decimal
            placeholder="ej. 3.25"
            value={formData.PesoKg}
            onChange={(e) => setFormData({ ...formData, PesoKg: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Select
            label="Categoría RAEE"
            required
            value={formData.IDCategoria}
            onChange={(e) => setFormData({ ...formData, IDCategoria: e.target.value })}
            options={(catalogos.categorias || []).map((c) => ({
              value: c.IDCategoria,
              label: c.NombreCategoria
            }))}
            error={errors.IDCategoria}
          />

          <Select
            label="Marca"
            required
            value={formData.IDMarca}
            onChange={(e) => setFormData({ ...formData, IDMarca: e.target.value })}
            options={(catalogos.marcas || []).map((m) => ({
              value: m.IDMarca,
              label: m.NombreMarca
            }))}
            error={errors.IDMarca}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Select
            label="Condición del Aparato"
            required
            value={formData.IDCondicion}
            onChange={(e) => setFormData({ ...formData, IDCondicion: e.target.value })}
            options={(catalogos.condiciones || []).map((cd) => ({
              value: cd.IDCondicion,
              label: cd.NombreCondicion
            }))}
            error={errors.IDCondicion}
          />

          <Select
            label="Lote de Ingreso"
            required
            value={formData.IDLote}
            onChange={(e) => setFormData({ ...formData, IDLote: e.target.value })}
            options={(catalogos.lotes || []).map((l) => ({
              value: l.IDLote,
              label: `${l.CodigoLote} (${l.FechaRegistro})`
            }))}
            error={errors.IDLote}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Select
            label="Centro de Acopio / Planta"
            required
            value={formData.IDCentro}
            onChange={(e) => setFormData({ ...formData, IDCentro: e.target.value })}
            options={(catalogos.centros || []).map((ct) => ({
              value: ct.IDCentro,
              label: `${ct.Nombre} (${ct.TipoCentro || 'Centro'})`
            }))}
            error={errors.IDCentro}
          />

          <Select
            label="Tratamiento Asignado (Opcional)"
            placeholder="-- Ninguno por ahora --"
            value={formData.IDTratamiento}
            onChange={(e) => setFormData({ ...formData, IDTratamiento: e.target.value })}
            options={(catalogos.tratamientos || []).map((t) => ({
              value: t.IDTratamiento,
              label: t.NombreTratamiento
            }))}
          />
        </div>

        {isEditing && (
          <div className="pt-2 border-t border-slate-100">
            <Input
              label="Registrar Avance en Trazabilidad (Nuevo Estado Histórico)"
              maxLength={120}
              placeholder="ej. en evaluación, aprobado para reúso, en tratamiento..."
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
