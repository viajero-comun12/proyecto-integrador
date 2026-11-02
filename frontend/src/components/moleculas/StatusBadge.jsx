import React from 'react';
import Badge from '../atomos/Badge';

export function StatusBadge({ status, type = 'general' }) {
  if (!status) return null;

  const normalized = String(status).toLowerCase();

  // Estados de Trazabilidad y Dispositivo
  if (normalized.includes('operativo') || normalized.includes('reúso') || normalized.includes('completada')) {
    return <Badge variant="success">{status}</Badge>;
  }

  if (normalized.includes('menor') || normalized.includes('reparable') || normalized.includes('pendiente')) {
    return <Badge variant="warning">{status}</Badge>;
  }

  if (normalized.includes('desensamble') || normalized.includes('transporte') || normalized.includes('recolección')) {
    return <Badge variant="info">{status}</Badge>;
  }

  if (normalized.includes('chatarra') || normalized.includes('cancelada') || normalized.includes('peligroso')) {
    return <Badge variant="danger">{status}</Badge>;
  }

  if (normalized.includes('tratamiento') || normalized.includes('diagnóstico') || normalized.includes('evaluación')) {
    return <Badge variant="purple">{status}</Badge>;
  }

  return <Badge variant="default">{status}</Badge>;
}

export default StatusBadge;

