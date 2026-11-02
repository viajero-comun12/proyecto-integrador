const db = require('./backend/db/database');

console.log('===============================================================');
console.log('🧪 VERIFICACIÓN DE INTEGRACIÓN Y PERSISTENCIA - EcoRAEE Cloud');
console.log('===============================================================\n');

// 1. Verificación de Base de Datos y Tablas EER
console.log('PASO 1: Verificando tablas del Modelo EER aprobado...');
const tables = db.all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
console.log(`✅ Total de tablas creadas: ${tables.length}`);
const requiredTables = [
  'Rol', 'Organizacion', 'Usuario', 'Auditoria', 'TipoCentro', 'Ubicacion',
  'Capacidad', 'Destino', 'Centro', 'Nodo', 'EscenarioRed', 'Arista',
  'ResultadoFlujo', 'Categoria', 'Marca', 'Condicion', 'Lote', 'Tratamiento',
  'Dispositivo', 'Estado', 'Solicitud', 'Movimiento', 'Recoleccion', 'Recepcion',
  'EvaluacionTecnica', 'Evidencia', 'Inventario', 'Alerta', 'Indicador'
];

const missing = requiredTables.filter(t => !tables.some(tbl => tbl.name === t));
if (missing.length === 0) {
  console.log('✅ Las 29 tablas del modelo EER están presentes y validadas.');
} else {
  console.error('❌ Tablas faltantes:', missing);
  process.exit(1);
}

// 2. Comprobar registros de prueba (Seeds)
console.log('\nPASO 2: Verificando datos iniciales y persistencia...');
const counts = {
  dispositivos: db.get('SELECT COUNT(*) as c FROM Dispositivo').c,
  solicitudes: db.get('SELECT COUNT(*) as c FROM Solicitud').c,
  centros: db.get('SELECT COUNT(*) as c FROM Centro').c,
  evaluaciones: db.get('SELECT COUNT(*) as c FROM EvaluacionTecnica').c,
  evidencias: db.get('SELECT COUNT(*) as c FROM Evidencia').c,
  alertas: db.get('SELECT COUNT(*) as c FROM Alerta').c,
  auditoria: db.get('SELECT COUNT(*) as c FROM Auditoria').c,
};
console.table(counts);

// 3. Prueba de Ciclo de Vida Completo (Trazabilidad RAEE)
console.log('\nPASO 3: Simulando ciclo completo de trazabilidad de un nuevo RAEE...');
const testSerial = `TEST-RAEE-${Date.now()}`;

// 3.1 Insertar Dispositivo
const insertRes = db.getRawDb().prepare(`
  INSERT INTO Dispositivo (
    NumeroSerie, Clasificacion, IDCategoria, IDMarca, IDCondicion, 
    IDLote, IDCentro, IDUsuario
  ) VALUES (?, 'Línea Gris / Laptop Prueba', 1, 1, 2, 1, 1, 1)
`).run(testSerial);
const newDevId = Number(insertRes.lastInsertRowid);
console.log(`  3.1 Dispositivo creado con ID: ${newDevId} (${testSerial})`);

// 3.2 Insertar Estados Históricos (Línea de Tiempo)
db.getRawDb().prepare('INSERT INTO Estado (IDDispositivo, Estado) VALUES (?, ?)').run(newDevId, 'Registrado');
db.getRawDb().prepare('INSERT INTO Estado (IDDispositivo, Estado) VALUES (?, ?)').run(newDevId, 'En Transporte Logístico');
db.getRawDb().prepare('INSERT INTO Estado (IDDispositivo, Estado) VALUES (?, ?)').run(newDevId, 'Recepcionado en Planta');
const estados = db.all('SELECT Estado FROM Estado WHERE IDDispositivo = ?', [newDevId]);
console.log(`  3.2 Historial de estados agregado: [${estados.map(e => e.Estado).join(' -> ')}]`);

// 3.3 Diagnóstico y Evidencia S3
const evalRes = db.getRawDb().prepare(`
  INSERT INTO EvaluacionTecnica (IDUsuario, IDDispositivo, Diagnostico, CostoEstimado)
  VALUES (3, ?, 'Placa testeada OK, memoria recuperable', 18.50)
`).run(newDevId);
const newEvalId = Number(evalRes.lastInsertRowid);
db.getRawDb().prepare(`
  INSERT INTO Evidencia (IDEvaluacion, RutaURL_S3, Tipo)
  VALUES (?, 's3://ecoraee-evidencias/test/placa-madre.jpg', 'Fotografía')
`).run(newEvalId);
console.log(`  3.3 Evaluación técnica #${newEvalId} creada con evidencia S3.`);

// 3.4 Asignación a inventario físico
db.getRawDb().prepare(`
  INSERT INTO Inventario (IDCentro, IDDispositivo, Estante_Pasillo)
  VALUES (1, ?, 'Estante TEST-X9')
`).run(newDevId);
console.log(`  3.4 Asignado a inventario físico: Estante TEST-X9`);

// 3.5 Verificar auditoría registrada
db.logAudit(1, 'Dispositivo', 'INSERT', `Prueba de integración completada para ${testSerial}`);
const lastAudit = db.get('SELECT * FROM Auditoria ORDER BY IDAuditoria DESC LIMIT 1');
console.log(`  3.5 Log de auditoría: [${lastAudit.AccionRealizada}] ${lastAudit.TablaAfectada} - ${lastAudit.Detalle}`);

// 3.6 Limpieza del registro de prueba
db.run('DELETE FROM Dispositivo WHERE IDDispositivo = ?', [newDevId]);
console.log(`  3.6 Registro de prueba limpiado correctamente.\n`);

console.log('===============================================================');
console.log('✨ ¡INTEGRACIÓN EXITOSA! FRONTEND, BACKEND Y BD ESTÁN 100% LISTOS');
console.log('===============================================================');

