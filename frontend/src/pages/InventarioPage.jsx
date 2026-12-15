import React, { useState, useEffect, useMemo } from 'react';
import { inventarioService } from '../services/centroService';
import { catalogoService } from '../services/catalogoService';
import dispositivoService, { resolveMediaUrl } from '../services/dispositivoService';
import Button from '../components/atomos/Button';
import Input from '../components/atomos/Input';
import Select from '../components/atomos/Select';
import InfoTooltip from '../components/atomos/InfoTooltip';
import SearchBar from '../components/moleculas/SearchBar';
import StatusBadge from '../components/moleculas/StatusBadge';
import WaveStatCard from '../components/moleculas/WaveStatCard';
import Modal from '../components/moleculas/Modal';
import ConfirmDialog from '../components/moleculas/ConfirmDialog';
import { Spinner } from '../components/atomos/Alert';
import {
  PackageSearch,
  AlertTriangle,
  Plus,
  CheckCircle2,
  XCircle,
  MapPin,
  Trash2,
  Activity,
  ShieldAlert,
  Boxes,
  BellRing,
  Cpu,
  Calendar,
  Unlock,
  Lock,
  Gauge
} from 'lucide-react';

export function InventarioPage() {
  const [inventario, setInventario] = useState([]);
  const [dispositivos, setDispositivos] = useState([]);
  const [alertas, setAlertas] = useState([]);
  const [indicadores, setIndicadores] = useState([]);
  const [catalogos, setCatalogos] = useState({});
  const [loading, setLoading] = useState(true);

  // Filtros interactivos
  const [alertFilter, setAlertFilter] = useState('activas'); // 'activas' | 'resueltas' | 'todas'
  const [slotSearch, setSlotSearch] = useState('');
  const [slotCentroFilter, setSlotCentroFilter] = useState('');
  const [slotOccupancyFilter, setSlotOccupancyFilter] = useState('todos'); // 'todos' | 'ocupados' | 'libres'
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [assignDeviceId, setAssignDeviceId] = useState('');

  // Modales
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [newAlert, setNewAlert] = useState({ Nombre: '', Tipo: 'Capacidad Máxima', IDInventario: '' });
  const [snsBanner, setSnsBanner] = useState(null);
  const [isSlotModalOpen, setIsSlotModalOpen] = useState(false);
  const [newSlot, setNewSlot] = useState({ IDCentro: '', Estante_Pasillo: '', IDDispositivo: '' });
  const [slotToDelete, setSlotToDelete] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [invRes, altRes, indRes, catRes, dispRes] = await Promise.all([
        inventarioService.getAll(),
        inventarioService.getAlertas(),
        inventarioService.getIndicadores(),
        catalogoService.getAll(),
        dispositivoService.getAll()
      ]);
      setInventario(invRes || []);
      setAlertas(altRes || []);
      setIndicadores(indRes || []);
      setCatalogos(catRes || {});
      setDispositivos(dispRes || []);
    } catch (err) {
      console.error('Error cargando inventario:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const stats = useMemo(() => {
    const alertasActivas = alertas.filter((a) => Boolean(a.Activa)).length;
    const alertasResueltas = alertas.length - alertasActivas;
    const totalSlots = inventario.length;
    const ocupados = inventario.filter((i) => Boolean(i.NumeroSerie)).length;
    const libres = totalSlots - ocupados;
    const ocupacionPct = totalSlots > 0 ? Math.round((ocupados / totalSlots) * 100) : 0;
    return {
      alertasActivas,
      alertasResueltas,
      totalSlots,
      ocupados,
      libres,
      ocupacionPct,
      totalIndicadores: indicadores.length
    };
  }, [alertas, inventario, indicadores]);

  const filteredAlertas = useMemo(() => {
    if (alertFilter === 'activas') return alertas.filter((a) => Boolean(a.Activa));
    if (alertFilter === 'resueltas') return alertas.filter((a) => !a.Activa);
    return alertas;
  }, [alertas, alertFilter]);

  const assignedDeviceIds = useMemo(
    () => new Set(inventario.filter((i) => i.IDDispositivo).map((i) => Number(i.IDDispositivo))),
    [inventario]
  );

  const filteredSlots = useMemo(() => {
    const q = slotSearch.trim().toLowerCase();
    return inventario.filter((item) => {
      if (slotCentroFilter && String(item.IDCentro) !== String(slotCentroFilter)) return false;
      if (slotOccupancyFilter === 'ocupados' && !item.NumeroSerie) return false;
      if (slotOccupancyFilter === 'libres' && item.NumeroSerie) return false;
      if (q) {
        const hay = [
          item.Estante_Pasillo,
          item.NumeroSerie,
          item.NombreCentro,
          item.NombreMarca,
          item.NombreCategoria,
          item.Clasificacion,
          item.NombreCondicion
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [inventario, slotCentroFilter, slotOccupancyFilter, slotSearch]);

  const handleToggleSlotState = async (slot, { liberar = false, deviceId = null }) => {
    try {
      setActionLoading(true);
      const res = await inventarioService.update(slot.IDInventario, {
        liberar,
        IDDispositivo: liberar ? null : Number(deviceId)
      });
      setSnsBanner({
        type: 'success',
        message: res?.message || (liberar ? 'Estante liberado correctamente.' : 'Dispositivo asignado al estante.')
      });
      setAssignDeviceId('');
      await loadData();
      // Refrescar el slot abierto en el modal
      const updatedList = await inventarioService.getAll();
      const refreshed = (updatedList || []).find((i) => i.IDInventario === slot.IDInventario) || null;
      setSelectedSlot(refreshed);
    } catch (err) {
      alert(err.message || 'No se pudo actualizar el estado del estante');
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleAlerta = async (id) => {
    try {
      setActionLoading(true);
      const res = await inventarioService.toggleAlerta(id);
      if (res?.sns?.published) {
        setSnsBanner({
          type: 'success',
          message: `${res.message} y notificación enviada por Amazon SNS (MessageId: ${res.sns.message_id}).`
        });
      } else if (res?.sns) {
        setSnsBanner({
          type: 'warning',
          message: `${res.message} en BD, pero SNS reportó: ${res.sns.error || 'No enviado'}`
        });
      }
      await loadData();
    } catch (err) {
      alert(err.message || 'Error al cambiar estado de alerta');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateAlerta = async (e) => {
    e.preventDefault();
    if (!newAlert.Nombre.trim()) return;
    try {
      setActionLoading(true);
      const payload = {
        ...newAlert,
        IDInventario: newAlert.IDInventario ? Number(newAlert.IDInventario) : null
      };
      const res = await inventarioService.createAlerta(payload);
      setIsAlertModalOpen(false);
      setNewAlert({ Nombre: '', Tipo: 'Capacidad Máxima', IDInventario: '' });

      if (res?.sns?.published) {
        setSnsBanner({
          type: 'success',
          message: `Alerta guardada en BD y enviada por Amazon SNS (MessageId: ${res.sns.message_id}).`
        });
      } else if (res?.sns) {
        setSnsBanner({
          type: 'warning',
          message: `Alerta guardada en BD, pero Amazon SNS no pudo enviarla: ${res.sns.error || 'Topic ARN o permisos IAM pendientes'}`
        });
      }
      await loadData();
    } catch (err) {
      alert(err.message || 'Error al registrar alerta');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateSlot = async (e) => {
    e.preventDefault();
    if (!newSlot.IDCentro || !newSlot.Estante_Pasillo.trim()) return;
    try {
      setActionLoading(true);
      await inventarioService.create({
        IDCentro: Number(newSlot.IDCentro),
        Estante_Pasillo: newSlot.Estante_Pasillo.trim(),
        IDDispositivo: newSlot.IDDispositivo ? Number(newSlot.IDDispositivo) : null
      });
      setIsSlotModalOpen(false);
      setNewSlot({ IDCentro: '', Estante_Pasillo: '', IDDispositivo: '' });
      await loadData();
    } catch (err) {
      alert(err.message || 'Error al asignar posición');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteSlotConfirm = async () => {
    if (!slotToDelete) return;
    try {
      setActionLoading(true);
      await inventarioService.delete(slotToDelete.IDInventario);
      if (selectedSlot?.IDInventario === slotToDelete.IDInventario) setSelectedSlot(null);
      setSlotToDelete(null);
      await loadData();
    } catch (err) {
      alert(err.message || 'Error al eliminar');
    } finally {
      setActionLoading(false);
    }
  };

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
              <PackageSearch className="w-3 h-3" />
              Bodega Física, Alertas SNS &amp; KPIs · Quito
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
              Inventario Físico y <span className="text-[#EAAA00]">Alertas de Seguridad</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/95">
              Controla pasillos y estantes en tiempo real, gestiona alertas críticas con Amazon SNS y monitorea indicadores circulares.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setNewAlert({ Nombre: '', Tipo: 'Capacidad Máxima', IDInventario: '' });
                setIsAlertModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold bg-white/15 hover:bg-white text-white hover:text-[#910048] border border-white/25 transition-colors cursor-pointer"
            >
              <BellRing className="w-4 h-4" />
              Nueva Alerta
            </button>
            <button
              type="button"
              onClick={() => {
                setNewSlot({ IDCentro: catalogos.centros?.[0]?.IDCentro || '', Estante_Pasillo: '', IDDispositivo: '' });
                setIsSlotModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-extrabold bg-[#EAAA00] hover:bg-[#d99b00] text-slate-950 shadow-md transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nueva Posición
            </button>
          </div>
        </div>
      </section>

      {/* 2. 4 TARJETAS WAVE STAT CARDS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <WaveStatCard
          icon={AlertTriangle}
          theme="maroon"
          label="Alertas Activas"
          value={stats.alertasActivas}
          unit="activas"
          subtext={`${stats.alertasResueltas} resuelta(s) históricamente`}
          tooltip="Alertas vigentes de capacidad máxima, retrasos de evaluación o materiales peligrosos."
        />
        <WaveStatCard
          icon={Boxes}
          theme="navy"
          label="Posiciones en Almacén"
          value={stats.totalSlots}
          unit="estantes"
          subtext={`${stats.ocupados} ocupados · ${stats.libres} libres`}
          tooltip="Espacios físicos (pasillo/estante) asignados en Planta Norte, Planta Sur y Centro Valle."
        />
        <WaveStatCard
          icon={ShieldAlert}
          theme="gold"
          label="Ocupación de Estanterías"
          value={`${stats.ocupacionPct}%`}
          subtext={stats.ocupacionPct >= 85 ? 'Umbral alto de ocupación' : 'Capacidad operativa estable'}
          tooltip="Porcentaje de posiciones registradas que actualmente alojan un equipo RAEE."
        />
        <WaveStatCard
          icon={Activity}
          theme="emerald"
          label="Indicadores Circulares"
          value={stats.totalIndicadores}
          unit="KPIs"
          subtext="Métricas activas en BD"
          tooltip="Indicadores ambientales y de capacidad registrados en la entidad Indicador."
        />
      </section>

      {/* Banner de respuesta Amazon SNS */}
      {snsBanner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-start justify-between gap-3 ${
            snsBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            {snsBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <span className="font-semibold break-words">{snsBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setSnsBanner(null)}
            className="text-slate-500 hover:text-slate-800 shrink-0 cursor-pointer"
          >
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 3. INDICADORES AMBIENTALES Y DE BODEGA (Vista Global arriba, integrada al diseño UIDE) */}
      {indicadores.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5 shadow-xs space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-1.5 h-6 rounded-full bg-[#EAAA00]" aria-hidden="true" />
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm sm:text-base font-extrabold text-[#001d4a]">
                    Indicadores Ambientales y de Bodega (Vista Global)
                  </h2>
                  <InfoTooltip text="Resumen global de trazabilidad, ocupación por planta y peso recuperado. Haz clic en cualquier estante abajo para ver su aporte individual." />
                </div>
                <p className="text-[11px] text-slate-500">
                  Métricas consolidadas de las plantas en Quito · Cada estante ocupado aporta a estos valores
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-[#001d4a] text-[#EAAA00]">
              {indicadores.length} KPIs globales activos
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {indicadores.map((ind) => {
              const isPct = String(ind.Nombre || '').includes('%');
              const isKg = String(ind.Nombre || '').toLowerCase().includes('kg');
              const pctWidth = isPct ? Math.min(100, Math.max(8, Number(ind.Valor || 0))) : 100;
              return (
                <div
                  key={ind.IDIndicador}
                  className="rounded-xl bg-white border border-slate-200/85 hover:border-[#910048]/35 p-4 shadow-2xs hover:shadow-sm transition-all space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-[#001d4a]/8 text-[#001d4a] text-[10px] font-extrabold uppercase tracking-wider">
                      {ind.Tipo}
                    </span>
                    <Activity className="w-4 h-4 text-[#910048]" />
                  </div>
                  <h4 className="font-bold text-slate-700 text-xs leading-snug">{ind.Nombre}</h4>
                  <p className="text-2xl font-black text-[#001d4a] font-mono leading-none">
                    {ind.Valor}
                    <span className="text-xs font-bold text-[#910048] ml-1">
                      {isPct ? '%' : isKg ? 'kg' : 'u'}
                    </span>
                  </p>
                  {ind.Detalle && (
                    <p className="text-[10px] text-slate-500 font-medium truncate">{ind.Detalle}</p>
                  )}
                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-[#910048] h-1.5 rounded-full"
                      style={{ width: `${pctWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. CENTRO INTERACTIVO DE ALERTAS Y SEGURIDAD */}
      <section className="rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 bg-[#FDF2F7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-1.5 h-7 rounded-full bg-[#910048] shrink-0" aria-hidden="true" />
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm sm:text-base font-extrabold text-[#001d4a]">
                  Centro de Alertas &amp; Umbrales de Seguridad
                </h2>
                <InfoTooltip text="Cada alerta nueva o resuelta se registra en auditoría e intenta publicar una notificación en Amazon SNS." />
              </div>
              <p className="text-[11px] text-slate-500">
                Filtra entre alertas activas y resueltas; resuélvelas o reactívalas en un clic
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'activas', label: `Activas (${stats.alertasActivas})` },
              { id: 'resueltas', label: `Resueltas (${stats.alertasResueltas})` },
              { id: 'todas', label: `Todas (${alertas.length})` }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAlertFilter(tab.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  alertFilter === tab.id
                    ? 'bg-[#910048] text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          {slotSearch.trim() && (
            <div className="rounded-xl bg-[#EFF4FB] border border-[#001d4a]/15 px-3.5 py-2 text-xs text-[#001d4a] flex items-center justify-between gap-2">
              <span>
                Resultados para <strong>«{slotSearch}»</strong>: <strong>{filteredSlots.length}</strong> ubicación(es) encontrada(s) en almacén.
              </span>
              <button
                type="button"
                onClick={() => setSlotSearch('')}
                className="font-bold text-[#910048] hover:underline cursor-pointer"
              >
                Limpiar
              </button>
            </div>
          )}

          {loading ? (
            <Spinner className="h-24" />
          ) : filteredAlertas.length === 0 ? (
            <div className="text-center py-6 text-xs text-slate-400">
              No hay alertas en esta categoría.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredAlertas.map((a) => (
                <div
                  key={a.IDAlerta}
                  className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                    a.Activa
                      ? 'bg-rose-50 border-rose-200 text-rose-950 shadow-2xs'
                      : 'bg-slate-50/70 border-slate-200 text-slate-500'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`relative p-2 rounded-xl shrink-0 ${
                        a.Activa ? 'bg-[#910048]/10 text-[#910048]' : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {a.Activa && (
                        <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                      )}
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm text-[#001d4a]">{a.Nombre}</span>
                        <span
                          className={`text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-full border shrink-0 ${
                            a.Activa
                              ? 'bg-[#910048] text-white border-[#910048]'
                              : 'bg-white text-slate-500 border-slate-200'
                          }`}
                        >
                          {a.Tipo}
                        </span>
                      </div>
                      <p className="text-xs mt-1 text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <MapPin className="w-3 h-3 text-[#910048]" />
                          {a.CentroNombre || 'Almacén General'}
                          {a.Estante_Pasillo ? ` · ${a.Estante_Pasillo}` : ''}
                        </span>
                        <span className="text-slate-400 font-mono text-[11px]">
                          {new Date(a.FechaCreacion).toLocaleString()}
                        </span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleToggleAlerta(a.IDAlerta)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer shrink-0 ${
                      a.Activa
                        ? 'bg-[#001d4a] hover:bg-emerald-600 text-white'
                        : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300'
                    }`}
                  >
                    {a.Activa ? '✓ Marcar Resuelta' : 'Reactivar'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. MAPA INTERACTIVO DE ESTANTES / PASILLOS */}
      <section className="rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 bg-[#EFF4FB] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-1.5 h-7 rounded-full bg-[#001d4a] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#001d4a]">
                Mapa Interactivo de Almacén (Estantes y Pasillos)
              </h2>
              <p className="text-[11px] text-slate-500">
                Haz clic en cualquier posición para inspeccionar el equipo alojado o reportar una alerta directa
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full sm:w-64">
              <SearchBar
                value={slotSearch}
                onChange={(e) => setSlotSearch(e.target.value)}
                onClear={() => setSlotSearch('')}
                placeholder="Buscar estante, serie, marca o equipo..."
              />
            </div>

            <select
              value={slotCentroFilter}
              onChange={(e) => setSlotCentroFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
            >
              <option value="">Todos los Centros</option>
              {(catalogos.centros || []).map((c) => (
                <option key={c.IDCentro} value={c.IDCentro}>
                  {c.Nombre}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              {[
                { id: 'todos', label: 'Todos' },
                { id: 'ocupados', label: 'Ocupados' },
                { id: 'libres', label: 'Libres' }
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSlotOccupancyFilter(opt.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                    slotOccupancyFilter === opt.id ? 'bg-[#001d4a] text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          {slotSearch.trim() && (
            <div className="rounded-xl bg-[#EFF4FB] border border-[#001d4a]/15 px-3.5 py-2 text-xs text-[#001d4a] flex items-center justify-between gap-2">
              <span>
                Resultados para <strong>«{slotSearch}»</strong>: <strong>{filteredSlots.length}</strong> ubicación(es) encontrada(s) en almacén.
              </span>
              <button
                type="button"
                onClick={() => setSlotSearch('')}
                className="font-bold text-[#910048] hover:underline cursor-pointer"
              >
                Limpiar
              </button>
            </div>
          )}

          {loading ? (
            <Spinner className="h-32" />
          ) : filteredSlots.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              No hay estantes que coincidan con el filtro seleccionado.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredSlots.map((item) => {
                const isOccupied = Boolean(item.NumeroSerie);
                const isSelected = selectedSlot?.IDInventario === item.IDInventario;
                return (
                  <div
                    key={item.IDInventario}
                    onClick={() => {
                      setAssignDeviceId('');
                      setSelectedSlot(item);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setAssignDeviceId('');
                        setSelectedSlot(item);
                      }
                    }}
                    className={`rounded-xl border p-3.5 text-xs transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#001d4a] text-white border-[#001d4a] shadow-md -translate-y-0.5'
                        : isOccupied
                          ? 'bg-white border-slate-200 hover:border-[#910048]/50 hover:shadow-sm'
                          : 'bg-emerald-50/60 border-emerald-200 hover:border-emerald-400 hover:shadow-sm'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 font-mono font-black text-sm ${
                            isSelected ? 'text-[#EAAA00]' : 'text-[#001d4a]'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isOccupied ? 'bg-[#910048]' : 'bg-emerald-500'
                            }`}
                          />
                          {item.Estante_Pasillo}
                        </span>

                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => {
                              setNewAlert({
                                Nombre: `alerta en ${item.Estante_Pasillo} (${item.NombreCentro})`,
                                Tipo: 'Capacidad Máxima',
                                IDInventario: String(item.IDInventario)
                              });
                              setIsAlertModalOpen(true);
                            }}
                            className={`p-1 rounded-md transition-colors cursor-pointer ${
                              isSelected
                                ? 'text-white/75 hover:text-[#EAAA00]'
                                : 'text-slate-400 hover:text-[#910048] hover:bg-rose-50'
                            }`}
                            title="Reportar alerta en este estante"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSlotToDelete(item)}
                            className={`p-1 rounded-md transition-colors cursor-pointer ${
                              isSelected
                                ? 'text-white/75 hover:text-rose-300'
                                : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                            }`}
                            title="Liberar posición"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className={`text-[11px] font-semibold truncate ${isSelected ? 'text-slate-200' : 'text-slate-600'}`}>
                        {item.NombreCentro}
                      </p>

                      {isOccupied ? (
                        <div className={`mt-2 pt-2 border-t ${isSelected ? 'border-white/15' : 'border-slate-100'}`}>
                          <p className={`font-mono font-extrabold flex items-center gap-1 ${isSelected ? 'text-white' : 'text-[#910048]'}`}>
                            <Cpu className="w-3 h-3" />
                            {item.NumeroSerie}
                          </p>
                          <p className={`text-[11px] truncate ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                            {item.NombreMarca} · {item.Clasificacion}
                          </p>
                        </div>
                      ) : (
                        <span
                          className={`inline-block mt-2 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isSelected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          Disponible
                        </span>
                      )}
                    </div>

                    <div className={`flex items-center justify-between text-[10px] font-mono ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(item.FechaIngreso).toLocaleDateString()}
                      </span>
                      <span>#{item.IDInventario}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Modal Nueva Alerta */}
      <Modal
        isOpen={isAlertModalOpen}
        onClose={() => setIsAlertModalOpen(false)}
        title="Generar Alerta de Almacenamiento RAEE"
        subtitle="Registra incidentes de capacidad, baterías defectuosas o seguridad de datos"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsAlertModalOpen(false)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={handleCreateAlerta} loading={actionLoading}>
              Registrar Alerta
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateAlerta} className="space-y-4">
          <Input
            label="Descripción de la Alerta"
            required
            maxLength={180}
            placeholder="ej. capacidad al 85% en planta sur"
            value={newAlert.Nombre}
            onChange={(e) => setNewAlert({ ...newAlert, Nombre: e.target.value })}
          />
          <Select
            label="Tipo / Severidad"
            value={newAlert.Tipo}
            onChange={(e) => setNewAlert({ ...newAlert, Tipo: e.target.value })}
            options={[
              { value: 'Capacidad Máxima', label: 'Capacidad Máxima' },
              { value: 'Material Peligroso', label: 'Material Peligroso' },
              { value: 'Seguridad de Datos', label: 'Seguridad de Datos' },
              { value: 'Retraso', label: 'Retraso Operativo' }
            ]}
          />
          <Select
            label="Ubicación / Estante Asociado (Opcional)"
            placeholder="-- Almacén General --"
            value={newAlert.IDInventario}
            onChange={(e) => setNewAlert({ ...newAlert, IDInventario: e.target.value })}
            options={inventario.map((i) => ({
              value: i.IDInventario,
              label: `${i.Estante_Pasillo} — ${i.NombreCentro}`
            }))}
          />
        </form>
      </Modal>

      {/* Modal Nueva Posición */}
      <Modal
        isOpen={isSlotModalOpen}
        onClose={() => setIsSlotModalOpen(false)}
        title="Nueva Posición en Almacén"
        subtitle="Asigna un nuevo estante o pasillo físico en una planta de Quito"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsSlotModalOpen(false)}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={handleCreateSlot} loading={actionLoading}>
              Guardar Posición
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateSlot} className="space-y-4">
          <Select
            label="Centro de Acopio / Planta"
            required
            value={newSlot.IDCentro}
            onChange={(e) => setNewSlot({ ...newSlot, IDCentro: e.target.value })}
            options={(catalogos.centros || []).map((c) => ({ value: c.IDCentro, label: c.Nombre }))}
          />
          <Input
            label="Código de Estante / Pasillo"
            required
            maxLength={50}
            placeholder="ej. p5-e4"
            value={newSlot.Estante_Pasillo}
            onChange={(e) => setNewSlot({ ...newSlot, Estante_Pasillo: e.target.value })}
          />
          <Select
            label="Asignar Dispositivo RAEE (Opcional — vacío = Libre)"
            placeholder="-- Dejar espacio LIBRE --"
            value={newSlot.IDDispositivo}
            onChange={(e) => setNewSlot({ ...newSlot, IDDispositivo: e.target.value })}
            options={dispositivos.map((d) => ({
              value: d.IDDispositivo,
              label: `${d.NumeroSerie} · ${d.NombreMarca} (${d.NombreCategoria})${assignedDeviceIds.has(Number(d.IDDispositivo)) ? ' [ya en estante]' : ' [sin estante]'}`
            }))}
          />
        </form>
      </Modal>

      {/* Modal Explicativo e Interactivo de Estante (Ocupado / Libre + Capacidad + Dispositivo) */}
      <Modal
        isOpen={Boolean(selectedSlot)}
        onClose={() => setSelectedSlot(null)}
        title={selectedSlot ? `Posición ${selectedSlot.Estante_Pasillo} — ${selectedSlot.NombreCentro}` : ''}
        subtitle={
          selectedSlot
            ? selectedSlot.NumeroSerie
              ? 'Estado: OCUPADO · Haz clic en «Liberar estante» para dejarlo disponible sin borrarlo'
              : 'Estado: LIBRE / DISPONIBLE · Puedes asignar un dispositivo RAEE ahora mismo'
            : ''
        }
        maxWidth="max-w-xl"
        footer={
          <Button variant="outline" onClick={() => setSelectedSlot(null)}>
            Cerrar
          </Button>
        }
      >
        {selectedSlot && (() => {
          const isOccupied = Boolean(selectedSlot.NumeroSerie);
          const slotImg = resolveMediaUrl(selectedSlot.ImagenURL);
          const centroOcupados = Number(selectedSlot.OcupadosCentro || 0);
          const centroTotal = Number(selectedSlot.TotalEstantesCentro || 1);
          const centroPct = Math.round((centroOcupados / Math.max(centroTotal, 1)) * 100);

          // Cálculo del aporte individual de este estante a los Indicadores Ambientales y de Bodega
          const totalPesoBodega = inventario.reduce((acc, i) => acc + Number(i.PesoKg || 0), 0);
          const slotPesoKg = isOccupied ? Number(selectedSlot.PesoKg || 0) : 0;
          const pesoSharePct = totalPesoBodega > 0 ? ((slotPesoKg / totalPesoBodega) * 100).toFixed(1) : '0.0';
          const condL = String(selectedSlot.NombreCondicion || '').toLowerCase();
          const co2Factor = condL.includes('funcional') || condL.includes('reacondicion') || condL.includes('reúso') ? 4.2 : 1.8;
          const slotCo2Kg = isOccupied ? (slotPesoKg * co2Factor).toFixed(1) : '0.0';
          const ocupacionUnitPct = centroTotal > 0 ? ((1 / centroTotal) * 100).toFixed(1) : '0.0';
          const linkedIndicadores = indicadores.filter((ind) => Number(ind.IDInventario) === Number(selectedSlot.IDInventario));

          return (
            <div className="space-y-4 text-xs">
              {/* Banner explicativo del estado */}
              <div
                className={`rounded-2xl p-4 border flex items-start justify-between gap-3 ${
                  isOccupied
                    ? 'bg-[#910048] text-white border-[#910048]'
                    : 'bg-emerald-600 text-white border-emerald-600'
                }`}
              >
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#EAAA00] text-slate-950 uppercase">
                    {isOccupied ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    {isOccupied ? 'Estante Ocupado' : 'Estante Libre / Disponible'}
                  </span>
                  <p className="text-xs text-white/95 leading-relaxed pt-0.5">
                    {isOccupied
                      ? `Esta posición está marcada como OCUPADA porque aloja actualmente al equipo "${selectedSlot.NumeroSerie}" desde el ${new Date(selectedSlot.FechaIngreso).toLocaleDateString()}.`
                      : `Esta posición en ${selectedSlot.NombreCentro} no tiene ningún dispositivo asignado y está lista para recibir nuevos ingresos RAEE.`}
                  </p>
                </div>
              </div>

              {/* Capacidad del Centro */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                <div className="flex items-center justify-between font-bold">
                  <span className="inline-flex items-center gap-1.5 text-[#001d4a]">
                    <Gauge className="w-4 h-4 text-[#910048]" />
                    Capacidad de {selectedSlot.NombreCentro}
                  </span>
                  <span className="font-mono text-[#001d4a]">
                    {Number(selectedSlot.CapacidadCentro || 0).toLocaleString()} {selectedSlot.UnidadCapacidad || 'kg'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  <span>
                    Estantes ocupados en esta planta: <strong>{centroOcupados}</strong> de <strong>{centroTotal}</strong>
                  </span>
                  <span className="font-mono font-bold text-[#910048]">{centroPct}%</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-[#001d4a] h-2 rounded-full transition-all"
                    style={{ width: `${centroPct}%` }}
                  />
                </div>
              </div>

              {/* Aporte individual a Indicadores Ambientales y de Bodega */}
              <div className="rounded-xl bg-[#EFF4FB] border border-slate-200 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-[#001d4a]">
                    <Activity className="w-4 h-4 text-[#910048]" />
                    Aporte Individual a Indicadores Ambientales y de Bodega
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EAAA00]/20 text-amber-900">
                    {isOccupied ? 'Activo' : 'Sin carga'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-white border border-slate-200/80 p-2">
                    <p className="text-[10px] text-slate-400 font-bold uppercase">Peso Aportado</p>
                    <p className="text-sm font-black font-mono text-[#001d4a] mt-0.5">{slotPesoKg.toFixed(2)} kg</p>
                    <p className="text-[10px] text-[#910048] font-semibold">{pesoSharePct}% del total</p>
                  </div>
                  <div className="rounded-lg bg-white border border-slate-200/80 p-2">
                    <p className="text-[10px] text-slate-400 font-bold uppercase">CO₂e Evitado</p>
                    <p className="text-sm font-black font-mono text-emerald-700 mt-0.5">{slotCo2Kg} kg</p>
                    <p className="text-[10px] text-slate-500 font-semibold">Factor {co2Factor}x</p>
                  </div>
                  <div className="rounded-lg bg-white border border-slate-200/80 p-2">
                    <p className="text-[10px] text-slate-400 font-bold uppercase">Uso Bodega</p>
                    <p className="text-sm font-black font-mono text-[#001d4a] mt-0.5">
                      {isOccupied ? `+${ocupacionUnitPct}%` : '0%'}
                    </p>
                    <p className="text-[10px] text-slate-500 font-semibold">de {selectedSlot.NombreCentro}</p>
                  </div>
                </div>

                {linkedIndicadores.length > 0 && (
                  <div className="pt-1.5 border-t border-slate-200/70 space-y-1">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      Indicadores registrados vinculados a esta posición:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {linkedIndicadores.map((li) => (
                        <span
                          key={li.IDIndicador}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-[#001d4a]"
                        >
                          {li.Nombre}: <strong className="font-mono text-[#910048]">{li.Valor}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Dispositivo alojado O Asignador para estante libre */}
              {isOccupied ? (
                <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-extrabold text-[#001d4a] text-sm flex items-center gap-1.5">
                      <Cpu className="w-4 h-4 text-[#910048]" />
                      Dispositivo Alojado
                    </h4>
                    {selectedSlot.NombreCondicion && <StatusBadge status={selectedSlot.NombreCondicion} />}
                  </div>

                  <div className="flex items-center gap-3">
                    {slotImg && (
                      <img
                        src={slotImg}
                        alt={selectedSlot.NumeroSerie}
                        className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    )}
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 flex-1">
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">Serie</span>
                        <span className="font-mono font-black text-[#001d4a]">{selectedSlot.NumeroSerie}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">Marca / Categoría</span>
                        <span className="font-semibold text-slate-700">
                          {selectedSlot.NombreMarca} · {selectedSlot.NombreCategoria}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">Clasificación</span>
                        <span className="text-slate-700">{selectedSlot.Clasificacion}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">Peso</span>
                        <span className="font-mono font-bold text-[#910048]">
                          {selectedSlot.PesoKg ? `${Number(selectedSlot.PesoKg).toFixed(2)} kg` : 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      icon={AlertTriangle}
                      onClick={() => {
                        setNewAlert({
                          Nombre: `alerta en ${selectedSlot.Estante_Pasillo} (${selectedSlot.NumeroSerie})`,
                          Tipo: 'Capacidad Máxima',
                          IDInventario: String(selectedSlot.IDInventario)
                        });
                        setSelectedSlot(null);
                        setIsAlertModalOpen(true);
                      }}
                    >
                      Reportar alerta aquí
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      icon={Unlock}
                      loading={actionLoading}
                      onClick={() => handleToggleSlotState(selectedSlot, { liberar: true })}
                    >
                      Liberar estante (Marcar Libre)
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-3">
                  <p className="font-extrabold text-emerald-900 text-sm">
                    Asignar un Dispositivo RAEE a este estante libre
                  </p>
                  <Select
                    label="Seleccionar Dispositivo"
                    placeholder="-- Elige un equipo RAEE --"
                    value={assignDeviceId}
                    onChange={(e) => setAssignDeviceId(e.target.value)}
                    options={dispositivos.map((d) => ({
                      value: d.IDDispositivo,
                      label: `${d.NumeroSerie} · ${d.NombreMarca} (${d.NombreCategoria})${assignedDeviceIds.has(Number(d.IDDispositivo)) ? ' [mover desde otro estante]' : ' [disponible sin estante]'}`
                    }))}
                  />
                  <Button
                    variant="primary"
                    size="sm"
                    icon={Lock}
                    loading={actionLoading}
                    disabled={!assignDeviceId}
                    onClick={() => handleToggleSlotState(selectedSlot, { liberar: false, deviceId: assignDeviceId })}
                  >
                    Asignar y Marcar Ocupado
                  </Button>
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Confirm Delete Slot */}
      <ConfirmDialog
        isOpen={Boolean(slotToDelete)}
        onClose={() => setSlotToDelete(null)}
        onConfirm={handleDeleteSlotConfirm}
        loading={actionLoading}
        title="¿Liberar posición de almacén?"
        message={`¿Deseas eliminar la posición ${slotToDelete?.Estante_Pasillo} (${slotToDelete?.NombreCentro})?`}
      />
    </div>
  );
}

export default InventarioPage;
