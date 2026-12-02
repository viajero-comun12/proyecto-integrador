const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const { URL } = require('url');

const app = express();
app.use(cors());
app.use(express.json());

// Header identificador del microservicio
app.use((req, res, next) => {
  res.setHeader('X-Microservice', 'ms-centros-node (Node.js 20 / Express)');
  next();
});

const cleanEnv = (k, def = '') => {
  const v = (process.env[k] || def).trim();
  return v.replace(/^["']|["']$/g, '');
};

const DATABASE_URL = cleanEnv('DATABASE_URL', '');
const SQLITE_PATH = cleanEnv('SQLITE_PATH', '/data/ecoraee.db');
const PORT = parseInt(cleanEnv('PORT', '5003'), 10);

let dbEngine = 'sqlite';
let mysqlPool = null;
let sqliteDb = null;

function initDB() {
  if (DATABASE_URL.startsWith('mysql://')) {
    const parsed = new URL(DATABASE_URL);
    dbEngine = 'mysql';
    mysqlPool = mysql.createPool({
      host: parsed.hostname,
      port: parsed.port ? parseInt(parsed.port, 10) : 3306,
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, ''),
      waitForConnections: true,
      connectionLimit: 10,
      connectTimeout: 5000
    });
    console.log(`📡 [ms-centros-node] Conectado a Amazon RDS MySQL (${parsed.hostname}:${parsed.port || 3306})`);
  } else {
    dbEngine = 'sqlite';
    const sqlite3 = require('sqlite3').verbose();
    sqliteDb = new sqlite3.Database(SQLITE_PATH, (err) => {
      if (err) {
        console.error('❌ Error abriendo SQLite:', err.message);
      } else {
        console.log(`📁 [ms-centros-node] Conectado a SQLite compartido (${SQLITE_PATH})`);
      }
    });
  }
}

async function queryAll(sql, params = []) {
  if (dbEngine === 'mysql') {
    const [rows] = await mysqlPool.execute(sql, params);
    return rows;
  }
  return new Promise((resolve, reject) => {
    sqliteDb.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
}

async function queryOne(sql, params = []) {
  const rows = await queryAll(sql, params);
  return rows[0] || null;
}

async function execSql(sql, params = []) {
  if (dbEngine === 'mysql') {
    const [result] = await mysqlPool.execute(sql, params);
    return { insertId: result.insertId, affectedRows: result.affectedRows };
  }
  return new Promise((resolve, reject) => {
    sqliteDb.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ insertId: this.lastID, affectedRows: this.changes });
    });
  });
}

async function logAudit(userId, table, action, detail) {
  try {
    const tsSql = dbEngine === 'mysql' ? 'CURRENT_TIMESTAMP' : "datetime('now', 'localtime')";
    await execSql(
      `INSERT INTO Auditoria (IDUsuario, TablaAfectada, AccionRealizada, FechaHora, Detalle) VALUES (?, ?, ?, ${tsSql}, ?)`,
      [userId || 1, table, action, detail || '']
    );
  } catch (err) {
    console.warn('⚠️ No se pudo escribir auditoría:', err.message);
  }
}

initDB();

app.get('/', (req, res) => {
  res.json({
    service: 'EcoRAEE Microservicio de Centros de Acopio y Capacidad',
    language: 'Node.js 20 (JavaScript / Express)',
    status: 'running',
    database: dbEngine,
    endpoints: ['GET /health', 'GET /api/centros', 'POST /api/centros', 'PUT /api/centros/:id', 'DELETE /api/centros/:id']
  });
});

app.get(['/health', '/api/centros/health'], async (req, res) => {
  let connected = false;
  try {
    await queryOne('SELECT 1 as ok');
    connected = true;
  } catch {
    connected = false;
  }
  res.json({
    status: 'UP',
    service: 'ms-centros-node',
    display_name: 'Centros de Acopio',
    language: 'Node.js 20',
    port: PORT,
    db_engine: dbEngine,
    db_connected: connected,
    timestamp: new Date().toISOString()
  });
});

app.get(['/api/centros', '/api/centros/'], async (req, res) => {
  try {
    const centros = await queryAll(`
      SELECT
        c.IDCentro,
        c.Nombre,
        c.Direccion,
        c.IDTipoCentro,
        tc.Nombre as TipoCentro,
        c.IDUbicacion,
        u.Nombre as UbicacionNombre,
        u.Direccion as UbicacionDireccion,
        c.IDCapacidad,
        cap.Capacidad,
        cap.UnidadMedida,
        c.IDDestino,
        d.Nombre as DestinoNombre,
        d.TipoDestino,
        (SELECT COUNT(*) FROM Dispositivo disp WHERE disp.IDCentro = c.IDCentro) as TotalDispositivosAlmacenados
      FROM Centro c
      JOIN TipoCentro tc ON c.IDTipoCentro = tc.IDTipoCentro
      JOIN Ubicacion u ON c.IDUbicacion = u.IDUbicacion
      JOIN Capacidad cap ON c.IDCapacidad = cap.IDCapacidad
      LEFT JOIN Destino d ON c.IDDestino = d.IDDestino
      ORDER BY c.IDCentro ASC
    `);
    res.json({ success: true, microservice: 'ms-centros-node', count: centros.length, data: centros });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post(['/api/centros', '/api/centros/'], async (req, res) => {
  try {
    const { Nombre, Direccion, IDTipoCentro, IDUbicacion, IDCapacidad, IDDestino } = req.body || {};
    if (!Nombre || !String(Nombre).trim() || !Direccion || !String(Direccion).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Nombre, Dirección, Tipo de Centro, Ubicación y Capacidad son requeridos'
      });
    }
    const { insertId } = await execSql(
      `INSERT INTO Centro (Nombre, Direccion, IDTipoCentro, IDUbicacion, IDCapacidad, IDDestino)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        String(Nombre).trim(),
        String(Direccion).trim(),
        Number(IDTipoCentro),
        Number(IDUbicacion),
        Number(IDCapacidad),
        IDDestino ? Number(IDDestino) : null
      ]
    );
    await logAudit(1, 'Centro', 'INSERT', `Creación de Centro (Node.js) ${Nombre} (ID ${insertId})`);
    const created = await queryOne('SELECT * FROM Centro WHERE IDCentro = ?', [insertId]);
    res.status(201).json({ success: true, microservice: 'ms-centros-node', message: 'Centro creado exitosamente', data: created });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/centros/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const current = await queryOne('SELECT * FROM Centro WHERE IDCentro = ?', [id]);
    if (!current) {
      return res.status(404).json({ success: false, message: 'Centro no encontrado' });
    }
    const { Nombre, Direccion, IDTipoCentro, IDUbicacion, IDCapacidad, IDDestino } = req.body || {};
    await execSql(
      `UPDATE Centro SET
         Nombre = COALESCE(?, Nombre),
         Direccion = COALESCE(?, Direccion),
         IDTipoCentro = COALESCE(?, IDTipoCentro),
         IDUbicacion = COALESCE(?, IDUbicacion),
         IDCapacidad = COALESCE(?, IDCapacidad),
         IDDestino = ?
       WHERE IDCentro = ?`,
      [
        Nombre ? String(Nombre).trim() : null,
        Direccion ? String(Direccion).trim() : null,
        IDTipoCentro ? Number(IDTipoCentro) : null,
        IDUbicacion ? Number(IDUbicacion) : null,
        IDCapacidad ? Number(IDCapacidad) : null,
        IDDestino !== undefined && IDDestino !== null && IDDestino !== '' ? Number(IDDestino) : current.IDDestino,
        id
      ]
    );
    await logAudit(1, 'Centro', 'UPDATE', `Actualización de Centro (Node.js) #${id}`);
    const updated = await queryOne('SELECT * FROM Centro WHERE IDCentro = ?', [id]);
    res.json({ success: true, microservice: 'ms-centros-node', message: 'Centro actualizado', data: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/centros/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await queryOne('SELECT Nombre FROM Centro WHERE IDCentro = ?', [id]);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Centro no encontrado' });
    }

    const checks = [
      { sql: 'SELECT COUNT(*) as c FROM Dispositivo WHERE IDCentro = ?', label: 'dispositivo(s) RAEE' },
      { sql: 'SELECT COUNT(*) as c FROM Solicitud WHERE IDCentro = ?', label: 'solicitud(es) logística(s)' },
      { sql: 'SELECT COUNT(*) as c FROM Inventario WHERE IDCentro = ?', label: 'ubicación(es) de inventario' },
      { sql: 'SELECT COUNT(*) as c FROM Nodo WHERE IDCentro = ?', label: 'nodo(s) en la red logística' }
    ];

    const blockers = [];
    for (const chk of checks) {
      const row = await queryOne(chk.sql, [id]);
      const cnt = row ? Number(row.c) : 0;
      if (cnt > 0) blockers.push(`${cnt} ${chk.label}`);
    }

    if (blockers.length > 0) {
      return res.status(400).json({
        success: false,
        message: `No se puede eliminar "${existing.Nombre}" porque tiene registros asociados: ${blockers.join(', ')}. Elimine o reasigne primero esas dependencias.`
      });
    }

    await execSql('DELETE FROM Centro WHERE IDCentro = ?', [id]);
    await logAudit(1, 'Centro', 'DELETE', `Eliminación de Centro (Node.js) ${existing.Nombre} (#${id})`);
    res.json({ success: true, microservice: 'ms-centros-node', message: 'Centro eliminado correctamente' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 [ms-centros-node] Microservicio Node.js de Centros escuchando en :${PORT}`);
});
