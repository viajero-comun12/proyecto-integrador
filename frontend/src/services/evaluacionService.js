import api from './api';

export const evaluacionService = {
  getAll: async () => {
    const res = await api.get('/evaluaciones');
    return res.data;
  },
  getById: async (id) => {
    const res = await api.get(`/evaluaciones/${id}`);
    return res.data;
  },
  create: async (data) => {
    return await api.post('/evaluaciones', data);
  },
  update: async (id, data) => {
    return await api.put(`/evaluaciones/${id}`, data);
  },
  delete: async (id) => {
    return await api.delete(`/evaluaciones/${id}`);
  }
};

export default evaluacionService;

