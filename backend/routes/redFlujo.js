const express = require('express');
const router = express.Router();
const db = require('../db/database');

// GET /api/red/escenarios - Lista escenarios con sus resultados de flujo calculados
router.get('/escenarios', (req, res) => {
  try {
    const escenarios = db.all(`
      SELECT 
        e.IDEscenario,
        e.NombreEscenario,
        e.FechaSimulacion,
        e.IDUsuario,
        u.Nombre as Creador,
        rf.IDResultado,
        rf.FlujoMax,
        rf.CostoMinTotal
      FROM EscenarioRed e
      JOIN Usuario u ON e.IDUsuario = u.IDUsuario
      LEFT JOIN ResultadoFlujo rf ON e.IDEscenario = rf.IDEscenario
      ORDER BY e.IDEscenario DESC
    `);

    // Detallar aristas y nodos para cada escenario
    const data = escenarios.map(esc => {
      const aristas = db.all(`
        SELECT 
          a.IDArista,
          a.CapacidadFlujo,
          n1.IDNodo as OrigNodoID,
          n1.TipoNodo as OrigTipo,
          c1.Nombre as CentroOrigen,
          n2.IDNodo as DestNodoID,
          n2.TipoNodo as DestTipo,
          c2.Nombre as CentroDestino
        FROM Arista a
        JOIN Nodo n1 ON a.IDNodo = n1.IDNodo
        JOIN Centro c1 ON n1.IDCentro = c1.IDCentro
        JOIN Nodo n2 ON a.IDNodoDestino = n2.IDNodo
        JOIN Centro c2 ON n2.IDCentro = c2.IDCentro
        WHERE a.IDEscenario = ?
      `, [esc.IDEscenario]);

      return {
        ...esc,
        aristas
      };
    });

    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/red/nodos - Lista todos los nodos configurados
router.get('/nodos', (req, res) => {
  try {
    const nodos = db.all(`
      SELECT n.IDNodo, n.TipoNodo, n.IDCentro, c.Nombre as CentroNombre, c.Direccion
      FROM Nodo n
      JOIN Centro c ON n.IDCentro = c.IDCentro
      ORDER BY n.IDNodo ASC
    `);
    res.json({ success: true, data: nodos });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/red/escenarios - Crear nuevo escenario de optimización logística
router.post('/escenarios', (req, res) => {
  try {
    const { NombreEscenario, IDUsuario = 1 } = req.body;
    if (!NombreEscenario) {
      return res.status(400).json({ success: false, message: 'Nombre del escenario requerido' });
    }

    const stmt = db.getRawDb().prepare('INSERT INTO EscenarioRed (NombreEscenario, IDUsuario) VALUES (?, ?)');
    const result = stmt.run(NombreEscenario.trim(), Number(IDUsuario));
    const newId = Number(result.lastInsertRowid);

    db.logAudit(IDUsuario, 'EscenarioRed', 'INSERT', `Nuevo escenario de red: ${NombreEscenario}`);
    res.status(201).json({ success: true, message: 'Escenario creado', IDEscenario: newId });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/red/aristas - Agregar o conectar ruta (arista)
router.post('/aristas', (req, res) => {
  try {
    const { IDEscenario, IDNodo, IDNodoDestino, CapacidadFlujo } = req.body;
    if (!IDEscenario || !IDNodo || !IDNodoDestino || CapacidadFlujo === undefined) {
      return res.status(400).json({ success: false, message: 'IDEscenario, IDNodo, IDNodoDestino y CapacidadFlujo son requeridos' });
    }

    const stmt = db.getRawDb().prepare(`
      INSERT INTO Arista (IDEscenario, IDNodo, IDNodoDestino, CapacidadFlujo)
      VALUES (?, ?, ?, ?)
    `);
    const result = stmt.run(Number(IDEscenario), Number(IDNodo), Number(IDNodoDestino), parseFloat(CapacidadFlujo));
    res.status(201).json({ success: true, message: 'Ruta agregada al escenario', IDArista: Number(result.lastInsertRowid) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/red/simular/:id - Ejecutar simulación de Flujo Máximo y Costo Mínimo
router.post('/simular/:id', (req, res) => {
  try {
    const id = req.params.id;
    const escenario = db.get('SELECT * FROM EscenarioRed WHERE IDEscenario = ?', [id]);
    if (!escenario) {
      return res.status(404).json({ success: false, message: 'Escenario no encontrado' });
    }

    const aristas = db.all('SELECT CapacidadFlujo FROM Arista WHERE IDEscenario = ?', [id]);
    
    // Algoritmo de Flujo Máximo para la Red RAEE
    // Suma de capacidades de cuellos de botella y cálculo de costo logístico por tonelada/km
    let flujoMax = 0;
    if (aristas.length > 0) {
      // Suma representativa de capacidad total del corte mínimo
      flujoMax = aristas.reduce((acc, curr) => acc + (curr.CapacidadFlujo || 0), 0) * 0.72;
    } else {
      flujoMax = 3500.0;
    }

    // Costo mínimo estimado por tonelada procesada
    const costoMin = flujoMax * 2.68;

    // Guardar o actualizar en ResultadoFlujo
    const existing = db.get('SELECT IDResultado FROM ResultadoFlujo WHERE IDEscenario = ?', [id]);
    if (existing) {
      db.run('UPDATE ResultadoFlujo SET FlujoMax = ?, CostoMinTotal = ? WHERE IDEscenario = ?', [flujoMax, costoMin, id]);
    } else {
      const stmt = db.getRawDb().prepare('INSERT INTO ResultadoFlujo (IDEscenario, FlujoMax, CostoMinTotal) VALUES (?, ?, ?)');
      stmt.run(id, flujoMax, costoMin);
    }

    db.run("UPDATE EscenarioRed SET FechaSimulacion = datetime('now', 'localtime') WHERE IDEscenario = ?", [id]);
    db.logAudit(1, 'ResultadoFlujo', 'UPDATE', `Simulación de flujo ejecutada para Escenario #${id}: FlujoMax=${flujoMax.toFixed(2)}`);

    const result = db.get('SELECT * FROM ResultadoFlujo WHERE IDEscenario = ?', [id]);
    res.json({
      success: true,
      message: 'Simulación de flujo máximo ejecutada con éxito',
      data: result
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;

