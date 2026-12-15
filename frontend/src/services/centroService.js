import api from './api';

export const centroService = {
  getAll: async () => {
    const res = await api.get('/centros');
    return res.data;
  },
  create: async (data) => {
    return await api.post('/centros', data);
  },
  update: async (id, data) => {
    return await api.put(`/centros/${id}`, data);
  },
  delete: async (id) => {
    return await api.delete(`/centros/${id}`);
  }
};

export const inventarioService = {
  getAll: async () => {
    const res = await api.get('/inventario');
    return res.data;
  },
  create: async (data) => {
    return await api.post('/inventario', data);
  },
  update: async (id, data) => {
    return await api.put(`/inventario/${id}`, data);
  },
  delete: async (id) => {
    return await api.delete(`/inventario/${id}`);
  },
  getAlertas: async () => {
    const res = await api.get('/inventario/alertas');
    return res.data;
  },
  createAlerta: async (data) => {
    return await api.post('/inventario/alertas', data);
  },
  toggleAlerta: async (id) => {
    return await api.put(`/inventario/alertas/${id}/toggle`);
  },
  getIndicadores: async () => {
    const res = await api.get('/inventario/indicadores');
    return res.data;
  },
  createIndicador: async (data) => {
    return await api.post('/inventario/indicadores', data);
  }
};

export const redService = {
  getEscenarios: async () => {
    const res = await api.get('/red/escenarios');
    return res.data;
  },
  getNodos: async () => {
    const res = await api.get('/red/nodos');
    return res.data;
  },
  updateNodo: async (idNodo, data) => {
    return await api.put(`/red/nodos/${idNodo}`, data);
  },
  createEscenario: async (data) => {
    return await api.post('/red/escenarios', data);
  },
  addArista: async (data) => {
    return await api.post('/red/aristas', data);
  },
  updateArista: async (idArista, data) => {
    return await api.put(`/red/aristas/${idArista}`, data);
  },
  deleteArista: async (idArista) => {
    return await api.delete(`/red/aristas/${idArista}`);
  },
  calibrarPesos: async () => {
    return await api.post('/red/calibrar-pesos');
  },
  simularFlujo: async (idEscenario) => {
    return await api.post(`/red/simular/${idEscenario}`);
  },
  calcularDijkstra: async (params) => {
    return await api.post('/red/dijkstra/calcular', params);
  }
};

export const auditoriaService = {
  getAll: async (params = {}) => {
    const res = await api.get('/auditoria', params);
    return res.data;
  },
  registrarEvento: async (payload) => {
    return await api.post('/auditoria/evento', payload);
  }
};

