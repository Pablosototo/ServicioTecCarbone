const express = require("express");
const router = express.Router();
const fs = require("fs");
const multer = require("multer");
const Papa = require("papaparse");
const { Pool } = require("pg");

const pool = new Pool({
  user: "postgres",
  host: "localhost",
  database: "servicio_tecnico_app",
  password: "JRpt0453*",
  port: 5432,
});

const upload = multer({ dest: "uploads/tmp/" });

/* ==============================
   CARGAR CSV INVENTARIO
============================== */

router.post("/upload-csv", upload.single("file"), async (req, res) => {
  try {
    const filePath = req.file.path;
    const csvFile = fs.readFileSync(filePath, "utf8");

    const parsed = Papa.parse(csvFile, {
      header: true,
      skipEmptyLines: true,
    });

    const rows = parsed.data;

    await pool.query("BEGIN");
    await pool.query("DELETE FROM repuestos_inventario");

    for (const r of rows) {
      const codigo = r.CODIGO?.trim();
      const descripcion = r.DESCRIPCION?.trim();
      const ubicacion = r.UBICACION?.trim();
      const cantidad = parseInt(r.cant || 0);

      if (!codigo) continue;

      const result = await pool.query(
        `
        INSERT INTO repuestos_inventario
        (codigo, descripcion, ubicacion, cantidad)
        VALUES ($1,$2,$3,$4)
        RETURNING id
        `,
        [codigo, descripcion, ubicacion, cantidad],
      );

      const repuestoId = result.rows[0].id;

      await pool.query(
        `
        INSERT INTO movimientos_repuestos
        (repuesto_id, cantidad, tipo_movimiento)
        VALUES ($1,$2,'ENTRADA_INVENTARIO')
        `,
        [repuestoId, cantidad],
      );
    }

    await pool.query("COMMIT");
    fs.unlinkSync(filePath);

    res.json({
      ok: true,
      registros: rows.length,
    });
  } catch (error) {
    await pool.query("ROLLBACK");
    console.error(error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

/* ==============================
   LISTAR INVENTARIO
============================== */

router.get("/", async (req, res) => {
  try {
    const { search } = req.query;

    let query = `
      SELECT *
      FROM repuestos_inventario
      ORDER BY descripcion
    `;
    let params = [];

    if (search) {
      query = `
        SELECT *
        FROM repuestos_inventario
        WHERE codigo ILIKE $1
           OR descripcion ILIKE $1
        ORDER BY descripcion
      `;
      params = [`%${search}%`];
    }

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

/* ==============================
   ENTRADA MANUAL DE REPUESTO
============================== */

router.post("/", async (req, res) => {
  try {
    const { codigo, descripcion, ubicacion, cantidad } = req.body;

    if (!codigo || !descripcion) {
      return res.status(400).json({
        ok: false,
        error: "Código y descripción son obligatorios",
      });
    }

    const existe = await pool.query(
      `
      SELECT id
      FROM repuestos_inventario
      WHERE codigo = $1
      `,
      [codigo.trim()],
    );

    if (existe.rows.length > 0) {
      return res.status(400).json({
        ok: false,
        error: "Ya existe un repuesto con ese código",
      });
    }

    const result = await pool.query(
      `
      INSERT INTO repuestos_inventario
      (codigo, descripcion, ubicacion, cantidad)
      VALUES ($1,$2,$3,$4)
      RETURNING *
      `,
      [
        codigo.trim(),
        descripcion.trim(),
        ubicacion?.trim() || "",
        Number(cantidad || 0),
      ],
    );

    const nuevo = result.rows[0];

    await pool.query(
      `
      INSERT INTO movimientos_repuestos
      (repuesto_id, cantidad, tipo_movimiento)
      VALUES ($1,$2,'ENTRADA_INVENTARIO')
      `,
      [nuevo.id, Number(cantidad || 0)],
    );

    res.json({
      ok: true,
      data: nuevo,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

/* ==============================
   AJUSTE MANUAL INVENTARIO
============================== */

router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { codigo, descripcion, ubicacion, cantidad } = req.body;

    const actual = await pool.query(
      `
      SELECT *
      FROM repuestos_inventario
      WHERE id = $1
      `,
      [id],
    );

    if (actual.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "Repuesto no encontrado",
      });
    }

    const repuestoActual = actual.rows[0];
    const cantidadNueva = Number(cantidad || 0);
    const cantidadAnterior = Number(repuestoActual.cantidad || 0);
    const diferencia = cantidadNueva - cantidadAnterior;

    if (codigo && codigo.trim() !== repuestoActual.codigo) {
      const existe = await pool.query(
        `
        SELECT id
        FROM repuestos_inventario
        WHERE codigo = $1 AND id <> $2
        `,
        [codigo.trim(), id],
      );

      if (existe.rows.length > 0) {
        return res.status(400).json({
          ok: false,
          error: "Ya existe otro repuesto con ese código",
        });
      }
    }

    const result = await pool.query(
      `
      UPDATE repuestos_inventario
      SET
        codigo = $1,
        descripcion = $2,
        ubicacion = $3,
        cantidad = $4,
        updated_at = NOW()
      WHERE id = $5
      RETURNING *
      `,
      [
        codigo?.trim() || repuestoActual.codigo,
        descripcion?.trim() || repuestoActual.descripcion,
        ubicacion?.trim() || "",
        cantidadNueva,
        id,
      ],
    );

    if (diferencia !== 0) {
      await pool.query(
        `
        INSERT INTO movimientos_repuestos
        (repuesto_id, cantidad, tipo_movimiento)
        VALUES ($1,$2,'AJUSTE_MANUAL')
        `,
        [id, diferencia],
      );
    }

    res.json({
      ok: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

/* ==============================
   USAR REPUESTO EN TICKET
============================== */

router.post("/usar", async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      ticket_id,
      repuesto_id,
      descripcion_manual,
      cantidad,
      origen,
      tecnico_id,
    } = req.body;

    await client.query("BEGIN");

    let codigo = null;
    let descripcion = null;

    if (repuesto_id) {
      const repuestoResult = await client.query(
        `
        SELECT id, codigo, descripcion
        FROM repuestos_inventario
        WHERE id = $1
        `,
        [repuesto_id],
      );

      if (repuestoResult.rows.length > 0) {
        codigo = repuestoResult.rows[0].codigo || null;
        descripcion = repuestoResult.rows[0].descripcion || null;
      }
    }

    await client.query(
      `
      INSERT INTO solicitudes_repuestos
      (
        ticket_id,
        repuesto_id,
        codigo,
        descripcion,
        descripcion_manual,
        cantidad,
        origen,
        tecnico_id,
        estado_preparacion
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'PENDIENTE')
      `,
      [
        ticket_id,
        repuesto_id || null,
        codigo,
        descripcion,
        descripcion_manual || null,
        Number(cantidad || 1),
        origen || null,
        tecnico_id || null,
      ],
    );

    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    res.status(500).json({ ok: false, error: error.message });
  } finally {
    client.release();
  }
});

/* ==============================
   SOLICITUDES DE REPUESTOS
============================== */

router.get("/solicitudes", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        sr.id,
        sr.ticket_id,
        sr.repuesto_id,
        sr.codigo,
        sr.descripcion,
        sr.descripcion_manual,
        sr.cantidad,
        sr.origen,
        sr.tecnico_id,
        sr.estado_preparacion,
        sr.created_at,
        sr.updated_at,
        rs.estado AS ticket_estado,
        ht.estado AS estado_actual,
        rs.cliente,
        rs.brand,
        rs.product_code,
        rs.producto_descripcion,
        ht.usuario_asignado,
        u.nombre_completo AS tecnico_nombre
      FROM solicitudes_repuestos sr
      LEFT JOIN registros_servicio rs
        ON rs.id = sr.ticket_id
      LEFT JOIN LATERAL (
        SELECT estado, usuario_asignado
        FROM historial_ticket
        WHERE ticket_id = sr.ticket_id
        ORDER BY fecha DESC, id DESC
        LIMIT 1
      ) ht ON true
      LEFT JOIN usuarios u
        ON u.id = sr.tecnico_id
      ORDER BY sr.created_at DESC, sr.id DESC
    `);

    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

router.patch("/solicitudes/:id/preparacion", async (req, res) => {
  const { id } = req.params;
  const { estado_preparacion, repuesto_id, codigo, descripcion } = req.body;

  if (
    !["PENDIENTE", "PREPARADO", "ENTREGADO", "EN_PROCURA"].includes(
      estado_preparacion,
    )
  ) {
    return res.status(400).json({
      ok: false,
      error: "estado_preparacion inválido",
    });
  }

  try {
    const result = await pool.query(
      `
      UPDATE solicitudes_repuestos
      SET
        estado_preparacion = $1,
        repuesto_id = COALESCE($2, repuesto_id),
        codigo = COALESCE($3, codigo),
        descripcion = COALESCE($4, descripcion),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $5
      RETURNING *
      `,
      [
        estado_preparacion,
        repuesto_id || null,
        codigo || null,
        descripcion || null,
        id,
      ],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "Solicitud no encontrada",
      });
    }

    res.json({ ok: true, solicitud: result.rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

router.patch("/solicitudes/:id/estado-final", async (req, res) => {
  const { id } = req.params;
  const { estado_preparacion } = req.body;

  if (
    !["USADO", "DEVOLUCION_PENDIENTE", "DEVUELTO"].includes(estado_preparacion)
  ) {
    return res.status(400).json({
      ok: false,
      error: "estado_preparacion final inválido",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const solicitudResult = await client.query(
      `
      SELECT *
      FROM solicitudes_repuestos
      WHERE id = $1
      FOR UPDATE
      `,
      [id],
    );

    if (solicitudResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        ok: false,
        error: "Solicitud no encontrada",
      });
    }

    const solicitud = solicitudResult.rows[0];
    const estadoAnterior = (solicitud.estado_preparacion || "")
      .trim()
      .toUpperCase();
    const estadoNuevo = (estado_preparacion || "").trim().toUpperCase();
    const cantidad = Number(solicitud.cantidad || 0);
    const repuestoId = solicitud.repuesto_id || null;
    const ticketId = solicitud.ticket_id || null;
    let mensajeManual = null;

    if (estadoAnterior === estadoNuevo) {
      await client.query("COMMIT");
      return res.json({ ok: true, solicitud });
    }

    if (estadoAnterior === "USADO" || estadoAnterior === "DEVUELTO") {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: `La solicitud ya fue cerrada en estado ${estadoAnterior}`,
      });
    }

    const transicionValida =
      (estadoAnterior === "ENTREGADO" &&
        (estadoNuevo === "USADO" || estadoNuevo === "DEVOLUCION_PENDIENTE")) ||
      (estadoAnterior === "DEVOLUCION_PENDIENTE" && estadoNuevo === "DEVUELTO");

    if (!transicionValida) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: `Transición inválida de ${estadoAnterior || "SIN_ESTADO"} a ${estadoNuevo}`,
      });
    }

    function normalizarManual(valor) {
      return String(valor || "")
        .trim()
        .toUpperCase()
        .replace(/\s+/g, " ");
    }

    function obtenerCodigoManual(solicitud) {
      const descripcionBase = normalizarManual(
        solicitud.descripcion_manual ||
          solicitud.descripcion ||
          "REPUESTO MANUAL",
      );

      return `MAV-${descripcionBase}`;
    }

    // 🔴 CONSUMO REAL
    if (estadoNuevo === "USADO") {
      if (repuestoId) {
        const inventarioResult = await client.query(
          `
      SELECT *
      FROM repuestos_inventario
      WHERE id = $1
      FOR UPDATE
      `,
          [repuestoId],
        );

        if (inventarioResult.rows.length === 0) {
          await client.query("ROLLBACK");
          return res.status(404).json({
            ok: false,
            error: "Repuesto no encontrado en inventario",
          });
        }

        const stockActual = Number(inventarioResult.rows[0].cantidad || 0);

        if (stockActual < cantidad) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            ok: false,
            error: "Stock insuficiente",
          });
        }

        await client.query(
          `
      UPDATE repuestos_inventario
      SET cantidad = cantidad - $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      `,
          [cantidad, repuestoId],
        );

        await client.query(
          `
      INSERT INTO movimientos_repuestos
      (repuesto_id, cantidad, tipo_movimiento, ticket_id)
      VALUES ($1, $2, 'SALIDA_TICKET', $3)
      `,
          [repuestoId, cantidad, ticketId],
        );
      } else {
        mensajeManual = `PENDIENTE DE AJUSTE MANUAL POR PARTE DEL ADMIN - ${obtenerCodigoManual(solicitud)}`;
      }
    }

    if (estadoNuevo === "DEVUELTO") {
      if (repuestoId) {
        const inventarioResult = await client.query(
          `
      SELECT *
      FROM repuestos_inventario
      WHERE id = $1
      FOR UPDATE
      `,
          [repuestoId],
        );

        if (inventarioResult.rows.length === 0) {
          await client.query("ROLLBACK");
          return res.status(404).json({
            ok: false,
            error: "Repuesto de inventario no encontrado",
          });
        }

        await client.query(
          `
      UPDATE repuestos_inventario
      SET cantidad = cantidad + $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      `,
          [cantidad, repuestoId],
        );

        await client.query(
          `
      INSERT INTO movimientos_repuestos
      (repuesto_id, cantidad, tipo_movimiento, ticket_id)
      VALUES ($1, $2, 'ENTRADA_INVENTARIO', $3)
      `,
          [repuestoId, cantidad, ticketId],
        );
      } else {
        mensajeManual = `PENDIENTE DE AJUSTE MANUAL POR PARTE DEL ADMIN - ${obtenerCodigoManual(solicitud)}`;
      }
    }
    const updateResult = await client.query(
      `
      UPDATE solicitudes_repuestos
      SET estado_preparacion = $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *
      `,
      [estadoNuevo, id],
    );

    await client.query("COMMIT");
    res.json({
      ok: true,
      solicitud: updateResult.rows[0],
      mensaje: mensajeManual,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    res.status(500).json({ ok: false, error: error.message });
  } finally {
    client.release();
  }
});

router.patch("/solicitudes/ticket/:ticket_id/entregar", async (req, res) => {
  const { ticket_id } = req.params;
  const { usuario } = req.body;

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const solicitudes = await client.query(
      `
      SELECT *
      FROM solicitudes_repuestos
      WHERE ticket_id = $1
      ORDER BY id ASC
      `,
      [ticket_id],
    );

    if (solicitudes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        ok: false,
        error: "No hay solicitudes para este ticket",
      });
    }

    const pendientesActuales = solicitudes.rows.filter(
      (r) => (r.estado_preparacion || "").trim().toUpperCase() !== "ENTREGADO",
    );

    if (pendientesActuales.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "No hay repuestos pendientes por entregar",
      });
    }

    const todasPreparadas = pendientesActuales.every(
      (r) => (r.estado_preparacion || "").trim().toUpperCase() === "PREPARADO",
    );

    if (!todasPreparadas) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error:
          "Todos los repuestos pendientes deben estar PREPARADOS antes de entregar",
      });
    }

    // 🔴 VALIDAR INVENTARIO REAL ANTES DE ENTREGAR
    for (const solicitud of pendientesActuales) {
      const repuestoId = solicitud.repuesto_id || null;
      const cantidadSolicitada = Number(solicitud.cantidad || 0);

      // Si todavía no está regularizado contra inventario, no se puede entregar
      if (!repuestoId) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          ok: false,
          error:
            "EXISTEN REPUESTOS SIN REGULARIZAR EN INVENTARIO. NO SE PUEDE ENTREGAR",
        });
      }

      const inventarioResult = await client.query(
        `
    SELECT id, codigo, descripcion, cantidad
    FROM repuestos_inventario
    WHERE id = $1
    FOR UPDATE
    `,
        [repuestoId],
      );

      if (inventarioResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          ok: false,
          error: "UNO DE LOS REPUESTOS NO EXISTE EN INVENTARIO",
        });
      }

      const stockActual = Number(inventarioResult.rows[0].cantidad || 0);

      if (stockActual < cantidadSolicitada) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          ok: false,
          error: `STOCK INSUFICIENTE PARA ENTREGAR ${inventarioResult.rows[0].codigo || "REPUESTO"}`,
        });
      }
    }

    await client.query(
      `
      UPDATE solicitudes_repuestos
      SET estado_preparacion = 'ENTREGADO',
          updated_at = CURRENT_TIMESTAMP
      WHERE ticket_id = $1
        AND UPPER(TRIM(COALESCE(estado_preparacion, ''))) <> 'ENTREGADO'
      `,
      [ticket_id],
    );

    const tecnicoResult = await client.query(
      `
      SELECT u.nombre_completo
      FROM registros_servicio rs
      LEFT JOIN usuarios u ON u.id = rs.tecnico_asignado_id
      WHERE rs.id = $1
      LIMIT 1
      `,
      [ticket_id],
    );

    const usuarioAsignado =
      tecnicoResult.rows[0]?.nombre_completo?.trim().toUpperCase() || "TECNICO";

    await client.query(
      `
      UPDATE registros_servicio
      SET estado = 'REPUESTO_ENTREGADO'
      WHERE id = $1
      `,
      [ticket_id],
    );

    await client.query(
      `
      INSERT INTO historial_ticket
      (ticket_id, usuario, accion, estado, usuario_asignado)
      VALUES ($1, $2, $3, $4, $5)
      `,
      [
        ticket_id,
        (usuario || "REPUESTOS").toUpperCase(),
        "REPUESTOS_ENTREGADOS",
        "REPUESTO_ENTREGADO",
        usuarioAsignado,
      ],
    );

    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    res.status(500).json({ ok: false, error: error.message });
  } finally {
    client.release();
  }
});

/* ==============================
   ENVIAR A OPERACIONES
============================== */

router.patch("/movimientos/enviar-a-operaciones", async (req, res) => {
  const client = await pool.connect();

  try {
    const { movimiento_ids, enviado_por } = req.body;

    if (!Array.isArray(movimiento_ids) || movimiento_ids.length === 0) {
      return res.status(400).json({
        ok: false,
        error: "Debes enviar al menos un movimiento",
      });
    }

    if (!enviado_por || !String(enviado_por).trim()) {
      return res.status(400).json({
        ok: false,
        error: "enviado_por es obligatorio",
      });
    }

    await client.query("BEGIN");

    const movimientosResult = await client.query(
      `
      SELECT id, tipo_movimiento, estado_ajuste_erp
      FROM movimientos_repuestos
      WHERE id = ANY($1::int[])
      FOR UPDATE
      `,
      [movimiento_ids],
    );

    if (movimientosResult.rows.length !== movimiento_ids.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        ok: false,
        error: "Uno o más movimientos no existen",
      });
    }

    const movimientosInvalidos = movimientosResult.rows.filter(
      (m) => m.tipo_movimiento !== "SALIDA_TICKET",
    );

    if (movimientosInvalidos.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "Solo se pueden enviar movimientos tipo SALIDA_TICKET",
      });
    }

    const movimientosYaEnviados = movimientosResult.rows.filter((m) =>
      ["ENVIADO_A_OPERACIONES", "AJUSTADO_ERP"].includes(
        (m.estado_ajuste_erp || "").trim().toUpperCase(),
      ),
    );

    if (movimientosYaEnviados.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "Uno o más movimientos ya fueron enviados o ajustados",
      });
    }

    const updateResult = await client.query(
      `
      UPDATE movimientos_repuestos
      SET
        estado_ajuste_erp = 'ENVIADO_A_OPERACIONES',
        enviado_a_operaciones_por = $2,
        fecha_envio_operaciones = NOW()
      WHERE id = ANY($1::int[])
      RETURNING *
      `,
      [movimiento_ids, String(enviado_por).trim().toUpperCase()],
    );

    await client.query("COMMIT");

    res.json({
      ok: true,
      total: updateResult.rows.length,
      data: updateResult.rows,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    res.status(500).json({ ok: false, error: error.message });
  } finally {
    client.release();
  }
});

/* ==============================
   CONFIRMAR AJUSTE ERP
============================== */

router.patch("/movimientos/confirmar-ajuste", async (req, res) => {
  const client = await pool.connect();

  try {
    const { movimiento_ids, numero_ajuste } = req.body;

    if (!Array.isArray(movimiento_ids) || movimiento_ids.length === 0) {
      return res.status(400).json({
        ok: false,
        error: "Debes enviar movimientos",
      });
    }

    if (!numero_ajuste || !String(numero_ajuste).trim()) {
      return res.status(400).json({
        ok: false,
        error: "numero_ajuste es obligatorio",
      });
    }

    await client.query("BEGIN");

    const movimientos = await client.query(
      `
      SELECT id, estado_ajuste_erp
      FROM movimientos_repuestos
      WHERE id = ANY($1::int[])
      FOR UPDATE
      `,
      [movimiento_ids],
    );

    if (movimientos.rows.length !== movimiento_ids.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        ok: false,
        error: "Uno o más movimientos no existen",
      });
    }

    const invalidos = movimientos.rows.filter(
      (m) =>
        (m.estado_ajuste_erp || "").trim().toUpperCase() !==
        "ENVIADO_A_OPERACIONES",
    );

    if (invalidos.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "Solo se pueden confirmar movimientos ENVIADO_A_OPERACIONES",
      });
    }

    const result = await client.query(
      `
      UPDATE movimientos_repuestos
      SET
        estado_ajuste_erp = 'AJUSTADO_ERP',
        numero_ajuste_erp = $2,
        fecha_ajuste_erp = NOW()
      WHERE id = ANY($1::int[])
      RETURNING *
      `,
      [movimiento_ids, String(numero_ajuste).trim()],
    );

    await client.query("COMMIT");

    res.json({
      ok: true,
      total: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    res.status(500).json({ ok: false, error: error.message });
  } finally {
    client.release();
  }
});

/* ==============================
   REPORTE CONSUMO
============================== */

router.get("/reporte-consumo", async (req, res) => {
  try {
    const { estado } = req.query;

    const result = await pool.query(
      `
      SELECT
        m.id,
        r.codigo,
        r.descripcion,
        m.cantidad,
        m.ticket_id,
        rs.brand,
        m.created_at,
        m.estado_ajuste_erp,
        m.numero_ajuste_erp,
        m.fecha_ajuste_erp,
        m.enviado_a_operaciones_por,
        m.fecha_envio_operaciones
      FROM movimientos_repuestos m
      JOIN repuestos_inventario r
        ON r.id = m.repuesto_id
      JOIN registros_servicio rs
        ON rs.id = m.ticket_id
      WHERE m.tipo_movimiento = 'SALIDA_TICKET'
        AND (
          m.estado_ajuste_erp IN ('SIN_AJUSTE', 'ENVIADO_A_OPERACIONES')
          OR (
            m.estado_ajuste_erp = 'AJUSTADO_ERP'
            AND m.created_at >= NOW() - INTERVAL '14 days'
          )
        )
        AND ($1::text IS NULL OR m.estado_ajuste_erp = $1)
      ORDER BY m.created_at DESC
      `,
      [estado || null],
    );

    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

/* ==============================
   ELIMINAR REPUESTO
============================== */

router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    await pool.query(
      `
      DELETE FROM repuestos_inventario
      WHERE id = $1
      `,
      [id],
    );

    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

module.exports = router;
