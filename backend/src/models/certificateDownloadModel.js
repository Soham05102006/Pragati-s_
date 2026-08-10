import { DataTypes, Model } from "@sequelize/core";
import sequelize from "../../config/sequelize.js";

class CertificateDownload extends Model {}

CertificateDownload.init(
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
      unique: true,
    },
    downloadCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      columnName: "download_count",
      defaultValue: 0,
    },
    lastDownloadedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      columnName: "last_downloaded_at",
    },
    downloadUrl: {
      type: DataTypes.TEXT,
      allowNull: true,
      columnName: "download_url",
    },
  },
  {
    sequelize,
    modelName: "CertificateDownload",
    tableName: "certificate_downloads",
    underscored: true,
    timestamps: true,
  },
);

export default CertificateDownload;
