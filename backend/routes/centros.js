const express = require('express');
const router = express.Router();
const db = require('../db/database');

// GET /api/centros - Listado de centros con detalles
router.get('/', (req, res) => {
  try {
    const centros = db.all(`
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

    res.json({ success: true, count: centros.length, data: centros });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/centros - Crear nuevo centro
router.post('/', (req, res) => {
  try {
    const { Nombre, Direccion, IDTipoCentro, IDUbicacion, IDCapacidad, IDDestino } = req.body;

    if (!Nombre || !Direccion || !IDTipoCentro || !IDUbicacion || !IDCapacidad) {
      return res.status(400).json({
        success: false,
        message: 'Nombre, Dirección, Tipo de Centro, Ubicación y Capacidad son requeridos'
      });
    }

    const stmt = db.getRawDb().prepare(`
      INSERT INTO Centro (Nombre, Direccion, IDTipoCentro, IDUbicacion, IDCapacidad, IDDestino)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      Nombre.trim(),
      Direccion.trim(),
      Number(IDTipoCentro),
      Number(IDUbicacion),
      Number(IDCapacidad),
      IDDestino ? Number(IDDestino) : null
    );

    const newId = Number(result.lastInsertRowid);
    db.logAudit(1, 'Centro', 'INSERT', `Creación de Centro ${Nombre} (ID ${newId})`);

    const created = db.get('SELECT * FROM Centro WHERE IDCentro = ?', [newId]);
    res.status(201).json({ success: true, message: 'Centro creado exitosamente', data: created });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/centros/:id
router.put('/:id', (req, res) => {
  try {
    const id = req.params.id;
    const { Nombre, Direccion, IDTipoCentro, IDUbicacion, IDCapacidad, IDDestino } = req.body;

    const current = db.get('SELECT * FROM Centro WHERE IDCentro = ?', [id]);
    if (!current) {
      return res.status(404).json({ success: false, message: 'Centro no encontrado' });
    }

    db.run(`
      UPDATE Centro SET
        Nombre = COALESCE(?, Nombre),
        Direccion = COALESCE(?, Direccion),
        IDTipoCentro = COALESCE(?, IDTipoCentro),
        IDUbicacion = COALESCE(?, IDUbicacion),
        IDCapacidad = COALESCE(?, IDCapacidad),
        IDDestino = ?
      WHERE IDCentro = ?
    `, [
      Nombre ? Nombre.trim() : null,
      Direccion ? Direccion.trim() : null,
      IDTipoCentro ? Number(IDTipoCentro) : null,
      IDUbicacion ? Number(IDUbicacion) : null,
      IDCapacidad ? Number(IDCapacidad) : null,
      IDDestino ? Number(IDDestino) : null,
      id
    ]);

    db.logAudit(1, 'Centro', 'UPDATE', `Actualización de Centro #${id}`);
    const updated = db.get('SELECT * FROM Centro WHERE IDCentro = ?', [id]);
    res.json({ success: true, message: 'Centro actualizado', data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/centros/:id
router.delete('/:id', (req, res) => {
  try {
    const id = req.params.id;
    const count = db.get('SELECT COUNT(*) as c FROM Dispositivo WHERE IDCentro = ?', [id]).c;
    if (count > 0) {
      return res.status(400).json({
        success: false,
        message: `No se puede eliminar el centro porque tiene ${count} dispositivos RAEE asociados.`
      });
    }

    db.run('DELETE FROM Centro WHERE IDCentro = ?', [id]);
    db.logAudit(1, 'Centro', 'DELETE', `Eliminación de Centro #${id}`);
    res.json({ success: true, message: 'Centro eliminado' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

