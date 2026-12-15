import React, { useState, useEffect, useMemo } from 'react';
import { auditoriaService } from '../services/centroService';
import { generateAuditPdfReport } from '../services/reportPdf';
import Card from '../components/atomos/Card';
import Badge from '../components/atomos/Badge';
import Button from '../components/atomos/Button';
import InfoTooltip from '../components/atomos/InfoTooltip';
import SearchBar from '../components/moleculas/SearchBar';
import WaveStatCard from '../components/moleculas/WaveStatCard';
import Modal from '../components/moleculas/Modal';
import DataTable from '../components/organismos/DataTable';
import { Spinner } from '../components/atomos/Alert';
import {
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
  MapPin,
  Download,
  Clock,
  Table as TableIcon,
  PlusCircle,
  Edit3,
  Trash2,
  Globe,
  User,
  Database,
  FileText
} from 'lucide-react';
import { getClientOriginMeta, setClientOriginMeta } from '../services/inputNormalizer';

function parseAuditMeta(detalle = '') {
  const raw = String(detalle || '');
  const hasWarning = raw.toUpperCase().includes('ADVERTENCIA FUERA DE ZONA');
  const ipMatch = raw.match(/\[ip:\s*([^|\]]+)/i);
  const opMatch = raw.match(/operador:\s*([^|\]]+)/i);
  const zonaMatch = raw.match(/zona:\s*([^\]]+)/i);
  const cleanSummary = raw
    .replace(/\[ip:[^\]]+\]/gi, '')
    .replace(/\[ADVERTENCIA FUERA DE ZONA:[^\]]+\]/gi, '')
    .trim();

  return {
    hasWarning,
    ip: ipMatch ? ipMatch[1].trim() : null,
    operador: opMatch ? opMatch[1].trim() : null,
    zona: zonaMatch ? zonaMatch[1].trim() : null,
    cleanSummary: cleanSummary || raw || '-'
  };
}

export function AuditoriaPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [serviceError, setServiceError] = useState(null);
  const [filterTabla, setFilterTabla] = useState('');
  const [filterAccion, setFilterAccion] = useState('');
  const [onlyWarnings, setOnlyWarnings] = useState(false);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('timeline'); // 'timeline' | 'table'
  const [selectedLog, setSelectedLog] = useState(null);
  const [originMeta, setOriginMeta] = useState(() => getClientOriginMeta());

  const handleCityChange = (newCity) => {
    setClientOriginMeta({ city: newCity });
    setOriginMeta(getClientOriginMeta());
  };

  const loadData = async () => {
    try {
      setLoading(true);
      setServiceError(null);
      const res = await auditoriaService.getAll({
        tabla: filterTabla,
        accion: filterAccion,
        limit: 100
      });
      setLogs(res || []);
    } catch (err) {
      console.error('Error cargando auditoría:', err);
      setServiceError(err.message || 'El microservicio de Auditoría (Java 17) no está disponible temporalmente.');
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterTabla, filterAccion]);

  const enrichedLogs = useMemo(
    () => logs.map((row) => ({ ...row, _meta: parseAuditMeta(row.Detalle) })),
    [logs]
  );

  const stats = useMemo(() => {
    let inserts = 0;
    let updatesDeletes = 0;
    let warnings = 0;
    for (const l of enrichedLogs) {
      if (l.AccionRealizada === 'INSERT') inserts += 1;
      else updatesDeletes += 1;
      if (l._meta.hasWarning) warnings += 1;
    }
    return {
      total: enrichedLogs.length,
      inserts,
      updatesDeletes,
      warnings
    };
  }, [enrichedLogs]);

  const visibleLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedLogs.filter((row) => {
      if (onlyWarnings && !row._meta.hasWarning) return false;
      if (q) {
        const hay = `${row.IDAuditoria} ${row.TablaAfectada} ${row.AccionRealizada} ${row.NombreUsuario || ''} ${row.Detalle || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedLogs, onlyWarnings, search]);

  const handleExportCsv = () => {
    if (!visibleLogs.length) return;
    const rows = [
      ['IDAuditoria', 'FechaHora', 'Usuario', 'Rol', 'TablaAfectada', 'Accion', 'IP', 'Zona', 'FueraDeZona', 'Detalle'],
      ...visibleLogs.map((l) => [
        l.IDAuditoria,
        l.FechaHora,
        l.NombreUsuario || 'Sistema',
        l.NombreRol || '',
        l.TablaAfectada,
        l.AccionRealizada,
        l._meta.ip || '',
        l._meta.zona || '',
        l._meta.hasWarning ? 'SI' : 'NO',
        l.Detalle || ''
      ])
    ];
    const csv = '\uFEFF' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `EcoRAEE_Auditoria_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    auditoriaService
      .registrarEvento({
        TablaAfectada: 'Reporte',
        AccionRealizada: 'EXPORT',
        Detalle: `Exportación CSV de Auditoría Forense (${visibleLogs.length} registros)`
      })
      .catch(() => {});
  };

  const handleExportPdf = () => {
    if (!visibleLogs.length) return;
    generateAuditPdfReport(visibleLogs, stats);
    auditoriaService
      .registrarEvento({
        TablaAfectada: 'Reporte',
        AccionRealizada: 'EXPORT',
        Detalle: `Generación PDF de Auditoría Forense (${visibleLogs.length} registros)`
      })
      .catch(() => {});
  };

  const columns = [
    {
      header: 'ID Log',
      key: 'IDAuditoria',
      render: (val) => <span className="font-mono font-extrabold text-[#001d4a]">#{val}</span>
    },
    {
      header: 'Fecha y Hora',
      key: 'FechaHora',
      render: (val) => (
        <span className="font-mono text-xs text-slate-500">
          {new Date(val).toLocaleString()}
        </span>
      )
    },
    {
      header: 'Usuario Responsable',
      key: 'NombreUsuario',
      render: (val, row) => (
        <div>
          <span className="text-xs font-bold text-slate-800">{val || 'Sistema Automático'}</span>
          {row.NombreRol && <p className="text-[10px] text-slate-400">{row.NombreRol}</p>}
        </div>
      )
    },
    {
      header: 'Tabla EER',
      key: 'TablaAfectada',
      render: (val) => (
        <span className="text-xs font-mono font-bold text-[#001d4a] bg-[#EFF4FB] px-2 py-0.5 rounded-md">
          {val}
        </span>
      )
    },
    {
      header: 'Acción',
      key: 'AccionRealizada',
      render: (val) => {
        const variant = val === 'INSERT' ? 'success' : (val === 'UPDATE' || val === 'EXPORT') ? 'info' : 'danger';
        return <Badge variant={variant}>{val}</Badge>;
      }
    },
    {
      header: 'Detalle y Origen (IP / Zona)',
      key: 'Detalle',
      render: (_, row) => {
        const meta = row._meta;
        return (
          <div className="space-y-1 max-w-lg">
            {meta.hasWarning && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-300">
                <AlertTriangle className="w-3 h-3" />
                Fuera de zona designada
              </span>
            )}
            <p className={`text-xs leading-snug ${meta.hasWarning ? 'text-rose-900 font-semibold' : 'text-slate-600'}`}>
              {meta.cleanSummary}
            </p>
            {(meta.ip || meta.zona) && (
              <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                {meta.ip && <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">IP: {meta.ip}</span>}
                {meta.zona && <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">Zona: {meta.zona}</span>}
              </div>
            )}
          </div>
        );
      }
    }
  ];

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
              <ShieldCheck className="w-3 h-3" />
              Microservicio Java 17 + HikariCP · Cumplimiento Inmutable
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
              Auditoría y <span className="text-[#EAAA00]">Trazabilidad Forense</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/95">
              Registro inmutable de cada operación con control de IP, operador, zona autorizada de Quito y alertas automáticas de acceso fuera de área.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-extrabold bg-white/15 hover:bg-white text-white hover:text-[#001d4a] border border-white/25 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Actualizar
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!visibleLogs.length}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold bg-[#EAAA00] hover:bg-[#d99b00] text-slate-950 shadow-md transition-all hover:-translate-y-0.5 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Exportar CSV
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={!visibleLogs.length}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold bg-[#910048] hover:bg-[#720038] text-white border border-white/25 shadow-md transition-all hover:-translate-y-0.5 cursor-pointer disabled:opacity-50"
            >
              <FileText className="w-4 h-4 text-[#EAAA00]" />
              Generar PDF
            </button>
          </div>
        </div>
      </section>

      {/* 2. 4 TARJETAS WAVE STAT CARDS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <WaveStatCard
          icon={ShieldCheck}
          theme="navy"
          label="Eventos Auditados"
          value={stats.total}
          unit="logs"
          subtext="Consultados desde Java 17"
          tooltip="Total de transacciones inmutables registradas en la entidad Auditoria."
          onClick={() => {
            setFilterAccion('');
            setOnlyWarnings(false);
          }}
        />
        <WaveStatCard
          icon={PlusCircle}
          theme="emerald"
          label="Altas (INSERT)"
          value={stats.inserts}
          unit="registros"
          subtext="Nuevos ingresos trazables"
          tooltip="Operaciones de creación de dispositivos, lotes, evaluaciones o solicitudes."
          onClick={() => {
            setOnlyWarnings(false);
            setFilterAccion('INSERT');
          }}
        />
        <WaveStatCard
          icon={Edit3}
          theme="gold"
          label="Cambios / Bajas"
          value={stats.updatesDeletes}
          unit="eventos"
          subtext="UPDATE y DELETE auditados"
          tooltip="Modificaciones de estado, actualizaciones de catálogo o eliminaciones."
          onClick={() => {
            setOnlyWarnings(false);
            setFilterAccion('UPDATE');
          }}
        />
        <WaveStatCard
          icon={AlertTriangle}
          theme="maroon"
          label="Alertas Fuera de Zona"
          value={stats.warnings}
          unit="avisos"
          subtext={stats.warnings > 0 ? 'Clic para inspeccionar' : 'Todo dentro de Quito'}
          tooltip="Operaciones detectadas con IP externa o ciudad fuera de las zonas autorizadas de Quito."
          onClick={() => setOnlyWarnings((v) => !v)}
        />
      </section>

      {/* 3. BARRA INTERACTIVA DE FILTROS, BÚSQUEDA Y ZONA DECLARADA */}
      <Card bodyClassName="p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <SearchBar
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
              placeholder="Buscar por usuario, IP, zona, tabla o detalle..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterTabla}
              onChange={(e) => setFilterTabla(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
            >
              <option value="">Todas las Tablas EER</option>
              {['Dispositivo', 'Solicitud', 'Movimiento', 'EvaluacionTecnica', 'Evidencia', 'Reporte', 'Centro', 'Inventario', 'Alerta', 'ResultadoFlujo', 'Lote', 'Usuario'].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('timeline')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                  viewMode === 'timeline' ? 'bg-[#001d4a] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                Timeline
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                  viewMode === 'table' ? 'bg-[#001d4a] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                Tabla
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
          {/* Píldoras de acción */}
          <div className="flex flex-wrap items-center gap-1.5">
            {['', 'INSERT', 'UPDATE', 'DELETE', 'EXPORT'].map((ac) => (
              <button
                key={ac || 'all'}
                type="button"
                onClick={() => {
                  setOnlyWarnings(false);
                  setFilterAccion(ac);
                }}
                className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                  !onlyWarnings && filterAccion === ac
                    ? 'bg-[#910048] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {ac || 'Todas'}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setOnlyWarnings((v) => !v)}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                onlyWarnings
                  ? 'bg-rose-600 text-white'
                  : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
              }`}
            >
              <AlertTriangle className="w-3 h-3" />
              Solo Advertencias ({stats.warnings})
            </button>
          </div>

          {/* Selector de Zona Declarada */}
          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-bold text-[#001d4a]">
              <MapPin className="w-3.5 h-3.5 text-[#910048]" />
              Zona declarada:
            </span>
            <select
              aria-label="Zona de operación declarada"
              value={originMeta.city}
              onChange={(e) => handleCityChange(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="quito">quito (autorizada)</option>
              <option value="campus uide">campus uide (autorizada)</option>
              <option value="cumbaya">cumbayá - quito (autorizada)</option>
              <option value="guayaquil">guayaquil (fuera de zona - prueba)</option>
              <option value="cuenca">cuenca (fuera de zona - prueba)</option>
              <option value="madrid">madrid (fuera de zona - prueba)</option>
            </select>
            <InfoTooltip text="Cambia temporalmente la zona declarada para probar la detección automática de operaciones fuera de Quito." />
          </div>
        </div>
      </Card>

      {/* Banner de Aislamiento de Fallos si Java 17 está detenido */}
      {serviceError && (
        <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-300 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-extrabold text-sm">Aislamiento de Fallos Activo — Microservicio Java 17 (Auditoría) Detenido</p>
            <p className="mt-1 opacity-90">{serviceError}</p>
          </div>
          <Button variant="primary" size="sm" onClick={loadData}>
            Reintentar conexión
          </Button>
        </div>
      )}

      {/* 4. CONTENIDO: LÍNEA DE TIEMPO INTERACTIVA O TABLA */}
      {viewMode === 'timeline' ? (
        loading ? (
          <Spinner size="lg" className="h-56" />
        ) : visibleLogs.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
            <ShieldCheck className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No hay registros de auditoría para estos filtros</p>
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-slate-200/85 p-5 shadow-xs">
            <div className="relative pl-6 border-l-2 border-slate-200 space-y-3">
              {visibleLogs.map((row) => {
                const meta = row._meta;
                const dotColor = meta.hasWarning
                  ? 'bg-rose-600 ring-rose-100'
                  : row.AccionRealizada === 'INSERT'
                    ? 'bg-emerald-500 ring-emerald-100'
                    : row.AccionRealizada === 'UPDATE' || row.AccionRealizada === 'EXPORT'
                      ? 'bg-[#001d4a] ring-blue-100'
                      : 'bg-[#910048] ring-rose-100';

                return (
                  <article
                    key={row.IDAuditoria}
                    onClick={() => setSelectedLog(row)}
                    className={`relative rounded-xl border p-3.5 sm:p-4 transition-all cursor-pointer hover:shadow-sm ${
                      meta.hasWarning
                        ? 'bg-rose-50/70 border-rose-300 hover:border-rose-400'
                        : 'bg-slate-50/60 hover:bg-white border-slate-200/90 hover:border-[#001d4a]/35'
                    }`}
                  >
                    <span
                      className={`absolute -left-[33px] top-4 w-3.5 h-3.5 rounded-full ring-4 ${dotColor}`}
                      aria-hidden="true"
                    />

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-black text-xs text-[#001d4a]">#{row.IDAuditoria}</span>
                        <Badge
                          variant={
                            row.AccionRealizada === 'INSERT'
                              ? 'success'
                              : row.AccionRealizada === 'UPDATE' || row.AccionRealizada === 'EXPORT'
                                ? 'info'
                                : 'danger'
                          }
                        >
                          {row.AccionRealizada}
                        </Badge>
                        <span className="text-[11px] font-mono font-bold text-[#001d4a] bg-[#EFF4FB] px-2 py-0.5 rounded-md">
                          {row.TablaAfectada}
                        </span>
                        {meta.hasWarning && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white">
                            <AlertTriangle className="w-3 h-3" />
                            FUERA DE ZONA
                          </span>
                        )}
                      </div>

                      <span className="font-mono text-[11px] text-slate-400 shrink-0">
                        {new Date(row.FechaHora).toLocaleString()}
                      </span>
                    </div>

                    <p className={`text-xs mt-2 leading-relaxed ${meta.hasWarning ? 'text-rose-950 font-semibold' : 'text-slate-700'}`}>
                      {meta.cleanSummary}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 mt-2.5 pt-2 border-t border-slate-200/70 text-[11px]">
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                        <User className="w-3 h-3 text-[#910048]" />
                        {row.NombreUsuario || meta.operador || 'Sistema'}
                        {row.NombreRol && <span className="text-slate-400">({row.NombreRol})</span>}
                      </span>
                      {meta.ip && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 font-mono text-[10px] text-slate-600">
                          <Globe className="w-3 h-3 text-[#001d4a]" />
                          {meta.ip}
                        </span>
                      )}
                      {meta.zona && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold ${
                            meta.hasWarning
                              ? 'bg-rose-100 text-rose-800 border border-rose-300'
                              : 'bg-white border border-slate-200 text-slate-600'
                          }`}
                        >
                          <MapPin className="w-3 h-3" />
                          {meta.zona}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )
      ) : (
        <DataTable
          columns={columns}
          data={visibleLogs}
          loading={loading}
          keyField="IDAuditoria"
          onRowClick={setSelectedLog}
          emptyMessage="No hay registros de auditoría que coincidan con los filtros."
        />
      )}

      {/* 5. MODAL DE INSPECCIÓN FORENSE DEL EVENTO */}
      <Modal
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title={selectedLog ? `Inspección Forense — Log #${selectedLog.IDAuditoria}` : ''}
        subtitle={selectedLog ? `${selectedLog.TablaAfectada} · ${selectedLog.AccionRealizada}` : ''}
        maxWidth="max-w-xl"
        footer={
          <Button variant="outline" onClick={() => setSelectedLog(null)}>
            Cerrar
          </Button>
        }
      >
        {selectedLog && (
          <div className="space-y-4 text-xs">
            {selectedLog._meta.hasWarning && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold">Advertencia de Seguridad Geográfica</p>
                  <p className="mt-0.5">
                    Esta operación fue registrada desde una IP externa o ciudad fuera de las zonas designadas de Quito.
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Fecha y Hora</span>
                <span className="font-mono font-bold text-[#001d4a]">
                  {new Date(selectedLog.FechaHora).toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Tabla EER</span>
                <span className="font-mono font-bold text-[#910048] inline-flex items-center gap-1">
                  <Database className="w-3.5 h-3.5" />
                  {selectedLog.TablaAfectada}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Usuario / Operador</span>
                <span className="font-bold text-slate-800">
                  {selectedLog.NombreUsuario || selectedLog._meta.operador || 'Sistema'}
                </span>
                {selectedLog.NombreRol && <span className="block text-[10px] text-slate-500">{selectedLog.NombreRol}</span>}
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">IP y Zona de Origen</span>
                <span className="font-mono font-bold text-[#001d4a] block">
                  IP: {selectedLog._meta.ip || 'No registrada'}
                </span>
                <span className="font-mono text-slate-600">
                  Zona: {selectedLog._meta.zona || 'No declarada'}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Registro Inmutable Completo</span>
              <p className="font-mono text-xs text-slate-700 leading-relaxed break-words">
                {selectedLog.Detalle || '-'}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default AuditoriaPage;
