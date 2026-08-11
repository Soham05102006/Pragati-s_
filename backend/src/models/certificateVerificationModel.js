import { DataTypes, Model } from "@sequelize/core";
import sequelize from "../../config/sequelize.js";

class CertificateVerification extends Model {}

CertificateVerification.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    certificateId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      columnName: "certificate_id",
    },
    certificateNumber: {
      type: DataTypes.STRING,
      allowNull: false,
      columnName: "certificate_number",
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "Pending",
    },
    verifierDetails: {
      type: DataTypes.TEXT,
      allowNull: true,
      columnName: "verifier_details",
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    verifiedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      columnName: "verified_at",
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: "CertificateVerification",
    tableName: "certificate_verifications",
    underscored: true,
    timestamps: true,
  },
);

export default CertificateVerification;
