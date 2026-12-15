import React, { useState, useEffect, useMemo, useRef } from 'react';
import { centroService } from '../services/centroService';
import { catalogoService } from '../services/catalogoService';
import dispositivoService, { resolveMediaUrl } from '../services/dispositivoService';
import Button from '../components/atomos/Button';
import Input from '../components/atomos/Input';
import Select from '../components/atomos/Select';
import Modal from '../components/moleculas/Modal';
import WaveStatCard from '../components/moleculas/WaveStatCard';
import ConfirmDialog from '../components/moleculas/ConfirmDialog';
import { Spinner } from '../components/atomos/Alert';
import {
  Warehouse,
  Plus,
  MapPin,
  Gauge,
  Send,
  Trash2,
  Edit2,
  Camera,
  Map as MapIcon,
  Maximize2,
  ExternalLink,
  UploadCloud,
  Cpu,
  Navigation
} from 'lucide-react';

const PRESET_QUITO_MAPS = [
  { label: 'Mapa Planta Norte (Eloy Alfaro)', url: '/maps/mapa-planta-norte.jpg', lat: '-0.156200', lng: '-78.478300' },
  { label: 'Mapa Planta Sur (Maldonado)', url: '/maps/mapa-planta-sur.jpg', lat: '-0.268900', lng: '-78.532100' },
  { label: 'Mapa Centro Valle (Cumbayá)', url: '/maps/mapa-centro-valle.jpg', lat: '-0.204500', lng: '-78.431200' }
];

function buildGoogleMapsUrl(centro) {
  if (centro?.Latitud != null && centro?.Longitud != null) {
    return `https://www.google.com/maps/search/?api=1&query=${centro.Latitud},${centro.Longitud}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${centro?.Direccion || centro?.Nombre || 'Quito'}, Quito, Ecuador`)}`;
}

function buildOsmEmbedUrl(lat, lng) {
  const la = Number(lat);
  const lo = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return null;
  const d = 0.012;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${lo - d}%2C${la - d}%2C${lo + d}%2C${la + d}&layer=mapnik&marker=${la}%2C${lo}`;
}

export function CentrosPage() {
  const [centros, setCentros] = useState([]);
  const [catalogos, setCatalogos] = useState({});
  const [loading, setLoading] = useState(true);
  const [serviceError, setServiceError] = useState(null);

  // Pestaña activa por tarjeta ('map' | 'photo')
  const [cardMediaTab, setCardMediaTab] = useState({});

  // Modal Crear / Editar
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCentro, setEditingCentro] = useState(null);
  const [formData, setFormData] = useState({
    Nombre: '',
    Direccion: '',
    ImagenURL: '',
    MapaURL: '',
    Latitud: '',
    Longitud: '',
    IDTipoCentro: '',
    IDUbicacion: '',
    IDCapacidad: '',
    IDDestino: ''
  });
  const [uploadingField, setUploadingField] = useState(null); // 'ImagenURL' | 'MapaURL' | null
  const photoInputRef = useRef(null);
  const mapInputRef = useRef(null);

  // Modal Ampliar Mapa / Foto
  const [mapPreviewCentro, setMapPreviewCentro] = useState(null);
  const [mapPreviewMode, setMapPreviewMode] = useState('image'); // 'image' | 'osm' | 'photo'

  // Confirmar eliminación
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [centroToDelete, setCentroToDelete] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      setServiceError(null);
      const [cRes, catRes] = await Promise.all([
        centroService.getAll(),
        catalogoService.getAll()
      ]);
      setCentros(cRes || []);
      setCatalogos(catRes || {});
    } catch (err) {
      console.error('Error cargando centros:', err);
      setServiceError(err.message || 'El microservicio de Centros (Node.js 20) no está disponible temporalmente.');
      setCentros([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const stats = useMemo(() => {
    const total = centros.length;
    const capacidadTotal = centros.reduce((acc, c) => acc + Number(c.Capacidad || 0), 0);
    const almacenadosTotal = centros.reduce((acc, c) => acc + Number(c.TotalDispositivosAlmacenados || 0), 0);
    const conMapaOFoto = centros.filter((c) => Boolean(c.MapaURL || c.ImagenURL || (c.Latitud && c.Longitud))).length;
    return { total, capacidadTotal, almacenadosTotal, conMapaOFoto };
  }, [centros]);

  const openCreateModal = () => {
    setEditingCentro(null);
    setFormData({
      Nombre: '',
      Direccion: '',
      ImagenURL: '',
      MapaURL: '',
      Latitud: '-0.180653',
      Longitud: '-78.467834',
      IDTipoCentro: catalogos.tiposCentro?.[0]?.IDTipoCentro || '',
      IDUbicacion: catalogos.ubicaciones?.[0]?.IDUbicacion || '',
      IDCapacidad: catalogos.capacidades?.[0]?.IDCapacidad || '',
      IDDestino: catalogos.destinos?.[0]?.IDDestino || ''
    });
    setIsFormOpen(true);
  };

  const openEditModal = (centro) => {
    setEditingCentro(centro);
    setFormData({
      Nombre: centro.Nombre || '',
      Direccion: centro.Direccion || '',
      ImagenURL: centro.ImagenURL || '',
      MapaURL: centro.MapaURL || '',
      Latitud: centro.Latitud != null ? String(centro.Latitud) : '',
      Longitud: centro.Longitud != null ? String(centro.Longitud) : '',
      IDTipoCentro: centro.IDTipoCentro || '',
      IDUbicacion: centro.IDUbicacion || '',
      IDCapacidad: centro.IDCapacidad || '',
      IDDestino: centro.IDDestino || ''
    });
    setIsFormOpen(true);
  };

  const handleUploadImageField = async (e, fieldName) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Solo se permiten imágenes (JPG, PNG, WEBP).');
      return;
    }
    try {
      setUploadingField(fieldName);
      const uploaded = await dispositivoService.uploadImage(file);
      setFormData((prev) => ({ ...prev, [fieldName]: uploaded?.url || '' }));
    } catch (err) {
      alert(err.message || 'No se pudo subir la imagen');
    } finally {
      setUploadingField(null);
      if (fieldName === 'ImagenURL' && photoInputRef.current) photoInputRef.current.value = '';
      if (fieldName === 'MapaURL' && mapInputRef.current) mapInputRef.current.value = '';
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      setActionFeedback(null);
      const payload = {
        ...formData,
        Latitud: formData.Latitud !== '' ? parseFloat(String(formData.Latitud).replace(',', '.')) : null,
        Longitud: formData.Longitud !== '' ? parseFloat(String(formData.Longitud).replace(',', '.')) : null
      };

      if (editingCentro) {
        await centroService.update(editingCentro.IDCentro, payload);
        setActionFeedback({ type: 'success', message: `Centro "${formData.Nombre}" actualizado con éxito.` });
      } else {
        await centroService.create(payload);
        setActionFeedback({ type: 'success', message: `Centro "${formData.Nombre}" creado correctamente.` });
      }

      setIsFormOpen(false);
      setEditingCentro(null);
      await loadData();
    } catch (err) {
      alert(err.message || 'Error al guardar centro');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!centroToDelete) return;
    try {
      setActionLoading(true);
      setActionFeedback(null);
      await centroService.delete(centroToDelete.IDCentro);
      setIsConfirmOpen(false);
      setCentroToDelete(null);
      setActionFeedback({ type: 'success', message: `Centro "${centroToDelete.Nombre}" eliminado correctamente.` });
      await loadData();
    } catch (err) {
      setIsConfirmOpen(false);
      setCentroToDelete(null);
      setActionFeedback({ type: 'warning', message: err.message || 'No se pudo eliminar el centro.' });
    } finally {
      setActionLoading(false);
    }
  };

  const photoPreview = resolveMediaUrl(formData.ImagenURL);
  const mapPreview = resolveMediaUrl(formData.MapaURL);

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
              <Warehouse className="w-3 h-3" />
              Red de Infraestructura · Quito (ms-centros-node)
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
              Centros de Acopio y <span className="text-[#EAAA00]">Ubicación en Mapa</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/95">
              Visualiza cada planta en Quito con su mapa interactivo, fotografía del centro, capacidad instalada y destino final autorizado.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-[#EAAA00] hover:bg-[#d99b00] text-slate-950 shadow-md transition-all hover:-translate-y-0.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Nuevo Centro de Acopio
          </button>
        </div>
      </section>

      {/* 2. 4 TARJETAS RESUMEN CON ONDAS ANIMADAS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <WaveStatCard
          icon={Warehouse}
          theme="maroon"
          label="Centros Activos"
          value={stats.total}
          unit="sedes"
          subtext="Red operativa en Quito"
          tooltip="Centros de acopio, tratamiento y distribución gestionados por el microservicio Node.js."
        />
        <WaveStatCard
          icon={Gauge}
          theme="navy"
          label="Capacidad Total"
          value={stats.capacidadTotal.toLocaleString()}
          unit="kg"
          subtext="Almacenamiento autorizado"
          tooltip="Suma de la capacidad máxima de almacenamiento de todas las plantas."
        />
        <WaveStatCard
          icon={Cpu}
          theme="emerald"
          label="RAEE Almacenados"
          value={stats.almacenadosTotal}
          unit="equipos"
          subtext="Distribuidos en red"
          tooltip="Total de dispositivos RAEE actualmente asignados a estos centros."
        />
        <WaveStatCard
          icon={MapIcon}
          theme="gold"
          label="Sedes Geolocalizadas"
          value={stats.conMapaOFoto}
          unit={`de ${stats.total}`}
          subtext="Con mapa o fotografía"
          tooltip="Centros que cuentan con vista previa de mapa de ubicación o fotografía cargada."
        />
      </section>

      {/* Aislamiento de fallos si el microservicio Node.js está caído */}
      {serviceError && (
        <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-300 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-extrabold text-sm">Aislamiento de Fallos Activo — Microservicio Node.js (Centros) Detenido</p>
            <p className="mt-1 opacity-90">{serviceError}</p>
          </div>
          <Button variant="primary" size="sm" onClick={loadData}>
            Reintentar conexión
          </Button>
        </div>
      )}

      {/* Feedback de acciones */}
      {actionFeedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-start justify-between gap-3 ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          <span className="font-semibold leading-relaxed">{actionFeedback.message}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="text-slate-500 hover:text-slate-800 font-bold cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* 3. GRID VISUAL DE CENTROS CON MAPA Y FOTO */}
      {loading ? (
        <Spinner size="lg" className="h-56" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
          {centros.map((centro) => {
            const almacenados = Number(centro.TotalDispositivosAlmacenados || 0);
            const capacidad = Number(centro.Capacidad || 0);
            const rawPct = capacidad > 0 ? Math.min(100, (almacenados / capacidad) * 100) : 0;
            const ocupacionLabel =
              rawPct === 0 ? '0%' : rawPct < 1 ? `${rawPct.toFixed(2)}%` : `${Math.round(rawPct)}%`;
            const barWidth = almacenados > 0 ? Math.max(rawPct, 4) : 0;

            const activeTab = cardMediaTab[centro.IDCentro] || (centro.MapaURL ? 'map' : centro.ImagenURL ? 'photo' : 'map');
            const mapaSrc = resolveMediaUrl(centro.MapaURL);
            const fotoSrc = resolveMediaUrl(centro.ImagenURL);

            return (
              <article
                key={centro.IDCentro}
                className="group rounded-2xl bg-white border border-slate-200/85 hover:border-[#910048]/40 shadow-xs hover:shadow-lg transition-all duration-300 overflow-hidden flex flex-col justify-between"
              >
                {/* Visualizador superior interactivo: Mapa de Ubicación / Foto del Centro */}
                <div className="relative h-48 bg-[#001d4a] overflow-hidden">
                  {activeTab === 'map' ? (
                    mapaSrc ? (
                      <>
                        <img
                          src={mapaSrc}
                          alt={`Mapa de ${centro.Nombre}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {/* Pin pulsante UIDE superpuesto */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 flex items-center justify-center"
                        >
                          <span className="w-10 h-10 rounded-full bg-[#910048]/30 animate-ping absolute" />
                          <span className="relative w-8 h-8 rounded-full bg-[#910048] border-2 border-[#EAAA00] text-white flex items-center justify-center shadow-lg">
                            <MapPin className="w-4 h-4" />
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 p-4 text-center">
                        <MapIcon className="w-8 h-8 text-[#EAAA00] mb-1.5" />
                        <p className="text-xs font-bold">Sin mapa cargado</p>
                        <button
                          type="button"
                          onClick={() => openEditModal(centro)}
                          className="mt-2 px-3 py-1 rounded-full bg-white/15 hover:bg-[#EAAA00] hover:text-slate-950 text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          + Agregar mapa
                        </button>
                      </div>
                    )
                  ) : fotoSrc ? (
                    <img
                      src={fotoSrc}
                      alt={`Fotografía de ${centro.Nombre}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 p-4 text-center">
                      <Camera className="w-8 h-8 text-[#EAAA00] mb-1.5" />
                      <p className="text-xs font-bold">Sin fotografía del centro</p>
                      <button
                        type="button"
                        onClick={() => openEditModal(centro)}
                        className="mt-2 px-3 py-1 rounded-full bg-white/15 hover:bg-[#EAAA00] hover:text-slate-950 text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        + Subir foto del centro
                      </button>
                    </div>
                  )}

                  {/* Capa sólida sutil para legibilidad sobre foto */}
                  <div className="pointer-events-none absolute inset-0 bg-slate-950/30" />

                  {/* Switch Mapa / Foto */}
                  <div className="absolute top-3 left-3 flex items-center gap-1 rounded-full bg-slate-950/70 backdrop-blur-xs p-0.5 border border-white/15">
                    <button
                      type="button"
                      onClick={() => setCardMediaTab((prev) => ({ ...prev, [centro.IDCentro]: 'map' }))}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold transition-colors cursor-pointer ${
                        activeTab === 'map' ? 'bg-[#EAAA00] text-slate-950' : 'text-white/85 hover:text-white'
                      }`}
                    >
                      <MapIcon className="w-3 h-3" />
                      Mapa
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardMediaTab((prev) => ({ ...prev, [centro.IDCentro]: 'photo' }))}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold transition-colors cursor-pointer ${
                        activeTab === 'photo' ? 'bg-[#EAAA00] text-slate-950' : 'text-white/85 hover:text-white'
                      }`}
                    >
                      <Camera className="w-3 h-3" />
                      Foto
                    </button>
                  </div>

                  {/* Botón ampliar mapa/foto */}
                  <button
                    type="button"
                    onClick={() => {
                      setMapPreviewCentro(centro);
                      setMapPreviewMode(activeTab === 'photo' && fotoSrc ? 'photo' : mapaSrc ? 'image' : 'osm');
                    }}
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-950/70 hover:bg-[#EAAA00] text-white hover:text-slate-950 border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
                    title="Ampliar mapa y ubicación"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>

                  {/* Etiqueta de tipo y coordenadas abajo */}
                  <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between gap-2 text-[10px]">
                    <span className="px-2 py-0.5 rounded-md bg-[#910048] text-white font-extrabold uppercase tracking-wider shadow-xs">
                      {centro.TipoCentro}
                    </span>
                    {centro.Latitud != null && centro.Longitud != null && (
                      <span className="font-mono font-bold text-[#FDE68A] bg-slate-950/60 px-2 py-0.5 rounded-md">
                        {Number(centro.Latitud).toFixed(4)}, {Number(centro.Longitud).toFixed(4)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Cuerpo de información */}
                <div className="p-5 space-y-3.5 text-xs flex-1 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-base font-black text-[#001d4a] truncate">{centro.Nombre}</h3>
                        <p className="text-slate-600 flex items-start gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 text-[#910048] shrink-0 mt-0.5" />
                          <span>{centro.Direccion}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(centro)}
                          className="p-1.5 text-slate-400 hover:text-[#001d4a] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          title="Editar centro, foto y mapa"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCentroToDelete(centro);
                            setIsConfirmOpen(true);
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Eliminar centro"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Capacidad y Ocupación */}
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 space-y-2">
                      <div className="flex items-center justify-between font-bold">
                        <span className="flex items-center gap-1.5 text-slate-600">
                          <Gauge className="w-3.5 h-3.5 text-[#910048]" />
                          Capacidad:
                        </span>
                        <span className="text-[#001d4a] font-mono">
                          {capacidad.toLocaleString()} {centro.UnidadMedida}
                        </span>
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                          <span>
                            Almacenados: <strong className="text-[#001d4a]">{almacenados}</strong> RAEE
                          </span>
                          <span className="font-bold font-mono text-[#910048]">{ocupacionLabel}</span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-2 rounded-full transition-all duration-500 ${
                              rawPct > 85 ? 'bg-rose-500' : rawPct > 60 ? 'bg-[#EAAA00]' : 'bg-[#001d4a]'
                            }`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Destino Final */}
                    {centro.DestinoNombre && (
                      <div className="p-2.5 rounded-xl bg-[#EFF4FB] border border-[#001d4a]/15 text-[#001d4a] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Send className="w-3.5 h-3.5 text-[#910048] shrink-0" />
                          <div className="min-w-0">
                            <p className="font-bold text-[10px] uppercase tracking-wider text-slate-500">Destino:</p>
                            <p className="font-extrabold truncate">{centro.DestinoNombre}</p>
                          </div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-white border border-slate-200 font-bold shrink-0">
                          {centro.TipoDestino}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Acciones del pie */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <a
                      href={buildGoogleMapsUrl(centro)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#001d4a] hover:text-[#910048] transition-colors"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      Abrir en Google Maps
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => openEditModal(centro)}
                      className="text-[11px] font-bold text-[#910048] hover:underline cursor-pointer"
                    >
                      Foto / Mapa →
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 4. MODAL AMPLIADO DE MAPA Y FOTOGRAFÍA */}
      <Modal
        isOpen={Boolean(mapPreviewCentro)}
        onClose={() => setMapPreviewCentro(null)}
        title={mapPreviewCentro ? `${mapPreviewCentro.Nombre} — Ubicación y Vista` : ''}
        subtitle={mapPreviewCentro?.Direccion}
        maxWidth="max-w-3xl"
      >
        {mapPreviewCentro && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {mapPreviewCentro.MapaURL && (
                  <button
                    type="button"
                    onClick={() => setMapPreviewMode('image')}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      mapPreviewMode === 'image' ? 'bg-[#910048] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    Mapa de Zona
                  </button>
                )}
                {mapPreviewCentro.Latitud != null && mapPreviewCentro.Longitud != null && (
                  <button
                    type="button"
                    onClick={() => setMapPreviewMode('osm')}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      mapPreviewMode === 'osm' ? 'bg-[#001d4a] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    Mapa Interactivo GPS
                  </button>
                )}
                {mapPreviewCentro.ImagenURL && (
                  <button
                    type="button"
                    onClick={() => setMapPreviewMode('photo')}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      mapPreviewMode === 'photo' ? 'bg-[#EAAA00] text-slate-950' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    Fotografía del Centro
                  </button>
                )}
              </div>

              <a
                href={buildGoogleMapsUrl(mapPreviewCentro)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#001d4a] hover:bg-[#910048] text-white text-xs font-bold transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Ver en Google Maps
              </a>
            </div>

            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[340px] flex items-center justify-center">
              {mapPreviewMode === 'osm' && buildOsmEmbedUrl(mapPreviewCentro.Latitud, mapPreviewCentro.Longitud) ? (
                <iframe
                  title={`Mapa GPS ${mapPreviewCentro.Nombre}`}
                  src={buildOsmEmbedUrl(mapPreviewCentro.Latitud, mapPreviewCentro.Longitud)}
                  className="w-full h-[380px] border-0"
                  loading="lazy"
                />
              ) : mapPreviewMode === 'photo' && resolveMediaUrl(mapPreviewCentro.ImagenURL) ? (
                <img
                  src={resolveMediaUrl(mapPreviewCentro.ImagenURL)}
                  alt={mapPreviewCentro.Nombre}
                  className="max-h-[420px] w-auto object-contain"
                />
              ) : resolveMediaUrl(mapPreviewCentro.MapaURL) ? (
                <img
                  src={resolveMediaUrl(mapPreviewCentro.MapaURL)}
                  alt={`Mapa ${mapPreviewCentro.Nombre}`}
                  className="max-h-[420px] w-full object-cover"
                />
              ) : (
                <p className="text-xs text-slate-300">No hay vista previa disponible para este centro.</p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* 5. MODAL CREAR / EDITAR CENTRO (CON FOTO, MAPA Y COORDENADAS) */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingCentro ? `Editar Centro: ${editingCentro.Nombre}` : 'Nuevo Centro de Acopio / Planta'}
        subtitle="Configura los datos, fotografía del centro y mapa de ubicación en Quito"
        maxWidth="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsFormOpen(false)} disabled={actionLoading || Boolean(uploadingField)}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={handleFormSubmit} loading={actionLoading} disabled={Boolean(uploadingField)}>
              {editingCentro ? 'Guardar Cambios' : 'Crear Centro'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Nombre del Centro / Planta"
              required
              maxLength={100}
              placeholder="ej. planta norte quito"
              value={formData.Nombre}
              onChange={(e) => setFormData({ ...formData, Nombre: e.target.value })}
            />
            <Input
              label="Dirección Exacta"
              required
              maxLength={180}
              placeholder="ej. av. eloy alfaro n45-10, quito"
              value={formData.Direccion}
              onChange={(e) => setFormData({ ...formData, Direccion: e.target.value })}
            />
          </div>

          {/* Carga de Fotografía del Centro y Mapa de Ubicación */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Fotografía del Centro */}
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3 space-y-2">
              <p className="text-[11px] font-extrabold text-[#001d4a] uppercase tracking-wider flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-[#910048]" />
                Fotografía del Centro
              </p>
              <div className="h-24 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center">
                {photoPreview ? (
                  <img src={photoPreview} alt="Foto centro" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-[11px] text-slate-400">Sin fotografía</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadImageField(e, 'ImagenURL')}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingField === 'ImagenURL'}
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[#910048] hover:bg-[#700037] text-white cursor-pointer disabled:opacity-50"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  {uploadingField === 'ImagenURL' ? 'Subiendo...' : photoPreview ? 'Cambiar foto' : 'Subir foto'}
                </button>
                {photoPreview && (
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, ImagenURL: '' }))}
                    className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    Quitar
                  </button>
                )}
              </div>
            </div>

            {/* Imagen del Mapa */}
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3 space-y-2">
              <p className="text-[11px] font-extrabold text-[#001d4a] uppercase tracking-wider flex items-center gap-1.5">
                <MapIcon className="w-3.5 h-3.5 text-[#001d4a]" />
                Imagen del Mapa de Ubicación
              </p>
              <div className="h-24 rounded-xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center">
                {mapPreview ? (
                  <img src={mapPreview} alt="Mapa centro" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-[11px] text-slate-400">Sin imagen de mapa</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={mapInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadImageField(e, 'MapaURL')}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingField === 'MapaURL'}
                  onClick={() => mapInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[#001d4a] hover:bg-[#002d72] text-white cursor-pointer disabled:opacity-50"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  {uploadingField === 'MapaURL' ? 'Subiendo...' : mapPreview ? 'Cambiar mapa' : 'Subir mapa'}
                </button>
                <select
                  aria-label="Seleccionar mapa de Quito precargado"
                  value=""
                  onChange={(e) => {
                    const preset = PRESET_QUITO_MAPS.find((p) => p.url === e.target.value);
                    if (preset) {
                      setFormData((prev) => ({
                        ...prev,
                        MapaURL: preset.url,
                        Latitud: preset.lat,
                        Longitud: preset.lng
                      }));
                    }
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700"
                >
                  <option value="">Mapas Quito...</option>
                  {PRESET_QUITO_MAPS.map((p) => (
                    <option key={p.url} value={p.url}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Coordenadas GPS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Latitud GPS (Quito)"
              preserveCase
              placeholder="ej. -0.156200"
              value={formData.Latitud}
              onChange={(e) => setFormData({ ...formData, Latitud: e.target.value.replace(/,/g, '.') })}
            />
            <Input
              label="Longitud GPS (Quito)"
              preserveCase
              placeholder="ej. -78.478300"
              value={formData.Longitud}
              onChange={(e) => setFormData({ ...formData, Longitud: e.target.value.replace(/,/g, '.') })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Tipo de Centro"
              required
              value={formData.IDTipoCentro}
              onChange={(e) => setFormData({ ...formData, IDTipoCentro: e.target.value })}
              options={(catalogos.tiposCentro || []).map((t) => ({ value: t.IDTipoCentro, label: t.Nombre }))}
            />
            <Select
              label="Ubicación Geográfica"
              required
              value={formData.IDUbicacion}
              onChange={(e) => setFormData({ ...formData, IDUbicacion: e.target.value })}
              options={(catalogos.ubicaciones || []).map((u) => ({ value: u.IDUbicacion, label: u.Nombre }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Capacidad Asignada"
              required
              value={formData.IDCapacidad}
              onChange={(e) => setFormData({ ...formData, IDCapacidad: e.target.value })}
              options={(catalogos.capacidades || []).map((c) => ({
                value: c.IDCapacidad,
                label: `${c.Capacidad} ${c.UnidadMedida}`
              }))}
            />
            <Select
              label="Destino Final Autorizado"
              value={formData.IDDestino}
              onChange={(e) => setFormData({ ...formData, IDDestino: e.target.value })}
              options={(catalogos.destinos || []).map((d) => ({
                value: d.IDDestino,
                label: `${d.Nombre} (${d.TipoDestino})`
              }))}
            />
          </div>
        </form>
      </Modal>

      {/* Confirm Delete */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="¿Eliminar Centro de Acopio?"
        message={`¿Seguro que desea eliminar el centro "${centroToDelete?.Nombre}"?`}
        loading={actionLoading}
      />
    </div>
  );
}

export default CentrosPage;
