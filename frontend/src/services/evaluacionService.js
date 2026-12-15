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
  },
  addEvidencia: async (id, data) => {
    return await api.post(`/evaluaciones/${id}/evidencias`, data);
  },
  uploadEvidencia: async (file, tipo = 'Fotografía de Diagnóstico') => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('tipo', tipo);
    const res = await api.upload('/evidencias/upload', formData);
    return res.data;
  },
  getPresignedUrl: async (keyOrUrl) => {
    return await api.get('/evidencias/presigned', { key: keyOrUrl });
  }
};

export default evaluacionService;

