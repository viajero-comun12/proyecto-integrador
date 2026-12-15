import React, { useState, useEffect, useMemo } from 'react';
import { solicitudService, movimientoService } from '../services/solicitudService';
import { catalogoService } from '../services/catalogoService';
import { dispositivoService, resolveMediaUrl } from '../services/dispositivoService';
import Card from '../components/atomos/Card';
import Button from '../components/atomos/Button';
import StatusBadge from '../components/moleculas/StatusBadge';
import WaveStatCard from '../components/moleculas/WaveStatCard';
import DataTable from '../components/organismos/DataTable';
import SolicitudFormModal from '../components/organismos/SolicitudFormModal';
import LogisticsMiniMap from '../components/organismos/LogisticsMiniMap';
import TraceabilityReportModal from '../components/organismos/TraceabilityReportModal';
import Modal from '../components/moleculas/Modal';
import ConfirmDialog from '../components/moleculas/ConfirmDialog';
import { Spinner } from '../components/atomos/Alert';
import {
  Truck,
  Plus,
  CheckCircle,
  CheckCircle2,
  MapPin,
  Clock,
  Trash2,
  LayoutGrid,
  List,
  ArrowRight,
  PackageCheck,
  User,
  Eye,
  Cpu,
  Scale,
  Link2,
  FileText
} from 'lucide-react';

const FLOW_STEPS = ['Pendiente', 'En Recolección', 'Recepcionada', 'Completada'];

function canonicalEstado(raw = '') {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'pendiente') return 'Pendiente';
  if (s === 'en proceso' || s === 'en recoleccion' || s === 'en recolección') return 'En Recolección';
  if (s === 'recepcionada') return 'Recepcionada';
  if (s === 'completada') return 'Completada';
  return raw || 'Pendiente';
}

function getStepIndex(estado) {
  const idx = FLOW_STEPS.indexOf(canonicalEstado(estado));
  return idx >= 0 ? idx : 0;
}

export function SolicitudesPage() {
  const [solicitudes, setSolicitudes] = useState([]);
  const [centros, setCentros] = useState([]);
  const [dispositivos, setDispositivos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterEstado, setFilterEstado] = useState('');
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'

  // Modales y feedback
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [detailSolicitud, setDetailSolicitud] = useState(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [solicitudToDelete, setSolicitudToDelete] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState(null);
  const [reportModal, setReportModal] = useState({ open: false, solicitudId: null, query: '' });

  const loadData = async () => {
    try {
      setLoading(true);
      const [sols, catRes, dispRes] = await Promise.all([
        solicitudService.getAll(filterEstado),
        catalogoService.getAll(),
        dispositivoService.getAll().catch(() => [])
      ]);
      setSolicitudes(sols || []);
      setCentros(catRes?.centros || []);
      setDispositivos(Array.isArray(dispRes) ? dispRes : dispRes?.data || []);
    } catch (err) {
      console.error('Error cargando solicitudes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterEstado]);

  const stats = useMemo(() => {
    const total = solicitudes.length;
    let enCurso = 0;
    let recepcionadas = 0;
    let completadas = 0;
    for (const s of solicitudes) {
      const c = canonicalEstado(s.Estado);
      if (c === 'Pendiente' || c === 'En Recolección') enCurso += 1;
      else if (c === 'Recepcionada') recepcionadas += 1;
      else if (c === 'Completada') completadas += 1;
    }
    return { total, enCurso, recepcionadas, completadas };
  }, [solicitudes]);

  const handleCreateSolicitud = async (formData) => {
    try {
      setActionLoading(true);
      await solicitudService.create(formData);
      await loadData();
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenDetail = async (sol) => {
    try {
      setStatusFeedback(null);
      const full = await solicitudService.getById(sol.IDSolicitud);
      setDetailSolicitud(full);
      setIsDetailOpen(true);
    } catch (err) {
      console.error('Error cargando detalle:', err);
    }
  };

  const handleChangeEstado = async (idSolicitud, nuevoEstado) => {
    try {
      setActionLoading(true);
      setStatusFeedback(null);
      await solicitudService.update(idSolicitud, { Estado: nuevoEstado });
      await loadData();
      if (detailSolicitud && detailSolicitud.IDSolicitud === idSolicitud) {
        const full = await solicitudService.getById(idSolicitud);
        setDetailSolicitud(full);
      }
      setStatusFeedback(`Estado actualizado correctamente a "${nuevoEstado}".`);
    } catch (err) {
      alert(err.message || 'Error actualizando el estado de la solicitud');
    } finally {
      setActionLoading(false);
    }
  };

  const handleLinkDispositivo = async (idSolicitud, idDispositivo) => {
    if (!idDispositivo) return;
    try {
      setActionLoading(true);
      setStatusFeedback(null);
      await solicitudService.update(idSolicitud, { IDDispositivo: Number(idDispositivo) });
      await loadData();
      if (detailSolicitud && detailSolicitud.IDSolicitud === idSolicitud) {
        const full = await solicitudService.getById(idSolicitud);
        setDetailSolicitud(full);
      }
      setStatusFeedback('Dispositivo RAEE vinculado correctamente a esta solicitud.');
    } catch (err) {
      alert(err.message || 'Error vinculando dispositivo');
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmRecepcion = async (idSolicitud) => {
    try {
      setActionLoading(true);
      setStatusFeedback(null);
      await movimientoService.confirmarRecepcion({ IDSolicitud: idSolicitud });
      await loadData();
      if (detailSolicitud && detailSolicitud.IDSolicitud === idSolicitud) {
        const full = await solicitudService.getById(idSolicitud);
        setDetailSolicitud(full);
      }
      setStatusFeedback('Recepción confirmada en planta y registrada en el historial.');
    } catch (err) {
      alert(err.message || 'Error confirmando la recepción');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!solicitudToDelete) return;
    try {
      setActionLoading(true);
      await solicitudService.delete(solicitudToDelete.IDSolicitud);
      setIsConfirmOpen(false);
      setSolicitudToDelete(null);
      await loadData();
    } finally {
      setActionLoading(false);
    }
  };

  const columns = [
    {
      header: 'ID / UUID Custodia',
      key: 'IDSolicitud',
      render: (val, row) => (
        <div>
          <span className="font-mono font-extrabold text-[#001d4a]">#{val}</span>
          {row.UUID && (
            <span className="font-mono text-[10px] text-emerald-700/80 font-semibold block" title={row.UUID}>
              {row.UUID.substring(0, 8)}...
            </span>
          )}
        </div>
      )
    },
    {
      header: 'Fecha',
      key: 'FechaCreacion',
      render: (val) => (
        <span className="text-xs text-slate-600 font-mono">
          {new Date(val).toLocaleDateString()}
        </span>
      )
    },
    {
      header: 'Solicitante',
      key: 'NombreUsuario',
      render: (val, row) => (
        <div>
          <span className="text-xs font-bold text-slate-800">{val}</span>
          <p className="text-[11px] text-slate-400">{row.CorreoUsuario}</p>
        </div>
      )
    },
    {
      header: 'Centro Receptor',
      key: 'NombreCentro',
      render: (val, row) => (
        <div>
          <span className="text-xs font-bold text-[#001d4a]">{val}</span>
          <p className="text-[11px] text-slate-400 truncate max-w-xs">{row.DireccionCentro}</p>
        </div>
      )
    },
    {
      header: 'Estado',
      key: 'Estado',
      render: (val) => <StatusBadge status={canonicalEstado(val)} />
    },
    {
      header: 'Movimientos',
      key: 'TotalMovimientos',
      render: (val) => (
        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 font-bold text-slate-700">
          {val} eventos
        </span>
      )
    },
    {
      header: 'Acciones',
      align: 'right',
      render: (_, row) => {
        const canon = canonicalEstado(row.Estado);
        return (
          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => handleOpenDetail(row)}
              className="p-1.5 text-slate-500 hover:text-[#001d4a] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              title="Ver seguimiento y avance manual"
            >
              <Eye className="w-4 h-4" />
            </button>
            {canon !== 'Recepcionada' && canon !== 'Completada' && (
              <Button
                size="sm"
                variant="outline"
                icon={CheckCircle}
                onClick={() => handleConfirmRecepcion(row.IDSolicitud)}
                className="text-xs py-1"
              >
                Recepción
              </Button>
            )}
            {canon === 'Recepcionada' && (
              <Button
                size="sm"
                variant="primary"
                icon={CheckCircle}
                onClick={() => handleChangeEstado(row.IDSolicitud, 'Completada')}
                className="text-xs py-1"
              >
                Completar
              </Button>
            )}
            <button
              onClick={() => {
                setSolicitudToDelete(row);
                setIsConfirmOpen(true);
              }}
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
              title="Eliminar Solicitud"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        );
      }
    }
  ];

  const activeCanonDetail = detailSolicitud ? canonicalEstado(detailSolicitud.Estado) : '';

  return (
    <div className="space-y-5 sm:space-y-6">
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
              <Truck className="w-3 h-3" />
              Logística &amp; Custodia · Quito
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
              Solicitudes y <span className="text-[#EAAA00]">Logística RAEE</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/95">
              Programa recolecciones, controla el avance paso a paso de cada trámite y monitorea la ruta de custodia.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setReportModal({ open: true, solicitudId: null, query: '' })}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-extrabold bg-white/15 hover:bg-white text-white hover:text-[#001d4a] border border-white/25 transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              Reporte por Equipo / Solicitud
            </button>
            <button
              type="button"
              onClick={() => setIsFormOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-[#EAAA00] hover:bg-[#d99b00] text-slate-950 shadow-md transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nueva Solicitud de Retiro
            </button>
          </div>
        </div>
      </section>

      {/* 2. TARJETAS RESUMEN CON ONDAS ANIMADAS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <WaveStatCard
          icon={Truck}
          theme="maroon"
          label="Solicitudes Listadas"
          value={stats.total}
          unit="órdenes"
          subtext={filterEstado ? `Filtro: ${filterEstado}` : 'Historial logístico activo'}
          tooltip="Total de solicitudes de retiro visibles con el filtro actual."
        />
        <WaveStatCard
          icon={Clock}
          theme="gold"
          label="Pendientes / En Ruta"
          value={stats.enCurso}
          unit="activas"
          subtext="Requieren seguimiento operativo"
          tooltip="Solicitudes en etapa Pendiente o En Recolección pendientes de recepción en planta."
        />
        <WaveStatCard
          icon={PackageCheck}
          theme="navy"
          label="Recepcionadas"
          value={stats.recepcionadas}
          unit="en planta"
          subtext="Listas para cierre técnico"
          tooltip="Solicitudes que ya cuentan con ingreso físico confirmado en el centro receptor."
        />
        <WaveStatCard
          icon={CheckCircle2}
          theme="emerald"
          label="Completadas"
          value={stats.completadas}
          unit="cerradas"
          subtext="Cadena de custodia finalizada"
          tooltip="Solicitudes completadas con trazabilidad cerrada y notificación SNS."
        />
      </section>

      {/* 3. BARRA DE FILTROS Y SELECTOR DE VISTA */}
      <Card bodyClassName="p-3.5 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {['', ...FLOW_STEPS].map((st) => (
              <button
                key={st || 'all'}
                type="button"
                onClick={() => setFilterEstado(st)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  filterEstado === st
                    ? 'bg-[#910048] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st || 'Todas'}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                viewMode === 'cards' ? 'bg-[#001d4a] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Tarjetas
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                viewMode === 'table' ? 'bg-[#001d4a] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Tabla
            </button>
          </div>
        </div>
      </Card>

      {/* 4. LISTADO: TARJETAS INTERACTIVAS CON BARRA DE PROGRESO O TABLA */}
      {viewMode === 'cards' ? (
        loading ? (
          <Spinner size="lg" className="h-56" />
        ) : solicitudes.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
            <Truck className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No hay solicitudes con este filtro</p>
            <p className="text-xs text-slate-500">Crea una nueva solicitud de retiro o selecciona "Todas".</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {solicitudes.map((sol) => {
              const canon = canonicalEstado(sol.Estado);
              const stepIdx = getStepIndex(canon);
              const nextStep = stepIdx < FLOW_STEPS.length - 1 ? FLOW_STEPS[stepIdx + 1] : null;
              const progressPct = Math.round(((stepIdx + 1) / FLOW_STEPS.length) * 100);

              return (
                <article
                  key={sol.IDSolicitud}
                  onClick={() => handleOpenDetail(sol)}
                  className="group rounded-2xl bg-white border border-slate-200/85 hover:border-[#910048]/40 p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-4 cursor-pointer"
                >
                  {/* Header de tarjeta */}
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-base text-[#001d4a]">
                            Solicitud #{sol.IDSolicitud}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {new Date(sol.FechaCreacion).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <User className="w-3 h-3 text-[#910048]" />
                          {sol.NombreUsuario}
                        </p>
                      </div>
                      <StatusBadge status={canon} />
                    </div>

                    {/* Mini-display del Dispositivo RAEE vinculado */}
                    {sol.IDDispositivo ? (
                      <div className="rounded-xl bg-[#EFF4FB] border border-[#001d4a]/15 p-2.5 flex items-center gap-2.5">
                        <div className="w-11 h-11 rounded-lg bg-[#001d4a] overflow-hidden shrink-0 flex items-center justify-center">
                          {sol.DispositivoImagen ? (
                            <img
                              src={resolveMediaUrl(sol.DispositivoImagen)}
                              alt={sol.DispositivoClasificacion || 'Equipo RAEE'}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Cpu className="w-5 h-5 text-[#EAAA00]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 text-[11px]">
                          <p className="font-extrabold text-[#001d4a] truncate">
                            {sol.DispositivoClasificacion || `Dispositivo #${sol.IDDispositivo}`}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-600">
                            {sol.DispositivoSerie && (
                              <span className="font-mono font-bold text-[#910048]">S/N: {sol.DispositivoSerie}</span>
                            )}
                            {sol.DispositivoMarca && <span>· {sol.DispositivoMarca}</span>}
                            {sol.DispositivoPesoKg != null && (
                              <span className="font-mono font-bold text-emerald-700">
                                · {Number(sol.DispositivoPesoKg).toFixed(1)} kg
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-amber-50/70 border border-dashed border-amber-300 px-3 py-2 text-[11px] text-amber-900 flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                        <span>Sin dispositivo vinculado · Haz clic para asociar un equipo</span>
                      </div>
                    )}

                    {/* Destino */}
                    <div className="rounded-xl bg-slate-50 border border-slate-200/75 p-3 text-xs space-y-1">
                      <div className="flex items-center gap-1.5 font-extrabold text-[#001d4a]">
                        <MapPin className="w-3.5 h-3.5 text-[#910048] shrink-0" />
                        <span className="truncate">{sol.NombreCentro}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate pl-5">{sol.DireccionCentro}</p>
                    </div>

                    {/* Barra visual de progreso logístico */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-slate-600">
                          Avance ({stepIdx + 1}/{FLOW_STEPS.length})
                        </span>
                        <span className="font-mono text-[#910048]">{progressPct}%</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {FLOW_STEPS.map((st, idx) => (
                          <div key={st} className="space-y-1">
                            <div
                              className={`h-1.5 rounded-full transition-colors ${
                                idx <= stepIdx
                                  ? idx === FLOW_STEPS.length - 1
                                    ? 'bg-emerald-500'
                                    : 'bg-[#910048]'
                                  : 'bg-slate-200'
                              }`}
                            />
                            <span
                              className={`block text-[9px] font-semibold truncate text-center ${
                                idx === stepIdx ? 'text-[#001d4a] font-extrabold' : 'text-slate-400'
                              }`}
                            >
                              {st.replace('En ', '')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Footer con acción rápida */}
                  <div
                    className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="text-[11px] font-semibold text-slate-500">
                      {sol.TotalMovimientos || 0} movimiento(s)
                    </span>

                    <div className="flex items-center gap-1.5">
                      {nextStep ? (
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => handleChangeEstado(sol.IDSolicitud, nextStep)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-extrabold bg-[#001d4a] hover:bg-[#910048] text-white transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Avanzar a {nextStep.replace('En ', '')}
                          <ArrowRight className="w-3 h-3 text-[#EAAA00]" />
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Finalizada
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setSolicitudToDelete(sol);
                          setIsConfirmOpen(true);
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Eliminar Solicitud"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        <DataTable
          columns={columns}
          data={solicitudes}
          loading={loading}
          keyField="IDSolicitud"
          onRowClick={handleOpenDetail}
          emptyMessage="No se encontraron solicitudes con el filtro seleccionado."
        />
      )}

      {/* 5. MODAL DE DETALLE CON AVANCE MANUAL + MINIMAPA INTERACTIVO */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title={`Detalle de Solicitud #${detailSolicitud?.IDSolicitud ?? ''}`}
        subtitle={`Estado actual: ${activeCanonDetail}`}
        maxWidth="max-w-2xl"
        footer={
          <>
            {detailSolicitud && (
              <Button
                variant="primary"
                icon={FileText}
                onClick={() =>
                  setReportModal({
                    open: true,
                    solicitudId: detailSolicitud.IDSolicitud,
                    query: `#${detailSolicitud.IDSolicitud}`
                  })
                }
              >
                Informe Integral (PDF / CSV)
              </Button>
            )}
            <Button variant="outline" onClick={() => setIsDetailOpen(false)}>
              Cerrar
            </Button>
          </>
        }
      >
        {detailSolicitud && (
          <div className="space-y-4 text-xs">
            {statusFeedback && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{statusFeedback}</span>
              </div>
            )}

            {detailSolicitud.UUID && (
              <div className="p-2.5 rounded-xl bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded bg-[#EAAA00] text-slate-950 font-extrabold text-[10px] shrink-0">
                    UUID Solicitud
                  </span>
                  <span className="font-mono text-[#FDE68A] font-bold select-all truncate">
                    {detailSolicitud.UUID}
                  </span>
                </div>
                <span className="text-[10px] text-slate-400">Guía Criptográfica RAEE</span>
              </div>
            )}

            {/* Control manual interactivo de avance de estado (corregido) */}
            <div className="p-4 rounded-2xl bg-[#FDF2F7] border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#001d4a]">
                  Avance Manual del Estado de la Solicitud
                </p>
                <StatusBadge status={activeCanonDetail} />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {FLOW_STEPS.map((st, idx) => {
                  const isCurrent = activeCanonDetail === st;
                  const isPast = idx < getStepIndex(activeCanonDetail);
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={actionLoading || isCurrent}
                      onClick={() => handleChangeEstado(detailSolicitud.IDSolicitud, st)}
                      className={`px-3 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer border ${
                        isCurrent
                          ? 'bg-[#910048] text-white border-[#910048] shadow-sm cursor-default'
                          : isPast
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-[#001d4a] hover:text-white hover:border-[#001d4a]'
                      }`}
                    >
                      {isCurrent ? `✓ ${st}` : st}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mini-Display del Dispositivo RAEE Vinculado + Selector rápido */}
            <div className="rounded-2xl bg-[#EFF4FB] border border-[#001d4a]/20 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#001d4a] flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-[#910048]" />
                  Dispositivo RAEE a Retirar
                </span>
                <select
                  aria-label="Vincular o cambiar dispositivo RAEE"
                  value={detailSolicitud.IDDispositivo || ''}
                  disabled={actionLoading}
                  onChange={(e) => handleLinkDispositivo(detailSolicitud.IDSolicitud, e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 max-w-xs"
                >
                  <option value="">— Vincular / cambiar equipo RAEE —</option>
                  {dispositivos.map((d) => (
                    <option key={d.IDDispositivo} value={d.IDDispositivo}>
                      #{d.IDDispositivo} · {d.Clasificacion} ({d.NumeroSerie})
                    </option>
                  ))}
                </select>
              </div>

              {detailSolicitud.IDDispositivo ? (
                <div className="rounded-xl bg-white border border-slate-200 p-3 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="w-20 h-20 rounded-xl bg-[#001d4a] overflow-hidden shrink-0 flex items-center justify-center border border-slate-200">
                    {detailSolicitud.DispositivoImagen ? (
                      <img
                        src={resolveMediaUrl(detailSolicitud.DispositivoImagen)}
                        alt={detailSolicitud.DispositivoClasificacion || 'Equipo RAEE'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Cpu className="w-8 h-8 text-[#EAAA00]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <p className="font-extrabold text-sm text-[#001d4a] truncate">
                        {detailSolicitud.DispositivoClasificacion || `Dispositivo #${detailSolicitud.IDDispositivo}`}
                      </p>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#FDF2F7] text-[#910048] font-extrabold border border-[#910048]/20">
                        S/N: {detailSolicitud.DispositivoSerie || 'N/A'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                      {detailSolicitud.DispositivoMarca && (
                        <span><strong>Marca:</strong> {detailSolicitud.DispositivoMarca}</span>
                      )}
                      {detailSolicitud.DispositivoCategoria && (
                        <span><strong>Categoría:</strong> {detailSolicitud.DispositivoCategoria}</span>
                      )}
                      {detailSolicitud.DispositivoCondicion && (
                        <span><strong>Condición:</strong> {detailSolicitud.DispositivoCondicion}</span>
                      )}
                      {detailSolicitud.DispositivoLote && (
                        <span><strong>Lote:</strong> {detailSolicitud.DispositivoLote}</span>
                      )}
                      <span className="inline-flex items-center gap-1 font-mono font-bold text-emerald-700">
                        <Scale className="w-3 h-3" />
                        {Number(detailSolicitud.DispositivoPesoKg || 0).toFixed(2)} kg
                      </span>
                    </div>
                    {detailSolicitud.DispositivoUUID && (
                      <p className="font-mono text-[10px] text-slate-500 break-all">
                        UUID Equipo: {detailSolicitud.DispositivoUUID}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-600 italic">
                  Esta solicitud aún no tiene un dispositivo vinculado. Selecciona un equipo arriba para enlazar su foto, peso y trazabilidad.
                </p>
              )}
            </div>

            {/* Minimapa interactivo ampliable sincronizado con el estado */}
            <LogisticsMiniMap
              key={`map-${detailSolicitud.IDSolicitud}-${activeCanonDetail}`}
              movimiento={{
                IDMovimiento: detailSolicitud.movimientos?.[detailSolicitud.movimientos.length - 1]?.IDMovimiento || detailSolicitud.IDSolicitud,
                IDSolicitud: detailSolicitud.IDSolicitud,
                Tipo: activeCanonDetail,
                EstadoSolicitud: activeCanonDetail
              }}
            />

            {/* Información de Solicitante y Centro */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <span className="text-slate-400 font-semibold">Solicitante:</span>
                <p className="font-bold text-[#001d4a] text-sm">{detailSolicitud.NombreUsuario}</p>
                <p className="text-slate-500">{detailSolicitud.CorreoUsuario}</p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold">Centro Asignado:</span>
                <p className="font-bold text-[#001d4a] text-sm">{detailSolicitud.NombreCentro}</p>
                <p className="text-slate-500">{detailSolicitud.DireccionCentro}</p>
              </div>
            </div>

            {/* Movimientos Logísticos */}
            <div>
              <h4 className="font-extrabold text-[#001d4a] text-sm mb-2 flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-[#910048]" />
                Movimientos Logísticos Registrados ({detailSolicitud.movimientos?.length || 0})
              </h4>

              {!detailSolicitud.movimientos || detailSolicitud.movimientos.length === 0 ? (
                <p className="text-slate-400 italic">No hay movimientos registrados para esta solicitud.</p>
              ) : (
                <div className="space-y-2">
                  {detailSolicitud.movimientos.map((m) => (
                    <div key={m.IDMovimiento} className="p-3 rounded-xl border border-slate-200 bg-white">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-extrabold text-[#001d4a]">
                          Movimiento #{m.IDMovimiento} · {m.Tipo}
                        </span>
                        <span className="font-mono text-slate-400">
                          {new Date(m.Fecha).toLocaleString()}
                        </span>
                      </div>
                      {String(m.Tipo || '').toLowerCase().includes('recolec') && (
                        <div className="space-y-1 text-slate-600 mt-2 pt-2 border-t border-slate-100">
                          {m.NombreTransportista && (
                            <p><strong className="text-slate-700">Transportista:</strong> {m.NombreTransportista}</p>
                          )}
                          {m.DireccionRecoleccion && (
                            <p><strong className="text-slate-700">Dirección:</strong> {m.DireccionRecoleccion}</p>
                          )}
                          {m.FechaProgramada && (
                            <p><strong className="text-slate-700">Fecha Prog.:</strong> {m.FechaProgramada}</p>
                          )}
                          {m.Observaciones && <p className="italic text-slate-500">"{m.Observaciones}"</p>}
                        </div>
                      )}
                      {String(m.Tipo || '').toLowerCase().includes('recep') && m.FechaRecepcion && (
                        <p className="text-emerald-700 font-semibold mt-1">
                          ✓ Confirmada recepción en planta el {new Date(m.FechaRecepcion).toLocaleString()}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Form Modal */}
      <SolicitudFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleCreateSolicitud}
        centros={centros}
        dispositivos={dispositivos}
        loading={actionLoading}
      />

      {/* Reporte Integral de Trazabilidad Individual */}
      <TraceabilityReportModal
        isOpen={reportModal.open}
        onClose={() => setReportModal({ open: false, solicitudId: null, query: '' })}
        initialSolicitudId={reportModal.solicitudId}
        initialQuery={reportModal.query}
      />

      {/* Confirm Delete */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="¿Eliminar Solicitud?"
        message={`¿Está seguro de eliminar la Solicitud #${solicitudToDelete?.IDSolicitud}? Esta acción también eliminará sus movimientos asociados.`}
        loading={actionLoading}
      />
    </div>
  );
}

export default SolicitudesPage;
