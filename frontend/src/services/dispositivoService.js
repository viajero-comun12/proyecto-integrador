import api, { getBaseUrl } from './api';

export function resolveMediaUrl(url) {
  if (!url) return null;
  const clean = String(url).trim();
  if (!clean) return null;
  if (
    /^https?:\/\//i.test(clean) ||
    clean.startsWith('data:') ||
    clean.startsWith('blob:') ||
    clean.startsWith('/maps/')
  ) {
    return clean;
  }
  const origin = getBaseUrl().replace(/\/api\/?$/, '');
  return `${origin}${clean.startsWith('/') ? '' : '/'}${clean}`;
}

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
  },
  uploadImage: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('tipo', 'Fotografía de Dispositivo RAEE');
    const res = await api.upload('/evidencias/upload', formData);
    return res.data;
  },
  getReporteTrazabilidad: async ({ q, dispositivoId, solicitudId } = {}) => {
    const params = {};
    if (q) params.q = q;
    if (dispositivoId) params.dispositivo_id = dispositivoId;
    if (solicitudId) params.solicitud_id = solicitudId;
    return await api.get('/dispositivos/reporte-trazabilidad', params);
  }
};

export default dispositivoService;
