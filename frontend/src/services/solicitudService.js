import api from './api';

export const solicitudService = {
  getAll: async (estado) => {
    const res = await api.get('/solicitudes', { estado });
    return res.data;
  },
  getById: async (id) => {
    const res = await api.get(`/solicitudes/${id}`);
    return res.data;
  },
  create: async (data) => {
    return await api.post('/solicitudes', data);
  },
  update: async (id, data) => {
    return await api.put(`/solicitudes/${id}`, data);
  },
  delete: async (id) => {
    return await api.delete(`/solicitudes/${id}`);
  }
};

export const movimientoService = {
  getAll: async () => {
    const res = await api.get('/movimientos');
    return res.data;
  },
  programarRecoleccion: async (data) => {
    return await api.post('/movimientos/recoleccion', data);
  },
  confirmarRecepcion: async (data) => {
    return await api.post('/movimientos/recepcion', data);
  }
};

