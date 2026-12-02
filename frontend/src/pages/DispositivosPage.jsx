import React, { useState, useEffect } from 'react';
import dispositivoService from '../services/dispositivoService';
import { catalogoService } from '../services/catalogoService';
import Card from '../components/atomos/Card';
import Button from '../components/atomos/Button';
import SearchBar from '../components/moleculas/SearchBar';
import StatusBadge from '../components/moleculas/StatusBadge';
import DataTable from '../components/organismos/DataTable';
import DeviceFormModal from '../components/organismos/DeviceFormModal';
import DeviceDetailDrawer from '../components/organismos/DeviceDetailDrawer';
import ConfirmDialog from '../components/moleculas/ConfirmDialog';
import { Plus, Filter, Eye, Edit2, Trash2, Cpu, Download } from 'lucide-react';

export function DispositivosPage() {
  const [dispositivos, setDispositivos] = useState([]);
  const [catalogos, setCatalogos] = useState({});
  const [loading, setLoading] = useState(true);

  // Filtros
  const [search, setSearch] = useState('');
  const [filterCategoria, setFilterCategoria] = useState('');
  const [filterCondicion, setFilterCondicion] = useState('');
  const [filterCentro, setFilterCentro] = useState('');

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
      setDispositivos(dispRes);
      setCatalogos(catRes);
    } catch (err) {
      console.error('Error cargando dispositivos:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, filterCategoria, filterCondicion, filterCentro]);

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
      header: 'Número de Serie',
      key: 'NumeroSerie',
      render: (val, row) => (
        <div>
          <span className="font-mono font-bold text-slate-800 text-sm hover:text-emerald-600 transition-colors">
            {val}
          </span>
          <p className="text-[11px] text-slate-400 mt-0.5">{row.Clasificacion}</p>
          {row.UUID && (
            <span className="font-mono text-[10px] text-emerald-700/80 font-semibold block mt-0.5" title={`UUID: ${row.UUID}`}>
              UUID: {row.UUID.substring(0, 8)}...
            </span>
          )}
        </div>
      )
    },
    {
      header: 'Categoría RAEE',
      key: 'NombreCategoria',
      render: (val) => <span className="text-xs font-medium text-slate-700">{val}</span>
    },
    {
      header: 'Marca',
      key: 'NombreMarca',
      render: (val) => <span className="text-xs font-semibold text-slate-800">{val}</span>
    },
    {
      header: 'Condición Técnica',
      key: 'NombreCondicion',
      render: (val) => <StatusBadge status={val} />
    },
    {
      header: 'Lote / Trazabilidad',
      key: 'CodigoLote',
      render: (val) => <span className="font-mono text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded">{val}</span>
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
            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Cpu className="w-6 h-6 sm:w-7 sm:h-7 text-[#910048] shrink-0" />
            Gestión de Dispositivos RAEE
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Registro, clasificación y trazabilidad histórica de residuos electrónicos según el modelo EER.
          </p>
        </div>

        <Button
          variant="primary"
          icon={Plus}
          className="w-full sm:w-auto justify-center"
          onClick={() => {
            setSelectedDevice(null);
            setIsFormOpen(true);
          }}
        >
          Nuevo Dispositivo RAEE
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <Card bodyClassName="p-3.5 sm:p-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <SearchBar
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onClear={() => setSearch('')}
            placeholder="Buscar por serie o clasificación..."
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 md:flex md:flex-wrap items-center gap-2">
            <select
              value={filterCategoria}
              onChange={(e) => setFilterCategoria(e.target.value)}
              className="w-full md:w-auto rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
            >
              <option value="">Todas las Categorías</option>
              {(catalogos.categorias || []).map(c => (
                <option key={c.IDCategoria} value={c.IDCategoria}>{c.NombreCategoria}</option>
              ))}
            </select>

            <select
              value={filterCondicion}
              onChange={(e) => setFilterCondicion(e.target.value)}
              className="w-full md:w-auto rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
            >
              <option value="">Todas las Condiciones</option>
              {(catalogos.condiciones || []).map(c => (
                <option key={c.IDCondicion} value={c.IDCondicion}>{c.NombreCondicion}</option>
              ))}
            </select>

            <select
              value={filterCentro}
              onChange={(e) => setFilterCentro(e.target.value)}
              className="w-full md:w-auto rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
            >
              <option value="">Todos los Centros</option>
              {(catalogos.centros || []).map(ct => (
                <option key={ct.IDCentro} value={ct.IDCentro}>{ct.Nombre}</option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {/* Data Table */}
      <DataTable
        columns={columns}
        data={dispositivos}
        loading={loading}
        keyField="IDDispositivo"
        emptyMessage="No se encontraron dispositivos RAEE con los criterios seleccionados."
        onRowClick={handleOpenDetail}
      />

      {/* Modales */}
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

      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="¿Eliminar Dispositivo RAEE?"
        message={`¿Está seguro de eliminar el equipo ${deviceToDelete?.NumeroSerie}? Se borrarán también sus registros históricos de trazabilidad.`}
        confirmText="Sí, Eliminar"
        loading={actionLoading}
      />
    </div>
  );
}

export default DispositivosPage;

