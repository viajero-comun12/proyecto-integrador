const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const db = require('./db/database');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Ensure DB is initialized
db.getRawDb();

// Rutas de la API EcoRAEE Cloud
app.use('/api/catalogos', require('./routes/catalogos'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/dispositivos', require('./routes/dispositivos'));
app.use('/api/solicitudes', require('./routes/solicitudes'));
app.use('/api/movimientos', require('./routes/movimientos'));
app.use('/api/evaluaciones', require('./routes/evaluaciones'));
app.use('/api/centros', require('./routes/centros'));
app.use('/api/inventario', require('./routes/inventario'));
app.use('/api/red', require('./routes/redFlujo'));
app.use('/api/auditoria', require('./routes/auditoria'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'EcoRAEE Cloud Backend API',
    database: 'SQLite (node:sqlite DatabaseSync)',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Ruta no encontrada: ${req.method} ${req.url}` });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('💥 Error inesperado en el servidor:', err);
  res.status(500).json({ success: false, message: err.message || 'Error interno del servidor' });
});

app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🚀 Servidor EcoRAEE Cloud activo en: http://localhost:${PORT}`);
  console.log(`📡 API Endpoints listos en http://localhost:${PORT}/api/`);
  console.log(`=======================================================`);
});

module.exports = app;

