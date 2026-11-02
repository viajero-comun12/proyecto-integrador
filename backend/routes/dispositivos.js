const express = require('express');
const router = express.Router();
const db = require('../db/database');

// GET /api/dispositivos - Listado con filtros y búsqueda
router.get('/', (req, res) => {
  try {
    const { search, categoria, condicion, centro, lote } = req.query;
    let sql = `
      SELECT 
        d.IDDispositivo,
        d.NumeroSerie,
        d.Clasificacion,
        d.IDCategoria,
        c.NombreCategoria,
        d.IDMarca,
        m.NombreMarca,
        d.IDCondicion,
        cd.NombreCondicion,
        d.IDLote,
        l.CodigoLote,
        d.IDCentro,
        ct.Nombre as NombreCentro,
        d.IDUsuario,
        u.Nombre as NombreUsuario,
        d.IDTratamiento,
        t.NombreTratamiento,
        d.FechaRegistro,
        (
          SELECT e.Estado 
          FROM Estado e 
          WHERE e.IDDispositivo = d.IDDispositivo 
          ORDER BY e.IDHistorial DESC 
          LIMIT 1
        ) as UltimoEstado
      FROM Dispositivo d
      JOIN Categoria c ON d.IDCategoria = c.IDCategoria
      JOIN Marca m ON d.IDMarca = m.IDMarca
      JOIN Condicion cd ON d.IDCondicion = cd.IDCondicion
      JOIN Lote l ON d.IDLote = l.IDLote
      JOIN Centro ct ON d.IDCentro = ct.IDCentro
      JOIN Usuario u ON d.IDUsuario = u.IDUsuario
      LEFT JOIN Tratamiento t ON d.IDTratamiento = t.IDTratamiento
      WHERE 1=1
    `;

    const params = [];

    if (search) {
      sql += ` AND (d.NumeroSerie LIKE ? OR d.Clasificacion LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
    }
    if (categoria) {
      sql += ` AND d.IDCategoria = ?`;
      params.push(Number(categoria));
    }
    if (condicion) {
      sql += ` AND d.IDCondicion = ?`;
      params.push(Number(condicion));
    }
    if (centro) {
      sql += ` AND d.IDCentro = ?`;
      params.push(Number(centro));
    }
    if (lote) {
      sql += ` AND d.IDLote = ?`;
      params.push(Number(lote));
    }

    sql += ` ORDER BY d.IDDispositivo DESC`;

    const dispositivos = db.all(sql, params);
    res.json({ success: true, count: dispositivos.length, data: dispositivos });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/dispositivos/:id - Detalle completo con historial de estados y evaluaciones
router.get('/:id', (req, res) => {
  try {
    const id = req.params.id;
    const dispositivo = db.get(`
      SELECT 
        d.*,
        c.NombreCategoria,
        m.NombreMarca,
        cd.NombreCondicion,
        l.CodigoLote,
        ct.Nombre as NombreCentro,
        u.Nombre as NombreUsuario,
        t.NombreTratamiento
      FROM Dispositivo d
      JOIN Categoria c ON d.IDCategoria = c.IDCategoria
      JOIN Marca m ON d.IDMarca = m.IDMarca
      JOIN Condicion cd ON d.IDCondicion = cd.IDCondicion
      JOIN Lote l ON d.IDLote = l.IDLote
      JOIN Centro ct ON d.IDCentro = ct.IDCentro
      JOIN Usuario u ON d.IDUsuario = u.IDUsuario
      LEFT JOIN Tratamiento t ON d.IDTratamiento = t.IDTratamiento
      WHERE d.IDDispositivo = ?
    `, [id]);

    if (!dispositivo) {
      return res.status(404).json({ success: false, message: 'Dispositivo no encontrado' });
    }

    // Historial de trazabilidad (estados)
    const historial = db.all(`
      SELECT IDHistorial, FechaCreacion, Estado
      FROM Estado
      WHERE IDDispositivo = ?
      ORDER BY IDHistorial ASC
    `, [id]);

    // Evaluaciones asociadas
    const evaluaciones = db.all(`
      SELECT e.IDEvaluacion, e.Fecha, e.Diagnostico, e.CostoEstimado, u.Nombre as Evaluador
      FROM EvaluacionTecnica e
      JOIN Usuario u ON e.IDUsuario = u.IDUsuario
      WHERE e.IDDispositivo = ?
    `, [id]);

    // Inventario actual
    const inventario = db.get(`
      SELECT i.IDInventario, i.Estante_Pasillo, i.FechaIngreso, c.Nombre as Centro
      FROM Inventario i
      JOIN Centro c ON i.IDCentro = c.IDCentro
      WHERE i.IDDispositivo = ?
    `, [id]);

    res.json({
      success: true,
      data: {
        ...dispositivo,
        historial,
        evaluaciones,
        inventario
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/dispositivos - Crear nuevo dispositivo RAEE
router.post('/', (req, res) => {
  try {
    const {
      NumeroSerie,
      Clasificacion,
      IDCategoria,
      IDMarca,
      IDCondicion,
      IDLote,
      IDCentro,
      IDUsuario = 1,
      IDTratamiento = null,
      IDResultado = null,
      EstadoInicial = 'Registrado'
    } = req.body;

    // Validaciones
    if (!NumeroSerie || !Clasificacion || !IDCategoria || !IDMarca || !IDCondicion || !IDLote || !IDCentro) {
      return res.status(400).json({
        success: false,
        message: 'Todos los campos obligatorios deben estar presentes (Número de serie, Clasificación, Categoría, Marca, Condición, Lote, Centro).'
      });
    }

    // Verificar unicidad de número de serie
    const existing = db.get('SELECT IDDispositivo FROM Dispositivo WHERE NumeroSerie = ?', [NumeroSerie.trim()]);
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `El número de serie '${NumeroSerie}' ya está registrado en el sistema.`
      });
    }

    const insertStmt = db.getRawDb().prepare(`
      INSERT INTO Dispositivo (
        NumeroSerie, Clasificacion, IDCategoria, IDMarca, IDCondicion, 
        IDLote, IDCentro, IDUsuario, IDTratamiento, IDResultado
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = insertStmt.run(
      NumeroSerie.trim(),
      Clasificacion.trim(),
      Number(IDCategoria),
      Number(IDMarca),
      Number(IDCondicion),
      Number(IDLote),
      Number(IDCentro),
      Number(IDUsuario),
      IDTratamiento ? Number(IDTratamiento) : null,
      IDResultado ? Number(IDResultado) : null
    );

    const newId = Number(result.lastInsertRowid);

    // Insertar estado inicial en el historial
    const estadoStmt = db.getRawDb().prepare(`
      INSERT INTO Estado (IDDispositivo, Estado) VALUES (?, ?)
    `);
    estadoStmt.run(newId, EstadoInicial || 'Registrado');

    // Registrar en auditoría
    db.logAudit(IDUsuario, 'Dispositivo', 'INSERT', `Registro de RAEE serie ${NumeroSerie} (ID: ${newId})`);

    const created = db.get('SELECT * FROM Dispositivo WHERE IDDispositivo = ?', [newId]);

    res.status(201).json({
      success: true,
      message: 'Dispositivo RAEE registrado exitosamente',
      data: created
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/dispositivos/:id - Actualizar datos del dispositivo
router.put('/:id', (req, res) => {
  try {
    const id = req.params.id;
    const {
      NumeroSerie,
      Clasificacion,
      IDCategoria,
      IDMarca,
      IDCondicion,
      IDLote,
      IDCentro,
      IDTratamiento,
      NuevoEstado,
      IDUsuario = 1
    } = req.body;

    const current = db.get('SELECT * FROM Dispositivo WHERE IDDispositivo = ?', [id]);
    if (!current) {
      return res.status(404).json({ success: false, message: 'Dispositivo no encontrado' });
    }

    // Si cambia número de serie, verificar que no colisione
    if (NumeroSerie && NumeroSerie.trim() !== current.NumeroSerie) {
      const clash = db.get('SELECT IDDispositivo FROM Dispositivo WHERE NumeroSerie = ? AND IDDispositivo != ?', [NumeroSerie.trim(), id]);
      if (clash) {
        return res.status(409).json({ success: false, message: `El número de serie '${NumeroSerie}' ya pertenece a otro equipo.` });
      }
    }

    const updateStmt = db.getRawDb().prepare(`
      UPDATE Dispositivo SET
        NumeroSerie = COALESCE(?, NumeroSerie),
        Clasificacion = COALESCE(?, Clasificacion),
        IDCategoria = COALESCE(?, IDCategoria),
        IDMarca = COALESCE(?, IDMarca),
        IDCondicion = COALESCE(?, IDCondicion),
        IDLote = COALESCE(?, IDLote),
        IDCentro = COALESCE(?, IDCentro),
        IDTratamiento = ?
      WHERE IDDispositivo = ?
    `);

    updateStmt.run(
      NumeroSerie ? NumeroSerie.trim() : null,
      Clasificacion ? Clasificacion.trim() : null,
      IDCategoria ? Number(IDCategoria) : null,
      IDMarca ? Number(IDMarca) : null,
      IDCondicion ? Number(IDCondicion) : null,
      IDLote ? Number(IDLote) : null,
      IDCentro ? Number(IDCentro) : null,
      IDTratamiento !== undefined ? (IDTratamiento ? Number(IDTratamiento) : null) : current.IDTratamiento,
      id
    );

    // Si se envió un nuevo estado de trazabilidad, agregarlo al historial
    if (NuevoEstado && NuevoEstado.trim()) {
      const estadoStmt = db.getRawDb().prepare('INSERT INTO Estado (IDDispositivo, Estado) VALUES (?, ?)');
      estadoStmt.run(id, NuevoEstado.trim());
    }

    db.logAudit(IDUsuario, 'Dispositivo', 'UPDATE', `Actualización de datos para RAEE ID ${id}${NuevoEstado ? ` - Nuevo estado: ${NuevoEstado}` : ''}`);

    const updated = db.get('SELECT * FROM Dispositivo WHERE IDDispositivo = ?', [id]);
    res.json({ success: true, message: 'Dispositivo actualizado exitosamente', data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/dispositivos/:id - Eliminar dispositivo
router.delete('/:id', (req, res) => {
  try {
    const id = req.params.id;
    const existing = db.get('SELECT NumeroSerie FROM Dispositivo WHERE IDDispositivo = ?', [id]);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Dispositivo no encontrado' });
    }

    db.run('DELETE FROM Dispositivo WHERE IDDispositivo = ?', [id]);
    db.logAudit(1, 'Dispositivo', 'DELETE', `Eliminación de RAEE ${existing.NumeroSerie} (ID ${id})`);

    res.json({ success: true, message: `Dispositivo ${existing.NumeroSerie} eliminado correctamente` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/dispositivos/:id/estados - Agregar avance de estado en la trazabilidad
router.post('/:id/estados', (req, res) => {
  try {
    const id = req.params.id;
    const { estado } = req.body;
    if (!estado) {
      return res.status(400).json({ success: false, message: 'El nombre del estado es obligatorio' });
    }

    const device = db.get('SELECT IDDispositivo, NumeroSerie FROM Dispositivo WHERE IDDispositivo = ?', [id]);
    if (!device) {
      return res.status(404).json({ success: false, message: 'Dispositivo no encontrado' });
    }

    const stmt = db.getRawDb().prepare('INSERT INTO Estado (IDDispositivo, Estado) VALUES (?, ?)');
    stmt.run(id, estado.trim());

    db.logAudit(1, 'Estado', 'INSERT', `Nuevo estado para ${device.NumeroSerie}: ${estado}`);

    const historial = db.all('SELECT * FROM Estado WHERE IDDispositivo = ? ORDER BY IDHistorial ASC', [id]);
    res.json({ success: true, message: 'Estado registrado en la trazabilidad', data: historial });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

