import React, { useState, useRef } from 'react';
import Modal from '../moleculas/Modal';
import Input from '../atomos/Input';
import Select from '../atomos/Select';
import Button from '../atomos/Button';
import Alert from '../atomos/Alert';
import { Plus, Trash2, Image, FileText, UploadCloud, CheckCircle } from 'lucide-react';
import evaluacionService from '../../services/evaluacionService';

export function EvaluacionFormModal({
  isOpen,
  onClose,
  onSubmit,
  dispositivos = [],
  loading = false
}) {
  const fileInputRef = useRef(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(null);

  const [formData, setFormData] = useState({
    IDDispositivo: dispositivos[0]?.IDDispositivo || '',
    Diagnostico: '',
    CostoEstimado: '25.00',
    Fecha: new Date().toISOString().split('T')[0],
    Evidencias: [
      { RutaURL_S3: 'https://ecoraee-evidencias-bucket.s3.us-east-1.amazonaws.com/evidencias/diagnostico-inicial.jpg', Tipo: 'Fotografía Técnica' }
    ]
  });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);

  const addEvidencia = () => {
    setFormData(prev => ({
      ...prev,
      Evidencias: [
        ...prev.Evidencias,
        { RutaURL_S3: `https://ecoraee-evidencias-bucket.s3.us-east-1.amazonaws.com/evidencias/evidencia-${prev.Evidencias.length + 1}.jpg`, Tipo: 'Fotografía Técnica' }
      ]
    }));
  };

  const removeEvidencia = (index) => {
    setFormData(prev => ({
      ...prev,
      Evidencias: prev.Evidencias.filter((_, i) => i !== index)
    }));
  };

  const updateEvidencia = (index, field, value) => {
    setFormData(prev => {
      const updated = [...prev.Evidencias];
      updated[index][field] = value;
      return { ...prev, Evidencias: updated };
    });
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingFile(true);
      setUploadSuccess(null);
      const isPdf = file.name.toLowerCase().endsWith('.pdf');
      const tipo = isPdf ? 'Informe PDF de Diagnóstico' : 'Fotografía Técnica';

      const res = await evaluacionService.uploadEvidencia(file, tipo);
      
      setFormData(prev => ({
        ...prev,
        Evidencias: [
          ...prev.Evidencias,
          { RutaURL_S3: res.url, Tipo: tipo }
        ]
      }));

      setUploadSuccess(`Archivo subido exitosamente a S3: ${file.name}`);
      setTimeout(() => setUploadSuccess(null), 4000);
    } catch (err) {
      alert(`Error al subir a Amazon S3: ${err.message}`);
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
      await onSubmit(formData);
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
      subtitle="Diagnóstico de viabilidad técnica y subida de archivos al bucket S3 de evidencias"
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading || uploadingFile}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={handleSubmit} loading={loading}>
            Registrar Evaluación
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {serverError && <Alert type="error" message={serverError} />}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Select
            label="Dispositivo RAEE a Evaluar"
            value={formData.IDDispositivo}
            onChange={(e) => setFormData({ ...formData, IDDispositivo: e.target.value })}
            options={dispositivos.map(d => ({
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

        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
            Diagnóstico Técnico y Dictamen de Revalorización <span className="text-rose-500">*</span>
          </label>
          <textarea
            rows={3}
            required
            placeholder="Detalle el estado de los componentes, placas electrónicas, baterías o posibilidad de reuso/recuperación..."
            value={formData.Diagnostico}
            onChange={(e) => setFormData({ ...formData, Diagnostico: e.target.value })}
            className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 transition-colors placeholder:text-slate-400
              ${errors.Diagnostico ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-300 focus:ring-emerald-500'}`}
          />
          {errors.Diagnostico && <p className="mt-1 text-xs text-rose-500">{errors.Diagnostico}</p>}
        </div>

        <Input
          label="Costo Estimado de Tratamiento / Refurbish (USD)"
          type="number"
          step="0.01"
          value={formData.CostoEstimado}
          onChange={(e) => setFormData({ ...formData, CostoEstimado: e.target.value })}
        />

        {/* Sección Evidencias S3 del EER */}
        <div className="pt-2 border-t border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
            <div>
              <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Evidencias Digitales en Amazon S3
              </p>
              <p className="text-[11px] text-slate-500">
                Almacenadas en el bucket S3 de evidencias de la arquitectura AWS
              </p>
            </div>
            
            <div className="flex items-center gap-2">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept="image/*,application/pdf"
                className="hidden"
              />
              <Button
                type="button"
                size="sm"
                variant="primary"
                icon={UploadCloud}
                loading={uploadingFile}
                onClick={() => fileInputRef.current?.click()}
              >
                Subir Archivo a S3
              </Button>
              <Button type="button" size="sm" variant="outline" icon={Plus} onClick={addEvidencia}>
                Manual
              </Button>
            </div>
          </div>

          {uploadSuccess && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 mb-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{uploadSuccess}</span>
            </div>
          )}

          <div className="space-y-2">
            {formData.Evidencias.map((ev, idx) => (
              <div key={idx} className="flex items-center gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <Input
                  placeholder="URL S3: https://<bucket>.s3.amazonaws.com/..."
                  value={ev.RutaURL_S3}
                  onChange={(e) => updateEvidencia(idx, 'RutaURL_S3', e.target.value)}
                  className="text-xs font-mono"
                />
                <select
                  value={ev.Tipo}
                  onChange={(e) => updateEvidencia(idx, 'Tipo', e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-700 shrink-0"
                >
                  <option value="Fotografía Técnica">Fotografía</option>
                  <option value="Informe PDF de Diagnóstico">Informe PDF</option>
                  <option value="Certificado Borrado Seguro">Certificado</option>
                </select>
                <button
                  type="button"
                  onClick={() => removeEvidencia(idx)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}

export default EvaluacionFormModal;
