const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const { URL } = require('url');

const app = express();
app.use(cors({ exposedHeaders: ['X-Geo-Warning'] }));
app.use(express.json());

// Header identificador del microservicio + Log estructurado JSON para Amazon CloudWatch
app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  res.setHeader('X-Microservice', 'ms-centros-node (Node.js 20 / Express)');
  res.on('finish', () => {
    if (req.path === '/health' && res.statusCode < 400) return;
    const latencyMs = Number(process.hrtime.bigint() - start) / 1e6;
    const ctx = getOriginContext(req);
    const geoWarn = Boolean(res.getHeader('X-Geo-Warning'));
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      level: res.statusCode >= 400 || geoWarn ? 'WARN' : 'INFO',
      service: 'ms-centros-node',
      language: 'Node.js 20 (Express)',
      method: req.method,
      path: req.originalUrl || req.path,
      status: res.statusCode,
      latency_ms: Math.round(latencyMs * 100) / 100,
      client_ip: ctx.ip,
      operator: ctx.userName,
      zone: ctx.city,
      geo_warning: geoWarn
    }));
  });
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
        sqliteDb.run('PRAGMA foreign_keys = ON;');
        sqliteDb.run('PRAGMA busy_timeout = 10000;');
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

const ALLOWED_CITIES = new Set(
  cleanEnv('ALLOWED_CITIES', 'quito,cumbayá,cumbaya,campus uide,planta norte,planta sur,centro valle')
    .split(',')
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean)
);
const EXTRA_IP_PREFIXES = cleanEnv('ALLOWED_IP_PREFIXES', '')
  .split(',')
  .map((p) => p.trim().toLowerCase())
  .filter(Boolean);
const PRIVATE_IP_PREFIXES = ['127.', '::1', '::ffff:127.', '10.', '172.', '192.168.', 'localhost', ...EXTRA_IP_PREFIXES];

function getOriginContext(req) {
  const fwd =
    req.headers['x-forwarded-for'] ||
    req.headers['cloudfront-viewer-address'] ||
    req.headers['x-real-ip'] ||
    req.socket?.remoteAddress ||
    'desconocida';
  let ip = String(fwd).split(',')[0].trim();
  if (ip.includes('.') && ip.split(':').length === 2) {
    ip = ip.split(':')[0].trim();
  }
  const userName = String(req.headers['x-user-name'] || 'admin uide').trim().toLowerCase().slice(0, 80);
  const city = String(req.headers['x-client-city'] || 'quito').trim().toLowerCase().slice(0, 60);
  const ipLower = ip.toLowerCase();
  const ipOk = PRIVATE_IP_PREFIXES.some((p) => ipLower.startsWith(p));
  const cityOk = ALLOWED_CITIES.has(city);

  const reasons = [];
  if (!cityOk) reasons.push(`ciudad '${city}' fuera de zona designada`);
  if (!ipOk) reasons.push(`ip externa '${ip}' fuera de red autorizada`);
  const outOfZone = reasons.length > 0;
  const warning = outOfZone ? `ADVERTENCIA FUERA DE ZONA: ${reasons.join(', ')}` : null;

  return { ip, userName, city, outOfZone, warning };
}

function normalizeLowerText(val, maxLen = 120) {
  if (val === undefined || val === null) return '';
  return String(val).trim().toLowerCase().slice(0, maxLen);
}

async function logAudit(req, table, action, detail) {
  try {
    const userId = getRequestUserId(req);
    const origin = getOriginContext(req);
    const meta = `[ip: ${origin.ip} | operador: ${origin.userName} | zona: ${origin.city}]`;
    const fullDetail = origin.outOfZone && origin.warning
      ? `${detail || ''} ${meta} [${origin.warning}]`.trim()
      : `${detail || ''} ${meta}`.trim();
    const tsSql = dbEngine === 'mysql' ? 'CURRENT_TIMESTAMP' : "datetime('now', 'localtime')";
    await execSql(
      `INSERT INTO Auditoria (IDUsuario, TablaAfectada, AccionRealizada, FechaHora, Detalle) VALUES (?, ?, ?, ${tsSql}, ?)`,
      [userId || 1, table, action, fullDetail]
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
        c.ImagenURL,
        c.MapaURL,
        COALESCE(c.Latitud, u.Latitud) as Latitud,
        COALESCE(c.Longitud, u.Longitud) as Longitud,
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

function parsePositiveInt(val) {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

function getRequestUserId(req) {
  return parsePositiveInt(req.headers['x-user-id']) || 1;
}

app.post(['/api/centros', '/api/centros/'], async (req, res) => {
  try {
    const {
      Nombre,
      Direccion,
      ImagenURL,
      MapaURL,
      Latitud,
      Longitud,
      IDTipoCentro,
      IDUbicacion,
      IDCapacidad,
      IDDestino
    } = req.body || {};
    const tipoCentroId = parsePositiveInt(IDTipoCentro);
    const ubicacionId = parsePositiveInt(IDUbicacion);
    const capacidadId = parsePositiveInt(IDCapacidad);
    const hasDestino = IDDestino !== undefined && IDDestino !== null && IDDestino !== '';
    const destinoId = hasDestino ? parsePositiveInt(IDDestino) : null;
    const latVal = Latitud !== undefined && Latitud !== null && Latitud !== '' ? parseFloat(String(Latitud).replace(',', '.')) : null;
    const lngVal = Longitud !== undefined && Longitud !== null && Longitud !== '' ? parseFloat(String(Longitud).replace(',', '.')) : null;
    const imgUrl = ImagenURL ? String(ImagenURL).trim().slice(0, 300) : null;
    const mapUrl = MapaURL ? String(MapaURL).trim().slice(0, 300) : null;

    const nombreNorm = normalizeLowerText(Nombre, 100);
    const direccionNorm = normalizeLowerText(Direccion, 180);
    const origin = getOriginContext(req);

    if (!nombreNorm || !direccionNorm) {
      return res.status(400).json({
        success: false,
        message: 'Nombre y Dirección son requeridos'
      });
    }
    if (!tipoCentroId || !ubicacionId || !capacidadId) {
      return res.status(400).json({
        success: false,
        message: 'IDTipoCentro, IDUbicacion e IDCapacidad deben ser enteros positivos válidos'
      });
    }
    if (hasDestino && !destinoId) {
      return res.status(400).json({
        success: false,
        message: 'IDDestino debe ser un entero positivo válido cuando se proporciona'
      });
    }

    const { insertId } = await execSql(
      `INSERT INTO Centro (Nombre, Direccion, ImagenURL, MapaURL, Latitud, Longitud, IDTipoCentro, IDUbicacion, IDCapacidad, IDDestino)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        nombreNorm,
        direccionNorm,
        imgUrl,
        mapUrl,
        Number.isFinite(latVal) ? latVal : null,
        Number.isFinite(lngVal) ? lngVal : null,
        tipoCentroId,
        ubicacionId,
        capacidadId,
        destinoId
      ]
    );
    // Sincronizar automáticamente el nuevo Centro como Nodo disponible para Red Logística / Dijkstra / Simulaciones
    try {
      const existingNode = await queryOne('SELECT IDNodo FROM Nodo WHERE IDCentro = ?', [insertId]);
      if (!existingNode) {
        const defaultTipoNodo = destinoId ? 'Destino' : (tipoCentroId === 1 ? 'Origen' : 'Intermedio');
        await execSql('INSERT INTO Nodo (TipoNodo, IDCentro) VALUES (?, ?)', [defaultTipoNodo, insertId]);
      }
    } catch (nodeErr) {
      console.warn('⚠️ No se pudo crear nodo automático para nuevo centro:', nodeErr.message);
    }
    await logAudit(req, 'Centro', 'INSERT', `creación de centro (node.js) ${nombreNorm} (id ${insertId})`);
    const created = await queryOne('SELECT * FROM Centro WHERE IDCentro = ?', [insertId]);
    if (origin.outOfZone && origin.warning) {
      res.setHeader('X-Geo-Warning', origin.warning);
    }
    res.status(201).json({
      success: true,
      microservice: 'ms-centros-node',
      message: 'Centro creado exitosamente',
      geo_warning: origin.warning,
      data: created
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/centros/:id', async (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID de centro inválido' });
    }
    const current = await queryOne('SELECT * FROM Centro WHERE IDCentro = ?', [id]);
    if (!current) {
      return res.status(404).json({ success: false, message: 'Centro no encontrado' });
    }
    const {
      Nombre,
      Direccion,
      ImagenURL,
      MapaURL,
      Latitud,
      Longitud,
      IDTipoCentro,
      IDUbicacion,
      IDCapacidad,
      IDDestino
    } = req.body || {};

    const tipoCentroId = IDTipoCentro !== undefined && IDTipoCentro !== null && IDTipoCentro !== '' ? parsePositiveInt(IDTipoCentro) : null;
    if (IDTipoCentro !== undefined && IDTipoCentro !== null && IDTipoCentro !== '' && !tipoCentroId) {
      return res.status(400).json({ success: false, message: 'IDTipoCentro debe ser un entero positivo válido' });
    }
    const ubicacionId = IDUbicacion !== undefined && IDUbicacion !== null && IDUbicacion !== '' ? parsePositiveInt(IDUbicacion) : null;
    if (IDUbicacion !== undefined && IDUbicacion !== null && IDUbicacion !== '' && !ubicacionId) {
      return res.status(400).json({ success: false, message: 'IDUbicacion debe ser un entero positivo válido' });
    }
    const capacidadId = IDCapacidad !== undefined && IDCapacidad !== null && IDCapacidad !== '' ? parsePositiveInt(IDCapacidad) : null;
    if (IDCapacidad !== undefined && IDCapacidad !== null && IDCapacidad !== '' && !capacidadId) {
      return res.status(400).json({ success: false, message: 'IDCapacidad debe ser un entero positivo válido' });
    }
    let destinoId = current.IDDestino;
    if (IDDestino !== undefined) {
      if (IDDestino === null || IDDestino === '') {
        destinoId = null;
      } else {
        destinoId = parsePositiveInt(IDDestino);
        if (!destinoId) {
          return res.status(400).json({ success: false, message: 'IDDestino debe ser un entero positivo válido' });
        }
      }
    }

    const nextImgUrl = ImagenURL !== undefined ? (ImagenURL ? String(ImagenURL).trim().slice(0, 300) : null) : current.ImagenURL;
    const nextMapUrl = MapaURL !== undefined ? (MapaURL ? String(MapaURL).trim().slice(0, 300) : null) : current.MapaURL;
    const nextLat = Latitud !== undefined ? (Latitud !== '' && Latitud !== null ? parseFloat(String(Latitud).replace(',', '.')) : null) : current.Latitud;
    const nextLng = Longitud !== undefined ? (Longitud !== '' && Longitud !== null ? parseFloat(String(Longitud).replace(',', '.')) : null) : current.Longitud;

    await execSql(
      `UPDATE Centro SET
         Nombre = COALESCE(?, Nombre),
         Direccion = COALESCE(?, Direccion),
         ImagenURL = ?,
         MapaURL = ?,
         Latitud = ?,
         Longitud = ?,
         IDTipoCentro = COALESCE(?, IDTipoCentro),
         IDUbicacion = COALESCE(?, IDUbicacion),
         IDCapacidad = COALESCE(?, IDCapacidad),
         IDDestino = ?
       WHERE IDCentro = ?`,
      [
        normalizeLowerText(Nombre, 100) || null,
        normalizeLowerText(Direccion, 180) || null,
        nextImgUrl,
        nextMapUrl,
        Number.isFinite(nextLat) ? nextLat : null,
        Number.isFinite(nextLng) ? nextLng : null,
        tipoCentroId,
        ubicacionId,
        capacidadId,
        destinoId,
        id
      ]
    );
    const origin = getOriginContext(req);
    await logAudit(req, 'Centro', 'UPDATE', `actualización de centro (node.js) #${id}`);
    const updated = await queryOne('SELECT * FROM Centro WHERE IDCentro = ?', [id]);
    if (origin.outOfZone && origin.warning) {
      res.setHeader('X-Geo-Warning', origin.warning);
    }
    res.json({ success: true, microservice: 'ms-centros-node', message: 'Centro actualizado', geo_warning: origin.warning, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/centros/:id', async (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: 'ID de centro inválido' });
    }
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
    const origin = getOriginContext(req);
    await logAudit(req, 'Centro', 'DELETE', `eliminación de centro (node.js) ${existing.Nombre} (#${id})`);
    if (origin.outOfZone && origin.warning) {
      res.setHeader('X-Geo-Warning', origin.warning);
    }
    res.json({ success: true, microservice: 'ms-centros-node', message: 'Centro eliminado correctamente', geo_warning: origin.warning });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 [ms-centros-node] Microservicio Node.js de Centros escuchando en :${PORT}`);
});
