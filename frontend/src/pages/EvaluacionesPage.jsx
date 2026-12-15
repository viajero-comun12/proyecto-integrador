import React, { useState, useEffect, useMemo, useRef } from 'react';
import evaluacionService from '../services/evaluacionService';
import dispositivoService, { resolveMediaUrl } from '../services/dispositivoService';
import { getBaseUrl } from '../services/api';
import Card from '../components/atomos/Card';
import SearchBar from '../components/moleculas/SearchBar';
import WaveStatCard from '../components/moleculas/WaveStatCard';
import Modal from '../components/moleculas/Modal';
import EvaluacionFormModal from '../components/organismos/EvaluacionFormModal';
import ConfirmDialog from '../components/moleculas/ConfirmDialog';
import { Spinner } from '../components/atomos/Alert';
import {
  ClipboardCheck,
  Plus,
  ExternalLink,
  Image as ImageIcon,
  FileText,
  Trash2,
  DollarSign,
  UploadCloud,
  Camera,
  User,
  Calendar,
  ZoomIn
} from 'lucide-react';

function isPdfEvidence(url = '', tipo = '') {
  return String(url).toLowerCase().endsWith('.pdf') || String(tipo).toLowerCase().includes('pdf');
}

function isRenderableImage(url = '', tipo = '') {
  if (!url || isPdfEvidence(url, tipo)) return false;
  const u = String(url).trim().toLowerCase();
  // s3://... sin https aún es un URI simbólico de seed; /uploads/ y https:// sí son renderizables
  return u.startsWith('/uploads/') || u.startsWith('http://') || u.startsWith('https://') || u.startsWith('data:');
}

export function EvaluacionesPage() {
  const [evaluaciones, setEvaluaciones] = useState([]);
  const [dispositivos, setDispositivos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modales y previsualización
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [evalToDelete, setEvalToDelete] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [previewModal, setPreviewModal] = useState(null); // { src, title, subtitle, rawUrl }
  const [attachingEvalId, setAttachingEvalId] = useState(null);
  const quickUploadInputRef = useRef(null);
  const targetEvalRef = useRef(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [evals, disps] = await Promise.all([
        evaluacionService.getAll(),
        dispositivoService.getAll()
      ]);
      setEvaluaciones(evals || []);
      setDispositivos(disps || []);
    } catch (err) {
      console.error('Error cargando evaluaciones:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredEvaluaciones = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return evaluaciones;
    return evaluaciones.filter(
      (ev) =>
        String(ev.NumeroSerie || '').toLowerCase().includes(q) ||
        String(ev.NombreEvaluador || '').toLowerCase().includes(q) ||
        String(ev.Diagnostico || '').toLowerCase().includes(q) ||
        String(ev.NombreCategoria || '').toLowerCase().includes(q)
    );
  }, [evaluaciones, search]);

  const stats = useMemo(() => {
    let totalEvidencias = 0;
    let totalPdfs = 0;
    let totalCosto = 0;
    for (const ev of evaluaciones) {
      totalCosto += Number(ev.CostoEstimado || 0);
      const list = ev.evidencias || [];
      totalEvidencias += list.length;
      for (const item of list) {
        if (isPdfEvidence(item.RutaURL_S3, item.Tipo)) totalPdfs += 1;
      }
    }
    return {
      totalEval: evaluaciones.length,
      totalEvidencias,
      totalPdfs,
      totalCosto: Math.round(totalCosto * 100) / 100
    };
  }, [evaluaciones]);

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

  const triggerQuickAttach = (evalId) => {
    targetEvalRef.current = evalId;
    quickUploadInputRef.current?.click();
  };

  const handleQuickAttachFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    const evalId = targetEvalRef.current;
    if (!files.length || !evalId) return;

    try {
      setAttachingEvalId(evalId);
      for (const file of files) {
        const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
        const tipo = isPdf ? 'Informe PDF de Diagnóstico' : 'Fotografía Adicional de Falla';
        const uploaded = await evaluacionService.uploadEvidencia(file, tipo);
        await evaluacionService.addEvidencia(evalId, {
          RutaURL_S3: uploaded.url,
          Tipo: tipo
        });
      }
      await loadData();
    } catch (err) {
      alert(err.message || 'No se pudo adjuntar la evidencia');
    } finally {
      setAttachingEvalId(null);
      targetEvalRef.current = null;
      if (quickUploadInputRef.current) quickUploadInputRef.current.value = '';
    }
  };

  const handleOpenEvidencia = async (rutaUrl) => {
    if (!rutaUrl) return;
    if (rutaUrl.startsWith('/uploads/')) {
      const apiOrigin = getBaseUrl().replace(/\/api\/?$/, '');
      window.open(`${apiOrigin}${rutaUrl}`, '_blank', 'noopener,noreferrer');
      return;
    }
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
    <div className="space-y-5 sm:space-y-6">
      {/* Input oculto para adjuntar múltiples fotos/PDFs a una evaluación existente */}
      <input
        ref={quickUploadInputRef}
        type="file"
        multiple
        accept="image/*,.pdf"
        onChange={handleQuickAttachFiles}
        className="hidden"
      />

      {/* 1. BANNER HERO COMPACTO UIDE */}
      <section className="relative overflow-hidden rounded-3xl bg-[#001d4a] px-6 py-6 sm:px-8 sm:py-7 text-white shadow-lg">
        <svg
          viewBox="0 0 600 180"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <polygon points="360,180 600,95 600,122 415,180" fill="#EAAA00" fillOpacity="0.95" />
          <polygon points="400,180 600,115 600,180" fill="#910048" fillOpacity="0.95" />
        </svg>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#EAAA00] text-slate-950 uppercase tracking-wider">
              <ClipboardCheck className="w-3 h-3" />
              Diagnóstico Técnico &amp; Bucket S3 Unificado
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
              Evaluaciones Técnicas y <span className="text-[#EAAA00]">Evidencias S3</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/95">
              Comparte la foto principal del dispositivo y adjunta múltiples fotos de diagnóstico o reportes PDF en un solo bucket S3.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsFormOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-[#EAAA00] hover:bg-[#d99b00] text-slate-950 shadow-md transition-all hover:-translate-y-0.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Nueva Evaluación Técnica
          </button>
        </div>
      </section>

      {/* 2. 4 TARJETAS RESUMEN CON ONDAS ANIMADAS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <WaveStatCard
          icon={ClipboardCheck}
          theme="maroon"
          label="Evaluaciones Técnicas"
          value={stats.totalEval}
          unit="dictámenes"
          subtext="Diagnósticos registrados"
          tooltip="Cantidad total de evaluaciones técnicas registradas para los equipos RAEE."
        />
        <WaveStatCard
          icon={ImageIcon}
          theme="navy"
          label="Evidencias en S3"
          value={stats.totalEvidencias}
          unit="archivos"
          subtext="Fotos y documentos vinculados"
          tooltip="Total de evidencias almacenadas en el bucket S3 compartido con Dispositivos."
        />
        <WaveStatCard
          icon={FileText}
          theme="gold"
          label="Reportes PDF"
          value={stats.totalPdfs}
          unit="informes"
          subtext="Actas y certificados técnicos"
          tooltip="Documentos PDF de diagnóstico, borrado seguro o manejo de materiales peligrosos."
        />
        <WaveStatCard
          icon={DollarSign}
          theme="emerald"
          label="Costo Estimado Total"
          value={`$${stats.totalCosto.toLocaleString()}`}
          unit="USD"
          subtext="Recuperación y tratamiento"
          tooltip="Suma del costo técnico estimado de reparación, reacondicionamiento o disposición."
        />
      </section>

      {/* 3. BARRA DE BÚSQUEDA */}
      <Card bodyClassName="p-3.5 sm:p-4">
        <SearchBar
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onClear={() => setSearch('')}
          placeholder="Buscar evaluación por serie (ej. sn-1), evaluador o diagnóstico..."
        />
      </Card>

      {/* 4. GRID DE EVALUACIONES CON GALERÍA PREVISUALIZABLE Y CARGA RÁPIDA */}
      {loading ? (
        <Spinner size="lg" className="h-56" />
      ) : filteredEvaluaciones.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
          <ClipboardCheck className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700">No se encontraron evaluaciones técnicas</p>
          <p className="text-xs text-slate-500">Prueba cambiando la búsqueda o registra una nueva evaluación.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
          {filteredEvaluaciones.map((ev) => {
            const sharedDeviceImg = resolveMediaUrl(ev.ImagenDispositivo);
            const allEvidencias = ev.evidencias || [];
            const imageEvidencias = allEvidencias.filter((evi) => !isPdfEvidence(evi.RutaURL_S3, evi.Tipo));
            const pdfEvidencias = allEvidencias.filter((evi) => isPdfEvidence(evi.RutaURL_S3, evi.Tipo));

            // Galería unificada (imagen compartida del dispositivo + fotos de evidencia sin duplicar)
            const galleryItems = [];
            if (sharedDeviceImg) {
              galleryItems.push({
                id: `device-${ev.IDEvaluacion}`,
                src: sharedDeviceImg,
                rawUrl: ev.ImagenDispositivo,
                label: 'Foto del Dispositivo (Compartida)',
                isShared: true
              });
            }
            for (const evi of imageEvidencias) {
              const resolved = resolveMediaUrl(evi.RutaURL_S3);
              if (resolved && resolved !== sharedDeviceImg && isRenderableImage(evi.RutaURL_S3, evi.Tipo)) {
                galleryItems.push({
                  id: `ev-${evi.IDEvidencia}`,
                  src: resolved,
                  rawUrl: evi.RutaURL_S3,
                  label: evi.Tipo || 'Evidencia Fotográfica',
                  isShared: false
                });
              }
            }
            const symbolicImages = imageEvidencias.filter((evi) => !isRenderableImage(evi.RutaURL_S3, evi.Tipo));

            return (
              <article
                key={ev.IDEvaluacion}
                className="rounded-2xl bg-white border border-slate-200/85 hover:border-[#910048]/35 shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col justify-between"
              >
                {/* Header de tarjeta con acento UIDE */}
                <div className="px-5 py-3.5 border-b border-slate-100 bg-[#FDF2F7] flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-sm text-[#001d4a]">
                        Evaluación #{ev.IDEvaluacion}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#001d4a] text-[#EAAA00] font-mono text-[11px] font-bold">
                        {ev.NumeroSerie || 'General'}
                      </span>
                      {ev.NombreCategoria && (
                        <span className="text-[11px] font-semibold text-slate-500">
                          {ev.NombreMarca} · {ev.NombreCategoria}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3 h-3 text-[#910048]" />
                        {ev.NombreEvaluador}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Calendar className="w-3 h-3 text-[#001d4a]" />
                        {ev.Fecha}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 font-mono text-xs font-black text-emerald-700">
                      ${Number(ev.CostoEstimado || 0).toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEvalToDelete(ev);
                        setIsConfirmOpen(true);
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      title="Eliminar Evaluación"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Cuerpo */}
                <div className="p-5 space-y-4 text-xs flex-1">
                  {/* Diagnóstico */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-700 leading-relaxed">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#001d4a] mb-1">
                      Diagnóstico &amp; Dictamen Técnico
                    </p>
                    <p>{ev.Diagnostico}</p>
                  </div>

                  {/* Galería de Previsualización de Imágenes (Compartida + Evidencias) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-extrabold text-[#001d4a] flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5 text-[#910048]" />
                        Evidencias Fotográficas y Reportes S3 ({allEvidencias.length + (sharedDeviceImg ? 1 : 0)})
                      </p>
                      <button
                        type="button"
                        disabled={attachingEvalId === ev.IDEvaluacion}
                        onClick={() => triggerQuickAttach(ev.IDEvaluacion)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#910048]/10 hover:bg-[#910048] text-[#910048] hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <UploadCloud className="w-3 h-3" />
                        {attachingEvalId === ev.IDEvaluacion ? 'Subiendo...' : '+ Adjuntar foto / PDF'}
                      </button>
                    </div>

                    {galleryItems.length > 0 && (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {galleryItems.map((img) => (
                          <button
                            key={img.id}
                            type="button"
                            onClick={() =>
                              setPreviewModal({
                                src: img.src,
                                rawUrl: img.rawUrl,
                                title: `${ev.NumeroSerie || `Evaluación #${ev.IDEvaluacion}`} — ${img.label}`,
                                subtitle: `Dictamen de ${ev.NombreEvaluador} (${ev.Fecha})`
                              })
                            }
                            className="group relative h-20 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer"
                            title={`Previsualizar: ${img.label}`}
                          >
                            <img
                              src={img.src}
                              alt={img.label}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                            <div className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/35 transition-colors flex items-center justify-center">
                              <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                            {img.isShared && (
                              <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[8px] font-black bg-[#001d4a]/90 text-[#EAAA00]">
                                Dispositivo
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Reportes PDF y referencias S3 simbólicas */}
                    {(pdfEvidencias.length > 0 || symbolicImages.length > 0) && (
                      <div className="space-y-1.5">
                        {[...pdfEvidencias, ...symbolicImages].map((evi) => {
                          const isPdf = isPdfEvidence(evi.RutaURL_S3, evi.Tipo);
                          return (
                            <div
                              key={evi.IDEvidencia}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-[#001d4a]/30 transition-colors"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {isPdf ? (
                                  <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                                ) : (
                                  <ImageIcon className="w-4 h-4 text-[#001d4a] shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <p className="text-[11px] font-bold text-slate-800 truncate">{evi.Tipo}</p>
                                  <p className="font-mono text-[10px] text-slate-500 truncate" title={evi.RutaURL_S3}>
                                    {evi.RutaURL_S3}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleOpenEvidencia(evi.RutaURL_S3)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#001d4a]/10 hover:bg-[#001d4a] text-[#001d4a] hover:text-white font-bold text-[10px] transition-colors cursor-pointer shrink-0"
                              >
                                <ExternalLink className="w-3 h-3" />
                                Abrir
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {galleryItems.length === 0 && pdfEvidencias.length === 0 && symbolicImages.length === 0 && (
                      <p className="text-[11px] text-slate-400 italic">
                        Sin archivos adjuntos aún. Usa «+ Adjuntar foto / PDF» para subir evidencias al bucket S3.
                      </p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal de Previsualización en Grande (Lightbox) */}
      <Modal
        isOpen={Boolean(previewModal)}
        onClose={() => setPreviewModal(null)}
        title={previewModal?.title || 'Previsualización de Evidencia'}
        subtitle={previewModal?.subtitle}
        maxWidth="max-w-3xl"
      >
        {previewModal && (
          <div className="space-y-3">
            <div className="rounded-2xl bg-slate-950 p-3 flex items-center justify-center max-h-[70vh] overflow-hidden">
              <img
                src={previewModal.src}
                alt={previewModal.title}
                className="max-h-[65vh] w-auto object-contain rounded-lg"
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono text-[11px] text-slate-500 truncate">{previewModal.rawUrl}</span>
              <button
                type="button"
                onClick={() => handleOpenEvidencia(previewModal.rawUrl)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#001d4a] hover:bg-[#910048] text-white font-bold transition-colors cursor-pointer shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Abrir archivo original
              </button>
            </div>
          </div>
        )}
      </Modal>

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
