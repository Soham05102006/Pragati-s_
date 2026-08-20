import { DataTypes, Model } from "@sequelize/core";
import sequelize from "../../config/sequelize.js";

class CertificateTemplate extends Model {}

CertificateTemplate.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    templateUrl: {
      type: DataTypes.TEXT,
      allowNull: true,
      columnName: "template_url",
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      columnName: "is_active",
      defaultValue: true,
    },
  },
  {
    sequelize,
    modelName: "CertificateTemplate",
    tableName: "certificate_templates",
    underscored: true,
    timestamps: true,
  },
);

export default CertificateTemplate;
