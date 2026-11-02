import api from './api';

export const catalogoService = {
  getAll: async () => {
    const res = await api.get('/catalogos/all');
    return res.data;
  },
  getCategorias: async () => (await api.get('/catalogos/categorias')).data,
  getMarcas: async () => (await api.get('/catalogos/marcas')).data,
  getCondiciones: async () => (await api.get('/catalogos/condiciones')).data,
  getLotes: async () => (await api.get('/catalogos/lotes')).data,
  getTratamientos: async () => (await api.get('/catalogos/tratamientos')).data
};

export const dashboardService = {
  getStats: async () => {
    const res = await api.get('/dashboard/stats');
    return res.data;
  }
};

