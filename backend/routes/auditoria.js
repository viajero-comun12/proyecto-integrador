const express = require('express');
const router = express.Router();
const db = require('../db/database');

// GET /api/auditoria - Listado de eventos de auditoría del sistema
router.get('/', (req, res) => {
  try {
    const { tabla, accion, limit = 50 } = req.query;
    let sql = `
      SELECT 
        a.IDAuditoria,
        a.TablaAfectada,
        a.AccionRealizada,
        a.FechaHora,
        a.Detalle,
        u.IDUsuario,
        u.Nombre as NombreUsuario,
        u.Correo as CorreoUsuario,
        r.NombreRol
      FROM Auditoria a
      LEFT JOIN Usuario u ON a.IDUsuario = u.IDUsuario
      LEFT JOIN Rol r ON u.IDRol = r.IDRol
      WHERE 1=1
    `;
    const params = [];

    if (tabla) {
      sql += ' AND a.TablaAfectada = ?';
      params.push(tabla);
    }
    if (accion) {
      sql += ' AND a.AccionRealizada = ?';
      params.push(accion);
    }

    sql += ' ORDER BY a.IDAuditoria DESC LIMIT ?';
    params.push(Number(limit));

    const logs = db.all(sql, params);
    res.json({ success: true, count: logs.length, data: logs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

