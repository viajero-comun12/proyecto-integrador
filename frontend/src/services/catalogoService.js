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
  },
  getStatsWithMeta: async (refresh = false) => {
    const startedAt = performance.now();
    const res = await api.get('/dashboard/stats', refresh ? { refresh: 'true' } : undefined);
    const clientLatencyMs = Math.round(performance.now() - startedAt);
    return {
      data: res.data,
      cache: res.cache || 'Desconocido',
      serverLatencyMs: res.latency_ms ?? null,
      clientLatencyMs,
      kpiTargetMs: res.kpi_target_ms || 2000
    };
  }
};

