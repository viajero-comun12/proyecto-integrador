// Cliente HTTP base para conexión entre Frontend y Backend de EcoRAEE Cloud
// Soporta tanto despliegue en AWS (EC2/S3) como ejecución local.

export function getBaseUrl() {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('ECORAEE_API_URL');
    if (saved) return saved.replace(/\/+$/, '');
  }
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/+$/, '');
  }
  // En producción servida por Amazon CloudFront (HTTPS unificado S3 + ALB /api/*):
  if (typeof window !== 'undefined' && window.location.hostname.includes('cloudfront.net')) {
    return `${window.location.origin}/api`;
  }
  // En desarrollo local:
  return 'http://localhost:5000/api';
}

export function setBaseUrl(url) {
  if (typeof window !== 'undefined') {
    if (!url) {
      localStorage.removeItem('ECORAEE_API_URL');
    } else {
      localStorage.setItem('ECORAEE_API_URL', url.trim().replace(/\/+$/, ''));
    }
  }
}

export async function request(endpoint, options = {}) {
  const base = getBaseUrl();
  const url = `${base}${endpoint}`;
  
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {})
  };

  const config = {
    ...options,
    headers
  };

  if (config.body && typeof config.body === 'object' && !isFormData) {
    config.body = JSON.stringify(config.body);
  }

  try {
    const res = await fetch(url, config);
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const errorMessage = data.message || (data.detail && typeof data.detail === 'object' ? data.detail.message : data.detail) || `Error del servidor (${res.status}): ${res.statusText}`;
      throw new Error(errorMessage);
    }

    return data;
  } catch (error) {
    console.error(`[API Request Error] ${options.method || 'GET'} ${url}:`, error.message);
    throw error;
  }
}

export const api = {
  get: (url, params) => {
    let finalUrl = url;
    if (params) {
      const query = new URLSearchParams(
        Object.entries(params).filter(([_, v]) => v !== undefined && v !== null && v !== '')
      ).toString();
      if (query) finalUrl += `?${query}`;
    }
    return request(finalUrl, { method: 'GET' });
  },
  post: (url, body) => request(url, { method: 'POST', body }),
  put: (url, body) => request(url, { method: 'PUT', body }),
  delete: (url) => request(url, { method: 'DELETE' }),
  upload: (url, formData) => request(url, { method: 'POST', body: formData })
};

export default api;
