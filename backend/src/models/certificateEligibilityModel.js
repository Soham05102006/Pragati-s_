import { DataTypes, Model } from "@sequelize/core";
import sequelize from "../../config/sequelize.js";

class CertificateEligibility extends Model {}

CertificateEligibility.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    studentId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      columnName: "student_id",
    },
    courseCompletion: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      columnName: "course_completion",
      defaultValue: false,
    },
    assessmentCompletion: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      columnName: "assessment_completion",
      defaultValue: false,
    },
    projectCompletion: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      columnName: "project_completion",
      defaultValue: false,
    },
    eligible: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    eligibilityStatus: {
      type: DataTypes.STRING,
      allowNull: false,
      columnName: "eligibility_status",
      defaultValue: "Pending",
    },
    details: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    evaluatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      columnName: "evaluated_at",
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    modelName: "CertificateEligibility",
    tableName: "certificate_eligibility",
    underscored: true,
    timestamps: true,
  },
);

export default CertificateEligibility;
