const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'ecoraee.db');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');
const SEEDS_PATH = path.join(__dirname, 'seeds.sql');

let dbInstance = null;

function getDatabase() {
  if (dbInstance) {
    return dbInstance;
  }

  const isNewDb = !fs.existsSync(DB_PATH);
  dbInstance = new DatabaseSync(DB_PATH);

  // Enable foreign keys
  dbInstance.exec('PRAGMA foreign_keys = ON;');
  dbInstance.exec('PRAGMA journal_mode = WAL;');

  // If new database or tables missing, apply schema & seeds
  const checkTable = dbInstance.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='Dispositivo'").get();
  if (!checkTable) {
    console.log('📦 Inicializando esquema de base de datos EcoRAEE Cloud...');
    const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf-8');
    dbInstance.exec(schemaSql);
    console.log('✅ Esquema creado con éxito.');

    console.log('🌱 Cargando datos de prueba (seeds)...');
    const seedsSql = fs.readFileSync(SEEDS_PATH, 'utf-8');
    dbInstance.exec(seedsSql);
    console.log('✅ Datos de prueba insertados con éxito.');
  }

  return dbInstance;
}

// Database helper functions
const db = {
  getRawDb: () => getDatabase(),

  all(sql, params = []) {
    const database = getDatabase();
    const stmt = database.prepare(sql);
    return stmt.all(...params);
  },

  get(sql, params = []) {
    const database = getDatabase();
    const stmt = database.prepare(sql);
    return stmt.get(...params);
  },

  run(sql, params = []) {
    const database = getDatabase();
    const stmt = database.prepare(sql);
    return stmt.run(...params);
  },

  exec(sql) {
    const database = getDatabase();
    return database.exec(sql);
  },

  // Audit logger helper
  logAudit(userId, table, action, detail) {
    try {
      const database = getDatabase();
      const stmt = database.prepare(`
        INSERT INTO Auditoria (IDUsuario, TablaAfectada, AccionRealizada, FechaHora, Detalle)
        VALUES (?, ?, ?, datetime('now', 'localtime'), ?)
      `);
      stmt.run(userId || 1, table, action, detail || '');
    } catch (err) {
      console.error('Error registrando auditoría:', err.message);
    }
  }
};

module.exports = db;

