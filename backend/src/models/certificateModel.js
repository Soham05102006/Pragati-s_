import { DataTypes, Model } from "@sequelize/core";
import sequelize from "../../config/sequelize.js";

class Certificate extends Model {}

Certificate.init(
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
    templateId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      columnName: "template_id",
    },
    certificateNumber: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      columnName: "certificate_number",
    },
    courseName: {
      type: DataTypes.STRING,
      allowNull: false,
      columnName: "course_name",
    },
    issueDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      columnName: "issue_date",
      defaultValue: DataTypes.NOW,
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "Issued",
    },
    eligibilityStatus: {
      type: DataTypes.STRING,
      allowNull: false,
      columnName: "eligibility_status",
      defaultValue: "Pending",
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
    reissued: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    reissuedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      columnName: "reissued_at",
    },
  },
  {
    sequelize,
    modelName: "Certificate",
    tableName: "certificates",
    underscored: true,
    timestamps: true,
  },
);

export default Certificate;
