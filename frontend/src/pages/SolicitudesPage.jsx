import React, { useState, useEffect } from 'react';
import { solicitudService, movimientoService } from '../services/solicitudService';
import { catalogoService } from '../services/catalogoService';
import Card from '../components/atomos/Card';
import Button from '../components/atomos/Button';
import StatusBadge from '../components/moleculas/StatusBadge';
import DataTable from '../components/organismos/DataTable';
import SolicitudFormModal from '../components/organismos/SolicitudFormModal';
import Modal from '../components/moleculas/Modal';
import ConfirmDialog from '../components/moleculas/ConfirmDialog';
import { Truck, Plus, CheckCircle, MapPin, Calendar, Clock, Trash2 } from 'lucide-react';

export function SolicitudesPage() {
  const [solicitudes, setSolicitudes] = useState([]);
  const [centros, setCentros] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterEstado, setFilterEstado] = useState('');

  // Modales
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [detailSolicitud, setDetailSolicitud] = useState(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [solicitudToDelete, setSolicitudToDelete] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [sols, catRes] = await Promise.all([
        solicitudService.getAll(filterEstado),
        catalogoService.getAll()
      ]);
      setSolicitudes(sols);
      setCentros(catRes.centros || []);
    } catch (err) {
      console.error('Error cargando solicitudes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterEstado]);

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
      const full = await solicitudService.getById(sol.IDSolicitud);
      setDetailSolicitud(full);
      setIsDetailOpen(true);
    } catch (err) {
      console.error('Error cargando detalle:', err);
    }
  };

  const handleConfirmRecepcion = async (idSolicitud) => {
    try {
      setActionLoading(true);
      await movimientoService.confirmarRecepcion({ IDSolicitud: idSolicitud });
      await loadData();
      if (detailSolicitud) {
        const full = await solicitudService.getById(idSolicitud);
        setDetailSolicitud(full);
      }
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
      header: 'ID Solicitud',
      key: 'IDSolicitud',
      render: (val) => <span className="font-mono font-bold text-slate-800">#{val}</span>
    },
    {
      header: 'Fecha Creación',
      key: 'FechaCreacion',
      render: (val) => (
        <span className="text-xs text-slate-600 font-mono">
          {new Date(val).toLocaleDateString()}
        </span>
      )
    },
    {
      header: 'Usuario Solicitante',
      key: 'NombreUsuario',
      render: (val, row) => (
        <div>
          <span className="text-xs font-semibold text-slate-800">{val}</span>
          <p className="text-[11px] text-slate-400">{row.CorreoUsuario}</p>
        </div>
      )
    },
    {
      header: 'Centro Receptor',
      key: 'NombreCentro',
      render: (val, row) => (
        <div>
          <span className="text-xs font-medium text-slate-800">{val}</span>
          <p className="text-[11px] text-slate-400 truncate max-w-xs">{row.DireccionCentro}</p>
        </div>
      )
    },
    {
      header: 'Estado',
      key: 'Estado',
      render: (val) => <StatusBadge status={val} />
    },
    {
      header: 'Movimientos',
      key: 'TotalMovimientos',
      render: (val) => (
        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 font-semibold text-slate-700">
          {val} registrados
        </span>
      )
    },
    {
      header: 'Acciones',
      align: 'right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
          {row.Estado !== 'Recepcionada' && row.Estado !== 'Completada' && (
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
          <button
            onClick={() => {
              setSolicitudToDelete(row);
              setIsConfirmOpen(true);
            }}
            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
            title="Eliminar Solicitud"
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
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Truck className="w-7 h-7 text-emerald-600" />
            Solicitudes y Movimientos Logísticos
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Programación de recolecciones, transportistas, guías de custodia y recepción en centros de acopio.
          </p>
        </div>

        <Button
          variant="primary"
          icon={Plus}
          onClick={() => setIsFormOpen(true)}
        >
          Nueva Solicitud de Retiro
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {['', 'Pendiente', 'En Recolección', 'Recepcionada', 'Completada'].map((st) => (
          <button
            key={st}
            onClick={() => setFilterEstado(st)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer
              ${filterEstado === st 
                ? 'bg-emerald-600 text-white' 
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}
          >
            {st || 'Todas las Solicitudes'}
          </button>
        ))}
      </div>

      {/* Table */}
      <DataTable
        columns={columns}
        data={solicitudes}
        loading={loading}
        keyField="IDSolicitud"
        onRowClick={handleOpenDetail}
        emptyMessage="No se encontraron solicitudes con el filtro seleccionado."
      />

      {/* Detail Modal */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title={`Detalle de Solicitud #${detailSolicitud?.IDSolicitud}`}
        subtitle={`Estado actual: ${detailSolicitud?.Estado}`}
        maxWidth="max-w-2xl"
        footer={
          <Button variant="outline" onClick={() => setIsDetailOpen(false)}>
            Cerrar
          </Button>
        }
      >
        {detailSolicitud && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <span className="text-slate-400">Solicitante:</span>
                <p className="font-bold text-slate-800 text-sm">{detailSolicitud.NombreUsuario}</p>
                <p className="text-slate-500">{detailSolicitud.CorreoUsuario}</p>
              </div>
              <div>
                <span className="text-slate-400">Centro Asignado:</span>
                <p className="font-bold text-slate-800 text-sm">{detailSolicitud.NombreCentro}</p>
                <p className="text-slate-500">{detailSolicitud.DireccionCentro}</p>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-slate-800 text-sm mb-2 flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-emerald-600" />
                Movimientos Logísticos Registrados (EER: Movimiento / Recoleccion / Recepcion)
              </h4>

              {(!detailSolicitud.movimientos || detailSolicitud.movimientos.length === 0) ? (
                <p className="text-slate-400 italic">No hay movimientos registrados para esta solicitud.</p>
              ) : (
                <div className="space-y-2">
                  {detailSolicitud.movimientos.map((m) => (
                    <div key={m.IDMovimiento} className="p-3 rounded-lg border border-slate-200 bg-white">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-emerald-700">Movimiento #{m.IDMovimiento} - {m.Tipo}</span>
                        <span className="font-mono text-slate-400">{new Date(m.Fecha).toLocaleString()}</span>
                      </div>
                      {m.Tipo === 'Recolección' && (
                        <div className="space-y-1 text-slate-600 mt-2 pt-2 border-t border-slate-100">
                          <p><strong className="text-slate-700">Transportista:</strong> {m.NombreTransportista}</p>
                          <p><strong className="text-slate-700">Dirección:</strong> {m.DireccionRecoleccion}</p>
                          <p><strong className="text-slate-700">Fecha Prog:</strong> {m.FechaProgramada}</p>
                          {m.Observaciones && <p className="italic text-slate-500">"{m.Observaciones}"</p>}
                        </div>
                      )}
                      {m.Tipo === 'Recepción' && (
                        <div className="text-slate-600 mt-1">
                          <p className="text-teal-700 font-semibold">
                            ✓ Confirmada recepción en planta el {new Date(m.FechaRecepcion).toLocaleString()}
                          </p>
                        </div>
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
        loading={actionLoading}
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

