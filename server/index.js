const express = require("express");
const repuestosRoutes = require("./routes/repuestos.routes");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { Pool } = require("pg");
const ExcelJS = require("exceljs");

const app = express();

app.use(cors());
app.use(express.json({ limit: "20mb" }));
app.use("/api/repuestos", repuestosRoutes);
app.use(express.urlencoded({ limit: "20mb", extended: true }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ==============================
// DESPIECE - CREAR SOLICITUD
// ==============================
app.post("/api/despiece", async (req, res) => {
  try {
    const { codigo_equipo, creado_por } = req.body;

    if (!codigo_equipo) {
      return res.status(400).json({
        ok: false,
        error: "codigo_equipo es requerido",
      });
    }

    const codigo = codigo_equipo.trim().toUpperCase();

    // VALIDAR EXISTENTES
    const existentes = await pool.query(
      `
      SELECT id, estado, fecha
      FROM solicitudes_despiece
      WHERE codigo_equipo = $1
        AND estado <> 'CERRADO'
      ORDER BY fecha DESC
      `,
      [codigo],
    );

    // CREAR NUEVA SOLICITUD
    const nueva = await pool.query(
      `
      INSERT INTO solicitudes_despiece (codigo_equipo, creado_por, estado)
      VALUES ($1, $2, 'ACTIVO')
      RETURNING *
      `,
      [codigo, creado_por || null],
    );

    res.json({
      ok: true,
      solicitud: nueva.rows[0],
      alerta:
        existentes.rows.length > 0
          ? {
              mensaje: "YA EXISTEN UNIDADES EN DESPIECE PARA ESTE CÓDIGO",
              existentes: existentes.rows,
            }
          : null,
    });
  } catch (error) {
    console.error("ERROR DESPIECE:", error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// ==============================
// DESPIECE - LISTAR
// ==============================
app.get("/api/despiece", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM solicitudes_despiece
      ORDER BY created_at DESC
    `);

    res.json({
      ok: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("ERROR LISTANDO DESPIECE:", error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// ==============================
// DESPIECE - DETALLE + EXTRACCIONES
// ==============================
app.get("/api/despiece/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const solicitud = await pool.query(
      `
      SELECT *
      FROM solicitudes_despiece
      WHERE id = $1
      `,
      [id],
    );

    if (solicitud.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "Solicitud de despiece no encontrada",
      });
    }

    const extracciones = await pool.query(
      `
      SELECT *
      FROM extracciones_despiece
      WHERE solicitud_despiece_id = $1
      ORDER BY created_at DESC, id DESC
      `,
      [id],
    );

    res.json({
      ok: true,
      solicitud: solicitud.rows[0],
      extracciones: extracciones.rows,
    });
  } catch (error) {
    console.error("ERROR DETALLE DESPIECE:", error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// ==============================
// DESPIECE - CONTEXTO POR CODIGO
// ==============================
app.get("/api/despiece/codigo/:codigo", async (req, res) => {
  const { codigo } = req.params;

  try {
    const codigoNorm = String(codigo).trim().toUpperCase();

    const solicitudes = await pool.query(
      `
      SELECT *
      FROM solicitudes_despiece
      WHERE codigo_equipo = $1
        AND estado <> 'CERRADO'
      ORDER BY created_at DESC
      `,
      [codigoNorm],
    );

    const ids = solicitudes.rows.map((s) => s.id);

    let extracciones = [];

    if (ids.length > 0) {
      const result = await pool.query(
        `
        SELECT *
        FROM extracciones_despiece
        WHERE solicitud_despiece_id = ANY($1)
        ORDER BY created_at DESC
        `,
        [ids],
      );

      extracciones = result.rows;
    }

    res.json({
      ok: true,
      solicitudes: solicitudes.rows,
      extracciones,
    });
  } catch (error) {
    console.error("ERROR CONTEXTO DESPIECE:", error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// ==============================
// DESPIECE - CAMBIAR ESTADO
// ==============================
app.put("/api/despiece/:id/estado", async (req, res) => {
  const { id } = req.params;
  const { estado } = req.body;

  const ESTADOS_DESPIECE = ["ACTIVO", "RECUPERADO", "DESCARTADO"];

  try {
    const nuevoEstado = String(estado || "")
      .trim()
      .toUpperCase();

    // ==============================
    // TRANSICIONES VALIDAS (MINIMO VIABLE)
    // ==============================
    const TRANSICIONES = {
      ACTIVO: ["RECUPERADO", "DESCARTADO"],
      RECUPERADO: [],
      DESCARTADO: [],
    };

    // estado actual
    const actual = await pool.query(
      `SELECT estado FROM solicitudes_despiece WHERE id = $1`,
      [id],
    );

    if (actual.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "Solicitud no encontrada",
      });
    }

    const estadoActual = String(actual.rows[0].estado || "")
      .trim()
      .toUpperCase();

    // validar transición
    if (
      TRANSICIONES[estadoActual] &&
      !TRANSICIONES[estadoActual].includes(nuevoEstado)
    ) {
      return res.status(400).json({
        ok: false,
        error: `Transición no permitida: ${estadoActual} → ${nuevoEstado}`,
      });
    }

    if (!ESTADOS_DESPIECE.includes(nuevoEstado)) {
      return res.status(400).json({
        ok: false,
        error: "Estado de despiece no válido",
      });
    }

    const result = await pool.query(
      `
      UPDATE solicitudes_despiece
      SET estado = $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *
      `,
      [nuevoEstado, id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "Solicitud de despiece no encontrada",
      });
    }

    res.json({
      ok: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("ERROR CAMBIANDO ESTADO DESPIECE:", error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// ==============================
// DESPIECE - EXTRAER REPUESTO
// ==============================
app.post("/api/despiece/:id/extraer", async (req, res) => {
  const { id } = req.params;
  const { codigo_repuesto, descripcion_repuesto, cantidad } = req.body;

  const client = await pool.connect();

  try {
    if (!codigo_repuesto || !descripcion_repuesto) {
      return res.status(400).json({
        ok: false,
        error: "codigo_repuesto y descripcion_repuesto son requeridos",
      });
    }

    const cantidadNum = Number(cantidad || 0);

    if (!cantidadNum || cantidadNum < 1) {
      return res.status(400).json({
        ok: false,
        error: "cantidad inválida",
      });
    }

    await client.query("BEGIN");

    const solicitud = await client.query(
      `
      SELECT *
      FROM solicitudes_despiece
      WHERE id = $1
      FOR UPDATE
      `,
      [id],
    );

    if (solicitud.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        ok: false,
        error: "Solicitud de despiece no encontrada",
      });
    }

    const codigo = String(codigo_repuesto).trim().toUpperCase();
    const descripcion = String(descripcion_repuesto).trim().toUpperCase();

    const inventarioExistente = await client.query(
      `
      SELECT *
      FROM repuestos_inventario
      WHERE UPPER(TRIM(codigo)) = $1
      LIMIT 1
      FOR UPDATE
      `,
      [codigo],
    );

    let repuestoId = null;

    if (inventarioExistente.rows.length > 0) {
      repuestoId = inventarioExistente.rows[0].id;

      await client.query(
        `
        UPDATE repuestos_inventario
        SET cantidad = cantidad + $1,
            descripcion = $2,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $3
        `,
        [cantidadNum, descripcion, repuestoId],
      );

      await client.query(
        `
        INSERT INTO movimientos_repuestos
        (repuesto_id, cantidad, tipo_movimiento)
        VALUES ($1, $2, 'ENTRADA_INVENTARIO')
        `,
        [repuestoId, cantidadNum],
      );
    } else {
      const nuevoRepuesto = await client.query(
        `
        INSERT INTO repuestos_inventario
        (codigo, descripcion, ubicacion, cantidad)
        VALUES ($1, $2, '', $3)
        RETURNING *
        `,
        [codigo, descripcion, cantidadNum],
      );

      repuestoId = nuevoRepuesto.rows[0].id;

      await client.query(
        `
        INSERT INTO movimientos_repuestos
        (repuesto_id, cantidad, tipo_movimiento)
        VALUES ($1, $2, 'ENTRADA_INVENTARIO')
        `,
        [repuestoId, cantidadNum],
      );
    }

    const extraccion = await client.query(
      `
      INSERT INTO extracciones_despiece
      (solicitud_despiece_id, codigo_repuesto, descripcion_repuesto, cantidad, fecha)
      VALUES ($1, $2, $3, $4, CURRENT_DATE)
      RETURNING *
      `,
      [id, codigo, descripcion, cantidadNum],
    );

    await client.query("COMMIT");

    res.json({
      ok: true,
      extraccion: extraccion.rows[0],
      repuesto_id: repuestoId,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("ERROR EXTRAYENDO REPUESTO:", error);
    res.status(500).json({ ok: false, error: error.message });
  } finally {
    client.release();
  }
});

/* ==============================
   CONEXION A POSTGRES
============================== */

const pool = new Pool({
  user: "postgres",
  host: "localhost",
  database: "servicio_tecnico_app",
  password: "JRpt0453*",
  port: 5432,
});

/* ==============================
   GENERADOR NUMERO DE GUIA
============================== */

async function generarNumeroGuia() {
  const year = new Date().getFullYear().toString().slice(-2);

  const result = await pool.query(
    `
    SELECT numero_guia
    FROM guias_envio
    WHERE numero_guia LIKE $1
    ORDER BY numero_guia DESC
    LIMIT 1
    `,
    [`GST-${year}%`],
  );

  let consecutivo = 1;

  if (result.rows.length > 0) {
    const ultimo = result.rows[0].numero_guia;
    const ultimoNumero = parseInt(ultimo.slice(-4), 10);
    consecutivo = ultimoNumero + 1;
  }

  return `GST-${year}${String(consecutivo).padStart(4, "0")}`;
}

async function generarNumeroCotizacion() {
  const year = new Date().getFullYear().toString().slice(-2);

  const result = await pool.query(
    `
    SELECT numero_cotizacion
    FROM cotizaciones
    WHERE numero_cotizacion LIKE $1
    ORDER BY numero_cotizacion DESC
    LIMIT 1
    `,
    [`COT-${year}%`],
  );

  let consecutivo = 1;

  if (result.rows.length > 0) {
    const ultimo = result.rows[0].numero_cotizacion;
    const ultimoNumero = parseInt(ultimo.slice(-4), 10);
    consecutivo = ultimoNumero + 1;
  }

  return `COT-${year}${String(consecutivo).padStart(4, "0")}`;
}

function normalizarMarca(valor) {
  const marca = (valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();

  if (marca === "CARBONE") return "CARBONE";
  if (marca === "HOTECHE") return "HOTECHE";
  if (marca === "YATO") return "YATO";
  if (marca === "YILMAZ") return "YILMAZ";
  return valor || "";
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    let folder = "uploads/fotos";

    if (file.fieldname === "fotoFactura") {
      folder = "uploads/fotos/facturas";
    }

    if (file.fieldname === "fotoEquipo") {
      folder = "uploads/fotos/equipos";
    }

    if (file.fieldname === "fotoSerial") {
      folder = "uploads/fotos/seriales";
    }

    cb(null, path.join(__dirname, folder));
  },

  filename: function (req, file, cb) {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);

    cb(null, file.fieldname + "-" + unique + ext);
  },
});

const upload = multer({ storage });

/* ==============================
   LOGIN
============================== */

app.post("/api/auth/login", async (req, res) => {
  const { usuario, password } = req.body;

  try {
    const result = await pool.query(
      `
      SELECT 
        u.id,
        u.nombre_completo,
        u.nombre_usuario,
        u.email,
        u.password_hash,
        COALESCE(u.activo, TRUE) AS activo,
        COALESCE(
          json_agg(
            json_build_object(
              'id', r.id,
              'nombre_rol', r.nombre_rol
            )
          ) FILTER (WHERE r.id IS NOT NULL),
          '[]'
        ) AS roles
      FROM usuarios u
      LEFT JOIN usuarios_roles ur ON ur.usuario_id = u.id
      LEFT JOIN roles r ON r.id = ur.rol_id
      WHERE u.nombre_usuario = $1
      GROUP BY u.id, u.nombre_completo, u.nombre_usuario, u.email, u.password_hash, u.activo
      `,
      [usuario],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Usuario no encontrado" });
    }

    const user = result.rows[0];
    if (!user.activo) {
      return res.status(401).json({ error: "Usuario inactivo" });
    }

    if (user.password_hash !== password) {
      return res.status(401).json({ error: "Contraseña incorrecta" });
    }

    res.json({
      ok: true,
      id: user.id,
      nombre_completo: user.nombre_completo,
      usuario: user.nombre_usuario,
      email: user.email,
      roles: user.roles,
      rol_id: user.roles?.[0]?.id || null,
      rol: user.roles?.[0]?.nombre_rol || "",
    });
  } catch (error) {
    console.error("ERROR LOGIN:", error);
    res.status(500).json({ error: error.message });
  }
});

/* ==============================
   CREAR TICKET
============================== */

app.post(
  "/registrar",
  upload.fields([
    { name: "fotoFactura", maxCount: 1 },
    { name: "fotoEquipo", maxCount: 1 },
    { name: "fotoSerial", maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const data = req.body;

      const fotoFacturaUrl = req.files?.fotoFactura?.[0]
        ? `uploads/fotos/facturas/${req.files.fotoFactura[0].filename}`
        : null;

      const fotoEquipoUrl = req.files?.fotoEquipo?.[0]
        ? `uploads/fotos/equipos/${req.files.fotoEquipo[0].filename}`
        : null;

      const fotoSerialUrl = req.files?.fotoSerial?.[0]
        ? `uploads/fotos/seriales/${req.files.fotoSerial[0].filename}`
        : null;

      // generar consecutivo correcto ST-XXYYYY
      const year = new Date().getFullYear().toString().slice(-2);

      const ultimoTicket = await pool.query(
        `
      SELECT id
      FROM registros_servicio
      WHERE id LIKE $1
      ORDER BY id DESC
      LIMIT 1
      `,
        [`ST-${year}%`],
      );

      let consecutivo = 1;

      if (ultimoTicket.rows.length > 0) {
        const ultimoId = ultimoTicket.rows[0].id;
        const ultimoNumero = parseInt(ultimoId.slice(-4), 10);
        consecutivo = ultimoNumero + 1;
      }

      const nuevoId = `ST-${year}${String(consecutivo).padStart(4, "0")}`;

      const query = `
      INSERT INTO registros_servicio (
        id, 
        brand, 
        product_code, 
        cliente, 
        telefono, 
        equipo, 
        falla, 
        cliente_email, 
        factura_numero, 
        factura_tienda, 
        tipo_servicio,
        serial_number,
        producto_descripcion,
        foto_factura_url,
        foto_equipo_url,
        foto_serial_url,
        created_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,NOW())
      RETURNING *
    `;

      const values = [
        nuevoId,
        normalizarMarca(data.brand),
        data.productCode,
        data.clientName,
        data.clientPhone,
        data.productCode,
        data.problemDescription,
        data.clientEmail,
        data.invNumber,
        data.invStore,
        data.serviceType,
        data.serial || "N/A",
        data.productDescription,
        fotoFacturaUrl,
        fotoEquipoUrl,
        fotoSerialUrl,
      ];

      const result = await pool.query(query, values);

      console.log("TICKET CREADO:", nuevoId);

      await pool.query(
        `INSERT INTO historial_ticket (ticket_id, usuario, accion, estado, usuario_asignado)
        VALUES ($1,$2,$3,$4,$5)`,
        [nuevoId, "FRONT DESK", "TICKET RECIBIDO", "RECIBIDO", "ASISTENTE"],
      );

      console.log("HISTORIAL CREADO:", nuevoId);

      res.json({
        ok: true,
        id: nuevoId,
        data: result.rows[0],
        fotoFacturaUrl,
        fotoEquipoUrl,
        fotoSerialUrl,
      });
    } catch (error) {
      console.error("ERROR EN BD:", error);
      res.status(500).json({
        ok: false,
        error: error.message,
      });
    }
  },
);

/* ==============================
 ACTUALIZAR TICKET
============================== */
app.put(
  "/ticket/:id",
  upload.fields([
    { name: "fotoFactura", maxCount: 1 },
    { name: "fotoEquipo", maxCount: 1 },
    { name: "fotoSerial", maxCount: 1 },
  ]),
  async (req, res) => {
    const { id } = req.params;

    try {
      const data = req.body;

      const actual = await pool.query(
        `SELECT *
         FROM registros_servicio
         WHERE id = $1`,
        [id],
      );

      if (actual.rows.length === 0) {
        return res.status(404).json({
          ok: false,
          error: "Ticket no encontrado",
        });
      }

      const ticketActual = actual.rows[0];

      const fotoFacturaUrl = req.files?.fotoFactura?.[0]
        ? `uploads/fotos/facturas/${req.files.fotoFactura[0].filename}`
        : ticketActual.foto_factura_url;

      const fotoEquipoUrl = req.files?.fotoEquipo?.[0]
        ? `uploads/fotos/equipos/${req.files.fotoEquipo[0].filename}`
        : ticketActual.foto_equipo_url;

      const fotoSerialUrl = req.files?.fotoSerial?.[0]
        ? `uploads/fotos/seriales/${req.files.fotoSerial[0].filename}`
        : ticketActual.foto_serial_url;

      const query = `
        UPDATE registros_servicio
        SET
          brand = $1,
          product_code = $2,
          cliente = $3,
          telefono = $4,
          equipo = $5,
          falla = $6,
          cliente_email = $7,
          factura_numero = $8,
          factura_tienda = $9,
          tipo_servicio = $10,
          serial_number = $11,
          producto_descripcion = $12,
          foto_factura_url = $13,
          foto_equipo_url = $14,
          foto_serial_url = $15
        WHERE id = $16
        RETURNING *
      `;

      const values = [
        normalizarMarca(data.brand),
        data.productCode,
        data.clientName,
        data.clientPhone,
        data.productCode,
        data.problemDescription,
        data.clientEmail,
        data.invNumber,
        data.invStore,
        data.serviceType,
        data.serial || "N/A",
        data.productDescription,
        fotoFacturaUrl,
        fotoEquipoUrl,
        fotoSerialUrl,
        id,
      ];

      const result = await pool.query(query, values);

      await pool.query(
        `INSERT INTO historial_ticket
         (ticket_id, usuario, accion, estado, usuario_asignado)
         VALUES ($1,$2,$3,$4,$5)`,
        [
          id,
          data.usuario_editor || "SISTEMA",
          "EDICION_TICKET",
          data.estado_actual || ticketActual.estado || "RECIBIDO",
          data.usuario_asignado_actual ||
            ticketActual.usuario_asignado ||
            "ASISTENTE",
        ],
      );

      res.json({
        ok: true,
        data: result.rows[0],
        fotoFacturaUrl,
        fotoEquipoUrl,
        fotoSerialUrl,
      });
    } catch (error) {
      console.error("ERROR ACTUALIZANDO TICKET:", error);
      res.status(500).json({
        ok: false,
        error: error.message,
      });
    }
  },
);

/* ==============================
   DIAGNOSTICO TECNICO
============================== */

app.post("/diagnostico/:id", async (req, res) => {
  const { id } = req.params;
  const { diagnostico, requiere_repuestos, usuario, usuario_asignado } =
    req.body;
  if (!diagnostico || diagnostico.trim() === "") {
    return res.status(400).json({
      ok: false,
      error: "Diagnóstico requerido",
    });
  }

  try {
    const ticket = await pool.query(
      `SELECT id FROM registros_servicio WHERE id = $1`,
      [id],
    );

    if (ticket.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "Ticket no encontrado",
      });
    }

    // eliminar diagnóstico previo
    await pool.query(`DELETE FROM diagnosticos WHERE ticket_id = $1`, [id]);

    // insertar nuevo diagnóstico
    await pool.query(
      `
  INSERT INTO diagnosticos (
    ticket_id,
    diagnostico,
   tipo_intervencion,
    requiere_repuestos,
    usuario
  )
  VALUES ($1,$2,$3,$4,$5)
  `,
      [
        id,
        diagnostico,
        req.body.tipo_intervencion || "REVISION",
        requiere_repuestos || false,
        usuario || "TECNICO",
      ],
    );

    await pool.query(
      `
      UPDATE registros_servicio
      SET estado = 'EN_EVALUACION'
      WHERE id = $1
      `,
      [id],
    );

    await pool.query(
      `INSERT INTO historial_ticket
       (ticket_id, usuario, accion, estado, usuario_asignado)
       VALUES ($1,$2,$3,$4,$5)`,
      [
        id,
        usuario || "TECNICO",
        "DIAGNOSTICO_TECNICO",
        "EN_EVALUACION",
        usuario_asignado || "TECNICO",
      ],
    );

    res.json({
      ok: true,
      estado: "EN_EVALUACION",
    });
  } catch (error) {
    console.error("ERROR DIAGNOSTICO:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  }
});

/* ==============================
   ASIGNAR TECNICO
============================== */

app.put("/asignar-ticket/:id", async (req, res) => {
  const { id } = req.params;
  const { tecnico_id, fecha_programada, notas, mantener_estado } = req.body;

  try {
    const ticketActual = await pool.query(
      `
      SELECT estado
      FROM registros_servicio
      WHERE id = $1
      LIMIT 1
      `,
      [id],
    );

    if (ticketActual.rowCount === 0) {
      return res.status(404).json({ ok: false, error: "Ticket no encontrado" });
    }

    const estadoActual = ticketActual.rows[0].estado || "RECIBIDO";
    const nuevoEstado = mantener_estado ? estadoActual : "ASIGNADO";

    const query = `
      UPDATE registros_servicio 
      SET tecnico_asignado_id = $1, 
          fecha_programada = $2, 
          notas_asistente = $3,
          estado = $4
      WHERE id = $5
      RETURNING *
    `;

    const result = await pool.query(query, [
      tecnico_id,
      fecha_programada,
      notas,
      nuevoEstado,
      id,
    ]);

    res.json({
      ok: true,
      data: result.rows[0],
      estado_mantenido: mantener_estado ? true : false,
    });
  } catch (error) {
    console.error("ERROR AL ASIGNAR:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  }
});

/* ==============================
   LISTAR TICKETS PENDIENTES
============================== */

app.get("/tickets-pendientes", async (req, res) => {
  try {
    const result = await pool.query(`
  SELECT
    rs.*,
    ht.estado AS estado_actual,
    ht.usuario_asignado,
    c.numero_proforma
  FROM registros_servicio rs
  LEFT JOIN LATERAL (
    SELECT estado, usuario_asignado
    FROM historial_ticket
    WHERE ticket_id = rs.id
    ORDER BY fecha DESC, id DESC
    LIMIT 1
  ) ht ON true
  LEFT JOIN LATERAL (
    SELECT numero_proforma
    FROM cotizaciones
    WHERE ticket_id = rs.id
    ORDER BY updated_at DESC, id DESC
    LIMIT 1
  ) c ON true
  WHERE COALESCE(rs.activo, TRUE) = TRUE
  ORDER BY rs.created_at DESC
`);

    res.json(result.rows);
  } catch (error) {
    console.error("Error al obtener tickets:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  }
});

app.get("/historial/:ticketId", async (req, res) => {
  const { ticketId } = req.params;

  try {
    const result = await pool.query(
      `SELECT *
       FROM historial_ticket
       WHERE ticket_id = $1
       ORDER BY fecha DESC`,
      [ticketId],
    );

    res.json(result.rows);
  } catch (error) {
    console.error("Error obteniendo historial:", error);
    res.status(500).json({ error: "Error obteniendo historial" });
  }
});

app.get("/ticket/:id", (req, res) => {
  const id = req.params.id;

  pool.query(
    "SELECT * FROM registros_servicio WHERE id = $1",
    [id],
    (err, result) => {
      if (err) {
        console.error(err);
        return res.status(500).send("Error");
      }

      res.json(result.rows[0]);
    },
  );
});

app.put("/ticket/:id/tipo-salida", async (req, res) => {
  const { id } = req.params;
  const { tipo_salida } = req.body;

  try {
    const tipoSalidaNormalizado = String(tipo_salida || "")
      .trim()
      .toUpperCase();

    if (!["TALLER", "RUTA"].includes(tipoSalidaNormalizado)) {
      return res.status(400).json({
        ok: false,
        error: "tipo_salida inválido",
      });
    }

    const result = await pool.query(
      `
      UPDATE registros_servicio
      SET tipo_salida = $1
      WHERE id = $2
      RETURNING id, tipo_salida
      `,
      [tipoSalidaNormalizado, id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "Ticket no encontrado",
      });
    }

    res.json({
      ok: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("ERROR GUARDANDO TIPO_SALIDA:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  }
});

app.get("/diagnostico/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `
      SELECT
        ticket_id,
        diagnostico,
        tipo_intervencion,
        requiere_repuestos,
        usuario,
        created_at
      FROM diagnosticos
      WHERE ticket_id = $1
      ORDER BY created_at DESC
      LIMIT 1
      `,
      [id],
    );

    res.json(result.rows[0] || null);
  } catch (error) {
    console.error("ERROR OBTENIENDO DIAGNOSTICO:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  }
});

/* ==============================
 ELIMINAR TICKET (SOFT DELETE)
============================== */
app.put("/ticket/:id/eliminar", async (req, res) => {
  const { id } = req.params;
  const { usuario, usuario_asignado, motivo } = req.body;

  try {
    const ticket = await pool.query(
      `SELECT id
       FROM registros_servicio
       WHERE id = $1`,
      [id],
    );

    if (ticket.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "Ticket no encontrado",
      });
    }

    await pool.query(
      `UPDATE registros_servicio
       SET activo = FALSE
       WHERE id = $1`,
      [id],
    );

    await pool.query(
      `INSERT INTO historial_ticket
       (ticket_id, usuario, accion, estado, usuario_asignado)
       VALUES ($1,$2,$3,$4,$5)`,
      [
        id,
        usuario || "SISTEMA",
        motivo ? `ELIMINACION_TICKET - ${motivo}` : "ELIMINACION_TICKET",
        "CERRADO_ELIMINADO",
        usuario_asignado || null,
      ],
    );

    res.json({
      ok: true,
      estado: "CERRADO_ELIMINADO",
    });
  } catch (error) {
    console.error("ERROR ELIMINANDO TICKET:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  }
});

/* ==============================
   CAMBIAR ESTADO DEL TICKET
============================== */
const ESTADOS_OFICIALES = [
  "RECIBIDO",
  "PENDIENTE_VISITA",
  "ASIGNADO",
  "EN_EVALUACION",
  "EN_PROCESO",
  "PENDIENTE_REPUESTOS",
  "EN_PREPARACION",
  "ESPERA_COMPRA_LOCAL",
  "ESPERA_COMPRA_PROVEEDOR",
  "PENDIENTE_APROBACION_DESPIECE",
  "REPUESTO_ENTREGADO",
  "PENDIENTE_COTIZACION",
  "COTIZACION_ENVIADA",
  "COTIZACION_APROBADA",
  "COTIZACION_RECHAZADA",
  "PENDIENTE_PAGO",
  "SOLICITUD_ANULACION_GARANTIA",
  "RECHAZO_GARANTIA_NO_APROBADO",
  "SOLICITUD_IRREPARABLE",
  "IRREPARABLE_APROBADO",
  "IRREPARABLE_NO_APROBADO",
  "PENDIENTE_ASIGNACION_CAJA",
  "PENDIENTE_NOTA_CREDITO",
  "PENDIENTE_TRASLADO",
  "PENDIENTE_NOTIFICACION",
  "EN_PROCESO_CAJA",
  "NOTA_CREDITO_EMITIDA",
  "NOTA_CREDITO_APLICADA",
  "PENDIENTE_CAMBIO",
  "EN_TRASLADO_BODEGA",
  "ENTREGADO_TALLER",
  "LISTO_ENTREGA",
  "PENDIENTE_ENVIO_TALLER",
  "REPARACION_FINALIZADA",
  "PENDIENTE_IMPRESION_GUIA",
  "PENDIENTE_ENTREGA",
  "PENDIENTE_ENTREGA_RUTA",
  "EN_RUTA",
  "ENTREGA_NO_EFECTIVA",
  "ENTREGA_REPROGRAMADA",
  "ENTREGADO",
  "CERRADO",
  "CERRADO_ELIMINADO",
];

const TRANSICIONES_PERMITIDAS = {
  RECIBIDO: ["PENDIENTE_VISITA", "ASIGNADO", "CERRADO_ELIMINADO"],

  PENDIENTE_VISITA: ["PENDIENTE_VISITA", "ASIGNADO", "CERRADO_ELIMINADO"],

  ASIGNADO: ["EN_EVALUACION", "SOLICITUD_IRREPARABLE", "CERRADO_ELIMINADO"],

  EN_EVALUACION: [
    "PENDIENTE_REPUESTOS",
    "PENDIENTE_COTIZACION",
    "SOLICITUD_ANULACION_GARANTIA",
    "SOLICITUD_IRREPARABLE",
    "REPARACION_FINALIZADA",
    "CERRADO_ELIMINADO",
  ],

  PENDIENTE_REPUESTOS: [
    "EN_PREPARACION",
    "REPUESTO_ENTREGADO",
    "REPARACION_FINALIZADA",
    "SOLICITUD_IRREPARABLE",
    "CERRADO_ELIMINADO",
  ],

  EN_PREPARACION: [
    "ESPERA_COMPRA_LOCAL",
    "ESPERA_COMPRA_PROVEEDOR",
    "PENDIENTE_APROBACION_DESPIECE",
    "REPUESTO_ENTREGADO",
    "CERRADO_ELIMINADO",
  ],

  ESPERA_COMPRA_LOCAL: ["REPUESTO_ENTREGADO", "CERRADO_ELIMINADO"],

  ESPERA_COMPRA_PROVEEDOR: ["REPUESTO_ENTREGADO", "CERRADO_ELIMINADO"],

  PENDIENTE_APROBACION_DESPIECE: ["REPUESTO_ENTREGADO", "CERRADO_ELIMINADO"],

  REPUESTO_ENTREGADO: [
    "EN_PROCESO",
    "REPARACION_FINALIZADA",
    "SOLICITUD_IRREPARABLE",
    "CERRADO_ELIMINADO",
  ],

  EN_PROCESO: [
    "PENDIENTE_REPUESTOS",
    "REPARACION_FINALIZADA",
    "SOLICITUD_IRREPARABLE",
    "CERRADO_ELIMINADO",
  ],

  PENDIENTE_COTIZACION: ["COTIZACION_ENVIADA", "CERRADO_ELIMINADO"],

  COTIZACION_ENVIADA: [
    "COTIZACION_APROBADA",
    "COTIZACION_RECHAZADA",
    "CERRADO_ELIMINADO",
  ],

  COTIZACION_APROBADA: [
    "PENDIENTE_PAGO",
    "SOLICITUD_IRREPARABLE",
    "CERRADO_ELIMINADO",
  ],

  COTIZACION_RECHAZADA: ["REPARACION_FINALIZADA", "CERRADO_ELIMINADO"],

  PENDIENTE_PAGO: [
    "PENDIENTE_REPUESTOS",
    "REPARACION_FINALIZADA",
    "SOLICITUD_IRREPARABLE",
    "CERRADO_ELIMINADO",
  ],

  SOLICITUD_ANULACION_GARANTIA: [
    "RECHAZO_GARANTIA_NO_APROBADO",
    "EN_EVALUACION",
    "CERRADO_ELIMINADO",
  ],

  RECHAZO_GARANTIA_NO_APROBADO: [
    "PENDIENTE_REPUESTOS",
    "REPARACION_FINALIZADA",
    "SOLICITUD_IRREPARABLE",
    "CERRADO_ELIMINADO",
  ],

  SOLICITUD_IRREPARABLE: [
    "IRREPARABLE_APROBADO",
    "IRREPARABLE_NO_APROBADO",
    "CERRADO_ELIMINADO",
  ],

  IRREPARABLE_NO_APROBADO: [
    "PENDIENTE_REPUESTOS",
    "REPARACION_FINALIZADA",
    "SOLICITUD_IRREPARABLE",
    "CERRADO_ELIMINADO",
  ],

  IRREPARABLE_APROBADO: [
    "PENDIENTE_ASIGNACION_CAJA",
    "PENDIENTE_CAMBIO",
    "CERRADO_ELIMINADO",
  ],

  PENDIENTE_ASIGNACION_CAJA: ["PENDIENTE_NOTA_CREDITO", "CERRADO_ELIMINADO"],
  PENDIENTE_NOTA_CREDITO: ["PENDIENTE_TRASLADO", "CERRADO_ELIMINADO"],
  PENDIENTE_CAMBIO: ["PENDIENTE_TRASLADO", "CERRADO_ELIMINADO"],
  PENDIENTE_TRASLADO: [
    "PENDIENTE_ENVIO_TALLER",
    "PENDIENTE_NOTIFICACION",
    "CERRADO_ELIMINADO",
  ],
  PENDIENTE_NOTIFICACION: ["CERRADO", "CERRADO_ELIMINADO"],
  PENDIENTE_ENVIO_TALLER: [
    "EN_RUTA",
    "PENDIENTE_ENTREGA",
    "CERRADO",
    "CERRADO_ELIMINADO",
  ],
  EN_RUTA: ["ENTREGADO_TALLER", "CERRADO_ELIMINADO"],
  ENTREGADO_TALLER: [
    "PENDIENTE_ENTREGA",
    "PENDIENTE_IMPRESION_GUIA",
    "CERRADO",
    "CERRADO_ELIMINADO",
  ],
  REPARACION_FINALIZADA: [
    "PENDIENTE_PAGO",
    "PENDIENTE_IMPRESION_GUIA",
    "PENDIENTE_ENTREGA",
    "PENDIENTE_ENTREGA_RUTA",
    "CERRADO_ELIMINADO",
  ],

  PENDIENTE_IMPRESION_GUIA: ["PENDIENTE_ENTREGA_RUTA", "CERRADO_ELIMINADO"],

  PENDIENTE_ENTREGA: ["ENTREGADO", "CERRADO_ELIMINADO"],

  PENDIENTE_ENTREGA_RUTA: ["EN_RUTA", "CERRADO_ELIMINADO"],

  EN_RUTA: [
    "ENTREGADO",
    "ENTREGADO_TALLER",
    "ENTREGA_NO_EFECTIVA",
    "ENTREGA_REPROGRAMADA",
    "CERRADO_ELIMINADO",
  ],

  ENTREGA_NO_EFECTIVA: [
    "PENDIENTE_ENTREGA",
    "PENDIENTE_ENTREGA_RUTA",
    "CERRADO_ELIMINADO",
  ],

  ENTREGA_REPROGRAMADA: ["EN_RUTA", "CERRADO_ELIMINADO"],

  ENTREGADO: ["CERRADO", "CERRADO_ELIMINADO"],

  CERRADO: [],
  CERRADO_ELIMINADO: [],
};

function normalizarEstado(valor) {
  return (valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
}

app.put("/ticket/:id/estado", async (req, res) => {
  const { id } = req.params;
  const { estado, usuario, usuario_asignado, accion } = req.body;

  try {
    const ticketResult = await pool.query(
      `
      SELECT
        rs.id,
        rs.estado,
        ht.estado AS estado_historial
      FROM registros_servicio rs
      LEFT JOIN LATERAL (
        SELECT estado
        FROM historial_ticket
        WHERE ticket_id = rs.id
        ORDER BY fecha DESC, id DESC
        LIMIT 1
      ) ht ON true
      WHERE rs.id = $1
      `,
      [id],
    );

    if (ticketResult.rows.length === 0) {
      return res.status(404).json({
        ok: false,
        error: "Ticket no encontrado",
      });
    }

    const ticket = ticketResult.rows[0];

    const estadoActual = normalizarEstado(
      ticket.estado_historial || ticket.estado || "RECIBIDO",
    );
    const nuevoEstado = normalizarEstado(estado);

    if (!ESTADOS_OFICIALES.includes(nuevoEstado)) {
      return res.status(400).json({
        ok: false,
        error: `Estado no válido: ${nuevoEstado}`,
      });
    }

    // BLOQUEO ENTREGA SIN 100% DE PAGO EN FUERA DE GARANTIA
    if (
      nuevoEstado === "ENTREGADO" ||
      nuevoEstado === "PENDIENTE_ENTREGA" ||
      nuevoEstado === "PENDIENTE_ENTREGA_RUTA"
    ) {
      const pagoResult = await pool.query(
        `
    SELECT tipo_servicio, porcentaje_pagado
    FROM registros_servicio
    WHERE id = $1
    `,
        [id],
      );

      const tipoServicio = normalizarEstado(
        pagoResult.rows[0]?.tipo_servicio || "",
      );
      const porcentajePagado = Number(
        pagoResult.rows[0]?.porcentaje_pagado || 0,
      );

      const esFueraGarantia = tipoServicio !== "GARANTIA";

      if (esFueraGarantia && porcentajePagado < 100) {
        return res.status(400).json({
          ok: false,
          error: "NO SE PUEDE ENTREGAR SIN 100% DE PAGO",
        });
      }
    }

    const transicionesValidas = TRANSICIONES_PERMITIDAS[estadoActual] || [];
    const esMismaTransicion = estadoActual === nuevoEstado;
    const esReasignacion = accion === "REASIGNAR_TECNICO";

    if (!transicionesValidas.includes(nuevoEstado)) {
      if (!(esMismaTransicion && esReasignacion)) {
        return res.status(400).json({
          ok: false,
          error: `Transición no permitida: ${estadoActual} -> ${nuevoEstado}`,
        });
      }
    }

    await pool.query(
      `
      UPDATE registros_servicio
      SET estado = $1
      WHERE id = $2
      `,
      [nuevoEstado, id],
    );

    // CAMBIO AUTOMÁTICO A REPARACIÓN SI SE APRUEBA ANULACIÓN
    if (accion && accion.includes("APROBACION_ANULACION_GARANTIA")) {
      await pool.query(
        `
    UPDATE registros_servicio
    SET tipo_servicio = 'REPARACION'
    WHERE id = $1
    `,
        [id],
      );
    }

    await pool.query(
      `
      INSERT INTO historial_ticket
      (ticket_id, usuario, accion, estado, usuario_asignado)
      VALUES ($1, $2, $3, $4, $5)
      `,
      [
        id,
        (usuario || "SISTEMA").trim().toUpperCase(),
        accion || "CAMBIO_ESTADO",
        nuevoEstado,
        usuario_asignado ? usuario_asignado.trim().toUpperCase() : null,
      ],
    );

    res.json({
      ok: true,
      estado_anterior: estadoActual,
      estado_nuevo: nuevoEstado,
    });
  } catch (error) {
    console.error("ERROR CAMBIO ESTADO:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  }
});

/* ==============================
   GUIAS DE ENVIO
============================== */

app.post("/guias-envio", async (req, res) => {
  const {
    ticket_id,
    fecha,
    cliente_nombre,
    telefono,
    direccion,
    medio_envio,
    numero_guia_externa,
    creada_por,
    ruta_pdf,
    observaciones,
  } = req.body;

  const client = await pool.connect();

  try {
    const medioEnvioNormalizado = (medio_envio || "").trim().toUpperCase();

    if (!ticket_id || !fecha || !cliente_nombre || !direccion || !creada_por) {
      return res.status(400).json({
        ok: false,
        error: "Faltan campos obligatorios de la guía",
      });
    }

    if (
      medioEnvioNormalizado !== "RUTA" &&
      medioEnvioNormalizado !== "ENCOMIENDA"
    ) {
      return res.status(400).json({
        ok: false,
        error: "medio_envio debe ser RUTA o ENCOMIENDA",
      });
    }

    await client.query("BEGIN");

    const ticketResult = await client.query(
      `
      SELECT
        rs.id,
        rs.estado,
        ht.estado AS estado_historial
      FROM registros_servicio rs
      LEFT JOIN LATERAL (
        SELECT estado
        FROM historial_ticket
        WHERE ticket_id = rs.id
        ORDER BY fecha DESC, id DESC
        LIMIT 1
      ) ht ON true
      WHERE rs.id = $1
      `,
      [ticket_id],
    );

    if (ticketResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        ok: false,
        error: "Ticket no encontrado",
      });
    }

    const ticket = ticketResult.rows[0];
    const estadoActual = normalizarEstado(
      ticket.estado_historial || ticket.estado || "RECIBIDO",
    );

    if (
      estadoActual !== "REPARACION_FINALIZADA" &&
      estadoActual !== "ENTREGADO_TALLER"
    ) {
      return res.status(400).json({
        error: `Solo se puede crear guía desde REPARACION_FINALIZADA o ENTREGADO_TALLER. Estado actual: ${estadoActual}`,
      });
    }

    const guiaExistente = await client.query(
      `
      SELECT id, numero_guia
      FROM guias_envio
      WHERE ticket_id = $1
      LIMIT 1
      `,
      [ticket_id],
    );

    if (guiaExistente.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: `El ticket ya tiene una guía registrada: ${guiaExistente.rows[0].numero_guia}`,
      });
    }

    const numero_guia = await generarNumeroGuia();

    const insertGuia = await client.query(
      `
      INSERT INTO guias_envio (
        ticket_id,
        numero_guia,
        fecha,
        cliente_nombre,
        telefono,
        direccion,
        medio_envio,
        numero_guia_externa,
        creada_por,
        ruta_pdf,
        observaciones,
        impresa,
        created_at,
        updated_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,FALSE,NOW(),NOW())
      RETURNING *
      `,
      [
        ticket_id,
        numero_guia,
        fecha,
        cliente_nombre,
        telefono || null,
        direccion,
        medioEnvioNormalizado,
        numero_guia_externa || null,
        creada_por,
        ruta_pdf || null,
        observaciones || null,
      ],
    );

    await client.query(
      `
      UPDATE registros_servicio
      SET estado = 'PENDIENTE_IMPRESION_GUIA'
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
        creada_por.trim().toUpperCase(),
        "CREACION_GUIA_ENVIO",
        "PENDIENTE_IMPRESION_GUIA",
        "FRONT DESK",
      ],
    );

    await client.query("COMMIT");

    res.json({
      ok: true,
      data: insertGuia.rows[0],
      estado_nuevo: "PENDIENTE_IMPRESION_GUIA",
      usuario_asignado: "FRONT DESK",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("ERROR CREANDO GUIA:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  } finally {
    client.release();
  }
});

app.get("/guias-envio/ticket/:ticketId", async (req, res) => {
  const { ticketId } = req.params;

  try {
    const result = await pool.query(
      `
      SELECT *
      FROM guias_envio
      WHERE ticket_id = $1
      ORDER BY created_at DESC, id DESC
      LIMIT 1
      `,
      [ticketId],
    );

    res.json({
      ok: true,
      data: result.rows[0] || null,
    });
  } catch (error) {
    console.error("ERROR OBTENIENDO GUIA:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  }
});

app.put("/guias-envio/:id", async (req, res) => {
  const { id } = req.params;

  console.log("PUT /guias-envio/:id -> id:", id);
  console.log("PUT /guias-envio/:id -> body:", req.body);
  const {
    direccion,
    medio_envio,
    numero_guia_externa,
    observaciones,
    ruta_pdf,
    impresa,
    confirmar_impresion,
    usuario,
  } = req.body;

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const actual = await client.query(
      `
      SELECT *
      FROM guias_envio
      WHERE id = $1
      `,
      [id],
    );

    if (actual.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        ok: false,
        error: "Guía no encontrada",
      });
    }

    const guiaActual = actual.rows[0];

    console.log("GUIA ACTUAL EN DB:", guiaActual);

    const medioEnvioFinal = (medio_envio ?? guiaActual.medio_envio ?? "RUTA")
      .trim()
      .toUpperCase();

    if (medioEnvioFinal !== "RUTA" && medioEnvioFinal !== "ENCOMIENDA") {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "medio_envio debe ser RUTA o ENCOMIENDA",
      });
    }

    if (
      medioEnvioFinal === "ENCOMIENDA" &&
      !(numero_guia_externa ?? guiaActual.numero_guia_externa ?? "").trim()
    ) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "DEBES INGRESAR EL NÚMERO DE GUÍA EXTERNA",
      });
    }

    const confirmarImpresion = Boolean(confirmar_impresion);

    const result = await client.query(
      `
      UPDATE guias_envio
      SET
        direccion = $1,
        medio_envio = $2,
        numero_guia_externa = $3,
        observaciones = $4,
        ruta_pdf = $5,
        impresa = $6,
        updated_at = NOW()
      WHERE id = $7
      RETURNING *
      `,
      [
        (direccion ?? guiaActual.direccion ?? "").trim(),
        medioEnvioFinal,
        medioEnvioFinal === "ENCOMIENDA"
          ? (numero_guia_externa ?? guiaActual.numero_guia_externa ?? "").trim()
          : null,
        (observaciones ?? guiaActual.observaciones ?? "").trim() || null,
        ruta_pdf ?? guiaActual.ruta_pdf,
        confirmarImpresion
          ? true
          : typeof impresa === "boolean"
            ? impresa
            : guiaActual.impresa,
        id,
      ],
    );

    if (confirmarImpresion) {
      await client.query(
        `
        UPDATE registros_servicio
        SET estado = 'PENDIENTE_ENTREGA_RUTA'
        WHERE id = $1
        `,
        [guiaActual.ticket_id],
      );

      await client.query(
        `
        INSERT INTO historial_ticket (
          ticket_id,
          usuario,
          accion,
          estado,
          usuario_asignado
        )
        VALUES ($1, $2, $3, $4, $5)
        `,
        [
          guiaActual.ticket_id,
          (usuario || "FRONT DESK").trim().toUpperCase(),
          "IMPRESION_GUIA_ENVIO",
          "PENDIENTE_ENTREGA_RUTA",
          "FRONT DESK",
        ],
      );
    }

    await client.query("COMMIT");

    console.log("GUIA ACTUALIZADA EN DB:", result.rows[0]);

    res.json({
      ok: true,
      data: result.rows[0],
      estado_nuevo: confirmarImpresion ? "PENDIENTE_ENTREGA_RUTA" : null,
      usuario_asignado: confirmarImpresion ? "FRONT DESK" : null,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("ERROR ACTUALIZANDO GUIA:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  } finally {
    client.release();
  }
});

/* ==============================
   USUARIOS
============================== */

// LISTAR USUARIOS
app.get("/usuarios", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        u.id,
        u.nombre_completo,
        u.nombre_usuario,
        u.email,
        COALESCE(u.activo, TRUE) AS activo,
        COALESCE(
          json_agg(
            json_build_object(
              'id', r.id,
              'nombre_rol', r.nombre_rol
            )
          ) FILTER (WHERE r.id IS NOT NULL),
          '[]'
        ) AS roles
      FROM usuarios u
      LEFT JOIN usuarios_roles ur ON ur.usuario_id = u.id
      LEFT JOIN roles r ON r.id = ur.rol_id
      GROUP BY u.id, u.nombre_completo, u.nombre_usuario, u.email, u.activo
      ORDER BY u.id
    `);

    res.json(result.rows);
  } catch (error) {
    console.error("ERROR AL LISTAR USUARIOS:", error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// LISTAR ROLES
app.get("/roles", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, nombre_rol
      FROM roles
      WHERE id <> 99
      ORDER BY id
    `);

    res.json(result.rows);
  } catch (error) {
    console.error("ERROR AL LISTAR ROLES:", error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

// CREAR USUARIO
app.post("/usuarios", async (req, res) => {
  const {
    nombre_completo,
    nombre_usuario,
    email,
    password,
    roles = [],
  } = req.body;

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const nuevoUsuario = await client.query(
      `
      INSERT INTO usuarios (nombre_completo, nombre_usuario, email, password_hash, activo)
      VALUES ($1, $2, $3, $4, TRUE)
      RETURNING id, nombre_completo, nombre_usuario, email, activo
      `,
      [nombre_completo, nombre_usuario, email, password],
    );

    const usuarioId = nuevoUsuario.rows[0].id;

    // insertar todos los roles seleccionados
    for (const rolId of roles) {
      await client.query(
        `
        INSERT INTO usuarios_roles (usuario_id, rol_id)
        VALUES ($1, $2)
        `,
        [usuarioId, rolId],
      );
    }

    await client.query("COMMIT");

    res.json({
      ok: true,
      data: nuevoUsuario.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("ERROR AL CREAR USUARIO:", error);
    res.status(500).json({ ok: false, error: error.message });
  } finally {
    client.release();
  }
});

// ACTUALIZAR USUARIO Y ROL
app.put("/usuarios/:id", async (req, res) => {
  const { id } = req.params;
  const {
    nombre_completo,
    nombre_usuario,
    email,
    password,
    activo = true,
    roles = [],
  } = req.body;

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    if (password && password.trim() !== "") {
      await client.query(
        `
        UPDATE usuarios
        SET nombre_completo = $1,
            nombre_usuario = $2,
            email = $3,
            password_hash = $4,
            activo = $5
        WHERE id = $6
        `,
        [nombre_completo, nombre_usuario, email, password, activo, id],
      );
    } else {
      await client.query(
        `
        UPDATE usuarios
        SET nombre_completo = $1,
            nombre_usuario = $2,
            email = $3,
            activo = $4
        WHERE id = $5
        `,
        [nombre_completo, nombre_usuario, email, activo, id],
      );
    }

    await client.query(
      `
      DELETE FROM usuarios_roles
      WHERE usuario_id = $1
      `,
      [id],
    );

    for (const rolId of roles) {
      await client.query(
        `
        INSERT INTO usuarios_roles (usuario_id, rol_id)
        VALUES ($1, $2)
        `,
        [id, rolId],
      );
    }

    await client.query("COMMIT");

    res.json({ ok: true });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("ERROR AL ACTUALIZAR USUARIO:", error);
    res.status(500).json({ ok: false, error: error.message });
  } finally {
    client.release();
  }
});

app.put("/usuarios/:id/desactivar", async (req, res) => {
  const { id } = req.params;

  try {
    await pool.query(
      `
      UPDATE usuarios
      SET activo = FALSE
      WHERE id = $1
      `,
      [id],
    );

    res.json({ ok: true });
  } catch (error) {
    console.error("ERROR AL DESACTIVAR USUARIO:", error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.put("/usuarios/:id/reactivar", async (req, res) => {
  const { id } = req.params;

  try {
    await pool.query(
      `
      UPDATE usuarios
      SET activo = TRUE
      WHERE id = $1
      `,
      [id],
    );

    res.json({ ok: true });
  } catch (error) {
    console.error("ERROR AL REACTIVAR USUARIO:", error);
    res.status(500).json({ ok: false, error: error.message });
  }
});

/* ==============================
   CARGA DE REPUESTOS
============================== */
app.get("/test-repuestos", (req, res) => {
  res.send(`
    <h2>Subir CSV de Repuestos</h2>
    <form action="/api/repuestos/upload-csv" method="post" enctype="multipart/form-data">
      <input type="file" name="file" />
      <button type="submit">Subir CSV</button>
    </form>
  `);
});

/* ==============================
   REGISTRAR PAGO (CAJA)
============================== */

app.post("/ticket/:id/registrar-pago", async (req, res) => {
  const { id } = req.params;
  const { numero_factura, usuario, monto_pagado } = req.body;

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const ticketResult = await client.query(
      `
      SELECT
        rs.id,
        rs.estado,
        rs.tecnico_asignado_id,
        rs.porcentaje_pagado,
        rs.tipo_salida,
        ht.estado AS estado_historial
      FROM registros_servicio rs
      LEFT JOIN LATERAL (
        SELECT estado
        FROM historial_ticket
        WHERE ticket_id = rs.id
        ORDER BY fecha DESC, id DESC
        LIMIT 1
      ) ht ON true
      WHERE rs.id = $1
      `,
      [id],
    );

    if (ticketResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        ok: false,
        error: "Ticket no encontrado",
      });
    }

    const ticket = ticketResult.rows[0];

    const estadoActual = normalizarEstado(
      ticket.estado_historial || ticket.estado || "RECIBIDO",
    );

    if (
      estadoActual !== "PENDIENTE_PAGO" &&
      estadoActual !== "PENDIENTE_NOTA_CREDITO"
    ) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: `El ticket no está en un estado válido para CAJA. Estado actual: ${estadoActual}`,
      });
    }

    if (!numero_factura || String(numero_factura).trim() === "") {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "Número de factura requerido",
      });
    }

    if (estadoActual === "PENDIENTE_NOTA_CREDITO") {
      await client.query(
        `
        INSERT INTO pagos (
          ticket_id,
          numero_factura,
          monto_pagado,
          creado_por,
          created_at
        )
        VALUES ($1,$2,$3,$4,NOW())
        `,
        [
          id,
          String(numero_factura).trim(),
          0,
          (usuario || "CAJA").trim().toUpperCase(),
        ],
      );

      await client.query(
        `
        UPDATE registros_servicio
        SET estado = 'PENDIENTE_TRASLADO'
        WHERE id = $1
        `,
        [id],
      );

      await client.query(
        `
        INSERT INTO historial_ticket
        (ticket_id, usuario, accion, estado, usuario_asignado)
        VALUES ($1,$2,$3,$4,$5)
        `,
        [
          id,
          (usuario || "CAJA").trim().toUpperCase(),
          `NOTA_CREDITO_REGISTRADA - NC ${String(numero_factura).trim()}`,
          "PENDIENTE_TRASLADO",
          "OPERACIONES",
        ],
      );

      await client.query("COMMIT");

      return res.json({
        ok: true,
        estado_nuevo: "PENDIENTE_TRASLADO",
        usuario_asignado: "OPERACIONES",
        tiene_repuestos: false,
      });
    }

    const montoPagadoNum = Number(monto_pagado || 0);

    if (!montoPagadoNum || montoPagadoNum <= 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "Monto pagado requerido",
      });
    }

    const pagosPreviosResult = await client.query(
      `
      SELECT
        COUNT(*) AS total_pagos,
        COALESCE(SUM(monto_pagado), 0) AS total_pagado
      FROM pagos
      WHERE ticket_id = $1
      `,
      [id],
    );

    const totalPagosPrevios = Number(
      pagosPreviosResult.rows[0]?.total_pagos || 0,
    );
    const totalPagadoPrevio = Number(
      pagosPreviosResult.rows[0]?.total_pagado || 0,
    );

    if (totalPagosPrevios >= 2) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "EL TICKET YA TIENE LOS 2 PAGOS PERMITIDOS",
      });
    }

    const cotizacionResult = await client.query(
      `
      SELECT total
      FROM cotizaciones
      WHERE ticket_id = $1
      ORDER BY updated_at DESC, id DESC
      LIMIT 1
      `,
      [id],
    );

    if (cotizacionResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "NO EXISTE COTIZACIÓN PARA ESTE TICKET",
      });
    }

    const totalCotizacion = Number(cotizacionResult.rows[0]?.total || 0);

    if (totalCotizacion <= 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "EL TOTAL DE LA COTIZACIÓN ES INVÁLIDO",
      });
    }

    const totalPagadoNuevo = totalPagadoPrevio + montoPagadoNum;

    if (totalPagadoNuevo > totalCotizacion) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "EL MONTO PAGADO EXCEDE EL TOTAL DE LA COTIZACIÓN",
      });
    }

    const porcentajePagado = Number(
      ((totalPagadoNuevo / totalCotizacion) * 100).toFixed(2),
    );

    if (totalPagosPrevios === 0 && porcentajePagado < 50) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "EL PRIMER PAGO DEBE CUBRIR AL MENOS 50%",
      });
    }

    if (totalPagosPrevios === 1 && porcentajePagado < 100) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "EL SEGUNDO PAGO DEBE COMPLETAR EL 100%",
      });
    }

    await client.query(
      `
      INSERT INTO pagos (
        ticket_id,
        numero_factura,
        monto_pagado,
        creado_por,
        created_at
      )
      VALUES ($1,$2,$3,$4,NOW())
      `,
      [
        id,
        String(numero_factura).trim(),
        montoPagadoNum,
        (usuario || "CAJA").trim().toUpperCase(),
      ],
    );

    await client.query(
      `
      UPDATE registros_servicio
      SET porcentaje_pagado = $1
      WHERE id = $2
      `,
      [porcentajePagado, id],
    );

    const repuestosResult = await client.query(
      `
      SELECT COUNT(*) AS total
      FROM solicitudes_repuestos
      WHERE ticket_id = $1
      `,
      [id],
    );

    const tieneRepuestos = Number(repuestosResult.rows[0]?.total || 0) > 0;

    let nuevoEstado = "EN_PROCESO";
    let usuarioAsignado = "TECNICO";

    if (totalPagosPrevios === 0) {
      nuevoEstado = tieneRepuestos ? "PENDIENTE_REPUESTOS" : "EN_PROCESO";

      if (tieneRepuestos) {
        usuarioAsignado = "REPUESTOS";
      } else {
        const tecnicoResult = await client.query(
          `
      SELECT u.nombre_completo
      FROM registros_servicio rs
      LEFT JOIN usuarios u ON u.id = rs.tecnico_asignado_id
      WHERE rs.id = $1
      LIMIT 1
      `,
          [id],
        );

        if (
          tecnicoResult.rows.length > 0 &&
          tecnicoResult.rows[0].nombre_completo
        ) {
          usuarioAsignado = tecnicoResult.rows[0].nombre_completo
            .trim()
            .toUpperCase();
        }
      }
    } else {
      if (!ticket.tipo_salida) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          ok: false,
          error: "NO EXISTE TIPO DE SALIDA DEFINIDO PARA EL PAGO FINAL",
        });
      }

      const tipoSalida = String(ticket.tipo_salida).trim().toUpperCase();

      if (tipoSalida === "RUTA") {
        nuevoEstado = "PENDIENTE_ENTREGA_RUTA";
      } else {
        nuevoEstado = "PENDIENTE_ENTREGA";
      }

      usuarioAsignado = "FRONT DESK";
    }

    await client.query(
      `
      UPDATE registros_servicio
      SET estado = $1
      WHERE id = $2
      `,
      [nuevoEstado, id],
    );

    await client.query(
      `
      INSERT INTO historial_ticket
      (ticket_id, usuario, accion, estado, usuario_asignado)
      VALUES ($1,$2,$3,$4,$5)
      `,
      [
        id,
        (usuario || "CAJA").trim().toUpperCase(),
        `PAGO_REGISTRADO - FACTURA ${String(numero_factura).trim()} - MONTO ${montoPagadoNum}`,
        nuevoEstado,
        usuarioAsignado,
      ],
    );

    await client.query("COMMIT");

    res.json({
      ok: true,
      estado_nuevo: nuevoEstado,
      usuario_asignado: usuarioAsignado,
      tiene_repuestos: tieneRepuestos,
      porcentaje_pagado: porcentajePagado,
      total_pagado: totalPagadoNuevo,
      total_cotizacion: totalCotizacion,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("ERROR REGISTRANDO PAGO:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  } finally {
    client.release();
  }
});

/* ==============================
   API COTIZACIONES
============================== */

app.post("/cotizaciones", async (req, res) => {
  try {
    const { ticket_id, mano_obra, observaciones, items, usuario } = req.body;

    if (!ticket_id) {
      return res.status(400).json({ error: "ticket_id requerido" });
    }

    if (!mano_obra || Number(mano_obra) <= 0) {
      return res.status(400).json({ error: "mano_obra inválida" });
    }

    const itemsList = Array.isArray(items) ? items : [];

    let subtotal_repuestos = 0;

    for (const item of itemsList) {
      const total =
        Number(item.cantidad || 0) * Number(item.precio_unitario || 0);
      subtotal_repuestos += total;
    }

    const subtotal = subtotal_repuestos + Number(mano_obra);
    const impuesto = subtotal * 0.13;
    const total = subtotal + impuesto;

    const existing = await pool.query(
      "SELECT * FROM cotizaciones WHERE ticket_id = $1",
      [ticket_id],
    );

    let cotizacion_id;

    if (existing.rows.length > 0) {
      const update = await pool.query(
        `
        UPDATE cotizaciones
        SET
          mano_obra = $1,
          subtotal_repuestos = $2,
          subtotal = $3,
          impuesto = $4,
          total = $5,
          observaciones = $6,
          updated_at = NOW()
        WHERE ticket_id = $7
        RETURNING *
        `,
        [
          mano_obra,
          subtotal_repuestos,
          subtotal,
          impuesto,
          total,
          observaciones || "",
          ticket_id,
        ],
      );

      cotizacion_id = update.rows[0].id;

      await pool.query(
        "DELETE FROM cotizacion_items WHERE cotizacion_id = $1",
        [cotizacion_id],
      );
    } else {
      const numero = await generarNumeroCotizacion();

      const insert = await pool.query(
        `
        INSERT INTO cotizaciones (
          ticket_id,
          numero_cotizacion,
          mano_obra,
          subtotal_repuestos,
          subtotal,
          impuesto,
          total,
          observaciones,
          creada_por
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        RETURNING *
        `,
        [
          ticket_id,
          numero,
          mano_obra,
          subtotal_repuestos,
          subtotal,
          impuesto,
          total,
          observaciones || "",
          usuario || "ASISTENTE",
        ],
      );

      cotizacion_id = insert.rows[0].id;
    }

    for (const item of itemsList) {
      const total_linea =
        Number(item.cantidad || 0) * Number(item.precio_unitario || 0);

      await pool.query(
        `
        INSERT INTO cotizacion_items (
          cotizacion_id,
          codigo,
          descripcion,
          cantidad,
          precio_unitario,
          total_linea
        )
        VALUES ($1,$2,$3,$4,$5,$6)
        `,
        [
          cotizacion_id,
          item.codigo || "",
          item.descripcion || "",
          item.cantidad || 1,
          item.precio_unitario || 0,
          total_linea,
        ],
      );
    }

    res.json({
      ok: true,
      cotizacion_id,
      subtotal,
      impuesto,
      total,
    });
  } catch (error) {
    console.error("ERROR /cotizaciones:", error);
    res.status(500).json({ error: "Error guardando cotización" });
  }
});

app.get("/cotizaciones/ticket/:ticketId", async (req, res) => {
  const { ticketId } = req.params;

  try {
    const result = await pool.query(
      `
      SELECT *
      FROM cotizaciones
      WHERE ticket_id = $1
      ORDER BY updated_at DESC, id DESC
      LIMIT 1
      `,
      [ticketId],
    );

    if (result.rows.length === 0) {
      return res.json({ ok: true, data: null });
    }

    res.json({ ok: true, data: result.rows[0] });
  } catch (error) {
    console.error("Error obteniendo cotización:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  }
});

app.get("/cotizaciones/ticket/:ticketId", async (req, res) => {
  try {
    const { ticketId } = req.params;

    const cotizacionResult = await pool.query(
      `
      SELECT *
      FROM cotizaciones
      WHERE ticket_id = $1
      LIMIT 1
      `,
      [ticketId],
    );

    if (cotizacionResult.rows.length === 0) {
      return res.json({
        ok: true,
        data: null,
      });
    }

    const cotizacion = cotizacionResult.rows[0];

    const itemsResult = await pool.query(
      `
      SELECT *
      FROM cotizacion_items
      WHERE cotizacion_id = $1
      ORDER BY id ASC
      `,
      [cotizacion.id],
    );

    res.json({
      ok: true,
      data: {
        ...cotizacion,
        items: itemsResult.rows,
      },
    });
  } catch (error) {
    console.error("ERROR OBTENIENDO COTIZACION:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  }
});

app.put("/cotizaciones/:id/enviar", async (req, res) => {
  const { id } = req.params;
  const { usuario } = req.body;

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const cotizacionResult = await client.query(
      `
      SELECT *
      FROM cotizaciones
      WHERE id = $1
      `,
      [id],
    );

    if (cotizacionResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        ok: false,
        error: "Cotización no encontrada",
      });
    }

    const cotizacion = cotizacionResult.rows[0];

    if (!cotizacion.mano_obra || Number(cotizacion.mano_obra) <= 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "La cotización debe tener mano de obra válida",
      });
    }

    if (!cotizacion.total || Number(cotizacion.total) <= 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "La cotización debe tener un total válido",
      });
    }

    await client.query(
      `
      UPDATE cotizaciones
      SET
        estado = 'ENVIADA',
        updated_at = NOW()
      WHERE id = $1
      `,
      [id],
    );

    await client.query(
      `
      UPDATE registros_servicio
      SET estado = 'COTIZACION_ENVIADA'
      WHERE id = $1
      `,
      [cotizacion.ticket_id],
    );

    await client.query(
      `
      INSERT INTO historial_ticket
      (ticket_id, usuario, accion, estado, usuario_asignado)
      VALUES ($1,$2,$3,$4,$5)
      `,
      [
        cotizacion.ticket_id,
        (usuario || "ASISTENTE").trim().toUpperCase(),
        "COTIZACION_ENVIADA_CLIENTE",
        "COTIZACION_ENVIADA",
        "ASISTENTE",
      ],
    );

    await client.query("COMMIT");

    res.json({
      ok: true,
      estado_nuevo: "COTIZACION_ENVIADA",
      ticket_id: cotizacion.ticket_id,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("ERROR ENVIANDO COTIZACION:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  } finally {
    client.release();
  }
});

app.put("/cotizaciones/:id/respuesta", async (req, res) => {
  const { id } = req.params;
  const { respuesta, numero_proforma, usuario, usuario_asignado } = req.body;

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const cotizacionResult = await client.query(
      `
      SELECT *
      FROM cotizaciones
      WHERE id = $1
      `,
      [id],
    );

    if (cotizacionResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        ok: false,
        error: "Cotización no encontrada",
      });
    }

    const cotizacion = cotizacionResult.rows[0];
    const respuestaNormalizada = String(respuesta || "")
      .trim()
      .toUpperCase();

    if (
      respuestaNormalizada !== "APROBADA" &&
      respuestaNormalizada !== "RECHAZADA"
    ) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        ok: false,
        error: "Respuesta inválida",
      });
    }

    if (respuestaNormalizada === "APROBADA") {
      if (!numero_proforma || String(numero_proforma).trim() === "") {
        await client.query("ROLLBACK");
        return res.status(400).json({
          ok: false,
          error: "Debes indicar el número de proforma",
        });
      }

      await client.query(
        `
        UPDATE cotizaciones
        SET
          estado = 'APROBADA',
          numero_proforma = $1,
          updated_at = NOW()
        WHERE id = $2
        `,
        [String(numero_proforma).trim(), id],
      );

      await client.query(
        `
        UPDATE registros_servicio
        SET estado = 'PENDIENTE_PAGO'
        WHERE id = $1
        `,
        [cotizacion.ticket_id],
      );

      await client.query(
        `
        INSERT INTO historial_ticket
        (ticket_id, usuario, accion, estado, usuario_asignado)
        VALUES ($1,$2,$3,$4,$5)
        `,
        [
          cotizacion.ticket_id,
          (usuario || "ASISTENTE").trim().toUpperCase(),
          `COTIZACION_APROBADA - PROFORMA ${String(numero_proforma).trim()}`,
          "PENDIENTE_PAGO",
          (usuario_asignado || "").trim().toUpperCase(),
        ],
      );

      await client.query("COMMIT");

      return res.json({
        ok: true,
        respuesta: "APROBADA",
        estado_nuevo: "PENDIENTE_PAGO",
        usuario_asignado: (usuario_asignado || "").trim().toUpperCase(),
      });
    }

    await client.query(
      `
      UPDATE cotizaciones
      SET
        estado = 'RECHAZADA',
        updated_at = NOW()
      WHERE id = $1
      `,
      [id],
    );

    await client.query(
      `
      UPDATE registros_servicio
      SET estado = 'COTIZACION_RECHAZADA'
      WHERE id = $1
      `,
      [cotizacion.ticket_id],
    );

    await client.query(
      `
      INSERT INTO historial_ticket
      (ticket_id, usuario, accion, estado, usuario_asignado)
      VALUES ($1,$2,$3,$4,$5)
      `,
      [
        cotizacion.ticket_id,
        (usuario || "ASISTENTE").trim().toUpperCase(),
        "COTIZACION_RECHAZADA_CLIENTE",
        "COTIZACION_RECHAZADA",
        "TECNICO",
      ],
    );

    await client.query("COMMIT");

    return res.json({
      ok: true,
      respuesta: "RECHAZADA",
      estado_nuevo: "COTIZACION_RECHAZADA",
      usuario_asignado: "TECNICO",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("ERROR RESPUESTA COTIZACION:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  } finally {
    client.release();
  }
});

app.get("/api/reportes/garantia/exportar", async (req, res) => {
  try {
    const { marca, modoFecha, mes, anio, desde, hasta } = req.query;

    if (!marca) {
      return res.status(400).json({ ok: false, error: "Falta marca" });
    }

    if (!modoFecha || !["MES_ANIO", "RANGO"].includes(String(modoFecha))) {
      return res.status(400).json({ ok: false, error: "modoFecha inválido" });
    }

    let fechaInicio = null;
    let fechaFin = null;

    if (modoFecha === "MES_ANIO") {
      if (!mes || !anio) {
        return res.status(400).json({ ok: false, error: "Faltan mes y/o año" });
      }

      fechaInicio = `${anio}-${String(mes).padStart(2, "0")}-01`;

      const yearNum = Number(anio);
      const monthNum = Number(mes);
      const ultimoDia = new Date(yearNum, monthNum, 0).getDate();

      fechaFin = `${anio}-${String(mes).padStart(2, "0")}-${String(
        ultimoDia,
      ).padStart(2, "0")}`;
    } else {
      if (!desde || !hasta) {
        return res
          .status(400)
          .json({ ok: false, error: "Faltan desde y/o hasta" });
      }

      fechaInicio = desde;
      fechaFin = hasta;
    }

    let filtroMarcaSQL = "";
    const params = [fechaInicio, fechaFin];
    let paramIndex = 3;

    if (String(marca).toUpperCase() === "HOTECHE") {
      filtroMarcaSQL = `AND UPPER(COALESCE(rs.brand, '')) = 'HOTECHE'`;
    } else if (String(marca).toUpperCase() === "YATO") {
      filtroMarcaSQL = `AND UPPER(COALESCE(rs.brand, '')) = 'YATO'`;
    } else if (String(marca).toUpperCase() === "CARBONE") {
      filtroMarcaSQL = `
        AND UPPER(COALESCE(rs.brand, '')) NOT IN ('HOTECHE', 'YATO')
      `;
    } else {
      return res.status(400).json({ ok: false, error: "Marca inválida" });
    }

    const sql = `
      WITH cierres AS (
        SELECT
          ht.ticket_id,
          ht.estado,
          ht.fecha::date AS fecha_cierre_reporte
        FROM historial_ticket ht
        WHERE ht.estado IN ('REPARACION_FINALIZADA', 'IRREPARABLE_APROBADO')
      ),
      cierres_filtrados AS (
        SELECT DISTINCT ON (c.ticket_id)
          c.ticket_id,
          c.estado,
          c.fecha_cierre_reporte
        FROM cierres c
        WHERE c.fecha_cierre_reporte BETWEEN $1::date AND $2::date
        ORDER BY c.ticket_id, c.fecha_cierre_reporte DESC
      )
      SELECT
        rs.id,
        rs.brand,
        rs.product_code,
        rs.serial_number,
        rs.producto_descripcion,
        rs.falla,
        rs.tipo_servicio,
        rs.decision_tecnica,
        (
          EXISTS (
            SELECT 1
            FROM movimientos_repuestos mr
            WHERE mr.ticket_id = rs.id
              AND mr.tipo_movimiento = 'SALIDA_TICKET'
          )
          OR EXISTS (
            SELECT 1
            FROM solicitudes_repuestos sr
            WHERE sr.ticket_id = rs.id
              AND UPPER(TRIM(COALESCE(sr.estado_preparacion, ''))) = 'USADO'
          )
        ) AS usa_repuestos_real,
        rs.foto_equipo_url,
        cf.estado AS estado_cierre,
        cf.fecha_cierre_reporte,
        TO_CHAR(cf.fecha_cierre_reporte, 'YYYY-MM') AS claim_month,
        (
          SELECT d.diagnostico
          FROM diagnosticos d
          WHERE d.ticket_id = rs.id
            AND d.diagnostico IS NOT NULL
            AND TRIM(d.diagnostico) <> ''
          ORDER BY d.id DESC
          LIMIT 1
        ) AS diagnostico
      FROM cierres_filtrados cf
      INNER JOIN registros_servicio rs
        ON rs.id = cf.ticket_id
      WHERE UPPER(
        TRANSLATE(COALESCE(rs.tipo_servicio, ''), 'ÁÉÍÓÚáéíóú', 'AEIOUaeiou')
      ) = 'GARANTIA'
      ${filtroMarcaSQL}
      ORDER BY cf.fecha_cierre_reporte DESC, rs.id DESC
    `;

    const { rows } = await pool.query(sql, params);

    const data = rows.map((row) => {
      let solucion = "REPARACION SIN REPUESTOS";

      if (
        String(row.decision_tecnica || "").toUpperCase() === "IRREPARABLE" ||
        String(row.estado_cierre || "").toUpperCase() === "IRREPARABLE_APROBADO"
      ) {
        solucion = "IRREPARABLE";
      } else if (row.usa_repuestos_real === true) {
        solucion = "REPARACION CON REPUESTOS";
      }

      return {
        ...row,
        solucion,
      };
    });

    const workbook = new ExcelJS.Workbook();
    const wsResumen = workbook.addWorksheet("Resumen");
    const wsDetalle = workbook.addWorksheet("Detalle");

    wsResumen.columns = [
      { header: "TIPO", key: "tipo", width: 30 },
      { header: "VALOR", key: "valor", width: 40 },
      { header: "CANTIDAD", key: "cantidad", width: 15 },
    ];

    wsDetalle.columns = [
      { header: "# ORDEN ZOHO", key: "orden", width: 16 },
      { header: "CLAIM MONTH", key: "claim_month", width: 14 },
      { header: "TIPO DE LLAMADA", key: "tipo_llamada", width: 18 },
      { header: "MARCA", key: "brand", width: 14 },
      { header: "CODIGO DE EQUIPO", key: "product_code", width: 20 },
      { header: "NUMERO DE SERIE", key: "serial_number", width: 22 },
      {
        header: "DESCRIPCION DE EQUIPO",
        key: "producto_descripcion",
        width: 32,
      },
      { header: "ISSUE", key: "falla", width: 32 },
      { header: "DIAGNOSTICO", key: "diagnostico", width: 35 },
      { header: "SOLUCION", key: "solucion", width: 28 },
      { header: "FECHA CIERRE", key: "fecha_cierre_reporte", width: 16 },
      { header: "FOTO EQUIPO", key: "foto_equipo", width: 18 },
    ];

    wsDetalle.getRow(1).height = 24;

    data.forEach((item) => {
      const row = wsDetalle.addRow({
        orden: item.id,
        claim_month: item.claim_month || "",
        tipo_llamada: "GARANTIA",
        brand: item.brand || "",
        product_code: item.product_code || "",
        serial_number: item.serial_number || "",
        producto_descripcion: item.producto_descripcion || "",
        falla: item.falla || "",
        diagnostico: item.diagnostico || "",
        solucion: item.solucion || "",
        fecha_cierre_reporte: item.fecha_cierre_reporte || "",
        foto_equipo: "",
      });

      row.height = 90;
      row.alignment = { vertical: "middle" };
    });

    for (let i = 0; i < data.length; i++) {
      const item = data[i];
      const excelRowNumber = i + 2;

      if (!item.foto_equipo_url) continue;

      const relativeUrl = String(item.foto_equipo_url).trim();
      let relativePath = relativeUrl;

      if (relativePath.startsWith("http://localhost:3001")) {
        relativePath = relativePath.replace("http://localhost:3001", "");
      }

      if (relativePath.startsWith("/")) {
        relativePath = relativePath.slice(1);
      }

      const absolutePath = path.join(__dirname, relativePath);

      if (!fs.existsSync(absolutePath)) continue;

      const extension = path
        .extname(absolutePath)
        .replace(".", "")
        .toLowerCase();
      if (!["png", "jpg", "jpeg"].includes(extension)) continue;

      const imageId = workbook.addImage({
        filename: absolutePath,
        extension: extension === "jpg" ? "jpeg" : extension,
      });

      wsDetalle.addImage(imageId, {
        tl: { col: 11 + 0.15, row: excelRowNumber - 1 + 0.15 },
        ext: { width: 110, height: 80 },
      });
    }

    wsDetalle.eachRow((row, rowNumber) => {
      row.eachCell((cell) => {
        cell.alignment = {
          vertical: "middle",
          horizontal: rowNumber === 1 ? "center" : "left",
          wrapText: true,
        };

        cell.border = {
          top: { style: "thin", color: { argb: "FFD9E2F3" } },
          left: { style: "thin", color: { argb: "FFD9E2F3" } },
          bottom: { style: "thin", color: { argb: "FFD9E2F3" } },
          right: { style: "thin", color: { argb: "FFD9E2F3" } },
        };

        if (rowNumber === 1) {
          cell.font = { bold: true };
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFEAF3F6" },
          };
        }
      });
    });

    const resumenSolucion = {};
    const resumenCodigo = {};

    for (const item of data) {
      resumenSolucion[item.solucion] =
        (resumenSolucion[item.solucion] || 0) + 1;

      const codigo = item.product_code || "SIN_CODIGO";
      resumenCodigo[codigo] = (resumenCodigo[codigo] || 0) + 1;
    }

    wsResumen.addRow(["RESUMEN POR SOLUCION", "", ""]);
    Object.entries(resumenSolucion).forEach(([solucion, cantidad]) => {
      wsResumen.addRow(["SOLUCION", solucion, cantidad]);
    });

    wsResumen.addRow([]);
    wsResumen.addRow(["RESUMEN POR CODIGO DE EQUIPO", "", ""]);
    Object.entries(resumenCodigo).forEach(([codigo, cantidad]) => {
      wsResumen.addRow(["CODIGO", codigo, cantidad]);
    });

    wsResumen.eachRow((row, rowNumber) => {
      row.eachCell((cell) => {
        cell.alignment = { vertical: "middle", wrapText: true };
        cell.border = {
          top: { style: "thin", color: { argb: "FFD9E2F3" } },
          left: { style: "thin", color: { argb: "FFD9E2F3" } },
          bottom: { style: "thin", color: { argb: "FFD9E2F3" } },
          right: { style: "thin", color: { argb: "FFD9E2F3" } },
        };

        if (rowNumber === 1 || String(cell.value || "").includes("RESUMEN")) {
          cell.font = { bold: true };
        }
      });
    });

    let nombreArchivo = "GARANTIA.xlsx";

    if (modoFecha === "MES_ANIO") {
      nombreArchivo = `${String(marca).toUpperCase()} ${anio}-${String(mes).padStart(2, "0")}.xlsx`;
    } else {
      nombreArchivo = `${String(marca).toUpperCase()} ${fechaInicio} a ${fechaFin}.xlsx`;
    }

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${nombreArchivo}"`,
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error("Error exportando reporte garantía:", error);
    return res
      .status(500)
      .json({ ok: false, error: "Error generando reporte garantía" });
  }
});

app.get("/api/reportes/garantia/preview", async (req, res) => {
  try {
    const { marca, modoFecha, mes, anio, desde, hasta } = req.query;

    if (!marca) {
      return res.status(400).json({ ok: false, error: "Falta marca" });
    }

    if (!modoFecha || !["MES_ANIO", "RANGO"].includes(String(modoFecha))) {
      return res.status(400).json({ ok: false, error: "modoFecha inválido" });
    }

    let fechaInicio = null;
    let fechaFin = null;

    if (modoFecha === "MES_ANIO") {
      if (!mes || !anio) {
        return res.status(400).json({ ok: false, error: "Faltan mes y/o año" });
      }

      fechaInicio = `${anio}-${String(mes).padStart(2, "0")}-01`;

      const yearNum = Number(anio);
      const monthNum = Number(mes);
      const ultimoDia = new Date(yearNum, monthNum, 0).getDate();

      fechaFin = `${anio}-${String(mes).padStart(2, "0")}-${String(
        ultimoDia,
      ).padStart(2, "0")}`;
    } else {
      if (!desde || !hasta) {
        return res
          .status(400)
          .json({ ok: false, error: "Faltan desde y/o hasta" });
      }

      fechaInicio = desde;
      fechaFin = hasta;
    }

    let filtroMarcaSQL = "";

    if (String(marca).toUpperCase() === "HOTECHE") {
      filtroMarcaSQL = `AND UPPER(COALESCE(rs.brand, '')) = 'HOTECHE'`;
    } else if (String(marca).toUpperCase() === "YATO") {
      filtroMarcaSQL = `AND UPPER(COALESCE(rs.brand, '')) = 'YATO'`;
    } else if (String(marca).toUpperCase() === "CARBONE") {
      filtroMarcaSQL = `
        AND UPPER(COALESCE(rs.brand, '')) NOT IN ('HOTECHE', 'YATO')
      `;
    } else {
      return res.status(400).json({ ok: false, error: "Marca inválida" });
    }

    const sql = `
      WITH cierres AS (
        SELECT
          ht.ticket_id,
          ht.estado,
          ht.fecha::date AS fecha_cierre_reporte
        FROM historial_ticket ht
        WHERE ht.estado IN ('REPARACION_FINALIZADA', 'IRREPARABLE_APROBADO')
      ),
      cierres_filtrados AS (
        SELECT DISTINCT ON (c.ticket_id)
          c.ticket_id,
          c.estado,
          c.fecha_cierre_reporte
        FROM cierres c
        WHERE c.fecha_cierre_reporte BETWEEN $1::date AND $2::date
        ORDER BY c.ticket_id, c.fecha_cierre_reporte DESC
      )
            SELECT
        rs.id,
        TO_CHAR(cf.fecha_cierre_reporte, 'YYYY-MM') AS claim_month,
        'GARANTIA' AS tipo_llamada,
        rs.brand,
        rs.product_code,
        rs.serial_number,
        rs.producto_descripcion,
        rs.falla,
        (
          SELECT d.diagnostico
          FROM diagnosticos d
          WHERE d.ticket_id = rs.id
            AND d.diagnostico IS NOT NULL
            AND TRIM(d.diagnostico) <> ''
          ORDER BY d.id DESC
          LIMIT 1
        ) AS diagnostico,
        rs.decision_tecnica,
        (
          EXISTS (
            SELECT 1
            FROM movimientos_repuestos mr
            WHERE mr.ticket_id = rs.id
              AND mr.tipo_movimiento = 'SALIDA_TICKET'
          )
          OR EXISTS (
            SELECT 1
            FROM solicitudes_repuestos sr
            WHERE sr.ticket_id = rs.id
              AND UPPER(TRIM(COALESCE(sr.estado_preparacion, ''))) = 'USADO'
          )
        ) AS usa_repuestos_real,
        rs.foto_equipo_url,
        cf.estado AS estado_cierre,
        cf.fecha_cierre_reporte
      FROM cierres_filtrados cf
      INNER JOIN registros_servicio rs
        ON rs.id = cf.ticket_id
      WHERE UPPER(
        TRANSLATE(COALESCE(rs.tipo_servicio, ''), 'ÁÉÍÓÚáéíóú', 'AEIOUaeiou')
      ) = 'GARANTIA'
      ${filtroMarcaSQL}
      ORDER BY cf.fecha_cierre_reporte DESC, rs.id DESC
    `;

    const { rows } = await pool.query(sql, [fechaInicio, fechaFin]);

    const data = rows.map((row) => {
      let solucion = "REPARACION SIN REPUESTOS";

      if (
        String(row.decision_tecnica || "").toUpperCase() === "IRREPARABLE" ||
        String(row.estado_cierre || "").toUpperCase() === "IRREPARABLE_APROBADO"
      ) {
        solucion = "IRREPARABLE";
      } else if (row.usa_repuestos_real === true) {
        solucion = "REPARACION CON REPUESTOS";
      }

      return {
        id: row.id,
        claim_month: row.claim_month || "",
        tipo_llamada: row.tipo_llamada || "GARANTIA",
        brand: row.brand || "",
        product_code: row.product_code || "",
        serial_number: row.serial_number || "",
        producto_descripcion: row.producto_descripcion || "",
        falla: row.falla || "",
        diagnostico: row.diagnostico || "",
        solucion,
        fecha_cierre_reporte: row.fecha_cierre_reporte || null,
        foto_equipo_url: row.foto_equipo_url || null,
      };
    });

    return res.json({
      ok: true,
      total: data.length,
      data,
    });
  } catch (error) {
    console.error("Error preview reporte garantía:", error);
    return res.status(500).json({
      ok: false,
      error: "Error consultando reporte garantía",
    });
  }
});

/* ==============================
   REPORTE PANAMA - PREVIEW
============================== */
app.get("/api/reportes/panama/preview", async (req, res) => {
  try {
    const { marca, modoFecha, mes, anio, desde, hasta } = req.query;

    if (!modoFecha || !["MES_ANIO", "RANGO"].includes(String(modoFecha))) {
      return res.status(400).json({ ok: false, error: "modoFecha inválido" });
    }

    let fechaInicio = null;
    let fechaFin = null;

    if (modoFecha === "MES_ANIO") {
      if (!mes || !anio) {
        return res.status(400).json({ ok: false, error: "Faltan mes y/o año" });
      }

      fechaInicio = `${anio}-${String(mes).padStart(2, "0")}-01`;

      const yearNum = Number(anio);
      const monthNum = Number(mes);
      const ultimoDia = new Date(yearNum, monthNum, 0).getDate();

      fechaFin = `${anio}-${String(mes).padStart(2, "0")}-${String(
        ultimoDia,
      ).padStart(2, "0")}`;
    } else {
      if (!desde || !hasta) {
        return res
          .status(400)
          .json({ ok: false, error: "Faltan desde y/o hasta" });
      }

      fechaInicio = desde;
      fechaFin = hasta;
    }

    const filtroMarcaSQL = `
      AND UPPER(COALESCE(rs.brand, '')) NOT IN ('HOTECHE', 'YATO')
    `;

    const sql = `
      WITH cierres AS (
        SELECT
          ht.ticket_id,
          ht.estado,
          ht.fecha::date AS fecha_cierre_reporte
        FROM historial_ticket ht
        WHERE ht.estado IN ('REPARACION_FINALIZADA', 'IRREPARABLE_APROBADO')
      ),
      cierres_filtrados AS (
        SELECT DISTINCT ON (c.ticket_id)
          c.ticket_id,
          c.estado,
          c.fecha_cierre_reporte
        FROM cierres c
        WHERE c.fecha_cierre_reporte BETWEEN $1::date AND $2::date
        ORDER BY c.ticket_id, c.fecha_cierre_reporte DESC
      ),
      tickets_validos AS (
        SELECT
          rs.id AS ticket_id,
          rs.product_code,
          rs.brand,
          (
            SELECT d.diagnostico
            FROM diagnosticos d
            WHERE d.ticket_id = rs.id
              AND d.diagnostico IS NOT NULL
              AND TRIM(d.diagnostico) <> ''
            ORDER BY d.id DESC
            LIMIT 1
          ) AS diagnostico,
          CASE
            WHEN
              UPPER(COALESCE(rs.decision_tecnica, '')) = 'IRREPARABLE'
              OR UPPER(COALESCE(cf.estado, '')) = 'IRREPARABLE_APROBADO'
            THEN 'IRREPARABLE'

            WHEN EXISTS (
              SELECT 1
              FROM movimientos_repuestos mr
              WHERE mr.ticket_id::text = rs.id::text
                AND mr.tipo_movimiento = 'SALIDA_TICKET'
            )
            THEN 'REPARACION CON REPUESTOS'

            ELSE 'REPARACION SIN REPUESTOS'
          END AS solucion,
          cf.fecha_cierre_reporte
        FROM cierres_filtrados cf
        INNER JOIN registros_servicio rs
          ON rs.id = cf.ticket_id
        WHERE UPPER(
          TRANSLATE(COALESCE(rs.tipo_servicio, ''), 'ÁÉÍÓÚáéíóú', 'AEIOUaeiou')
        ) = 'GARANTIA'
        ${filtroMarcaSQL}
        AND (
          UPPER(COALESCE(rs.decision_tecnica, '')) = 'IRREPARABLE'
          OR UPPER(COALESCE(cf.estado, '')) = 'IRREPARABLE_APROBADO'
          OR rs.usa_repuestos = true
        )
      )
      SELECT
        tv.ticket_id,
        tv.product_code,
        tv.brand,
        tv.diagnostico,
        tv.solucion,
        ri.codigo AS repuesto_codigo,
        mr.cantidad
      FROM tickets_validos tv
      LEFT JOIN movimientos_repuestos mr
        ON mr.ticket_id = tv.ticket_id
       AND mr.tipo_movimiento = 'SALIDA_TICKET'
      LEFT JOIN repuestos_inventario ri
        ON ri.id = mr.repuesto_id
      ORDER BY tv.ticket_id DESC, ri.codigo ASC
    `;

    const { rows } = await pool.query(sql, [fechaInicio, fechaFin]);

    return res.json({
      ok: true,
      total: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error("Error preview reporte panama:", error);
    return res.status(500).json({
      ok: false,
      error: "Error consultando reporte panama",
    });
  }
});

/* ==============================
   REPORTE GENERAL TICKETS
============================== */
app.get("/api/reportes/tickets-general", async (req, res) => {
  try {
    const { desde, hasta } = req.query;

    if (!desde || !hasta) {
      return res.status(400).json({
        ok: false,
        error: "Parámetros 'desde' y 'hasta' son requeridos",
      });
    }

    const result = await pool.query(
      `
      SELECT
        rs.id,
        rs.created_at,
        rs.cliente,
        rs.telefono,
        rs.cliente_email,
        rs.equipo,
        rs.serial_number,
        rs.tipo_salida,
        rs.brand,
        rs.tipo_servicio,
        rs.falla,
        rs.porcentaje_pagado,
        rs.decision_tecnica,
        COALESCE(ht.estado, rs.estado) AS estado_actual,
        COALESCE(u.nombre_completo, '') AS tecnico_asignado,
        (
          EXISTS (
            SELECT 1
            FROM movimientos_repuestos mr
            WHERE mr.ticket_id::text = rs.id::text
              AND mr.tipo_movimiento = 'SALIDA_TICKET'
          )
          OR EXISTS (
            SELECT 1
            FROM solicitudes_repuestos sr
            WHERE sr.ticket_id::text = rs.id::text
              AND UPPER(TRIM(COALESCE(sr.estado_preparacion, ''))) = 'USADO'
          )
        ) AS usa_repuestos_real,
        GREATEST(
          0,
          CURRENT_DATE - DATE(rs.created_at)
        ) AS dias_abierto,
        ht.fecha AS ultimo_movimiento_fecha
      FROM registros_servicio rs
      LEFT JOIN LATERAL (
        SELECT estado, fecha
        FROM historial_ticket
        WHERE ticket_id = rs.id
        ORDER BY fecha DESC, id DESC
        LIMIT 1
      ) ht ON true
      LEFT JOIN usuarios u
        ON u.id = rs.tecnico_asignado_id
      WHERE COALESCE(rs.activo, TRUE) = TRUE
        AND rs.created_at::date BETWEEN $1 AND $2
      ORDER BY rs.created_at DESC, rs.id DESC
      `,
      [desde, hasta],
    );

    const data = result.rows.map((row) => {
      let tipo_solucion = "REPARACION SIN REPUESTOS";

      if (
        String(row.decision_tecnica || "").toUpperCase() === "IRREPARABLE" ||
        String(row.estado_actual || "").toUpperCase() === "IRREPARABLE_APROBADO"
      ) {
        tipo_solucion = "IRREPARABLE";
      } else if (row.usa_repuestos_real === true) {
        tipo_solucion = "REPARACION CON REPUESTOS";
      }

      return {
        ...row,
        tipo_solucion,
      };
    });

    res.json({
      ok: true,
      data,
    });
  } catch (error) {
    console.error("ERROR REPORTE GENERAL TICKETS:", error);
    res.status(500).json({
      ok: false,
      error: error.message,
    });
  }
});

/* ==============================
   INICIAR SERVIDOR
============================== */

app.listen(3001, () => {
  console.log("Servidor backend corriendo en puerto 3001");
});
