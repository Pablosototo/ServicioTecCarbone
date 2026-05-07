const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Diagnostico = sequelize.define(
  "Diagnostico",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    ticketId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    tecnicoId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    diagnostico: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    requiereRepuestos: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    aprobadoCliente: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    estado: {
      type: DataTypes.STRING,
      defaultValue: "PENDIENTE",
    },
  },
  {
    tableName: "diagnosticos",
    timestamps: true,
  }
);

module.exports = Diagnostico;