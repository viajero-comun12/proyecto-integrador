import React, { useEffect, useState } from 'react';
import { dashboardService } from '../services/catalogoService';
import StatCard from '../components/moleculas/StatCard';
import Card from '../components/atomos/Card';
import Button from '../components/atomos/Button';
import StatusBadge from '../components/moleculas/StatusBadge';
import { Spinner } from '../components/atomos/Alert';
import { 
  Cpu, 
  Truck, 
  Warehouse, 
  AlertTriangle, 
  ClipboardCheck, 
  Network, 
  Plus, 
  ArrowRight,
  TrendingUp,
  BarChart3
} from 'lucide-react';

export function DashboardPage({ onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const res = await dashboardService.getStats();
      setData(res);
    } catch (err) {
      console.error('Error cargando stats de dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <Spinner size="lg" className="h-64" />;
  if (!data) return <p className="text-center text-slate-500 py-10">No se pudieron cargar las estadísticas.</p>;

  const { kpis, charts, recent } = data;

  return (
    <div className="space-y-6">
      {/* Header Banner UIDE & EcoRAEE */}
      <div className="relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#910048] rounded-2xl p-5 sm:p-6 md:p-8 text-white shadow-md border-b-4 border-[#EAAA00]">
        <div className="relative z-10 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-black bg-[#EAAA00] text-slate-950 uppercase tracking-wider shadow-xs">
              UIDE · Powered by ASU®
            </span>
            <span className="text-[#EAAA00] font-semibold text-xs">
              EcoRAEE Cloud v2.1
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight text-white leading-tight">
            Panel de Control y Trazabilidad RAEE
          </h1>
          <p className="text-xs sm:text-sm text-slate-200 mt-1 max-w-2xl font-normal">
            Gestión de Residuos de Aparatos Eléctricos y Electrónicos, optimización de red con Dijkstra y custodia ambiental bajo lineamientos institucionales.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 relative z-10 shrink-0">
          <Button
            variant="gold"
            icon={Plus}
            className="flex-1 sm:flex-none justify-center"
            onClick={() => onNavigate('dispositivos')}
          >
            Registrar RAEE
          </Button>
          <Button
            variant="outline"
            className="flex-1 sm:flex-none justify-center bg-white/10 text-white border-white/30 hover:bg-white/20 hover:text-white"
            onClick={() => onNavigate('solicitudes')}
          >
            Nueva Solicitud
          </Button>
        </div>
      </div>

      {/* KPI Cards Grid con Colores Institucionales UIDE */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        <StatCard
          title="Dispositivos RAEE"
          value={kpis.totalDispositivos}
          subtext="En inventario trazable"
          icon={Cpu}
          color="maroon"
        />
        <StatCard
          title="Solicitudes"
          value={kpis.totalSolicitudes}
          subtext="Retiros y recolección"
          icon={Truck}
          color="navy"
        />
        <StatCard
          title="Centros de Acopio"
          value={kpis.totalCentros}
          subtext="Plantas y almacenes"
          icon={Warehouse}
          color="gold"
        />
        <StatCard
          title="Alertas Activas"
          value={kpis.totalAlertasActivas}
          subtext="Capacidad y seguridad"
          icon={AlertTriangle}
          color="rose"
        />
        <StatCard
          title="Evaluaciones"
          value={kpis.totalEvaluaciones}
          subtext="Diagnósticos técnicos"
          icon={ClipboardCheck}
          color="maroon"
        />
        <StatCard
          title="Flujo Máx. Simulado"
          value={`${kpis.flujoMaximoSimulado.toLocaleString()} u`}
          subtext={`Costo: $${kpis.costoMinimoTotal.toLocaleString()}`}
          icon={Network}
          color="navy"
        />
      </div>

      {/* Visual Distributions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Distribución por Categoría */}
        <Card
          title="Distribución de RAEE por Categoría"
          subtitle="Proporción de aparatos según clasificación tecnológica"
          action={
            <Button variant="ghost" size="sm" onClick={() => onNavigate('dispositivos')}>
              Ver todos
            </Button>
          }
        >
          <div className="space-y-3.5">
            {charts.porCategoria.map((cat, idx) => {
              const maxVal = Math.max(...charts.porCategoria.map(c => c.value), 1);
              const pct = Math.round((cat.value / (kpis.totalDispositivos || 1)) * 100);
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-700 truncate max-w-[70%]">{cat.name}</span>
                    <span className="text-slate-500 font-mono">{cat.value} u ({pct}%)</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                    <div 
                      className="bg-[#910048] h-2.5 rounded-full transition-all duration-500"
                      style={{ width: `${(cat.value / maxVal) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Distribución por Condición */}
        <Card
          title="Estado y Condición de los Residuos"
          subtitle="Viabilidad para reúso, reparación o reciclaje de materiales"
          action={
            <Button variant="ghost" size="sm" onClick={() => onNavigate('evaluaciones')}>
              Diagnósticos
            </Button>
          }
        >
          <div className="space-y-3.5">
            {charts.porCondicion.map((cond, idx) => {
              const maxVal = Math.max(...charts.porCondicion.map(c => c.value), 1);
              const pct = Math.round((cond.value / (kpis.totalDispositivos || 1)) * 100);
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-700 truncate max-w-[70%]">{cond.name}</span>
                    <span className="text-slate-500 font-mono">{cond.value} u ({pct}%)</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                    <div 
                      className="bg-teal-500 h-2.5 rounded-full transition-all duration-500"
                      style={{ width: `${(cond.value / maxVal) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Recent Devices and Logistics Movements */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Dispositivos Recientes */}
        <div className="lg:col-span-2">
          <Card
            title="Últimos Dispositivos RAEE Registrados"
            subtitle="Equipos ingresados a la cadena de custodia"
            action={
              <Button variant="ghost" size="sm" icon={ArrowRight} onClick={() => onNavigate('dispositivos')}>
                Gestionar
              </Button>
            }
          >
            <div className="divide-y divide-slate-100">
              {recent.dispositivos.map((d) => (
                <div key={d.IDDispositivo} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-bold text-slate-800 text-sm font-mono">{d.NumeroSerie}</span>
                    <p className="text-slate-500 mt-0.5">{d.NombreMarca} · {d.NombreCategoria}</p>
                  </div>
                  <div className="text-right">
                    <StatusBadge status={d.NombreCondicion} />
                    <p className="text-[11px] text-slate-400 mt-1">{d.Centro}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Movimientos de Recolección */}
        <div>
          <Card
            title="Flujo Logístico Reciente"
            subtitle="Movimientos de recolección y recepción"
            action={
              <Button variant="ghost" size="sm" onClick={() => onNavigate('solicitudes')}>
                Ver todo
              </Button>
            }
          >
            <div className="space-y-3">
              {recent.movimientos.map((m) => (
                <div key={m.IDMovimiento} className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-slate-800">
                      Movimiento #{m.IDMovimiento} ({m.Tipo})
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {new Date(m.Fecha).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-500 mt-1">
                    <span>Solicitud #{m.IDSolicitud}</span>
                    <StatusBadge status={m.EstadoSolicitud} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;

