const express = require('express');
const router = express.Router();
const db = require('../db/database');

// GET /api/solicitudes
router.get('/', (req, res) => {
  try {
    const { estado } = req.query;
    let sql = `
      SELECT 
        s.IDSolicitud,
        s.FechaCreacion,
        s.Estado,
        s.IDUsuario,
        u.Nombre as NombreUsuario,
        u.Correo as CorreoUsuario,
        s.IDCentro,
        c.Nombre as NombreCentro,
        c.Direccion as DireccionCentro,
        (SELECT COUNT(*) FROM Movimiento m WHERE m.IDSolicitud = s.IDSolicitud) as TotalMovimientos
      FROM Solicitud s
      JOIN Usuario u ON s.IDUsuario = u.IDUsuario
      JOIN Centro c ON s.IDCentro = c.IDCentro
      WHERE 1=1
    `;
    const params = [];
    if (estado) {
      sql += ' AND s.Estado = ?';
      params.push(estado);
    }
    sql += ' ORDER BY s.IDSolicitud DESC';

    const solicitudes = db.all(sql, params);
    res.json({ success: true, count: solicitudes.length, data: solicitudes });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/solicitudes/:id
router.get('/:id', (req, res) => {
  try {
    const id = req.params.id;
    const solicitud = db.get(`
      SELECT 
        s.*,
        u.Nombre as NombreUsuario,
        u.Correo as CorreoUsuario,
        c.Nombre as NombreCentro,
        c.Direccion as DireccionCentro
      FROM Solicitud s
      JOIN Usuario u ON s.IDUsuario = u.IDUsuario
      JOIN Centro c ON s.IDCentro = c.IDCentro
      WHERE s.IDSolicitud = ?
    `, [id]);

    if (!solicitud) {
      return res.status(404).json({ success: false, message: 'Solicitud no encontrada' });
    }

    // Movimientos asociados con Recolección / Recepción
    const movimientos = db.all(`
      SELECT 
        m.IDMovimiento,
        m.Fecha,
        m.Tipo,
        r.IDRecoleccion,
        r.FechaProgramada,
        r.FechaEfectiva,
        r.DireccionRecoleccion,
        r.NombreTransportista,
        r.Observaciones,
        rc.IDRecepcion,
        rc.FechaRecepcion
      FROM Movimiento m
      LEFT JOIN Recoleccion r ON m.IDMovimiento = r.IDMovimiento
      LEFT JOIN Recepcion rc ON m.IDMovimiento = rc.IDMovimiento
      WHERE m.IDSolicitud = ?
      ORDER BY m.IDMovimiento ASC
    `, [id]);

    res.json({
      success: true,
      data: {
        ...solicitud,
        movimientos
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/solicitudes - Crear solicitud y opcionalmente programar recolección
router.post('/', (req, res) => {
  try {
    const {
      IDUsuario = 1,
      IDCentro,
      Estado = 'Pendiente',
      CrearRecoleccion = false,
      FechaProgramada,
      DireccionRecoleccion,
      NombreTransportista,
      Observaciones
    } = req.body;

    if (!IDCentro) {
      return res.status(400).json({ success: false, message: 'Debe especificar el Centro que atenderá la solicitud' });
    }

    const solStmt = db.getRawDb().prepare(`
      INSERT INTO Solicitud (IDUsuario, IDCentro, Estado)
      VALUES (?, ?, ?)
    `);

    const result = solStmt.run(Number(IDUsuario), Number(IDCentro), Estado);
    const newSolicitudId = Number(result.lastInsertRowid);

    // Si se solicitó programar recolección inmediata
    if (CrearRecoleccion && DireccionRecoleccion && NombreTransportista) {
      const movStmt = db.getRawDb().prepare(`
        INSERT INTO Movimiento (IDSolicitud, Tipo) VALUES (?, 'Recolección')
      `);
      const movResult = movStmt.run(newSolicitudId);
      const newMovId = Number(movResult.lastInsertRowid);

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

      // Actualizar estado de solicitud a 'En Recolección'
      db.run("UPDATE Solicitud SET Estado = 'En Recolección' WHERE IDSolicitud = ?", [newSolicitudId]);
    }

    db.logAudit(IDUsuario, 'Solicitud', 'INSERT', `Nueva solicitud de recolección #${newSolicitudId}`);

    const created = db.get('SELECT * FROM Solicitud WHERE IDSolicitud = ?', [newSolicitudId]);
    res.status(201).json({ success: true, message: 'Solicitud creada con éxito', data: created });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/solicitudes/:id - Actualizar estado
router.put('/:id', (req, res) => {
  try {
    const id = req.params.id;
    const { Estado, IDCentro } = req.body;

    const current = db.get('SELECT * FROM Solicitud WHERE IDSolicitud = ?', [id]);
    if (!current) {
      return res.status(404).json({ success: false, message: 'Solicitud no encontrada' });
    }

    db.run(`
      UPDATE Solicitud SET
        Estado = COALESCE(?, Estado),
        IDCentro = COALESCE(?, IDCentro)
      WHERE IDSolicitud = ?
    `, [Estado || null, IDCentro ? Number(IDCentro) : null, id]);

    db.logAudit(1, 'Solicitud', 'UPDATE', `Actualización de Solicitud #${id}: Estado -> ${Estado}`);

    const updated = db.get('SELECT * FROM Solicitud WHERE IDSolicitud = ?', [id]);
    res.json({ success: true, message: 'Solicitud actualizada', data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/solicitudes/:id
router.delete('/:id', (req, res) => {
  try {
    const id = req.params.id;
    const existing = db.get('SELECT IDSolicitud FROM Solicitud WHERE IDSolicitud = ?', [id]);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Solicitud no encontrada' });
    }

    db.run('DELETE FROM Solicitud WHERE IDSolicitud = ?', [id]);
    db.logAudit(1, 'Solicitud', 'DELETE', `Eliminada Solicitud #${id}`);

    res.json({ success: true, message: 'Solicitud eliminada' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

