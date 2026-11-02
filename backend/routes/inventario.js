const express = require('express');
const router = express.Router();
const db = require('../db/database');

// GET /api/inventario - Listado de posiciones de inventario
router.get('/', (req, res) => {
  try {
    const items = db.all(`
      SELECT 
        i.IDInventario,
        i.Estante_Pasillo,
        i.FechaIngreso,
        i.IDCentro,
        c.Nombre as NombreCentro,
        i.IDDispositivo,
        d.NumeroSerie,
        d.Clasificacion,
        cat.NombreCategoria,
        m.NombreMarca,
        cd.NombreCondicion,
        (SELECT COUNT(*) FROM Alerta a WHERE a.IDInventario = i.IDInventario AND a.Activa = 1) as AlertasActivas
      FROM Inventario i
      JOIN Centro c ON i.IDCentro = c.IDCentro
      LEFT JOIN Dispositivo d ON i.IDDispositivo = d.IDDispositivo
      LEFT JOIN Categoria cat ON d.IDCategoria = cat.IDCategoria
      LEFT JOIN Marca m ON d.IDMarca = m.IDMarca
      LEFT JOIN Condicion cd ON d.IDCondicion = cd.IDCondicion
      ORDER BY i.IDInventario DESC
    `);

    res.json({ success: true, count: items.length, data: items });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/inventario - Asignar ubicación en estantería
router.post('/', (req, res) => {
  try {
    const { IDCentro, IDDispositivo, Estante_Pasillo } = req.body;

    if (!IDCentro || !Estante_Pasillo) {
      return res.status(400).json({ success: false, message: 'IDCentro y Estante_Pasillo son obligatorios' });
    }

    const stmt = db.getRawDb().prepare(`
      INSERT INTO Inventario (IDCentro, IDDispositivo, Estante_Pasillo)
      VALUES (?, ?, ?)
    `);

    const result = stmt.run(
      Number(IDCentro),
      IDDispositivo ? Number(IDDispositivo) : null,
      Estante_Pasillo.trim()
    );

    const newId = Number(result.lastInsertRowid);
    db.logAudit(1, 'Inventario', 'INSERT', `Asignación de posición #${newId} (${Estante_Pasillo})`);

    const created = db.get('SELECT * FROM Inventario WHERE IDInventario = ?', [newId]);
    res.status(201).json({ success: true, message: 'Ubicación en inventario asignada', data: created });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/inventario/:id
router.delete('/:id', (req, res) => {
  try {
    const id = req.params.id;
    db.run('DELETE FROM Inventario WHERE IDInventario = ?', [id]);
    db.logAudit(1, 'Inventario', 'DELETE', `Liberada posición de inventario #${id}`);
    res.json({ success: true, message: 'Posición de inventario liberada' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/inventario/alertas - Listado de alertas
router.get('/alertas', (req, res) => {
  try {
    const alertas = db.all(`
      SELECT 
        a.IDAlerta,
        a.Nombre,
        a.Tipo,
        a.FechaCreacion,
        a.Activa,
        i.Estante_Pasillo,
        c.Nombre as CentroNombre
      FROM Alerta a
      LEFT JOIN Inventario i ON a.IDInventario = i.IDInventario
      LEFT JOIN Centro c ON i.IDCentro = c.IDCentro
      ORDER BY a.Activa DESC, a.IDAlerta DESC
    `);
    res.json({ success: true, count: alertas.length, data: alertas });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/inventario/alertas - Crear alerta
router.post('/alertas', (req, res) => {
  try {
    const { IDInventario, Nombre, Tipo } = req.body;
    if (!Nombre || !Tipo) {
      return res.status(400).json({ success: false, message: 'Nombre y Tipo de alerta son obligatorios' });
    }

    const stmt = db.getRawDb().prepare(`
      INSERT INTO Alerta (IDInventario, Nombre, Tipo, Activa)
      VALUES (?, ?, ?, 1)
    `);
    const result = stmt.run(IDInventario ? Number(IDInventario) : null, Nombre.trim(), Tipo.trim());
    const newId = Number(result.lastInsertRowid);

    db.logAudit(1, 'Alerta', 'INSERT', `Alerta generada: ${Nombre} (${Tipo})`);
    res.status(201).json({ success: true, message: 'Alerta registrada', IDAlerta: newId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/inventario/alertas/:id/toggle - Resolver o reactivar alerta
router.put('/alertas/:id/toggle', (req, res) => {
  try {
    const id = req.params.id;
    const current = db.get('SELECT Activa FROM Alerta WHERE IDAlerta = ?', [id]);
    if (!current) {
      return res.status(404).json({ success: false, message: 'Alerta no encontrada' });
    }

    const nuevoEstado = current.Activa ? 0 : 1;
    db.run('UPDATE Alerta SET Activa = ? WHERE IDAlerta = ?', [nuevoEstado, id]);
    res.json({ success: true, message: `Alerta ${nuevoEstado ? 'reactivada' : 'resuelta'}` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/inventario/indicadores
router.get('/indicadores', (req, res) => {
  try {
    const indicadores = db.all(`
      SELECT ind.IDIndicador, ind.Nombre, ind.Tipo, ind.Valor, i.Estante_Pasillo, c.Nombre as CentroNombre
      FROM Indicador ind
      LEFT JOIN Inventario i ON ind.IDInventario = i.IDInventario
      LEFT JOIN Centro c ON i.IDCentro = c.IDCentro
      ORDER BY ind.IDIndicador ASC
    `);
    res.json({ success: true, count: indicadores.length, data: indicadores });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/inventario/indicadores
router.post('/indicadores', (req, res) => {
  try {
    const { IDInventario, Nombre, Tipo, Valor = 0.0 } = req.body;
    if (!Nombre || !Tipo) {
      return res.status(400).json({ success: false, message: 'Nombre y Tipo de indicador requeridos' });
    }
    const stmt = db.getRawDb().prepare('INSERT INTO Indicador (IDInventario, Nombre, Tipo, Valor) VALUES (?, ?, ?, ?)');
    stmt.run(IDInventario ? Number(IDInventario) : null, Nombre.trim(), Tipo.trim(), parseFloat(Valor) || 0.0);
    res.status(201).json({ success: true, message: 'Indicador registrado con éxito' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

