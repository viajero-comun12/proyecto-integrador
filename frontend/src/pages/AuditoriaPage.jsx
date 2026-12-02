import React, { useState, useEffect } from 'react';
import { auditoriaService } from '../services/centroService';
import Card from '../components/atomos/Card';
import DataTable from '../components/organismos/DataTable';
import Badge from '../components/atomos/Badge';
import { ShieldCheck, Filter, RefreshCw } from 'lucide-react';

export function AuditoriaPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [serviceError, setServiceError] = useState(null);
  const [filterTabla, setFilterTabla] = useState('');
  const [filterAccion, setFilterAccion] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      setServiceError(null);
      const res = await auditoriaService.getAll({
        tabla: filterTabla,
        accion: filterAccion,
        limit: 100
      });
      setLogs(res);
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

  const columns = [
    {
      header: 'ID Log',
      key: 'IDAuditoria',
      render: (val) => <span className="font-mono font-bold text-slate-700">#{val}</span>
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
          <span className="text-xs font-semibold text-slate-800">{val || 'Sistema Automático'}</span>
          {row.NombreRol && (
            <p className="text-[10px] text-slate-400">{row.NombreRol}</p>
          )}
        </div>
      )
    },
    {
      header: 'Tabla Afectada (EER)',
      key: 'TablaAfectada',
      render: (val) => (
        <span className="text-xs font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
          {val}
        </span>
      )
    },
    {
      header: 'Acción',
      key: 'AccionRealizada',
      render: (val) => {
        const variant = val === 'INSERT' ? 'success' : val === 'UPDATE' ? 'info' : 'danger';
        return <Badge variant={variant}>{val}</Badge>;
      }
    },
    {
      header: 'Detalle de la Operación',
      key: 'Detalle',
      render: (val) => <span className="text-xs text-slate-600 truncate max-w-md block">{val || '-'}</span>
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 sm:w-7 sm:h-7 text-[#910048] shrink-0" />
            Auditoría y Trazabilidad de Operaciones
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Registro inmutable de transacciones, creaciones, modificaciones y eliminaciones persistidas en la base de datos.
          </p>
        </div>

        <button
          onClick={loadData}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer w-full sm:w-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Actualizar Registros
        </button>
      </div>

      {/* Filter Bar */}
      <Card bodyClassName="p-3.5">
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" /> Filtrar por:
          </span>

          <select
            value={filterTabla}
            onChange={(e) => setFilterTabla(e.target.value)}
            className="w-full sm:w-auto rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
          >
            <option value="">Todas las Tablas EER</option>
            {['Dispositivo', 'Solicitud', 'Movimiento', 'EvaluacionTecnica', 'Centro', 'Inventario', 'Alerta', 'ResultadoFlujo', 'Usuario'].map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <select
            value={filterAccion}
            onChange={(e) => setFilterAccion(e.target.value)}
            className="w-full sm:w-auto rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
          >
            <option value="">Todas las Acciones</option>
            <option value="INSERT">INSERT (Creación)</option>
            <option value="UPDATE">UPDATE (Modificación)</option>
            <option value="DELETE">DELETE (Eliminación)</option>
          </select>
        </div>
      </Card>

      {/* Banner de Aislamiento de Fallos si el microservicio Java está detenido */}
      {serviceError && (
        <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-300 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-extrabold text-sm">Aislamiento de Fallos Activo — Microservicio Java 17 (Auditoría) Detenido</p>
            <p className="mt-1 opacity-90">{serviceError}</p>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="px-3.5 py-2 rounded-lg bg-[#910048] text-white font-bold hover:bg-[#700037] transition-colors shrink-0 cursor-pointer"
          >
            Reintentar conexión
          </button>
        </div>
      )}

      {/* Data Table */}
      <DataTable
        columns={columns}
        data={logs}
        loading={loading}
        keyField="IDAuditoria"
        emptyMessage="No se registraron eventos con los filtros seleccionados."
      />
    </div>
  );
}

export default AuditoriaPage;
