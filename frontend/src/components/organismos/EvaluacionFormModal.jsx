import React, { useState, useRef, useEffect, useMemo } from 'react';
import Modal from '../moleculas/Modal';
import Input from '../atomos/Input';
import Select from '../atomos/Select';
import Button from '../atomos/Button';
import Alert from '../atomos/Alert';
import {
  Plus,
  Trash2,
  UploadCloud,
  CheckCircle,
  AlertTriangle,
  FileText,
  Camera
} from 'lucide-react';
import evaluacionService from '../../services/evaluacionService';
import { resolveMediaUrl } from '../../services/dispositivoService';

function isPdfItem(url = '', tipo = '') {
  return String(url).toLowerCase().endsWith('.pdf') || String(tipo).toLowerCase().includes('pdf');
}

export function EvaluacionFormModal({
  isOpen,
  onClose,
  onSubmit,
  dispositivos = [],
  loading = false
}) {
  const fileInputRef = useRef(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState(null);

  const [formData, setFormData] = useState({
    IDDispositivo: '',
    Diagnostico: '',
    CostoEstimado: '25.00',
    Fecha: new Date().toISOString().split('T')[0],
    Evidencias: []
  });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setFormData({
        IDDispositivo: dispositivos[0]?.IDDispositivo || '',
        Diagnostico: '',
        CostoEstimado: '25.00',
        Fecha: new Date().toISOString().split('T')[0],
        Evidencias: []
      });
      setErrors({});
      setServerError(null);
      setUploadFeedback(null);
    }
  }, [isOpen, dispositivos]);

  const selectedDeviceObj = useMemo(
    () => dispositivos.find((d) => String(d.IDDispositivo) === String(formData.IDDispositivo)) || null,
    [dispositivos, formData.IDDispositivo]
  );
  const sharedDeviceImg = resolveMediaUrl(selectedDeviceObj?.ImagenURL);

  const addEvidenciaManual = () => {
    setFormData((prev) => ({
      ...prev,
      Evidencias: [...prev.Evidencias, { RutaURL_S3: '', Tipo: 'Fotografía Técnica' }]
    }));
  };

  const removeEvidencia = (index) => {
    setFormData((prev) => ({
      ...prev,
      Evidencias: prev.Evidencias.filter((_, i) => i !== index)
    }));
  };

  const updateEvidencia = (index, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.Evidencias];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, Evidencias: updated };
    });
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    try {
      setUploadingFile(true);
      setUploadFeedback(null);

      const uploadedItems = [];
      let s3Count = 0;
      let lastBucket = '';
      let lastWarning = '';

      for (const file of files) {
        const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
        const tipo = isPdf ? 'Informe PDF de Diagnóstico' : 'Fotografía Técnica';
        const res = await evaluacionService.uploadEvidencia(file, tipo);

        uploadedItems.push({
          RutaURL_S3: res.url,
          Tipo: tipo,
          storage: res.storage,
          filename: file.name
        });

        if (res.storage === 's3') {
          s3Count += 1;
          lastBucket = res.bucket;
        } else if (res.warning) {
          lastWarning = res.warning;
        }
      }

      setFormData((prev) => ({
        ...prev,
        Evidencias: [...prev.Evidencias, ...uploadedItems]
      }));

      if (s3Count === files.length) {
        setUploadFeedback({
          type: 'success',
          message: `${files.length} archivo(s) subido(s) al bucket Amazon S3 (${lastBucket}).`
        });
      } else {
        setUploadFeedback({
          type: 'warning',
          message: `${files.length} archivo(s) cargado(s) en respaldo local del servidor (S3 pendiente: ${lastWarning || 'verifica IAM Role / bucket S3'}).`
        });
      }
    } catch (err) {
      setUploadFeedback({
        type: 'error',
        message: `Error al subir archivo(s): ${err.message}`
      });
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const validate = () => {
    const errs = {};
    if (!formData.Diagnostico.trim()) errs.Diagnostico = 'El diagnóstico técnico es obligatorio.';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    try {
      setServerError(null);
      const payload = {
        ...formData,
        CostoEstimado: parseFloat(String(formData.CostoEstimado || '0').replace(',', '.')) || 0,
        IDDispositivo: formData.IDDispositivo ? Number(formData.IDDispositivo) : null,
        Evidencias: formData.Evidencias.filter((ev) => ev.RutaURL_S3 && ev.RutaURL_S3.trim()).map((ev) => ({
          RutaURL_S3: ev.RutaURL_S3.trim(),
          Tipo: ev.Tipo
        }))
      };
      await onSubmit(payload);
      onClose();
    } catch (err) {
      setServerError(err.message || 'Error al guardar la evaluación');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Nueva Evaluación Técnica & Evidencias Amazon S3"
      subtitle="Diagnóstico de viabilidad y carga múltiple de fotografías y reportes PDF al bucket S3 unificado"
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading || uploadingFile}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={handleSubmit} loading={loading} disabled={uploadingFile}>
            Registrar Evaluación
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {serverError && <Alert type="error" message={serverError} />}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            label="Dispositivo RAEE a Evaluar"
            value={formData.IDDispositivo}
            onChange={(e) => setFormData({ ...formData, IDDispositivo: e.target.value })}
            options={dispositivos.map((d) => ({
              value: d.IDDispositivo,
              label: `${d.NumeroSerie} (${d.NombreCategoria || d.Clasificacion})`
            }))}
          />

          <Input
            label="Fecha del Diagnóstico"
            type="date"
            required
            value={formData.Fecha}
            onChange={(e) => setFormData({ ...formData, Fecha: e.target.value })}
          />
        </div>

        {/* Vista previa compartida de la foto actual del dispositivo seleccionado */}
        {sharedDeviceImg && (
          <div className="rounded-xl border border-[#001d4a]/15 bg-[#EFF4FB]/70 p-3 flex items-center gap-3">
            <img
              src={sharedDeviceImg}
              alt={selectedDeviceObj?.NumeroSerie}
              className="w-14 h-14 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
            />
            <div className="min-w-0 text-xs">
              <p className="font-extrabold text-[#001d4a] flex items-center gap-1">
                <Camera className="w-3.5 h-3.5 text-[#910048]" />
                Foto principal del dispositivo compartida automáticamente
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Esta imagen ya pertenece a <strong>{selectedDeviceObj?.NumeroSerie}</strong> en el bucket S3. Abajo puedes subir fotos adicionales del daño o reportes PDF.
              </p>
            </div>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Diagnóstico Técnico y Dictamen <span className="text-rose-500">*</span>
            </label>
            <span className="text-[10px] font-mono text-slate-400">
              {formData.Diagnostico.length}/500
            </span>
          </div>
          <textarea
            rows={3}
            maxLength={500}
            required
            placeholder="detalle el estado de componentes, placas, baterías o viabilidad de reúso/reciclaje..."
            value={formData.Diagnostico}
            onChange={(e) => setFormData({ ...formData, Diagnostico: e.target.value.toLowerCase().slice(0, 500) })}
            className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 transition-colors placeholder:text-slate-400
              ${errors.Diagnostico ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-300 focus:ring-[#910048]'}`}
          />
          {errors.Diagnostico && <p className="mt-1 text-xs text-rose-500">{errors.Diagnostico}</p>}
        </div>

        <Input
          label="Costo Estimado de Tratamiento / Refurbish (USD)"
          decimal
          placeholder="ej. 25.00"
          value={formData.CostoEstimado}
          onChange={(e) => setFormData({ ...formData, CostoEstimado: e.target.value })}
        />

        {/* Sección Evidencias S3 Unificadas (Carga múltiple + Previsualización) */}
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <p className="text-xs font-extrabold text-[#001d4a] uppercase tracking-wider">
                Evidencias Adicionales en Amazon S3 (Fotos y Reportes PDF)
              </p>
              <p className="text-[11px] text-slate-500">
                Puedes seleccionar varios archivos a la vez para profundizar en fallas o adjuntar actas PDF
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="file"
                multiple
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept="image/*,.pdf"
                className="hidden"
              />
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={UploadCloud}
                loading={uploadingFile}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploadingFile ? 'Subiendo...' : 'Subir Fotos / PDFs'}
              </Button>
              <Button type="button" variant="outline" size="sm" icon={Plus} onClick={addEvidenciaManual}>
                URL Manual
              </Button>
            </div>
          </div>

          {uploadFeedback && (
            <div
              className={`p-2.5 rounded-xl text-xs flex items-start gap-2 border ${
                uploadFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : uploadFeedback.type === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {uploadFeedback.type === 'success' ? (
                <CheckCircle className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{uploadFeedback.message}</span>
            </div>
          )}

          {/* Galería de previsualización de evidencias cargadas */}
          {formData.Evidencias.length > 0 && (
            <div className="space-y-2">
              {formData.Evidencias.map((ev, index) => {
                const isPdf = isPdfItem(ev.RutaURL_S3, ev.Tipo);
                const previewUrl = !isPdf ? resolveMediaUrl(ev.RutaURL_S3) : null;
                return (
                  <div
                    key={index}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    {/* Miniatura o ícono PDF */}
                    <div className="w-12 h-12 rounded-lg bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                      {previewUrl ? (
                        <img src={previewUrl} alt="Previsualización" className="w-full h-full object-cover" />
                      ) : isPdf ? (
                        <FileText className="w-6 h-6 text-rose-600" />
                      ) : (
                        <Camera className="w-5 h-5 text-slate-400" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="URL S3 o /uploads/..."
                        value={ev.RutaURL_S3}
                        onChange={(e) => updateEvidencia(index, 'RutaURL_S3', e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-700"
                      />
                      <input
                        type="text"
                        placeholder="Tipo (ej. fotografía daño, reporte pdf)"
                        value={ev.Tipo}
                        onChange={(e) => updateEvidencia(index, 'Tipo', e.target.value.toLowerCase().slice(0, 80))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => removeEvidencia(index)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer shrink-0"
                      title="Quitar evidencia"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}

export default EvaluacionFormModal;
