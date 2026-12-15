/**
 * Genera un reporte ejecutivo en PDF (vía iframe de impresión con estilos UIDE exactos,
 * sin bloqueos de popups ni dependencias externas) con los mismos datos del CSV + distribuciones.
 */
export function generateExecutivePdfReport(data, meta = {}) {
  if (!data || typeof document === 'undefined') return;

  const ods = data.ods || {};
  const kpis = data.kpis || {};
  const charts = data.charts || {};
  const now = new Date();
  const dateStr = now.toLocaleDateString('es-EC', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  const timeStr = now.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });

  const escapeHtml = (str) =>
    String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const catRows = (charts.porCategoria || [])
    .map(
      (c) => `
      <tr>
        <td>${escapeHtml(c.name)}</td>
        <td class="num">${Number(c.value || 0)} u</td>
      </tr>`
    )
    .join('');

  const centroRows = (charts.porCentro || [])
    .map(
      (c) => `
      <tr>
        <td>${escapeHtml(c.name)}</td>
        <td class="num">${Number(c.total || 0)} u</td>
      </tr>`
    )
    .join('');

  const latency = meta.serverLatencyMs ?? meta.clientLatencyMs ?? 0;

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>EcoRAEE_Reporte_General_${now.toISOString().slice(0, 10)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #0f172a; margin: 0; font-size: 12px; line-height: 1.45; }
    .header { background: #001d4a; color: #fff; padding: 20px 24px; border-radius: 14px; border-bottom: 5px solid #EAAA00; display: flex; justify-content: space-between; align-items: center; }
    .badge { display: inline-block; background: #EAAA00; color: #0f172a; font-weight: 800; font-size: 10px; padding: 3px 10px; border-radius: 999px; letter-spacing: 0.04em; text-transform: uppercase; }
    h1 { margin: 6px 0 2px; font-size: 22px; font-weight: 900; }
    .sub { margin: 0; color: #e2e8f0; font-size: 11px; }
    .meta { text-align: right; font-size: 10.5px; color: #fde68a; }
    .section-title { margin: 18px 0 8px; font-size: 13px; font-weight: 800; color: #001d4a; border-left: 4px solid #EAAA00; padding-left: 8px; text-transform: uppercase; letter-spacing: 0.03em; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    .kpi-card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; background: #f8fafc; }
    .kpi-label { font-size: 10px; font-weight: 700; color: #475569; text-transform: uppercase; }
    .kpi-value { font-size: 19px; font-weight: 900; color: #001d4a; margin: 3px 0; }
    .kpi-sub { font-size: 10px; color: #910048; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11px; }
    th { background: #001d4a; color: #fff; text-align: left; padding: 7px 10px; font-size: 10.5px; }
    td { border-bottom: 1px solid #e2e8f0; padding: 6px 10px; }
    tr:nth-child(even) td { background: #f8fafc; }
    .num { text-align: right; font-family: Consolas, monospace; font-weight: 700; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .footer { margin-top: 20px; padding-top: 10px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; font-size: 10px; color: #64748b; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <span class="badge">UIDE · Powered by ASU®</span>
      <h1>EcoRAEE Cloud — Reporte Ejecutivo ODS</h1>
      <p class="sub">Consolidado de Trazabilidad RAEE, Impacto Ambiental y Operación Logística</p>
    </div>
    <div class="meta">
      <div><strong>Fecha:</strong> ${escapeHtml(dateStr)}</div>
      <div><strong>Hora:</strong> ${escapeHtml(timeStr)}</div>
      <div><strong>Caché:</strong> ${escapeHtml(meta.cache || 'N/A')} (${latency} ms)</div>
    </div>
  </div>

  <div class="section-title">1. Métricas de Impacto Ambiental y Social (OBJ-04 · ODS 12 &amp; 13)</div>
  <div class="grid-4">
    <div class="kpi-card">
      <div class="kpi-label">RAEE Gestionados</div>
      <div class="kpi-value">${Number(ods.kgGestionadosTotal ?? 0).toLocaleString()} kg</div>
      <div class="kpi-sub">${ods.kgReciclados ?? 0} kg recicl. · ${ods.kgReutilizados ?? 0} kg reúso</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Donación y Reúso</div>
      <div class="kpi-value">${(ods.equiposDonacionReuso ?? 0) + (ods.equiposReparables ?? 0)} u</div>
      <div class="kpi-sub">${ods.equiposDonacionReuso ?? 0} operativos · ${ods.equiposReparables ?? 0} reparables</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">CO₂ Evitado (ODS 13)</div>
      <div class="kpi-value">${Number(ods.co2EvitadoKg ?? 0).toLocaleString()} kg</div>
      <div class="kpi-sub">kg CO₂e evitados</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Recuperación Circular</div>
      <div class="kpi-value">${ods.tasaRecuperacionCircularPct ?? 0}%</div>
      <div class="kpi-sub">${ods.equiposReciclaje ?? 0} u en reciclaje</div>
    </div>
  </div>

  <div class="section-title">2. Indicadores Operativos y Rendimiento (ADR-03 / KPI-04)</div>
  <table>
    <thead>
      <tr>
        <th>Sección</th>
        <th>Indicador</th>
        <th class="num">Valor</th>
        <th>Referencia</th>
      </tr>
    </thead>
    <tbody>
      <tr><td>Operación</td><td>Total Dispositivos RAEE</td><td class="num">${kpis.totalDispositivos ?? 0} u</td><td>Inventario Trazable</td></tr>
      <tr><td>Operación</td><td>Total Solicitudes Logísticas</td><td class="num">${kpis.totalSolicitudes ?? 0}</td><td>Logística</td></tr>
      <tr><td>Operación</td><td>Evaluaciones Técnicas</td><td class="num">${kpis.totalEvaluaciones ?? 0}</td><td>Diagnóstico</td></tr>
      <tr><td>Operación</td><td>Centros de Acopio Activos</td><td class="num">${kpis.totalCentros ?? 0}</td><td>Infraestructura</td></tr>
      <tr><td>Operación</td><td>Alertas Activas</td><td class="num">${kpis.totalAlertasActivas ?? 0}</td><td>Monitoreo</td></tr>
      <tr><td>Red Dijkstra</td><td>Flujo Máximo Simulado</td><td class="num">${Number(kpis.flujoMaximoSimulado ?? 0).toLocaleString()} u</td><td>Costo: $${Number(kpis.costoMinimoTotal ?? 0).toLocaleString()}</td></tr>
      <tr><td>Rendimiento</td><td>Latencia Consulta Tablero</td><td class="num">${latency} ms</td><td>KPI-04 (Meta &lt; 2000 ms)</td></tr>
    </tbody>
  </table>

  <div class="two-col">
    <div>
      <div class="section-title">3. Distribución por Categoría RAEE</div>
      <table>
        <thead><tr><th>Categoría</th><th class="num">Cantidad</th></tr></thead>
        <tbody>${catRows || '<tr><td colspan="2">Sin registros</td></tr>'}</tbody>
      </table>
    </div>
    <div>
      <div class="section-title">4. Carga por Centro de Acopio</div>
      <table>
        <thead><tr><th>Centro</th><th class="num">Dispositivos</th></tr></thead>
        <tbody>${centroRows || '<tr><td colspan="2">Sin registros</td></tr>'}</tbody>
      </table>
    </div>
  </div>

  <div class="footer">
    <span>EcoRAEE Cloud · Plataforma de Trazabilidad y Gestión RAEE</span>
    <span>Generado automáticamente desde el Dashboard General</span>
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  }, 250);
}

/**
 * Genera un Expediente Integral en PDF (vía iframe de impresión, estética sólida UIDE sin gradientes)
 * para un Dispositivo RAEE específico o Solicitud Logística, consolidando proceso, métricas ODS,
 * movimientos, evaluaciones S3, inventario y auditoría forense con IP.
 */
export function generateEntityTraceabilityPdf(report, resolveImg = (u) => u) {
  if (!report || typeof document === 'undefined') return;

  const disp = report.dispositivo || null;
  const solMain = report.solicitud_principal || null;
  const metricas = report.metricas || {};
  const now = new Date();
  const dateStr = now.toLocaleDateString('es-EC', { year: 'numeric', month: 'long', day: 'numeric' });
  const timeStr = now.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });

  const esc = (str) =>
    String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const titleLabel = disp
    ? `${disp.Clasificacion} (${disp.NumeroSerie})`
    : solMain
      ? `Solicitud Logística #${solMain.IDSolicitud}`
      : 'Expediente RAEE';

  const imgSrc = disp?.ImagenURL ? resolveImg(disp.ImagenURL) : null;

  const estadoRows = (report.historial_estados || [])
    .map(
      (e, i) => `
      <tr>
        <td class="num">${i + 1}</td>
        <td><strong>${esc(e.Estado)}</strong></td>
        <td class="mono">${esc(e.FechaCreacion ? new Date(e.FechaCreacion).toLocaleString('es-EC') : '—')}</td>
      </tr>`
    )
    .join('') || '<tr><td colspan="3">Sin registros de historial de estado.</td></tr>';

  const solRows = (report.solicitudes || [])
    .map((s) => {
      const movs = (s.movimientos || [])
        .map((m) => `${esc(m.Tipo)} (${m.Fecha ? new Date(m.Fecha).toLocaleDateString('es-EC') : '—'}${m.NombreTransportista ? ` · ${esc(m.NombreTransportista)}` : ''})`)
        .join(' → ');
      return `
      <tr>
        <td class="mono">#${s.IDSolicitud}</td>
        <td><strong>${esc(s.Estado)}</strong></td>
        <td>${esc(s.NombreCentro)}</td>
        <td>${movs || 'Sin movimientos'}</td>
      </tr>`;
    })
    .join('') || '<tr><td colspan="4">Sin solicitudes logísticas vinculadas.</td></tr>';

  const evalRows = (report.evaluaciones || [])
    .map((ev) => {
      const evs = (ev.evidencias || [])
        .map((f) => `${esc(f.Tipo || 'Archivo')}: ${esc(f.RutaURL_S3 || '')}`)
        .join('<br/>');
      return `
      <tr>
        <td class="mono">#${ev.IDEvaluacion}</td>
        <td>${esc(ev.FechaEvaluacion || '—')}</td>
        <td>${esc(ev.Diagnostico || '—')}</td>
        <td class="num">$${Number(ev.CostoEstimado || 0).toFixed(2)}</td>
        <td style="font-size:9.5px; word-break:break-all;">${evs || 'Sin archivos S3'}</td>
      </tr>`;
    })
    .join('') || '<tr><td colspan="5">Sin evaluaciones técnicas registradas.</td></tr>';

  const auditRows = (report.auditoria || [])
    .slice(0, 15)
    .map(
      (a) => `
      <tr>
        <td class="mono">#${a.IDAuditoria}</td>
        <td class="mono">${esc(a.FechaHora ? new Date(a.FechaHora).toLocaleString('es-EC') : '—')}</td>
        <td><strong>${esc(a.AccionRealizada)}</strong> · ${esc(a.TablaAfectada)}</td>
        <td style="font-size:10px; word-break:break-word;">${esc(a.Detalle)}</td>
      </tr>`
    )
    .join('') || '<tr><td colspan="4">Sin eventos de auditoría asociados.</td></tr>';

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>EcoRAEE_Expediente_${esc(disp?.NumeroSerie || solMain?.IDSolicitud || 'RAEE')}</title>
  <style>
    @page { size: A4; margin: 13mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: 'Segoe UI', system-ui, sans-serif; color: #0f172a; margin: 0; font-size: 11.5px; line-height: 1.45; }
    .header { background: #001d4a; color: #fff; padding: 18px 22px; border-radius: 12px; border-bottom: 5px solid #EAAA00; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
    .badge { display: inline-block; background: #EAAA00; color: #0f172a; font-weight: 800; font-size: 9.5px; padding: 3px 9px; border-radius: 999px; text-transform: uppercase; }
    h1 { margin: 6px 0 2px; font-size: 19px; font-weight: 900; }
    .sub { margin: 0; color: #e2e8f0; font-size: 10.5px; }
    .meta { text-align: right; font-size: 10px; color: #fde68a; white-space: nowrap; }
    .section-title { margin: 16px 0 7px; font-size: 12px; font-weight: 800; color: #001d4a; border-left: 4px solid #910048; padding-left: 8px; text-transform: uppercase; }
    .profile { display: flex; gap: 14px; border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px; background: #f8fafc; align-items: center; }
    .thumb { width: 88px; height: 88px; border-radius: 10px; object-fit: cover; border: 2px solid #001d4a; background: #001d4a; flex-shrink: 0; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 10px; padding: 9px 11px; background: #fff; }
    .kpi-label { font-size: 9.5px; font-weight: 700; color: #475569; text-transform: uppercase; }
    .kpi-val { font-size: 17px; font-weight: 900; color: #001d4a; margin: 2px 0; }
    .kpi-sub { font-size: 9.5px; color: #910048; font-weight: 700; }
    .bar-bg { background: #e2e8f0; height: 8px; border-radius: 999px; overflow: hidden; margin-top: 6px; }
    .bar-fg { background: #910048; height: 100%; }
    table { width: 100%; border-collapse: collapse; margin-top: 5px; font-size: 10.5px; }
    th { background: #001d4a; color: #fff; text-align: left; padding: 6px 8px; font-size: 10px; }
    td { border-bottom: 1px solid #e2e8f0; padding: 5px 8px; vertical-align: top; }
    tr:nth-child(even) td { background: #f8fafc; }
    .num { text-align: right; font-family: Consolas, monospace; font-weight: 700; }
    .mono { font-family: Consolas, monospace; font-size: 10px; }
    .footer { margin-top: 18px; padding-top: 8px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; font-size: 9.5px; color: #64748b; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <span class="badge">Expediente Integral de Trazabilidad RAEE · UIDE</span>
      <h1>${esc(titleLabel)}</h1>
      <p class="sub">Informe individual consolidado: proceso logístico, métricas ODS, evidencias AWS S3 y auditoría forense</p>
    </div>
    <div class="meta">
      <div><strong>Fecha:</strong> ${esc(dateStr)}</div>
      <div><strong>Hora:</strong> ${esc(timeStr)}</div>
      <div><strong>Avance Ciclo:</strong> ${Number(metricas.progreso_ciclo_pct || 0)}%</div>
    </div>
  </div>

  ${disp ? `
  <div class="section-title">1. Identificación del Dispositivo RAEE</div>
  <div class="profile">
    ${imgSrc ? `<img class="thumb" src="${esc(imgSrc)}" alt="Dispositivo RAEE" />` : ''}
    <div style="flex:1;">
      <div style="font-size:14px; font-weight:900; color:#001d4a;">${esc(disp.Clasificacion)}</div>
      <div class="mono" style="color:#910048; font-weight:700; margin:2px 0 6px;">UUID: ${esc(disp.UUID || 'N/A')} · Serie: ${esc(disp.NumeroSerie)}</div>
      <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:4px 12px; font-size:10.5px;">
        <div><strong>Marca:</strong> ${esc(disp.NombreMarca)}</div>
        <div><strong>Categoría:</strong> ${esc(disp.NombreCategoria)}</div>
        <div><strong>Condición:</strong> ${esc(disp.NombreCondicion)}</div>
        <div><strong>Peso:</strong> ${Number(disp.PesoKg || 0).toFixed(2)} kg</div>
        <div><strong>Lote:</strong> ${esc(disp.CodigoLote)}</div>
        <div><strong>Centro Actual:</strong> ${esc(disp.NombreCentro)}</div>
        <div><strong>Tratamiento:</strong> ${esc(disp.NombreTratamiento || 'Pendiente')}</div>
        <div><strong>Registrado por:</strong> ${esc(disp.NombreUsuario)}</div>
        <div><strong>Etapa Actual:</strong> ${esc(metricas.etapa_actual)}</div>
      </div>
      <div class="bar-bg"><div class="bar-fg" style="width:${Number(metricas.progreso_ciclo_pct || 0)}%;"></div></div>
    </div>
  </div>` : ''}

  <div class="section-title">2. Métricas Generadas (Impacto ODS 12/13 y Operación)</div>
  <div class="grid-4">
    <div class="kpi">
      <div class="kpi-label">Peso RAEE</div>
      <div class="kpi-val">${Number(metricas.peso_kg || 0).toFixed(2)} kg</div>
      <div class="kpi-sub">Etapa: ${esc(metricas.etapa_actual || 'En curso')}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">CO₂ Evitado (ODS 13)</div>
      <div class="kpi-val">${Number(metricas.co2_evitado_kg || 0).toFixed(2)} kg</div>
      <div class="kpi-sub">≈ ${Number(metricas.arboles_equivalentes || 0).toFixed(2)} árboles/año</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Costo Tratamiento</div>
      <div class="kpi-val">$${Number(metricas.costo_tratamiento_usd || 0).toFixed(2)}</div>
      <div class="kpi-sub">${metricas.total_evaluaciones || 0} evaluación(es)</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Evidencias &amp; Trazas</div>
      <div class="kpi-val">${metricas.total_evidencias_s3 || 0} S3</div>
      <div class="kpi-sub">${metricas.total_movimientos || 0} mov. · ${metricas.total_eventos_auditoria || 0} logs</div>
    </div>
  </div>

  <div class="section-title">3. Proceso Logístico (Solicitudes y Cadena de Custodia)</div>
  <table>
    <thead><tr><th>Solicitud</th><th>Estado</th><th>Centro Destino</th><th>Movimientos Registrados</th></tr></thead>
    <tbody>${solRows}</tbody>
  </table>

  <div class="section-title">4. Historial de Estados del Equipo</div>
  <table>
    <thead><tr><th>#</th><th>Estado</th><th>Fecha / Hora</th></tr></thead>
    <tbody>${estadoRows}</tbody>
  </table>

  <div class="section-title">5. Evaluaciones Técnicas y Evidencias Digitales (Amazon S3)</div>
  <table>
    <thead><tr><th>Eval.</th><th>Fecha</th><th>Diagnóstico</th><th class="num">Costo USD</th><th>Evidencias S3</th></tr></thead>
    <tbody>${evalRows}</tbody>
  </table>

  <div class="section-title">6. Auditoría Forense (Trazabilidad de Cambios, Operador e IP)</div>
  <table>
    <thead><tr><th>ID</th><th>Fecha</th><th>Acción / Tabla</th><th>Detalle, IP y Zona</th></tr></thead>
    <tbody>${auditRows}</tbody>
  </table>

  <div class="footer">
    <span>EcoRAEE Cloud · Expediente de Trazabilidad Individual (AWS ECS + RDS + S3 + CloudWatch)</span>
    <span>Generado el ${esc(dateStr)} ${esc(timeStr)}</span>
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  }, 300);
}

/**
 * Exporta en CSV (UTF-8 con BOM compatible con Excel) el Expediente Integral
 * de un Dispositivo RAEE o Solicitud Logística.
 */
export function exportEntityTraceabilityCsv(report) {
  if (!report || typeof document === 'undefined') return;

  const disp = report.dispositivo || null;
  const solMain = report.solicitud_principal || null;
  const m = report.metricas || {};
  const rows = [
    ['Seccion', 'Campo / Evento', 'Valor / Detalle', 'Extra / Fecha / Costo']
  ];

  if (disp) {
    rows.push(['Dispositivo', 'Clasificacion / Nombre', disp.Clasificacion || '', `ID #${disp.IDDispositivo}`]);
    rows.push(['Dispositivo', 'UUID', disp.UUID || 'N/A', `Serie: ${disp.NumeroSerie || 'N/A'}`]);
    rows.push(['Dispositivo', 'Marca / Categoria / Condicion', `${disp.NombreMarca || ''} / ${disp.NombreCategoria || ''} / ${disp.NombreCondicion || ''}`, `Lote: ${disp.CodigoLote || ''}`]);
    rows.push(['Dispositivo', 'Centro Actual', disp.NombreCentro || '', disp.DireccionCentro || '']);
    rows.push(['Dispositivo', 'Tratamiento', disp.NombreTratamiento || 'Pendiente', disp.FechaRegistro || '']);
  }

  rows.push(['Metricas', 'Etapa Actual', m.etapa_actual || '', `${m.progreso_ciclo_pct || 0}% avance`]);
  rows.push(['Metricas', 'Peso RAEE (kg)', Number(m.peso_kg || 0).toFixed(2), 'kg']);
  rows.push(['Metricas', 'CO2 Evitado ODS 13 (kg)', Number(m.co2_evitado_kg || 0).toFixed(2), `${m.arboles_equivalentes || 0} arboles/anio`]);
  rows.push(['Metricas', 'Costo Tratamiento (USD)', Number(m.costo_tratamiento_usd || 0).toFixed(2), `${m.total_evaluaciones || 0} evaluacion(es)`]);
  rows.push(['Metricas', 'Evidencias S3 / Movimientos / Logs', `${m.total_evidencias_s3 || 0} S3`, `${m.total_movimientos || 0} mov / ${m.total_eventos_auditoria || 0} logs`]);

  for (const s of report.solicitudes || []) {
    rows.push(['Solicitud', `Solicitud #${s.IDSolicitud}`, `${s.Estado} - ${s.NombreCentro}`, s.UUID || s.FechaCreacion || '']);
    for (const mv of s.movimientos || []) {
      rows.push(['Movimiento', `${mv.Tipo} (#${mv.IDMovimiento})`, mv.NombreTransportista || mv.DireccionRecoleccion || 'Movimiento logistico', mv.Fecha || '']);
    }
  }

  for (const st of report.historial_estados || []) {
    rows.push(['Historial Estado', st.Estado || '', `Historial #${st.IDHistorial}`, st.FechaCreacion || '']);
  }

  for (const ev of report.evaluaciones || []) {
    rows.push(['Evaluacion Tecnica', `Evaluacion #${ev.IDEvaluacion}`, ev.Diagnostico || '', `$${Number(ev.CostoEstimado || 0).toFixed(2)} USD (${ev.FechaEvaluacion || ''})`]);
    for (const f of ev.evidencias || []) {
      rows.push(['Evidencia S3', f.Tipo || 'Archivo', f.RutaURL_S3 || '', f.UUID || '']);
    }
  }

  for (const a of report.auditoria || []) {
    rows.push(['Auditoria Forense', `${a.AccionRealizada} (${a.TablaAfectada})`, a.Detalle || '', a.FechaHora || '']);
  }

  const csv = '\uFEFF' + rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const suffix = disp?.NumeroSerie || `Solicitud_${solMain?.IDSolicitud || 'RAEE'}`;
  link.href = url;
  link.download = `EcoRAEE_Expediente_${String(suffix).replace(/[^a-zA-Z0-9_-]/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Genera un reporte PDF imprimible del historial de Auditoría Forense (estética sólida UIDE).
 */
export function generateAuditPdfReport(logs = [], stats = {}) {
  if (!logs.length || typeof document === 'undefined') return;
  const now = new Date();
  const dateStr = now.toLocaleDateString('es-EC', { year: 'numeric', month: 'long', day: 'numeric' });
  const timeStr = now.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });
  const esc = (str) =>
    String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const rowsHtml = logs
    .map(
      (l) => `
      <tr>
        <td class="mono">#${l.IDAuditoria}</td>
        <td class="mono">${esc(l.FechaHora ? new Date(l.FechaHora).toLocaleString('es-EC') : '—')}</td>
        <td><strong>${esc(l.NombreUsuario || 'Sistema')}</strong></td>
        <td><strong>${esc(l.AccionRealizada)}</strong> · ${esc(l.TablaAfectada)}</td>
        <td class="mono">${esc(l._meta?.ip || '—')}<br/>${esc(l._meta?.zona || '—')}${l._meta?.hasWarning ? '<br/><span style="color:#be123c;font-weight:800;">FUERA DE ZONA</span>' : ''}</td>
        <td style="font-size:10px; word-break:break-word;">${esc(l._meta?.cleanSummary || l.Detalle || '')}</td>
      </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>EcoRAEE_Auditoria_Forense_${now.toISOString().slice(0, 10)}</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: 'Segoe UI', system-ui, sans-serif; color: #0f172a; margin: 0; font-size: 11px; line-height: 1.4; }
    .header { background: #001d4a; color: #fff; padding: 16px 20px; border-radius: 12px; border-bottom: 5px solid #EAAA00; display: flex; justify-content: space-between; align-items: center; }
    .badge { display: inline-block; background: #EAAA00; color: #0f172a; font-weight: 800; font-size: 9.5px; padding: 3px 9px; border-radius: 999px; text-transform: uppercase; }
    h1 { margin: 5px 0 2px; font-size: 18px; font-weight: 900; }
    .sub { margin: 0; color: #e2e8f0; font-size: 10.5px; }
    .meta { text-align: right; font-size: 10px; color: #fde68a; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 12px 0; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px; background: #f8fafc; }
    .kpi-label { font-size: 9.5px; font-weight: 700; color: #475569; text-transform: uppercase; }
    .kpi-val { font-size: 16px; font-weight: 900; color: #001d4a; }
    table { width: 100%; border-collapse: collapse; font-size: 10px; }
    th { background: #001d4a; color: #fff; text-align: left; padding: 6px 8px; }
    td { border-bottom: 1px solid #e2e8f0; padding: 5px 8px; vertical-align: top; }
    tr:nth-child(even) td { background: #f8fafc; }
    .mono { font-family: Consolas, monospace; font-size: 9.5px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <span class="badge">EcoRAEE Cloud · Microservicio Java 17 + HikariCP</span>
      <h1>Reporte de Auditoría y Trazabilidad Forense</h1>
      <p class="sub">Historial inmutable de operaciones con control de IP, operador responsable y alertas fuera de zona</p>
    </div>
    <div class="meta">
      <div><strong>Fecha:</strong> ${esc(dateStr)}</div>
      <div><strong>Hora:</strong> ${esc(timeStr)}</div>
      <div><strong>Registros incluidos:</strong> ${logs.length}</div>
    </div>
  </div>

  <div class="grid-4">
    <div class="kpi"><div class="kpi-label">Total Auditados</div><div class="kpi-val">${stats.total ?? logs.length}</div></div>
    <div class="kpi"><div class="kpi-label">Altas (INSERT)</div><div class="kpi-val">${stats.inserts ?? 0}</div></div>
    <div class="kpi"><div class="kpi-label">Cambios / Bajas</div><div class="kpi-val">${stats.updatesDeletes ?? 0}</div></div>
    <div class="kpi"><div class="kpi-label">Alertas Fuera de Zona</div><div class="kpi-val" style="color:#910048;">${stats.warnings ?? 0}</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th>ID</th>
        <th>Fecha / Hora</th>
        <th>Responsable</th>
        <th>Acción / Tabla</th>
        <th>IP / Zona</th>
        <th>Detalle</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  }, 300);
}

export default generateExecutivePdfReport;
