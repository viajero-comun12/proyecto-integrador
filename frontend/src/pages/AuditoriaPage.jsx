import React, { useState, useEffect } from 'react';
import { auditoriaService } from '../services/centroService';
import Card from '../components/atomos/Card';
import DataTable from '../components/organismos/DataTable';
import Badge from '../components/atomos/Badge';
import { ShieldCheck, Filter, RefreshCw } from 'lucide-react';

export function AuditoriaPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterTabla, setFilterTabla] = useState('');
  const [filterAccion, setFilterAccion] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await auditoriaService.getAll({
        tabla: filterTabla,
        accion: filterAccion,
        limit: 100
      });
      setLogs(res);
    } catch (err) {
      console.error('Error cargando auditoría:', err);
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
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-emerald-600" />
            Auditoría y Trazabilidad de Operaciones
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Registro inmutable de transacciones, creaciones, modificaciones y eliminaciones en la base de datos local.
          </p>
        </div>

        <button
          onClick={loadData}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Actualizar Registros
        </button>
      </div>

      {/* Filter Bar */}
      <Card bodyClassName="p-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" /> Filtrar por:
          </span>

          <select
            value={filterTabla}
            onChange={(e) => setFilterTabla(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="">Todas las Tablas EER</option>
            {['Dispositivo', 'Solicitud', 'Movimiento', 'EvaluacionTecnica', 'Centro', 'Inventario', 'Alerta', 'ResultadoFlujo', 'Usuario'].map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          <select
            value={filterAccion}
            onChange={(e) => setFilterAccion(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="">Todas las Acciones</option>
            <option value="INSERT">INSERT (Creación)</option>
            <option value="UPDATE">UPDATE (Modificación)</option>
            <option value="DELETE">DELETE (Eliminación)</option>
          </select>
        </div>
      </Card>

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
