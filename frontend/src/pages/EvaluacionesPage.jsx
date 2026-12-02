import React, { useState, useEffect } from 'react';
import evaluacionService from '../services/evaluacionService';
import dispositivoService from '../services/dispositivoService';
import { getBaseUrl } from '../services/api';
import Card from '../components/atomos/Card';
import Button from '../components/atomos/Button';
import EvaluacionFormModal from '../components/organismos/EvaluacionFormModal';
import ConfirmDialog from '../components/moleculas/ConfirmDialog';
import { ClipboardCheck, Plus, ExternalLink, Image, FileText, Trash2 } from 'lucide-react';

export function EvaluacionesPage() {
  const [evaluaciones, setEvaluaciones] = useState([]);
  const [dispositivos, setDispositivos] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modales
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [evalToDelete, setEvalToDelete] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [evals, disps] = await Promise.all([
        evaluacionService.getAll(),
        dispositivoService.getAll()
      ]);
      setEvaluaciones(evals);
      setDispositivos(disps);
    } catch (err) {
      console.error('Error cargando evaluaciones:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateEvaluacion = async (formData) => {
    try {
      setActionLoading(true);
      await evaluacionService.create(formData);
      await loadData();
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!evalToDelete) return;
    try {
      setActionLoading(true);
      await evaluacionService.delete(evalToDelete.IDEvaluacion);
      setIsConfirmOpen(false);
      setEvalToDelete(null);
      await loadData();
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenEvidencia = async (rutaUrl) => {
    if (!rutaUrl) return;
    // Si es un respaldo local /uploads/... abrir contra el host del backend
    if (rutaUrl.startsWith('/uploads/')) {
      const apiOrigin = getBaseUrl().replace(/\/api\/?$/, '');
      window.open(`${apiOrigin}${rutaUrl}`, '_blank', 'noopener,noreferrer');
      return;
    }
    // Si es una URL de S3, intentar obtener URL pre-firmada temporal (funciona incluso con bucket privado)
    if (rutaUrl.includes('.s3.') || rutaUrl.includes('amazonaws.com')) {
      try {
        const res = await evaluacionService.getPresignedUrl(rutaUrl);
        if (res?.success && res?.url) {
          window.open(res.url, '_blank', 'noopener,noreferrer');
          return;
        }
      } catch {
        // Fallback a abrir la URL directa
      }
    }
    window.open(rutaUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 sm:w-7 sm:h-7 text-[#910048] shrink-0" />
            Evaluaciones Técnicas y Evidencias S3
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Diagnóstico de viabilidad técnica, estimación de costos y registro de evidencias fotográficas/documentales.
          </p>
        </div>

        <Button
          variant="primary"
          icon={Plus}
          className="w-full sm:w-auto justify-center"
          onClick={() => setIsFormOpen(true)}
        >
          Nueva Evaluación Técnica
        </Button>
      </div>

      {/* Grid of Evaluations */}
      {loading ? (
        <div className="py-16 text-center text-slate-400">Cargando evaluaciones técnicas...</div>
      ) : evaluaciones.length === 0 ? (
        <div className="py-16 text-center text-slate-400 bg-white rounded-xl border border-slate-200">
          No hay evaluaciones registradas.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {evaluaciones.map((ev) => (
            <Card
              key={ev.IDEvaluacion}
              title={`Evaluación #${ev.IDEvaluacion} — ${ev.NumeroSerie || 'Dispositivo General'}`}
              subtitle={`Dictaminado por: ${ev.NombreEvaluador} · Fecha: ${ev.Fecha}`}
              action={
                <button
                  onClick={() => {
                    setEvalToDelete(ev);
                    setIsConfirmOpen(true);
                  }}
                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                  title="Eliminar Evaluación"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              }
            >
              <div className="space-y-3 text-xs">
                {/* Diagnóstico */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-700 leading-relaxed">
                  <p className="font-semibold text-slate-800 mb-1">Diagnóstico & Dictamen:</p>
                  <p>{ev.Diagnostico}</p>
                </div>

                {/* Métricas y Costo */}
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 text-emerald-900">
                  <span className="font-medium">Costo Estimado de Recuperación / Reparación:</span>
                  <span className="font-bold text-sm font-mono text-emerald-700">
                    ${Number(ev.CostoEstimado).toFixed(2)} USD
                  </span>
                </div>

                {/* Evidencias S3 del EER */}
                <div>
                  <p className="font-bold text-slate-700 text-xs mb-1.5 flex items-center gap-1.5">
                    <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                    Evidencias Registradas en AWS S3 (Entidad Evidencia)
                  </p>
                  {(!ev.evidencias || ev.evidencias.length === 0) ? (
                    <p className="text-slate-400 italic text-[11px]">No se adjuntaron evidencias.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {ev.evidencias.map((evi) => (
                        <div
                          key={evi.IDEvidencia}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-white border border-slate-200 hover:border-[#002d72]/40 transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {evi.Tipo?.includes('PDF') ? (
                              <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                            ) : (
                              <Image className="w-4 h-4 text-[#002d72] shrink-0" />
                            )}
                            <span className="font-mono text-[11px] text-slate-700 truncate" title={evi.RutaURL_S3}>
                              {evi.RutaURL_S3}
                            </span>
                          </div>
                          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold">
                              {evi.Tipo}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleOpenEvidencia(evi.RutaURL_S3)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#eff6ff] hover:bg-[#dbeafe] text-[#002d72] font-bold text-[10px] transition-colors cursor-pointer"
                            >
                              <ExternalLink className="w-3 h-3" />
                              Ver
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Form Modal */}
      <EvaluacionFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleCreateEvaluacion}
        dispositivos={dispositivos}
        loading={actionLoading}
      />

      {/* Confirm Dialog */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="¿Eliminar Evaluación Técnica?"
        message={`¿Está seguro de eliminar la evaluación #${evalToDelete?.IDEvaluacion}? También se eliminarán sus evidencias asociadas.`}
        loading={actionLoading}
      />
    </div>
  );
}

export default EvaluacionesPage;

