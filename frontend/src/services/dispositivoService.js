import api from './api';

export const dispositivoService = {
  getAll: async (filters = {}) => {
    const res = await api.get('/dispositivos', filters);
    return res.data;
  },
  getById: async (id) => {
    const res = await api.get(`/dispositivos/${id}`);
    return res.data;
  },
  create: async (data) => {
    return await api.post('/dispositivos', data);
  },
  update: async (id, data) => {
    return await api.put(`/dispositivos/${id}`, data);
  },
  delete: async (id) => {
    return await api.delete(`/dispositivos/${id}`);
  },
  addEstado: async (id, estado) => {
    return await api.post(`/dispositivos/${id}/estados`, { estado });
  }
};

export default dispositivoService;

