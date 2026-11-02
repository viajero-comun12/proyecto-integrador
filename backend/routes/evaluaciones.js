const express = require('express');
const router = express.Router();
const db = require('../db/database');

// GET /api/evaluaciones - Listado con detalles de dispositivo y evidencias asociadas
router.get('/', (req, res) => {
  try {
    const evaluaciones = db.all(`
      SELECT 
        e.IDEvaluacion,
        e.Fecha,
        e.Diagnostico,
        e.CostoEstimado,
        e.IDUsuario,
        u.Nombre as NombreEvaluador,
        e.IDDispositivo,
        d.NumeroSerie,
        d.Clasificacion,
        c.NombreCategoria,
        m.NombreMarca
      FROM EvaluacionTecnica e
      JOIN Usuario u ON e.IDUsuario = u.IDUsuario
      LEFT JOIN Dispositivo d ON e.IDDispositivo = d.IDDispositivo
      LEFT JOIN Categoria c ON d.IDCategoria = c.IDCategoria
      LEFT JOIN Marca m ON d.IDMarca = m.IDMarca
      ORDER BY e.IDEvaluacion DESC
    `);

    // Adjuntar evidencias a cada evaluación
    const evIds = evaluaciones.map(e => e.IDEvaluacion);
    let evidencias = [];
    if (evIds.length > 0) {
      evidencias = db.all(`
        SELECT IDEvidencia, IDEvaluacion, RutaURL_S3, Tipo
        FROM Evidencia
        WHERE IDEvaluacion IN (${evIds.join(',')})
      `);
    }

    const data = evaluaciones.map(e => ({
      ...e,
      evidencias: evidencias.filter(ev => ev.IDEvaluacion === e.IDEvaluacion)
    }));

    res.json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/evaluaciones/:id
router.get('/:id', (req, res) => {
  try {
    const id = req.params.id;
    const evaluacion = db.get(`
      SELECT 
        e.*,
        u.Nombre as NombreEvaluador,
        d.NumeroSerie,
        d.Clasificacion,
        c.NombreCategoria,
        m.NombreMarca
      FROM EvaluacionTecnica e
      JOIN Usuario u ON e.IDUsuario = u.IDUsuario
      LEFT JOIN Dispositivo d ON e.IDDispositivo = d.IDDispositivo
      LEFT JOIN Categoria c ON d.IDCategoria = c.IDCategoria
      LEFT JOIN Marca m ON d.IDMarca = m.IDMarca
      WHERE e.IDEvaluacion = ?
    `, [id]);

    if (!evaluacion) {
      return res.status(404).json({ success: false, message: 'Evaluación técnica no encontrada' });
    }

    const evidencias = db.all('SELECT * FROM Evidencia WHERE IDEvaluacion = ?', [id]);
    res.json({ success: true, data: { ...evaluacion, evidencias } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/evaluaciones - Crear evaluación técnica con evidencias
router.post('/', (req, res) => {
  try {
    const {
      IDUsuario = 3, // Técnico Evaluador por defecto
      IDDispositivo,
      Fecha = new Date().toISOString().split('T')[0],
      Diagnostico,
      CostoEstimado = 0.0,
      Evidencias = []
    } = req.body;

    if (!Diagnostico) {
      return res.status(400).json({ success: false, message: 'El diagnóstico técnico es obligatorio' });
    }

    const evalStmt = db.getRawDb().prepare(`
      INSERT INTO EvaluacionTecnica (IDUsuario, IDDispositivo, Fecha, Diagnostico, CostoEstimado)
      VALUES (?, ?, ?, ?, ?)
    `);

    const result = evalStmt.run(
      Number(IDUsuario),
      IDDispositivo ? Number(IDDispositivo) : null,
      Fecha,
      Diagnostico.trim(),
      parseFloat(CostoEstimado) || 0.0
    );

    const newEvalId = Number(result.lastInsertRowid);

    // Insertar evidencias asociadas (URLs de S3 para arquitectura Cloud Parte I/II)
    if (Array.isArray(Evidencias) && Evidencias.length > 0) {
      const eviStmt = db.getRawDb().prepare(`
        INSERT INTO Evidencia (IDEvaluacion, RutaURL_S3, Tipo)
        VALUES (?, ?, ?)
      `);
      for (const ev of Evidencias) {
        if (ev.RutaURL_S3) {
          eviStmt.run(newEvalId, ev.RutaURL_S3.trim(), ev.Tipo || 'Fotografía de Diagnóstico');
        }
      }
    }

    // Si hay un dispositivo, registrar estado 'En Diagnóstico' en el historial
    if (IDDispositivo) {
      db.run("INSERT INTO Estado (IDDispositivo, Estado) VALUES (?, 'Evaluación Técnica Realizada')", [Number(IDDispositivo)]);
    }

    db.logAudit(IDUsuario, 'EvaluacionTecnica', 'INSERT', `Diagnóstico para RAEE ID ${IDDispositivo || 'N/A'} (Eval #${newEvalId})`);

    const created = db.get('SELECT * FROM EvaluacionTecnica WHERE IDEvaluacion = ?', [newEvalId]);
    const evidenciasGuardadas = db.all('SELECT * FROM Evidencia WHERE IDEvaluacion = ?', [newEvalId]);

    res.status(201).json({
      success: true,
      message: 'Evaluación técnica registrada exitosamente',
      data: { ...created, evidencias: evidenciasGuardadas }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/evaluaciones/:id
router.put('/:id', (req, res) => {
  try {
    const id = req.params.id;
    const { Diagnostico, CostoEstimado, Fecha, IDDispositivo } = req.body;

    const current = db.get('SELECT * FROM EvaluacionTecnica WHERE IDEvaluacion = ?', [id]);
    if (!current) {
      return res.status(404).json({ success: false, message: 'Evaluación técnica no encontrada' });
    }

    db.run(`
      UPDATE EvaluacionTecnica SET
        Diagnostico = COALESCE(?, Diagnostico),
        CostoEstimado = COALESCE(?, CostoEstimado),
        Fecha = COALESCE(?, Fecha),
        IDDispositivo = COALESCE(?, IDDispositivo)
      WHERE IDEvaluacion = ?
    `, [
      Diagnostico || null,
      CostoEstimado !== undefined ? parseFloat(CostoEstimado) : null,
      Fecha || null,
      IDDispositivo ? Number(IDDispositivo) : null,
      id
    ]);

    db.logAudit(1, 'EvaluacionTecnica', 'UPDATE', `Actualización de Evaluación #${id}`);
    const updated = db.get('SELECT * FROM EvaluacionTecnica WHERE IDEvaluacion = ?', [id]);
    res.json({ success: true, message: 'Evaluación actualizada', data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/evaluaciones/:id
router.delete('/:id', (req, res) => {
  try {
    const id = req.params.id;
    const existing = db.get('SELECT IDEvaluacion FROM EvaluacionTecnica WHERE IDEvaluacion = ?', [id]);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Evaluación técnica no encontrada' });
    }

    db.run('DELETE FROM EvaluacionTecnica WHERE IDEvaluacion = ?', [id]);
    db.logAudit(1, 'EvaluacionTecnica', 'DELETE', `Eliminación de Evaluación #${id}`);
    res.json({ success: true, message: 'Evaluación técnica eliminada' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

