import React, { useEffect, useState } from 'react';
import { dashboardService } from '../services/catalogoService';
import { auditoriaService } from '../services/centroService';
import { generateExecutivePdfReport } from '../services/reportPdf';
import Button from '../components/atomos/Button';
import InfoTooltip from '../components/atomos/InfoTooltip';
import WaveStatCard from '../components/moleculas/WaveStatCard';
import StatusBadge from '../components/moleculas/StatusBadge';
import StatisticsWaveCard from '../components/organismos/StatisticsWaveCard';
import LogisticsMiniMap from '../components/organismos/LogisticsMiniMap';
import KpiExplainModal from '../components/organismos/KpiExplainModal';
import TraceabilityReportModal from '../components/organismos/TraceabilityReportModal';
import { Spinner } from '../components/atomos/Alert';
import {
  Cpu,
  Truck,
  Warehouse,
  AlertTriangle,
  Network,
  ArrowRight,
  Leaf,
  Recycle,
  Package,
  Award,
  CloudOff,
  Zap,
  RefreshCw,
  Download,
  MapPin,
  ShieldCheck,
  UploadCloud,
  ChevronDown,
  Calendar,
  Tag,
  FileText
} from 'lucide-react';

function explainCondition(condicion = '') {
  const c = condicion.toLowerCase();
  if (c.includes('funcional') || c.includes('reúso') || c.includes('reuso') || c.includes('operativo')) {
    return 'Equipo funcional: priorizado para donación o segunda vida tras borrado seguro (máximo impacto ODS).';
  }
  if (c.includes('reacondicion') || c.includes('reparable') || c.includes('falla menor')) {
    return 'Requiere reacondicionamiento o intervención técnica menor para reincorporarse al uso.';
  }
  if (c.includes('recicl') || c.includes('desensamble')) {
    return 'No operable completo: se extraen componentes útiles, cobre, aluminio y polímeros reciclables.';
  }
  return 'Equipo obsoleto o con componentes peligrosos destinado a disposición final controlada bajo normativa RAEE.';
}

function explainMovement(tipo = '') {
  const t = tipo.toLowerCase();
  if (t.includes('recolec')) {
    return 'Retiro programado desde el punto generador hacia el centro de acopio asignado.';
  }
  if (t.includes('recep')) {
    return 'Confirmación fehaciente de ingreso físico del residuo electrónico en planta o almacén.';
  }
  return 'Evento logístico registrado en la cadena de custodia trazable de EcoRAEE Cloud.';
}

export function DashboardPage({ onNavigate }) {
  const [data, setData] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [selectedKpi, setSelectedKpi] = useState(null);
  const [isEntityReportOpen, setIsEntityReportOpen] = useState(false);
  const [expandedDeviceId, setExpandedDeviceId] = useState(null);
  const [expandedMovId, setExpandedMovId] = useState(null);

  const loadDashboard = async (forceRefresh = false, isSilent = false) => {
    try {
      setError(null);
      if (isSilent) setRefreshing(true);
      else setLoading(true);
      const res = await dashboardService.getStatsWithMeta(forceRefresh);
      setData(res.data);
      setMeta({
        cache: res.cache,
        serverLatencyMs: res.serverLatencyMs,
        clientLatencyMs: res.clientLatencyMs,
        kpiTargetMs: res.kpiTargetMs
      });
    } catch (err) {
      console.error('Error cargando stats de dashboard:', err);
      setError(err.message || 'No se pudo conectar con el servidor de EcoRAEE Cloud.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDashboard(false, false);
  }, []);

  const handleExportOdsCsv = () => {
    if (!data) return;
    const ods = data.ods || {};
    const kpis = data.kpis || {};
    const rows = [
      ['Seccion', 'Indicador', 'Valor', 'Unidad', 'Referencia'],
      ['ODS', 'RAEE Gestionado Total', ods.kgGestionadosTotal ?? 0, 'kg', 'OBJ-04 / ODS 12'],
      ['ODS', 'RAEE Reciclado (Desensamble y Chatarra)', ods.kgReciclados ?? 0, 'kg', 'ODS 12'],
      ['ODS', 'RAEE Reutilizado y Reparable', ods.kgReutilizados ?? 0, 'kg', 'ODS 12'],
      ['ODS', 'Equipos Operativos para Donacion / Reuso', ods.equiposDonacionReuso ?? 0, 'unidades', 'OBJ-04 / ODS 4-10'],
      ['ODS', 'Equipos con Falla Menor (Reparables)', ods.equiposReparables ?? 0, 'unidades', 'ODS 12'],
      ['ODS', 'Equipos para Reciclaje de Materiales', ods.equiposReciclaje ?? 0, 'unidades', 'ODS 12'],
      ['ODS', 'Emisiones de CO2 Evitadas', ods.co2EvitadoKg ?? 0, 'kg CO2e', 'ODS 13'],
      ['ODS', 'Tasa de Recuperacion Circular', ods.tasaRecuperacionCircularPct ?? 0, '%', 'KPI Circular'],
      ['Operacion', 'Total Dispositivos RAEE', kpis.totalDispositivos ?? 0, 'unidades', 'Inventario'],
      ['Operacion', 'Total Solicitudes', kpis.totalSolicitudes ?? 0, 'solicitudes', 'Logistica'],
      ['Operacion', 'Centros de Acopio Activos', kpis.totalCentros ?? 0, 'centros', 'Infraestructura'],
      ['Operacion', 'Alertas Activas', kpis.totalAlertasActivas ?? 0, 'alertas', 'Monitoreo'],
      ['Rendimiento', 'Estado Cache-Aside', meta?.cache || 'N/A', 'Redis', 'ADR-03'],
      ['Rendimiento', 'Latencia de Consulta', meta?.serverLatencyMs ?? meta?.clientLatencyMs ?? 0, 'ms', 'KPI-04 (<2000ms)']
    ];

    const csvContent =
      '\uFEFF' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `EcoRAEE_Reporte_ODS_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    // Registrar en Auditoría con IP, operador y zona
    auditoriaService
      .registrarEvento({
        TablaAfectada: 'Reporte',
        AccionRealizada: 'EXPORT',
        Detalle: `Exportación de reporte ODS CSV (${kpis.totalDispositivos ?? 0} dispositivos, ${ods.kgGestionadosTotal ?? 0} kg RAEE)`
      })
      .catch(() => {});
  };

  const handleExportPdf = () => {
    if (!data) return;
    generateExecutivePdfReport(data, meta);
    auditoriaService
      .registrarEvento({
        TablaAfectada: 'Reporte',
        AccionRealizada: 'EXPORT',
        Detalle: `Generación de reporte ejecutivo PDF ODS (${data.kpis?.totalDispositivos ?? 0} dispositivos, ${data.ods?.co2EvitadoKg ?? 0} kg CO2 evitados)`
      })
      .catch(() => {});
  };

  if (loading) return <Spinner size="lg" className="h-64" />;
  if (!data) {
    return (
      <div className="bg-white border border-rose-200 rounded-2xl p-8 text-center max-w-lg mx-auto my-10 shadow-xs space-y-4">
        <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <CloudOff className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">Error de conectividad con el tablero</h2>
          <p className="text-xs text-slate-500 mt-1">
            {error || 'No se pudieron cargar las estadísticas del servidor.'}
          </p>
        </div>
        <Button variant="primary" icon={RefreshCw} onClick={() => loadDashboard(false, false)}>
          Reintentar conexión
        </Button>
      </div>
    );
  }

  const { kpis, charts, recent, ods = {} } = data;
  const isCacheHit = (meta?.cache || '').toUpperCase().includes('HIT');
  const displayLatency = meta?.serverLatencyMs ?? meta?.clientLatencyMs ?? 0;
  const meetsKpi = displayLatency < (meta?.kpiTargetMs || 2000);

  const pendingSolicitudes = (charts.solicitudesPorEstado || [])
    .filter((s) => !String(s.estado || '').toLowerCase().includes('complet'))
    .reduce((acc, s) => acc + Number(s.cantidad || 0), 0);
  const topCentro = (charts.porCentro || [])[0] || null;
  const topCentroSharePct =
    topCentro && kpis.totalDispositivos > 0
      ? Math.round((Number(topCentro.total || 0) / kpis.totalDispositivos) * 100)
      : 0;
  const totalDonacionYReuso = (ods.equiposDonacionReuso ?? 0) + (ods.equiposReparables ?? 0);
  const alertPressurePct = Math.min(100, Math.round(((kpis.totalAlertasActivas || 0) / Math.max(kpis.totalDispositivos || 1, 10)) * 100));

  const kpiExplanations = {
    raeeKg: {
      title: 'RAEE Gestionados12',
      subtitle: 'Impacto ambiental directo · OBJ-04 / ODS 12',
      value: (ods.kgGestionadosTotal ?? 0).toLocaleString(),
      unit: 'kg',
      tag: 'ODS 12 · Economía Circular',
      what: 'Masa total estimada de residuos eléctricos y electrónicos ingresados bajo custodia trazable en EcoRAEE Cloud.',
      formula: 'Σ (Dispositivos por Categoría × Peso Promedio ONU/UIT en kg)',
      why: 'Permite cuantificar con precisión el volumen de residuos electrónicos gestionados de forma responsable.',
      targetTab: 'dispositivos',
      actionLabel: 'Ver Dispositivos RAEE'
    },
    donacionReuso: {
      title: 'Donación y Reutilización',
      subtitle: 'Extensión de vida útil e impacto social · OBJ-04',
      value: totalDonacionYReuso,
      unit: 'equipos',
      tag: 'ODS 4 y 10 · Inclusión Digital',
      what: 'Equipos diagnosticados como operativos para segunda vida/donación y aparatos con fallas menores reparables.',
      formula: 'COUNT(Operativo para Reúso) + COUNT(Falla Menor Reparable)',
      why: 'Prioriza la reutilización y donación antes del reciclaje, maximizando el beneficio ambiental y social.',
      targetTab: 'evaluaciones',
      actionLabel: 'Ver Evaluaciones Técnicas'
    },
    co2Evitado: {
      title: 'CO₂ Evitado',
      subtitle: 'Contribución climática estimada · ODS 13',
      value: (ods.co2EvitadoKg ?? 0).toLocaleString(),
      unit: 'kg CO₂e',
      tag: 'ODS 13 · Acción por el Clima',
      what: 'Emisiones de gases de efecto invernadero evitadas gracias a la recuperación de materiales y reúso de equipos.',
      formula: '(kg Reutilizados × 4.2 kg CO₂e) + (kg Reciclados × 1.8 kg CO₂e)',
      why: 'Traduce el inventario técnico a un indicador climático universal para reportes institucionales.',
      targetTab: 'inventario',
      actionLabel: 'Ver Inventario y Alertas'
    },
    tasaCircular: {
      title: 'Recuperación Circular',
      subtitle: 'Eficiencia de aprovechamiento RAEE · INI-04',
      value: `${ods.tasaRecuperacionCircularPct ?? 0}%`,
      unit: '',
      tag: 'KPI Circularidad',
      what: 'Porcentaje de dispositivos registrados que ya cuentan con ruta de reúso, reparación o reciclaje controlado.',
      formula: '(Equipos Reúso + Reparables + Reciclaje) / Total Dispositivos × 100',
      why: 'Verifica que ningún equipo quede estancado sin destino sostenible definido.',
      targetTab: 'dispositivos',
      actionLabel: 'Revisar Clasificación'
    },
    alertasImportantes: {
      title: 'Atención: Alertas Importantes',
      subtitle: 'Monitoreo preventivo de capacidad, seguridad y retiros',
      value: kpis.totalAlertasActivas,
      unit: 'alertas activas',
      tag: `Prioridad ${alertPressurePct}%`,
      what: 'Consolida las alertas activas generadas por saturación de estantes en centros de acopio o detección de materiales peligrosos, junto con el volumen de retiros en seguimiento.',
      formula: `COUNT(Alerta WHERE Activa = 1) = ${kpis.totalAlertasActivas} · Solicitudes activas = ${pendingSolicitudes}`,
      why: 'Permite anticipar incidentes ambientales, evitar desbordamiento de bodegas y priorizar las órdenes logísticas críticas.',
      targetTab: 'inventario',
      actionLabel: 'Ir a Inventario y Alertas'
    },
    centroPrincipal: {
      title: topCentro ? topCentro.name : 'Centro Principal',
      subtitle: 'Nodo con mayor concentración de inventario RAEE',
      value: topCentro ? topCentro.total : 0,
      unit: 'equipos',
      tag: `${topCentroSharePct}% del inventario`,
      what: 'Identifica automáticamente el centro de acopio o planta de tratamiento que actualmente almacena la mayor proporción de equipos RAEE de toda la red.',
      formula: `MAX(COUNT(Dispositivo) GROUP BY Centro) / Total (${kpis.totalDispositivos}) × 100 = ${topCentroSharePct}%`,
      why: 'Ayuda a detectar desbalances de carga entre sedes y decidir cuándo redistribuir envíos mediante el simulador Dijkstra.',
      targetTab: 'centros',
      actionLabel: 'Administrar Centros de Acopio'
    }
  };

  // Acciones rápidas: todas comienzan limpias y rellenan con colores UIDE al pasar el mouse
  const quickActions = [
    {
      id: 'dispositivos',
      title: 'Registrar RAEE',
      subtitle: 'Reporta un nuevo residuo',
      icon: UploadCloud,
      idleIcon: 'bg-[#910048]/10 text-[#910048]',
      hoverCard: 'hover:bg-[#910048] hover:border-[#910048] hover:shadow-md',
      hoverIcon: 'group-hover:bg-white/15 group-hover:text-[#EAAA00]',
      hoverTitle: 'group-hover:text-white',
      hoverSubtitle: 'group-hover:text-rose-100',
      hoverArrow: 'group-hover:bg-white/20 group-hover:text-[#EAAA00]'
    },
    {
      id: 'solicitudes',
      title: 'Solicitudes y Retiros',
      subtitle: 'Gestiona tus solicitudes',
      icon: Truck,
      idleIcon: 'bg-[#001d4a]/10 text-[#001d4a]',
      hoverCard: 'hover:bg-[#001d4a] hover:border-[#001d4a] hover:shadow-md',
      hoverIcon: 'group-hover:bg-white/15 group-hover:text-[#EAAA00]',
      hoverTitle: 'group-hover:text-white',
      hoverSubtitle: 'group-hover:text-slate-200',
      hoverArrow: 'group-hover:bg-white/20 group-hover:text-[#EAAA00]'
    },
    {
      id: 'evaluaciones',
      title: 'Evaluaciones Técnicas',
      subtitle: 'Realiza diagnósticos',
      icon: ShieldCheck,
      idleIcon: 'bg-[#EAAA00]/20 text-amber-800',
      hoverCard: 'hover:bg-[#EAAA00] hover:border-[#EAAA00] hover:shadow-md',
      hoverIcon: 'group-hover:bg-[#001d4a]/15 group-hover:text-[#001d4a]',
      hoverTitle: 'group-hover:text-[#001d4a]',
      hoverSubtitle: 'group-hover:text-slate-800',
      hoverArrow: 'group-hover:bg-[#001d4a] group-hover:text-[#EAAA00]'
    },
    {
      id: 'red',
      title: 'Simular Red y Flujo',
      subtitle: 'Analiza rutas Dijkstra',
      icon: Network,
      idleIcon: 'bg-[#910048]/10 text-[#910048]',
      hoverCard: 'hover:bg-[#6e0037] hover:border-[#6e0037] hover:shadow-md',
      hoverIcon: 'group-hover:bg-white/15 group-hover:text-[#EAAA00]',
      hoverTitle: 'group-hover:text-white',
      hoverSubtitle: 'group-hover:text-rose-100',
      hoverArrow: 'group-hover:bg-white/20 group-hover:text-[#EAAA00]'
    }
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* 1. BANNER HERO COMPACTO (Identidad UIDE: #001d4a + #910048 + diagonal #EAAA00) */}
      <section className="relative overflow-hidden rounded-3xl bg-[#001d4a] px-6 py-7 sm:px-8 sm:py-8 text-white shadow-lg">
        <svg
          viewBox="0 0 600 220"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <polygon points="340,220 600,130 600,160 400,220" fill="#EAAA00" fillOpacity="0.95" />
          <polygon points="385,220 600,152 600,220" fill="#910048" fillOpacity="0.95" />
        </svg>

        <div
          aria-hidden="true"
          className="pointer-events-none hidden lg:flex items-center justify-center absolute right-10 top-1/2 -translate-y-1/2 w-52 h-52"
        >
          <div className="relative w-44 h-44 rounded-full bg-white/10 border border-white/20 backdrop-blur-xs flex items-center justify-center shadow-2xl">
            <div className="w-32 h-32 rounded-full bg-[#910048]/35 border border-[#EAAA00]/45 flex items-center justify-center">
              <img
                src="/isotipo-uide.png"
                alt=""
                className="w-16 h-16 object-contain drop-shadow-lg"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            </div>
            <span className="absolute -top-2 -right-2 w-10 h-10 rounded-xl bg-[#EAAA00] text-slate-950 flex items-center justify-center shadow-md">
              <Recycle className="w-5 h-5" />
            </span>
            <span className="absolute -bottom-1 -left-3 w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-md">
              <Leaf className="w-5 h-5" />
            </span>
          </div>
        </div>

        <div className="relative z-10 flex flex-col gap-4 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-[#EAAA00] text-slate-950 tracking-wide shadow-xs">
              <Zap className="w-3 h-3 fill-slate-950" />
              UIDE · Powered by ASU®
            </span>
            {meta && (
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-white/12 border border-white/20 text-white"
                title="ADR-03 / KPI-04: Patrón Cache-Aside en Redis con meta menor a 2000 ms"
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isCacheHit ? 'bg-emerald-400' : 'bg-[#EAAA00]'}`} />
                {isCacheHit ? 'Redis HIT' : 'BD MISS'} · {displayLatency} ms
                {meetsKpi && <span className="text-emerald-300 font-sans">(&lt;2s)</span>}
              </span>
            )}
          </div>

          <div>
            <h1 className="text-3xl sm:text-4xl md:text-[42px] font-black tracking-tight text-white leading-[1.08]">
              EcoRAEE Cloud
              <span className="block">
                en <span className="text-[#EAAA00]">cifras</span>
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/95 mt-2.5 max-w-lg leading-relaxed">
              Gestiona, monitorea y da seguimiento al reciclaje de residuos electrónicos de manera eficiente y sostenible.
            </p>
          </div>

          <div className="flex flex-wrap items-start gap-2.5 pt-1">
            <button
              type="button"
              disabled={refreshing}
              onClick={() => loadDashboard(false, true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white/12 hover:bg-white/20 border border-white/20 text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Actualizando...' : 'Actualizar datos'}
            </button>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleExportOdsCsv}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-[#EAAA00] hover:bg-[#d99b00] text-slate-950 transition-colors cursor-pointer shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar reporte CSV
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-white/15 hover:bg-white text-white hover:text-[#001d4a] border border-white/30 transition-colors cursor-pointer shadow-xs"
              >
                <FileText className="w-3.5 h-3.5" />
                Generar reporte PDF
              </button>
              <button
                type="button"
                onClick={() => setIsEntityReportOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-[#910048] hover:bg-[#720038] text-white border border-white/20 transition-colors cursor-pointer shadow-xs"
              >
                <FileText className="w-3.5 h-3.5 text-[#EAAA00]" />
                Reporte por Equipo / UUID / Solicitud
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FILA DE 4 TARJETAS KPI BLANCAS CON ONDAS ANIMADAS */}
      <section aria-label="Indicadores principales ODS" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <WaveStatCard
          icon={Recycle}
          theme="maroon"
          label="RAEE Gestionados"
          value={(ods.kgGestionadosTotal ?? 0).toLocaleString()}
          unit="kg"
          subtext={`${ods.kgReciclados ?? 0} kg reciclados · ${ods.kgReutilizados ?? 0} kg reúso`}
          tooltip="Masa total estimada de RAEE bajo custodia trazable (OBJ-04 / ODS 12). Haz clic en la tarjeta para ver la fórmula."
          onClick={() => setSelectedKpi(kpiExplanations.raeeKg)}
        />
        <WaveStatCard
          icon={Package}
          theme="navy"
          label="Donación y Reutilización"
          value={totalDonacionYReuso}
          unit="equipos"
          subtext={`${ods.equiposDonacionReuso ?? 0} operativos · ${ods.equiposReparables ?? 0} reparables`}
          tooltip="Equipos aptos para segunda vida, donación educativa o reparación menor (OBJ-04)."
          onClick={() => setSelectedKpi(kpiExplanations.donacionReuso)}
        />
        <WaveStatCard
          icon={Leaf}
          theme="emerald"
          label="CO₂ Evitado"
          value={(ods.co2EvitadoKg ?? 0).toLocaleString()}
          unit="kg CO₂e"
          subtext="Impacto positivo · ODS 13"
          tooltip="Emisiones de CO₂ equivalente evitadas mediante reciclaje y reutilización de RAEE."
          onClick={() => setSelectedKpi(kpiExplanations.co2Evitado)}
        />
        <WaveStatCard
          icon={Award}
          theme="gold"
          label="Recuperación Circular"
          value={`${ods.tasaRecuperacionCircularPct ?? 0}%`}
          subtext={
            (ods.tasaRecuperacionCircularPct ?? 0) >= 80
              ? '✓ Objetivo circular alcanzado'
              : `${ods.equiposReciclaje ?? 0} equipos en reciclaje`
          }
          tooltip="Porcentaje del inventario RAEE clasificado dentro de la economía circular."
          onClick={() => setSelectedKpi(kpiExplanations.tasaCircular)}
        />
      </section>

      {/* 3. ACCIONES RÁPIDAS (Relleno con colores institucionales UIDE al pasar el mouse) */}
      <section className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-1.5 h-6 rounded-full bg-[#EAAA00]" aria-hidden="true" />
            <h2 className="text-base font-extrabold text-[#001d4a]">Acciones Rápidas</h2>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            Pasa el cursor y elige una acción
            <span className="w-5 h-5 rounded-full bg-slate-100 text-[#001d4a] inline-flex items-center justify-center">
              <ArrowRight className="w-3 h-3" />
            </span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.id}
                type="button"
                onClick={() => onNavigate(act.id)}
                className={`group flex items-center justify-between gap-2.5 rounded-xl bg-slate-50/70 border border-slate-200/90 px-3.5 py-3.5 text-left transition-all duration-300 hover:-translate-y-0.5 cursor-pointer ${act.hoverCard}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-300 ${act.idleIcon} ${act.hoverIcon}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-[13px] font-extrabold text-[#001d4a] leading-tight transition-colors duration-300 ${act.hoverTitle}`}
                    >
                      {act.title}
                    </p>
                    <p
                      className={`text-[11px] text-slate-500 mt-0.5 truncate transition-colors duration-300 ${act.hoverSubtitle}`}
                    >
                      {act.subtitle}
                    </p>
                  </div>
                </div>
                <span
                  className={`w-7 h-7 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center shrink-0 transition-all duration-300 group-hover:translate-x-0.5 ${act.hoverArrow}`}
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. FILA DE 3 TARJETAS OPERATIVAS (Alertas animadas + Gráfico interactivo + Centro Principal) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        {/* Tarjeta 1: Atención Alertas Importantes (clicable → modal informativo + onda animada) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setSelectedKpi(kpiExplanations.alertasImportantes)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setSelectedKpi(kpiExplanations.alertasImportantes);
            }
          }}
          className="group relative rounded-2xl bg-[#FDF2F7] border border-rose-200/90 hover:border-[#910048]/40 p-5 pb-8 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between min-h-[235px] cursor-pointer"
        >
          <div className="relative z-10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-rose-100 text-[#910048] flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </span>
                <h3 className="text-sm font-extrabold text-rose-950 truncate">
                  Atención: Alertas Importantes
                </h3>
                <InfoTooltip
                  text="Resume los focos operativos que requieren acción: alertas de capacidad/seguridad en almacén y solicitudes logísticas en trámite."
                  label="Explicación de alertas"
                />
              </div>
              <span className="inline-flex items-center justify-center min-w-[26px] h-6 px-2 rounded-full text-xs font-black bg-[#910048] text-white shadow-xs">
                {kpis.totalAlertasActivas}
              </span>
            </div>

            {/* Indicador visual de nivel de atención */}
            <div className="rounded-xl bg-white/80 border border-rose-100 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-rose-900">Nivel de prioridad operativa</span>
                <span className="font-mono text-[#910048]">{alertPressurePct}%</span>
              </div>
              <div className="w-full bg-rose-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-[#910048] h-2 rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(12, alertPressurePct)}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-white/90 border border-rose-100 py-2 px-1">
                <p className="text-base font-black text-[#001d4a] leading-none">{kpis.totalDispositivos}</p>
                <p className="text-[10px] font-semibold text-slate-500 mt-1">Equipos</p>
              </div>
              <div className="rounded-xl bg-white/90 border border-rose-100 py-2 px-1">
                <p className="text-base font-black text-[#910048] leading-none">{kpis.totalAlertasActivas}</p>
                <p className="text-[10px] font-semibold text-slate-500 mt-1">Alertas</p>
              </div>
              <div className="rounded-xl bg-white/90 border border-rose-100 py-2 px-1">
                <p className="text-base font-black text-[#001d4a] leading-none">{pendingSolicitudes}</p>
                <p className="text-[10px] font-semibold text-slate-500 mt-1">Retiros</p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNavigate('inventario');
            }}
            className="relative z-10 mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#910048] hover:text-[#6e0037] cursor-pointer self-start"
          >
            Revisar inventario y alertas
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </button>

          {/* Onda animada inferior */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-7 overflow-hidden rounded-b-2xl"
          >
            <svg
              viewBox="0 0 600 40"
              preserveAspectRatio="none"
              className="wave-card-track-front absolute bottom-0 left-0 h-7 opacity-20 group-hover:opacity-75 transition-all duration-500"
            >
              <path
                d="M0,26 C75,10 150,38 225,22 C265,14 285,22 300,26 C375,10 450,38 525,22 C565,14 585,22 600,26 L600,40 L0,40 Z"
                fill="#910048"
              />
            </svg>
          </div>
        </div>

        {/* Tarjeta 2: Estadísticas del Sistema (Gráfico animado, ampliable y con comparador A vs B) */}
        <StatisticsWaveCard charts={charts} />

        {/* Tarjeta 3: Centro Principal (clicable → modal informativo + barra de concentración + onda UIDE) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setSelectedKpi(kpiExplanations.centroPrincipal)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setSelectedKpi(kpiExplanations.centroPrincipal);
            }
          }}
          className="group relative rounded-2xl bg-white border border-slate-200/90 hover:border-[#001d4a]/40 p-5 pb-8 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between min-h-[235px] cursor-pointer"
        >
          <div className="relative z-10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#001d4a]">
                <span className="w-7 h-7 rounded-lg bg-[#001d4a]/10 text-[#910048] flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </span>
                <span>Centro Principal</span>
                <InfoTooltip
                  text="Se destaca automáticamente el centro de acopio o planta que concentra el mayor volumen de dispositivos RAEE almacenados."
                  label="Por qué aparece este centro"
                />
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#001d4a] text-[#EAAA00]">
                {kpis.totalCentros} activos
              </span>
            </div>

            <div>
              <h3 className="text-base font-black text-[#001d4a] leading-snug">
                {topCentro ? topCentro.name : 'Sin centros registrados'}
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                {topCentro
                  ? `Almacena ${topCentro.total} dispositivos RAEE · Flujo óptimo de red: ${(kpis.flujoMaximoSimulado || 0).toLocaleString()} u`
                  : 'Administra tus puntos de acopio y plantas de tratamiento RAEE.'}
              </p>
            </div>

            {/* Barra de concentración de carga */}
            <div className="rounded-xl bg-white border border-slate-200/80 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-slate-600">Concentración del inventario</span>
                <span className="font-mono text-[#001d4a]">{topCentroSharePct}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-[#001d4a] h-2 rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(8, topCentroSharePct)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigate('centros');
              }}
              className="inline-flex items-center gap-2 rounded-full bg-[#001d4a]/5 hover:bg-[#001d4a] border border-[#001d4a]/20 hover:border-[#001d4a] px-4 py-1.5 text-xs font-extrabold text-[#001d4a] hover:text-white transition-colors cursor-pointer"
            >
              <Warehouse className="w-3.5 h-3.5" />
              Ver centros
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <div className="w-11 h-11 rounded-2xl bg-white border border-[#910048]/20 shadow-2xs flex items-center justify-center shrink-0">
              <img
                src="/isotipo-uide.png"
                alt="UIDE"
                className="w-6 h-6 object-contain"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            </div>
          </div>

          {/* Onda animada inferior */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-7 overflow-hidden rounded-b-2xl"
          >
            <svg
              viewBox="0 0 600 40"
              preserveAspectRatio="none"
              className="wave-card-track-front absolute bottom-0 left-0 h-7 opacity-20 group-hover:opacity-80 transition-all duration-500"
            >
              <path
                d="M0,26 C75,12 150,38 225,24 C265,16 285,22 300,26 C375,12 450,38 525,24 C565,16 585,22 600,26 L600,40 L0,40 Z"
                fill="#001d4a"
              />
            </svg>
          </div>
        </div>
      </section>

      {/* 5. RESUMEN DE ACTIVIDAD RECIENTE (Con pestañas informativas desplegables por registro) */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Últimos Dispositivos RAEE Registrados */}
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 bg-[#FDF2F7] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-1.5 h-7 rounded-full bg-[#910048] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm sm:text-base font-extrabold text-[#001d4a] truncate">
                    Últimos Dispositivos RAEE Registrados
                  </h3>
                  <InfoTooltip
                    text="Muestra los 5 ingresos más recientes a la cadena de custodia. Haz clic en cualquier equipo para desplegar su ficha rápida y el porqué de su condición."
                    label="Información sobre dispositivos recientes"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Haz clic en un equipo para ver su ruta circular y detalle técnico
                </p>
              </div>
            </div>
            <Button variant="ghost" size="sm" icon={ArrowRight} onClick={() => onNavigate('dispositivos')}>
              Gestionar
            </Button>
          </div>

          <div className="divide-y divide-slate-100 px-3 sm:px-5 py-2">
            {recent.dispositivos.map((d) => {
              const isOpen = expandedDeviceId === d.IDDispositivo;
              return (
                <div key={d.IDDispositivo} className="py-2.5">
                  <button
                    type="button"
                    onClick={() => setExpandedDeviceId(isOpen ? null : d.IDDispositivo)}
                    className="w-full flex items-center justify-between gap-3 text-left rounded-xl px-2 py-1.5 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#910048]/10 text-[#910048] flex items-center justify-center shrink-0">
                        <Cpu className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-extrabold text-[#001d4a] text-sm font-mono block truncate">
                          {d.NumeroSerie}
                        </span>
                        <p className="text-xs text-slate-500 truncate">
                          {d.NombreMarca} · {d.NombreCategoria}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right hidden sm:block">
                        <StatusBadge status={d.NombreCondicion} />
                        <p className="text-[11px] text-slate-400 mt-0.5 truncate max-w-[180px]">{d.Centro}</p>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#910048]' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {/* Pestaña informativa desplegable del dispositivo */}
                  {isOpen && (
                    <div className="mt-2 ml-2 sm:ml-12 mr-2 rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold">
                          <Tag className="w-3 h-3 text-[#910048]" />
                          Clasificación: {d.Clasificacion || 'RAEE Estándar'}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold">
                          <MapPin className="w-3 h-3 text-[#001d4a]" />
                          {d.Centro}
                        </span>
                        {d.FechaRegistro && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 font-mono">
                            <Calendar className="w-3 h-3 text-amber-600" />
                            {new Date(d.FechaRegistro).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        <strong className="text-[#001d4a]">¿Por qué está en «{d.NombreCondicion}»?</strong>{' '}
                        {explainCondition(d.NombreCondicion)}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Flujo Logístico Reciente */}
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 bg-[#EFF4FB] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-1.5 h-7 rounded-full bg-[#001d4a] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm sm:text-base font-extrabold text-[#001d4a] truncate">
                    Flujo Logístico Reciente
                  </h3>
                  <InfoTooltip
                    text="Línea de tiempo de los últimos eventos de recolección y recepción asociados a solicitudes de retiro. Haz clic en un evento para ver su significado."
                    label="Información sobre flujo logístico"
                  />
                </div>
                <p className="text-[11px] text-slate-500">Cadena de custodia paso a paso</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('solicitudes')}>
              Ver todo
            </Button>
          </div>

          <div className="p-4 space-y-2.5 flex-1">
            {recent.movimientos.map((m) => {
              const isOpen = expandedMovId === m.IDMovimiento;
              return (
                <div
                  key={m.IDMovimiento}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-white hover:border-[#001d4a]/30 transition-all"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedMovId(isOpen ? null : m.IDMovimiento)}
                    className="w-full p-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-[#EAAA00] ring-4 ring-[#EAAA00]/20 shrink-0" />
                        <span className="font-extrabold text-[#001d4a] text-xs truncate">
                          Movimiento #{m.IDMovimiento} · {m.Tipo}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 shrink-0">
                        {new Date(m.Fecha).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 pl-4">
                      <span>Solicitud #{m.IDSolicitud}</span>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={m.EstadoSolicitud} />
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-[#001d4a]' : ''
                          }`}
                        />
                      </div>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-3 pb-3 pt-2 border-t border-slate-200/70 text-[11px] text-slate-600 leading-relaxed space-y-1">
                      <p>
                        <strong className="text-[#001d4a]">Detalle del evento:</strong> {explainMovement(m.Tipo)}
                      </p>
                      <LogisticsMiniMap movimiento={m} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Modal explicativo al hacer clic en cualquier tarjeta KPI */}
      <KpiExplainModal
        item={selectedKpi}
        onClose={() => setSelectedKpi(null)}
        onNavigate={onNavigate}
      />

      {/* Buscador y Reporte Individual de Trazabilidad por Equipo / UUID / Solicitud */}
      <TraceabilityReportModal
        isOpen={isEntityReportOpen}
        onClose={() => setIsEntityReportOpen(false)}
      />
    </div>
  );
}

export default DashboardPage;
