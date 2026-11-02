const express = require('express');
const router = express.Router();
const db = require('../db/database');

router.get('/stats', (req, res) => {
  try {
    // Totales principales
    const totalDispositivos = db.get('SELECT COUNT(*) as total FROM Dispositivo').total;
    const totalSolicitudes = db.get('SELECT COUNT(*) as total FROM Solicitud').total;
    const totalCentros = db.get('SELECT COUNT(*) as total FROM Centro').total;
    const totalAlertasActivas = db.get('SELECT COUNT(*) as total FROM Alerta WHERE Activa = 1').total;
    const totalEvaluaciones = db.get('SELECT COUNT(*) as total FROM EvaluacionTecnica').total;
    const totalLotes = db.get('SELECT COUNT(*) as total FROM Lote').total;

    // Métricas de flujo
    const flujoSimulado = db.get('SELECT SUM(FlujoMax) as maxFlujo, SUM(CostoMinTotal) as costoTotal FROM ResultadoFlujo');

    // Distribución por Categoría de RAEE
    const porCategoria = db.all(`
      SELECT c.NombreCategoria as name, COUNT(d.IDDispositivo) as value
      FROM Categoria c
      LEFT JOIN Dispositivo d ON c.IDCategoria = d.IDCategoria
      GROUP BY c.IDCategoria, c.NombreCategoria
      ORDER BY value DESC
    `);

    // Distribución por Condición
    const porCondicion = db.all(`
      SELECT cd.NombreCondicion as name, COUNT(d.IDDispositivo) as value
      FROM Condicion cd
      LEFT JOIN Dispositivo d ON cd.IDCondicion = d.IDCondicion
      GROUP BY cd.IDCondicion, cd.NombreCondicion
      ORDER BY value DESC
    `);

    // Distribución por Centro de Acopio
    const porCentro = db.all(`
      SELECT ct.Nombre as name, COUNT(d.IDDispositivo) as total
      FROM Centro ct
      LEFT JOIN Dispositivo d ON ct.IDCentro = d.IDCentro
      GROUP BY ct.IDCentro, ct.Nombre
      ORDER BY total DESC
    `);

    // Solicitudes por Estado
    const solicitudesPorEstado = db.all(`
      SELECT Estado as estado, COUNT(*) as cantidad
      FROM Solicitud
      GROUP BY Estado
    `);

    // Dispositivos recientes
    const dispositivosRecientes = db.all(`
      SELECT d.IDDispositivo, d.NumeroSerie, d.Clasificacion, c.NombreCategoria, m.NombreMarca, cd.NombreCondicion, ct.Nombre as Centro, d.FechaRegistro
      FROM Dispositivo d
      JOIN Categoria c ON d.IDCategoria = c.IDCategoria
      JOIN Marca m ON d.IDMarca = m.IDMarca
      JOIN Condicion cd ON d.IDCondicion = cd.IDCondicion
      JOIN Centro ct ON d.IDCentro = ct.IDCentro
      ORDER BY d.IDDispositivo DESC
      LIMIT 5
    `);

    // Movimientos recientes
    const movimientosRecientes = db.all(`
      SELECT m.IDMovimiento, m.Tipo, m.Fecha, s.IDSolicitud, s.Estado as EstadoSolicitud
      FROM Movimiento m
      JOIN Solicitud s ON m.IDSolicitud = s.IDSolicitud
      ORDER BY m.IDMovimiento DESC
      LIMIT 5
    `);

    res.json({
      success: true,
      data: {
        kpis: {
          totalDispositivos,
          totalSolicitudes,
          totalCentros,
          totalAlertasActivas,
          totalEvaluaciones,
          totalLotes,
          flujoMaximoSimulado: flujoSimulado?.maxFlujo || 0,
          costoMinimoTotal: flujoSimulado?.costoTotal || 0
        },
        charts: {
          porCategoria,
          porCondicion,
          porCentro,
          solicitudesPorEstado
        },
        recent: {
          dispositivos: dispositivosRecientes,
          movimientos: movimientosRecientes
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

