// Cliente HTTP base para conexión entre Frontend y Backend de EcoRAEE Cloud
// Soporta tanto despliegue en AWS (EC2/S3) como ejecución local.
import { getClientOriginMeta, normalizePayload } from './inputNormalizer';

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
  const originMeta = getClientOriginMeta();
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    'X-User-Id': originMeta.userId,
    'X-User-Name': originMeta.userName,
    'X-Client-City': originMeta.city,
    ...(options.headers || {})
  };

  const config = {
    ...options,
    headers
  };

  if (config.body && typeof config.body === 'object' && !isFormData) {
    const method = (options.method || 'GET').toUpperCase();
    const bodyToSend =
      method === 'POST' || method === 'PUT' || method === 'PATCH'
        ? normalizePayload(config.body)
        : config.body;
    config.body = JSON.stringify(bodyToSend);
  }

  try {
    const res = await fetch(url, config);
    const geoWarning = res.headers.get('X-Geo-Warning');
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const errorMessage = data.message || (data.detail && typeof data.detail === 'object' ? data.detail.message : data.detail) || `Error del servidor (${res.status}): ${res.statusText}`;
      throw new Error(errorMessage);
    }

    if (geoWarning && data && typeof data === 'object' && !Array.isArray(data)) {
      data.geo_warning = geoWarning;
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
