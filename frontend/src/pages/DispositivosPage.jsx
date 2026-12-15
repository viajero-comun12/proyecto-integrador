import React, { useState, useEffect, useMemo } from 'react';
import dispositivoService, { resolveMediaUrl } from '../services/dispositivoService';
import { catalogoService } from '../services/catalogoService';
import Card from '../components/atomos/Card';
import SearchBar from '../components/moleculas/SearchBar';
import StatusBadge from '../components/moleculas/StatusBadge';
import WaveStatCard from '../components/moleculas/WaveStatCard';
import DataTable from '../components/organismos/DataTable';
import DeviceFormModal from '../components/organismos/DeviceFormModal';
import DeviceDetailDrawer from '../components/organismos/DeviceDetailDrawer';
import TraceabilityReportModal from '../components/organismos/TraceabilityReportModal';
import ConfirmDialog from '../components/moleculas/ConfirmDialog';
import { Spinner } from '../components/atomos/Alert';
import {
  Plus,
  Eye,
  Edit2,
  Trash2,
  Cpu,
  Camera,
  Scale,
  Recycle,
  LayoutGrid,
  List,
  MapPin,
  X,
  FileText
} from 'lucide-react';

export function DispositivosPage() {
  const [dispositivos, setDispositivos] = useState([]);
  const [catalogos, setCatalogos] = useState({});
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'

  // Filtros
  const [search, setSearch] = useState('');
  const [filterCategoria, setFilterCategoria] = useState('');
  const [filterCondicion, setFilterCondicion] = useState('');
  const [filterCentro, setFilterCentro] = useState('');
  const [reportModal, setReportModal] = useState({ open: false, dispositivoId: null, query: '' });

  // Modales
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailDevice, setDetailDevice] = useState(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [deviceToDelete, setDeviceToDelete] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [dispRes, catRes] = await Promise.all([
        dispositivoService.getAll({
          search,
          categoria: filterCategoria,
          condicion: filterCondicion,
          centro: filterCentro
        }),
        catalogoService.getAll()
      ]);
      setDispositivos(dispRes || []);
      setCatalogos(catRes || {});
    } catch (err) {
      console.error('Error cargando dispositivos:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, filterCategoria, filterCondicion, filterCentro]);

  const stats = useMemo(() => {
    const total = dispositivos.length;
    const totalKg = dispositivos.reduce((acc, d) => acc + Number(d.PesoKg || 0), 0);
    const conFoto = dispositivos.filter((d) => Boolean(d.ImagenURL)).length;
    const reutilizables = dispositivos.filter((d) => {
      const c = String(d.NombreCondicion || '').toLowerCase();
      return c.includes('funcional') || c.includes('reúso') || c.includes('reuso') || c.includes('reacondicion') || c.includes('reparable');
    }).length;
    return {
      total,
      totalKg: Math.round(totalKg * 10) / 10,
      conFoto,
      reutilizables
    };
  }, [dispositivos]);

  const hasActiveFilters = Boolean(search || filterCategoria || filterCondicion || filterCentro);

  const clearFilters = () => {
    setSearch('');
    setFilterCategoria('');
    setFilterCondicion('');
    setFilterCentro('');
  };

  const handleCreateOrUpdate = async (formData) => {
    try {
      setActionLoading(true);
      if (selectedDevice) {
        await dispositivoService.update(selectedDevice.IDDispositivo, formData);
      } else {
        await dispositivoService.create(formData);
      }
      await loadData();
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deviceToDelete) return;
    try {
      setActionLoading(true);
      await dispositivoService.delete(deviceToDelete.IDDispositivo);
      setIsConfirmOpen(false);
      setDeviceToDelete(null);
      await loadData();
    } catch (err) {
      alert(err.message || 'Error al eliminar');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenDetail = async (device) => {
    try {
      const fullDetail = await dispositivoService.getById(device.IDDispositivo);
      setDetailDevice(fullDetail);
      setIsDetailOpen(true);
    } catch (err) {
      console.error('Error cargando detalle de dispositivo:', err);
    }
  };

  const handleAddEstado = async (id, estado) => {
    await dispositivoService.addEstado(id, estado);
    const updated = await dispositivoService.getById(id);
    setDetailDevice(updated);
    await loadData();
  };

  const columns = [
    {
      header: 'Dispositivo / Evidencia',
      key: 'NumeroSerie',
      render: (val, row) => {
        const thumb = resolveMediaUrl(row.ImagenURL);
        return (
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
              {thumb ? (
                <img src={thumb} alt={val} className="w-full h-full object-cover" />
              ) : (
                <Cpu className="w-4 h-4 text-slate-400" />
              )}
            </div>
            <div className="min-w-0">
              <span className="font-mono font-extrabold text-[#001d4a] text-sm block truncate">
                {val}
              </span>
              <p className="text-[11px] text-slate-500 truncate">{row.Clasificacion}</p>
              {row.PesoKg > 0 && (
                <span className="font-mono text-[10px] text-[#910048] font-bold">
                  {Number(row.PesoKg).toFixed(2)} kg
                </span>
              )}
            </div>
          </div>
        );
      }
    },
    {
      header: 'Categoría / Marca',
      key: 'NombreCategoria',
      render: (val, row) => (
        <div>
          <span className="text-xs font-bold text-slate-800 block">{row.NombreMarca}</span>
          <span className="text-[11px] text-slate-500">{val}</span>
        </div>
      )
    },
    {
      header: 'Condición Técnica',
      key: 'NombreCondicion',
      render: (val) => <StatusBadge status={val} />
    },
    {
      header: 'Lote',
      key: 'CodigoLote',
      render: (val) => (
        <span className="font-mono text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
          {val}
        </span>
      )
    },
    {
      header: 'Centro Actual',
      key: 'NombreCentro',
      render: (val) => <span className="text-xs text-slate-600">{val}</span>
    },
    {
      header: 'Último Estado',
      key: 'UltimoEstado',
      render: (val) => <StatusBadge status={val || 'Registrado'} />
    },
    {
      header: 'Acciones',
      align: 'right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => handleOpenDetail(row)}
            className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
            title="Ver Trazabilidad Completa"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setSelectedDevice(row);
              setIsFormOpen(true);
            }}
            className="p-1.5 text-slate-500 hover:text-[#001d4a] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            title="Editar Dispositivo"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setDeviceToDelete(row);
              setIsConfirmOpen(true);
            }}
            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
            title="Eliminar Dispositivo"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* 1. BANNER HERO COMPACTO UIDE (Continuidad con Dashboard General) */}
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
              <Cpu className="w-3 h-3" />
              Inventario &amp; Cadena de Custodia · Quito
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
              Gestión de <span className="text-[#EAAA00]">Dispositivos RAEE</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/95">
              Registra equipos electrónicos con fotografía de evidencia, peso real y trazabilidad histórica completa.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setReportModal({ open: true, dispositivoId: null, query: '' })}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-extrabold bg-white/15 hover:bg-white text-white hover:text-[#001d4a] border border-white/25 transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              Reporte por Equipo / UUID
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedDevice(null);
                setIsFormOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-[#EAAA00] hover:bg-[#d99b00] text-slate-950 shadow-md transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nuevo Dispositivo RAEE
            </button>
          </div>
        </div>
      </section>

      {/* 2. RESUMEN VISUAL CON WAVE STAT CARDS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <WaveStatCard
          icon={Cpu}
          theme="maroon"
          label="Dispositivos Listados"
          value={stats.total}
          unit="equipos"
          subtext={hasActiveFilters ? 'Según filtros aplicados' : 'Inventario trazable en Quito'}
          tooltip="Cantidad de dispositivos RAEE visibles actualmente según los filtros seleccionados."
        />
        <WaveStatCard
          icon={Scale}
          theme="navy"
          label="Peso Acumulado"
          value={stats.totalKg.toLocaleString()}
          unit="kg"
          subtext="Suma real de PesoKg"
          tooltip="Masa total en kilogramos de los equipos RAEE mostrados."
        />
        <WaveStatCard
          icon={Recycle}
          theme="emerald"
          label="Reúso y Reacond."
          value={stats.reutilizables}
          unit="equipos"
          subtext="Prioridad economía circular"
          tooltip="Equipos en condición Funcional o Reacondicionable aptos para segunda vida o donación."
        />
        <WaveStatCard
          icon={Camera}
          theme="gold"
          label="Evidencia Fotográfica"
          value={stats.conFoto}
          unit={`de ${stats.total}`}
          subtext="Equipos con imagen adjunta"
          tooltip="Dispositivos que cuentan con fotografía de evidencia visible en tarjeta y detalle."
        />
      </section>

      {/* 3. BARRA DE BÚSQUEDA, FILTROS Y CAMBIO DE VISTA */}
      <Card bodyClassName="p-3.5 sm:p-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <SearchBar
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
              placeholder="Buscar por serie (ej. sn-1) o clasificación..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterCategoria}
              onChange={(e) => setFilterCategoria(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
            >
              <option value="">Todas las Categorías</option>
              {(catalogos.categorias || []).map((c) => (
                <option key={c.IDCategoria} value={c.IDCategoria}>
                  {c.NombreCategoria}
                </option>
              ))}
            </select>

            <select
              value={filterCondicion}
              onChange={(e) => setFilterCondicion(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
            >
              <option value="">Todas las Condiciones</option>
              {(catalogos.condiciones || []).map((cd) => (
                <option key={cd.IDCondicion} value={cd.IDCondicion}>
                  {cd.NombreCondicion}
                </option>
              ))}
            </select>

            <select
              value={filterCentro}
              onChange={(e) => setFilterCentro(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
            >
              <option value="">Todos los Centros</option>
              {(catalogos.centros || []).map((ct) => (
                <option key={ct.IDCentro} value={ct.IDCentro}>
                  {ct.Nombre}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold text-[#910048] bg-[#910048]/10 hover:bg-[#910048]/15 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Limpiar
              </button>
            )}

            {/* Toggle Tarjetas vs Tabla */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 ml-auto">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === 'cards' ? 'bg-[#001d4a] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Vista en tarjetas con mini-display de imagen"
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
                title="Vista en tabla compacta"
              >
                <List className="w-3.5 h-3.5" />
                Tabla
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* 4. CONTENIDO: TARJETAS CON MINI-DISPLAY O TABLA */}
      {viewMode === 'cards' ? (
        loading ? (
          <Spinner size="lg" className="h-56" />
        ) : dispositivos.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-3">
            <Cpu className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No se encontraron dispositivos RAEE</p>
            <p className="text-xs text-slate-500">Prueba ajustando los filtros o registra un nuevo equipo.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {dispositivos.map((row) => {
              const thumb = resolveMediaUrl(row.ImagenURL);
              return (
                <article
                  key={row.IDDispositivo}
                  onClick={() => handleOpenDetail(row)}
                  className="group rounded-2xl bg-white border border-slate-200/85 hover:border-[#910048]/40 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 overflow-hidden flex flex-col justify-between cursor-pointer"
                >
                  {/* Mini-display de imagen de evidencia */}
                  <div className="relative h-32 bg-slate-100 border-b border-slate-100 flex items-center justify-center overflow-hidden">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={`Evidencia ${row.NumeroSerie}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-slate-400">
                        <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shadow-2xs">
                          <Camera className="w-5 h-5 text-slate-300" />
                        </div>
                        <span className="text-[10px] font-semibold mt-1.5">Sin foto adjunta</span>
                      </div>
                    )}

                    {/* Badges superpuestos */}
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-mono font-extrabold bg-[#001d4a]/90 text-[#EAAA00] shadow-xs">
                      {row.CodigoLote}
                    </span>
                    {row.PesoKg > 0 && (
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-white/95 text-[#001d4a] border border-slate-200 shadow-2xs">
                        {Number(row.PesoKg).toFixed(2)} kg
                      </span>
                    )}
                  </div>

                  {/* Cuerpo de la tarjeta */}
                  <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-mono font-black text-sm text-[#001d4a] group-hover:text-[#910048] transition-colors truncate">
                          {row.NumeroSerie}
                        </h3>
                        <StatusBadge status={row.NombreCondicion} />
                      </div>
                      <p className="text-xs font-semibold text-slate-700 truncate">
                        {row.NombreMarca} · {row.NombreCategoria}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{row.Clasificacion}</p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 truncate">
                        <MapPin className="w-3 h-3 text-[#910048] shrink-0" />
                        <span className="truncate">{row.NombreCentro}</span>
                      </span>

                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(row)}
                          className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                          title="Ver detalle e imagen grande"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDevice(row);
                            setIsFormOpen(true);
                          }}
                          className="p-1.5 text-slate-400 hover:text-[#001d4a] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          title="Editar y subir imagen"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setReportModal({ open: true, dispositivoId: row.IDDispositivo, query: row.NumeroSerie || '' })}
                          className="p-1.5 text-slate-400 hover:text-[#001d4a] hover:bg-[#EFF4FB] rounded-lg transition-colors cursor-pointer"
                          title="Ver / Exportar Reporte Completo del Equipo"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeviceToDelete(row);
                            setIsConfirmOpen(true);
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Eliminar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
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
          data={dispositivos}
          loading={loading}
          onRowClick={handleOpenDetail}
          emptyMessage="No se encontraron dispositivos RAEE con los filtros seleccionados."
        />
      )}

      {/* Modales y Drawers */}
      <DeviceFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleCreateOrUpdate}
        initialData={selectedDevice}
        catalogos={catalogos}
        loading={actionLoading}
      />

      <DeviceDetailDrawer
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        device={detailDevice}
        onAddEstado={handleAddEstado}
      />

      <TraceabilityReportModal
        isOpen={reportModal.open}
        onClose={() => setReportModal({ open: false, dispositivoId: null, query: '' })}
        initialDispositivoId={reportModal.dispositivoId}
        initialQuery={reportModal.query}
      />

      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleDeleteConfirm}
        loading={actionLoading}
        title="¿Eliminar Dispositivo RAEE?"
        message={`Está a punto de eliminar el dispositivo con serie ${deviceToDelete?.NumeroSerie}. Esta acción quedará registrada en auditoría.`}
        confirmText="Sí, Eliminar"
      />
    </div>
  );
}

export default DispositivosPage;
