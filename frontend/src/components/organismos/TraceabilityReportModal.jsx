import React, { useEffect, useState } from 'react';
import Modal from '../moleculas/Modal';
import Button from '../atomos/Button';
import StatusBadge from '../moleculas/StatusBadge';
import { Spinner } from '../atomos/Alert';
import { dispositivoService, resolveMediaUrl } from '../../services/dispositivoService';
import { auditoriaService } from '../../services/centroService';
import { generateEntityTraceabilityPdf, exportEntityTraceabilityCsv } from '../../services/reportPdf';
import {
  Search,
  FileText,
  Cpu,
  Truck,
  ClipboardCheck,
  ShieldCheck,
  Scale,
  Leaf,
  DollarSign,
  HardDrive,
  Warehouse,
  AlertTriangle,
  ExternalLink,
  Printer,
  Download
} from 'lucide-react';

export function TraceabilityReportModal({
  isOpen,
  onClose,
  initialQuery = '',
  initialDispositivoId = null,
  initialSolicitudId = null
}) {
  const [query, setQuery] = useState(initialQuery || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [matches, setMatches] = useState({ dispositivos: [], solicitudes: [] });
  const [report, setReport] = useState(null);

  const fetchReport = async (params) => {
    try {
      setLoading(true);
      setError(null);
      const res = await dispositivoService.getReporteTrazabilidad(params);
      setMatches(res?.matches || { dispositivos: [], solicitudes: [] });
      setReport(res?.report || null);
      if (
        !res?.report &&
        (res?.matches?.dispositivos?.length || 0) === 0 &&
        (res?.matches?.solicitudes?.length || 0) === 0 &&
        params.q
      ) {
        setError(`No se encontraron dispositivos ni solicitudes para "${params.q}".`);
      }
    } catch (err) {
      setError(err.message || 'Error consultando el reporte de trazabilidad');
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (initialDispositivoId) {
      setQuery(initialQuery || '');
      fetchReport({ dispositivoId: initialDispositivoId });
    } else if (initialSolicitudId) {
      setQuery(initialQuery || `#${initialSolicitudId}`);
      fetchReport({ solicitudId: initialSolicitudId });
    } else if (initialQuery) {
      setQuery(initialQuery);
      fetchReport({ q: initialQuery });
    } else {
      setQuery('');
      setReport(null);
      setMatches({ dispositivos: [], solicitudes: [] });
    }
  }, [isOpen, initialDispositivoId, initialSolicitudId, initialQuery]);

  const handleSearch = (e) => {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) return;
    fetchReport({ q: clean });
  };

  const handleExportPdf = () => {
    if (!report) return;
    generateEntityTraceabilityPdf(report, resolveMediaUrl);
    const label = report.dispositivo
      ? `Dispositivo #${report.dispositivo.IDDispositivo} (${report.dispositivo.Clasificacion} · S/N: ${report.dispositivo.NumeroSerie} · UUID: ${report.dispositivo.UUID || 'N/A'})`
      : `Solicitud #${report.solicitud_principal?.IDSolicitud || 'N/A'}`;
    auditoriaService
      .registrarEvento({
        TablaAfectada: 'Reporte',
        AccionRealizada: 'EXPORT',
        Detalle: `Generación de expediente PDF individual de trazabilidad: ${label}`
      })
      .catch(() => {});
  };

  const handleExportCsv = () => {
    if (!report) return;
    exportEntityTraceabilityCsv(report);
    const label = report.dispositivo
      ? `Dispositivo #${report.dispositivo.IDDispositivo} (${report.dispositivo.Clasificacion} · S/N: ${report.dispositivo.NumeroSerie})`
      : `Solicitud #${report.solicitud_principal?.IDSolicitud || 'N/A'}`;
    auditoriaService
      .registrarEvento({
        TablaAfectada: 'Reporte',
        AccionRealizada: 'EXPORT',
        Detalle: `Exportación de expediente CSV individual de trazabilidad: ${label}`
      })
      .catch(() => {});
  };

  const disp = report?.dispositivo || null;
  const metricas = report?.metricas || {};
  const imgUrl = disp?.ImagenURL ? resolveMediaUrl(disp.ImagenURL) : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Reporte Detallado de Trazabilidad Individual"
      subtitle="Busca por nombre de dispositivo, UUID, número de serie o # de solicitud para ver proceso, métricas y auditoría"
      maxWidth="max-w-4xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cerrar
          </Button>
          {report && (
            <>
              <Button variant="outline" icon={Download} onClick={handleExportCsv}>
                Exportar CSV
              </Button>
              <Button variant="primary" icon={Printer} onClick={handleExportPdf}>
                Generar / Imprimir PDF
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="space-y-4 text-xs">
        {/* Buscador universal */}
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ej. Laptop Dell, UUID (8 primeros dígitos o completo), S/N o # de Solicitud..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:border-[#001d4a]"
            />
          </div>
          <Button type="submit" variant="primary" loading={loading}>
            Buscar Expediente
          </Button>
        </form>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
            {error}
          </div>
        )}

        {/* Coincidencias múltiples clicables */}
        {!loading &&
          !report &&
          ((matches.dispositivos?.length || 0) > 0 || (matches.solicitudes?.length || 0) > 0) && (
            <div className="space-y-3">
              {matches.dispositivos?.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#001d4a]">
                    Dispositivos encontrados ({matches.dispositivos.length}) — selecciona uno:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {matches.dispositivos.map((d) => (
                      <button
                        key={d.IDDispositivo}
                        type="button"
                        onClick={() => fetchReport({ dispositivoId: d.IDDispositivo })}
                        className="p-2.5 rounded-xl border border-slate-200 bg-white hover:border-[#910048] hover:bg-[#FDF2F7]/40 text-left flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-lg bg-[#001d4a] overflow-hidden shrink-0 flex items-center justify-center">
                          {d.ImagenURL ? (
                            <img src={resolveMediaUrl(d.ImagenURL)} alt={d.Clasificacion} className="w-full h-full object-cover" />
                          ) : (
                            <Cpu className="w-4 h-4 text-[#EAAA00]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-extrabold text-[#001d4a] truncate">{d.Clasificacion}</p>
                          <p className="font-mono text-[10px] text-[#910048] truncate">
                            S/N: {d.NumeroSerie} {d.UUID ? `· ${d.UUID.slice(0, 8)}...` : ''}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matches.solicitudes?.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#001d4a]">
                    Solicitudes encontradas ({matches.solicitudes.length}) — selecciona una:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {matches.solicitudes.map((s) => (
                      <button
                        key={s.IDSolicitud}
                        type="button"
                        onClick={() => fetchReport({ solicitudId: s.IDSolicitud })}
                        className="p-2.5 rounded-xl border border-slate-200 bg-white hover:border-[#001d4a] hover:bg-[#EFF4FB] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="font-extrabold text-[#001d4a]">
                            Solicitud #{s.IDSolicitud} · {s.NombreCentro}
                          </p>
                          <p className="text-[10px] text-slate-500 truncate">
                            {s.DispositivoClasificacion ? `Equipo: ${s.DispositivoClasificacion}` : 'Sin equipo vinculado'}
                          </p>
                        </div>
                        <StatusBadge status={s.Estado} />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

        {loading && <Spinner size="lg" className="h-44" />}

        {/* Expediente Completo Consolidado */}
        {!loading && report && (
          <div className="space-y-4">
            {/* Cabecera del equipo o solicitud */}
            <div className="rounded-2xl bg-[#001d4a] text-white p-4 flex flex-col sm:flex-row sm:items-center gap-4 border-b-4 border-[#EAAA00]">
              {disp && (
                <div className="w-20 h-20 rounded-xl bg-white/10 border border-white/20 overflow-hidden shrink-0 flex items-center justify-center">
                  {imgUrl ? (
                    <img src={imgUrl} alt={disp.Clasificacion} className="w-full h-full object-cover" />
                  ) : (
                    <Cpu className="w-9 h-9 text-[#EAAA00]" />
                  )}
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-black text-white truncate">
                    {disp ? disp.Clasificacion : `Solicitud Logística #${report.solicitud_principal?.IDSolicitud}`}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EAAA00] text-slate-950 font-black text-[10px]">
                    Avance: {metricas.progreso_ciclo_pct || 0}% · {metricas.etapa_actual}
                  </span>
                </div>
                {disp && (
                  <>
                    <p className="font-mono text-[11px] text-[#FDE68A] break-all">
                      UUID: {disp.UUID || 'N/A'} · Serie: {disp.NumeroSerie} · Lote: {disp.CodigoLote}
                    </p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-200">
                      <span><strong>Marca:</strong> {disp.NombreMarca}</span>
                      <span><strong>Categoría:</strong> {disp.NombreCategoria}</span>
                      <span><strong>Condición:</strong> {disp.NombreCondicion}</span>
                      <span><strong>Centro:</strong> {disp.NombreCentro}</span>
                      <span><strong>Tratamiento:</strong> {disp.NombreTratamiento || 'Pendiente'}</span>
                    </div>
                  </>
                )}
                <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-[#EAAA00] transition-all"
                    style={{ width: `${metricas.progreso_ciclo_pct || 0}%` }}
                  />
                </div>
              </div>
            </div>

            {/* 4 KPIs del equipo/proceso */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#EFF4FB] border border-[#001d4a]/15 p-3">
                <span className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1">
                  <Scale className="w-3 h-3 text-[#001d4a]" /> Peso RAEE
                </span>
                <p className="text-lg font-black font-mono text-[#001d4a] mt-0.5">
                  {Number(metricas.peso_kg || 0).toFixed(2)} kg
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                <span className="text-[10px] font-bold uppercase text-emerald-700 flex items-center gap-1">
                  <Leaf className="w-3 h-3" /> CO₂ Evitado (ODS 13)
                </span>
                <p className="text-lg font-black font-mono text-emerald-900 mt-0.5">
                  {Number(metricas.co2_evitado_kg || 0).toFixed(2)} kg
                </p>
                <p className="text-[10px] text-emerald-700">≈ {metricas.arboles_equivalentes || 0} árboles/año</p>
              </div>
              <div className="rounded-xl bg-[#FDF2F7] border border-[#910048]/20 p-3">
                <span className="text-[10px] font-bold uppercase text-[#910048] flex items-center gap-1">
                  <DollarSign className="w-3 h-3" /> Costo Tratamiento
                </span>
                <p className="text-lg font-black font-mono text-[#001d4a] mt-0.5">
                  ${Number(metricas.costo_tratamiento_usd || 0).toFixed(2)}
                </p>
                <p className="text-[10px] text-slate-500">{metricas.total_evaluaciones || 0} evaluación(es)</p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <span className="text-[10px] font-bold uppercase text-slate-600 flex items-center gap-1">
                  <HardDrive className="w-3 h-3 text-[#910048]" /> Evidencias &amp; Trazas
                </span>
                <p className="text-lg font-black font-mono text-[#001d4a] mt-0.5">
                  {metricas.total_evidencias_s3 || 0} S3
                </p>
                <p className="text-[10px] text-slate-500">
                  {metricas.total_movimientos || 0} mov. · {metricas.total_eventos_auditoria || 0} logs
                </p>
              </div>
            </div>

            {/* Solicitudes y Movimientos */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
              <h4 className="font-extrabold text-[#001d4a] flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-[#910048]" />
                Proceso Logístico y Solicitudes ({report.solicitudes?.length || 0})
              </h4>
              {!report.solicitudes?.length ? (
                <p className="text-slate-400 italic">Este equipo aún no tiene solicitudes de retiro vinculadas.</p>
              ) : (
                <div className="space-y-2">
                  {report.solicitudes.map((s) => (
                    <div key={s.IDSolicitud} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#001d4a]">
                          Solicitud #{s.IDSolicitud} · {s.NombreCentro}
                        </span>
                        <StatusBadge status={s.Estado} />
                      </div>
                      {s.UUID && <p className="font-mono text-[10px] text-slate-500">UUID: {s.UUID}</p>}
                      {s.movimientos?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {s.movimientos.map((m) => (
                            <span
                              key={m.IDMovimiento}
                              className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-semibold text-slate-700"
                            >
                              {m.Tipo} ({new Date(m.Fecha).toLocaleDateString()})
                              {m.NombreTransportista ? ` · ${m.NombreTransportista}` : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Evaluaciones Técnicas + S3 */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
              <h4 className="font-extrabold text-[#001d4a] flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-[#910048]" />
                Evaluaciones Técnicas &amp; Evidencias Amazon S3 ({report.evaluaciones?.length || 0})
              </h4>
              {!report.evaluaciones?.length ? (
                <p className="text-slate-400 italic">No registra evaluaciones técnicas todavía.</p>
              ) : (
                <div className="space-y-2">
                  {report.evaluaciones.map((ev) => (
                    <div key={ev.IDEvaluacion} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#001d4a]">
                          Evaluación #{ev.IDEvaluacion} · {ev.FechaEvaluacion}
                        </span>
                        <span className="font-mono font-bold text-[#910048]">
                          ${Number(ev.CostoEstimado || 0).toFixed(2)} USD
                        </span>
                      </div>
                      <p className="text-slate-600">{ev.Diagnostico}</p>
                      {ev.evidencias?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {ev.evidencias.map((f) => (
                            <a
                              key={f.IDEvidencia}
                              href={resolveMediaUrl(f.RutaURL_S3)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EFF4FB] text-[#001d4a] border border-[#001d4a]/20 font-semibold text-[10px] hover:bg-[#001d4a] hover:text-white transition-colors"
                            >
                              <FileText className="w-3 h-3" />
                              {f.Tipo || 'Evidencia S3'}
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Inventario & Alertas */}
            {(report.inventario?.length > 0 || report.alertas?.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                  <h4 className="font-extrabold text-[#001d4a] flex items-center gap-1.5">
                    <Warehouse className="w-4 h-4 text-[#001d4a]" />
                    Inventario ({report.inventario?.length || 0})
                  </h4>
                  {report.inventario?.map((inv) => (
                    <p key={inv.IDInventario} className="text-[11px] text-slate-600">
                      Ubicación: <strong>{inv.UbicacionFisica || inv.CodigoUbicacion || `#${inv.IDInventario}`}</strong> · {inv.NombreCentro}
                    </p>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                  <h4 className="font-extrabold text-[#910048] flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-[#910048]" />
                    Alertas Relacionadas ({report.alertas?.length || 0})
                  </h4>
                  {!report.alertas?.length ? (
                    <p className="text-[11px] text-slate-400 italic">Sin alertas activas.</p>
                  ) : (
                    report.alertas.map((al) => (
                      <p key={al.IDAlerta} className="text-[11px] text-slate-700">
                        • {al.Mensaje} ({al.Resuelta ? 'Resuelta' : 'Activa'})
                      </p>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Auditoría Forense (IP y Zona) */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
              <h4 className="font-extrabold text-[#001d4a] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#001d4a]" />
                Auditoría Forense Relacionada (Quién, Cuándo e IP) ({report.auditoria?.length || 0})
              </h4>
              {!report.auditoria?.length ? (
                <p className="text-slate-400 italic">Sin registros de auditoría específicos.</p>
              ) : (
                <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                  {report.auditoria.map((a) => (
                    <div key={a.IDAuditoria} className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#001d4a]">
                          #{a.IDAuditoria} · {a.AccionRealizada} ({a.TablaAfectada})
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {a.FechaHora ? new Date(a.FechaHora).toLocaleString() : '—'}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-0.5 break-words">{a.Detalle}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default TraceabilityReportModal;
