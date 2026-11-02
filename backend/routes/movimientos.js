const express = require('express');
const router = express.Router();
const db = require('../db/database');

// GET /api/movimientos - Lista todos los movimientos con datos de recolección y recepción
router.get('/', (req, res) => {
  try {
    const movimientos = db.all(`
      SELECT 
        m.IDMovimiento,
        m.IDSolicitud,
        m.Fecha,
        m.Tipo,
        s.Estado as EstadoSolicitud,
        c.Nombre as NombreCentro,
        r.IDRecoleccion,
        r.FechaProgramada,
        r.FechaEfectiva,
        r.DireccionRecoleccion,
        r.NombreTransportista,
        r.Observaciones,
        rc.IDRecepcion,
        rc.FechaRecepcion
      FROM Movimiento m
      JOIN Solicitud s ON m.IDSolicitud = s.IDSolicitud
      JOIN Centro c ON s.IDCentro = c.IDCentro
      LEFT JOIN Recoleccion r ON m.IDMovimiento = r.IDMovimiento
      LEFT JOIN Recepcion rc ON m.IDMovimiento = rc.IDMovimiento
      ORDER BY m.IDMovimiento DESC
    `);

    res.json({ success: true, count: movimientos.length, data: movimientos });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/movimientos/recoleccion - Registrar recolección para una solicitud
router.post('/recoleccion', (req, res) => {
  try {
    const { IDSolicitud, FechaProgramada, DireccionRecoleccion, NombreTransportista, Observaciones } = req.body;

    if (!IDSolicitud || !DireccionRecoleccion || !NombreTransportista) {
      return res.status(400).json({
        success: false,
        message: 'IDSolicitud, Dirección de Recolección y Transportista son obligatorios'
      });
    }

    const movStmt = db.getRawDb().prepare("INSERT INTO Movimiento (IDSolicitud, Tipo) VALUES (?, 'Recolección')");
    const movRes = movStmt.run(Number(IDSolicitud));
    const newMovId = Number(movRes.lastInsertRowid);

    const recStmt = db.getRawDb().prepare(`
      INSERT INTO Recoleccion (IDMovimiento, FechaProgramada, DireccionRecoleccion, NombreTransportista, Observaciones)
      VALUES (?, ?, ?, ?, ?)
    `);
    recStmt.run(
      newMovId,
      FechaProgramada || new Date().toISOString().split('T')[0],
      DireccionRecoleccion,
      NombreTransportista,
      Observaciones || ''
    );

    // Actualizar solicitud
    db.run("UPDATE Solicitud SET Estado = 'En Recolección' WHERE IDSolicitud = ?", [Number(IDSolicitud)]);
    db.logAudit(1, 'Movimiento', 'INSERT', `Movimiento Recolección registrado para Solicitud #${IDSolicitud}`);

    res.status(201).json({ success: true, message: 'Movimiento de recolección programado', IDMovimiento: newMovId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/movimientos/recepcion - Registrar recepción en centro
router.post('/recepcion', (req, res) => {
  try {
    const { IDSolicitud } = req.body;

    if (!IDSolicitud) {
      return res.status(400).json({ success: false, message: 'IDSolicitud es obligatorio' });
    }

    const movStmt = db.getRawDb().prepare("INSERT INTO Movimiento (IDSolicitud, Tipo) VALUES (?, 'Recepción')");
    const movRes = movStmt.run(Number(IDSolicitud));
    const newMovId = Number(movRes.lastInsertRowid);

    const recStmt = db.getRawDb().prepare(`
      INSERT INTO Recepcion (IDMovimiento, FechaRecepcion)
      VALUES (?, datetime('now', 'localtime'))
    `);
    recStmt.run(newMovId);

    // Marcar solicitud como Completada o Recepcionada
    db.run("UPDATE Solicitud SET Estado = 'Recepcionada' WHERE IDSolicitud = ?", [Number(IDSolicitud)]);
    db.logAudit(1, 'Movimiento', 'INSERT', `Recepción confirmada en Centro para Solicitud #${IDSolicitud}`);

    res.status(201).json({ success: true, message: 'Recepción registrada en planta', IDMovimiento: newMovId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

