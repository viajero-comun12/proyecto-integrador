/**
 * Utilidades globales de normalización y validación de entradas para EcoRAEE Cloud:
 * - Límites máximos de caracteres por tipo de campo
 * - Conversión forzada a minúsculas en textos
 * - Estandarización de decimales (coma "," -> punto ".")
 * - Metadatos de origen del operador (usuario, ciudad/zona) para auditoría
 */

export const FIELD_MAX_LENGTHS = {
  default: 120,
  short: 40,
  serial: 60,
  placa: 15,
  address: 180,
  description: 500,
  email: 120,
  url: 300
};

const PRESERVE_CASE_KEYS = new Set([
  'contrasena',
  'password',
  'uuid',
  'url',
  'archivourl',
  'evidenciaurl',
  'rutaurl_s3',
  'imagenurl',
  'mapaurl',
  'token',
  'fecha',
  'fecharegistro',
  'fechaprogramada',
  'fechahora',
  'estado',
  'estadoinicial',
  'nuevoestado',
  'tipo',
  'tiponodo',
  'numeroserie',
  'codigolote',
  'tabla',
  'tablaafectada',
  'accion',
  'accionrealizada'
]);

const MAX_LENGTH_BY_KEY = {
  numeroserie: FIELD_MAX_LENGTHS.serial,
  placa: FIELD_MAX_LENGTHS.placa,
  direccion: FIELD_MAX_LENGTHS.address,
  direccionrecojo: FIELD_MAX_LENGTHS.address,
  descripcion: FIELD_MAX_LENGTHS.description,
  observaciones: FIELD_MAX_LENGTHS.description,
  diagnostico: FIELD_MAX_LENGTHS.description,
  detalle: FIELD_MAX_LENGTHS.description,
  correo: FIELD_MAX_LENGTHS.email
};

export function inferMaxLength(name = '', type = 'text') {
  if (type === 'date' || type === 'datetime-local' || type === 'time' || type === 'number') {
    return undefined;
  }
  const key = String(name || '').toLowerCase();
  if (MAX_LENGTH_BY_KEY[key]) return MAX_LENGTH_BY_KEY[key];
  if (key.includes('desc') || key.includes('obs') || key.includes('diag') || key.includes('detall')) {
    return FIELD_MAX_LENGTHS.description;
  }
  if (key.includes('dir')) return FIELD_MAX_LENGTHS.address;
  if (key.includes('serie')) return FIELD_MAX_LENGTHS.serial;
  if (key.includes('placa')) return FIELD_MAX_LENGTHS.placa;
  return FIELD_MAX_LENGTHS.default;
}

export function normalizeDecimalInput(raw) {
  if (raw === null || raw === undefined) return '';
  let str = String(raw).replace(/,/g, '.');
  // Permitir solo dígitos y un único punto decimal
  str = str.replace(/[^0-9.]/g, '');
  const parts = str.split('.');
  if (parts.length > 2) {
    str = `${parts[0]}.${parts.slice(1).join('')}`;
  }
  return str;
}

export function normalizeTextInput(raw, { maxLength, preserveCase = false } = {}) {
  if (raw === null || raw === undefined) return '';
  let str = String(raw);
  if (!preserveCase) {
    str = str.toLowerCase();
  }
  if (maxLength && str.length > maxLength) {
    str = str.slice(0, maxLength);
  }
  return str;
}

export function normalizePayload(value, parentKey = '') {
  if (value === null || value === undefined) return value;

  if (Array.isArray(value)) {
    return value.map((item) => normalizePayload(item, parentKey));
  }

  if (typeof value === 'object' && !(value instanceof FormData) && !(value instanceof Date)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = normalizePayload(v, k);
    }
    return out;
  }

  if (typeof value === 'string') {
    const keyLower = String(parentKey || '').toLowerCase();
    const trimmed = value.trim();

    // Si parece número decimal con coma (ej. "12,50"), estandarizar a punto
    if (/^-?\d+,\d+$/.test(trimmed)) {
      return trimmed.replace(',', '.');
    }

    if (PRESERVE_CASE_KEYS.has(keyLower) || keyLower.includes('url') || keyLower.includes('fecha')) {
      return trimmed;
    }

    const maxLen = inferMaxLength(parentKey, 'text') || FIELD_MAX_LENGTHS.description;
    return trimmed.toLowerCase().slice(0, maxLen);
  }

  return value;
}

export function getClientOriginMeta() {
  if (typeof window === 'undefined') {
    return { userId: '1', userName: 'admin uide', city: 'quito' };
  }
  return {
    userId: localStorage.getItem('ECORAEE_USER_ID') || '1',
    userName: (localStorage.getItem('ECORAEE_USER_NAME') || 'admin uide').toLowerCase(),
    city: (localStorage.getItem('ECORAEE_CLIENT_CITY') || 'quito').toLowerCase()
  };
}

export function setClientOriginMeta({ userId, userName, city }) {
  if (typeof window === 'undefined') return;
  if (userId) localStorage.setItem('ECORAEE_USER_ID', String(userId).trim());
  if (userName) localStorage.setItem('ECORAEE_USER_NAME', String(userName).trim().toLowerCase().slice(0, 80));
  if (city) localStorage.setItem('ECORAEE_CLIENT_CITY', String(city).trim().toLowerCase().slice(0, 60));
}
