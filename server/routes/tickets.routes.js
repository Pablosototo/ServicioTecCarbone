import express from "express";
import db from "../db/db.js";
import { TRANSICIONES, ROLES_ESTADO } from "../config/ticketEstados.js";

const router = express.Router();

router.patch("/:id/estado", async (req, res) => {

  const { id } = req.params;
  const { nuevoEstado } = req.body;
  const usuario = req.user;

  try {

    const result = await db.query(
      "SELECT estado FROM tickets WHERE id = $1",
      [id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ error: "Ticket no encontrado" });
    }

    const estadoActual = result.rows[0].estado;

    if (!TRANSICIONES[estadoActual]?.includes(nuevoEstado)) {
      return res.status(400).json({
        error: "Transición de estado no permitida"
      });
    }

    const permisosRol = ROLES_ESTADO[usuario.rol];

    if (permisosRol !== "ALL" && !permisosRol.includes(nuevoEstado)) {
      return res.status(403).json({
        error: "Rol no autorizado para este estado"
      });
    }

    await db.query(
      "UPDATE tickets SET estado = $1 WHERE id = $2",
      [nuevoEstado, id]
    );

    res.json({ success: true });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }

});

export default router;