import fs from 'fs';
import path from 'path';

// 1. Update backend/models/collegeNominations.model.js
const modelPath = path.resolve('backend/models/collegeNominations.model.js');
let modelContent = fs.readFileSync(modelPath, 'utf8');
const isCrlf = modelContent.includes('\r\n');
modelContent = modelContent.replace(/\r\n/g, '\n');

// In createNomination: add drive_id parameter and column insertion
const oldCreateNom = `export const createNomination = async ({
  student_id,
  company_id,
  company_name,
  role,
  package: pkg,
  nominated_by,
  remarks,
  college_id,
}, executor = pool) => {`;

const newCreateNom = `export const createNomination = async ({
  student_id,
  company_id,
  company_name,
  role,
  package: pkg,
  nominated_by,
  remarks,
  college_id,
  drive_id,
}, executor = pool) => {`;

if (modelContent.includes(oldCreateNom)) {
  modelContent = modelContent.replace(oldCreateNom, newCreateNom);
  console.log('Updated createNomination signature');
}

const oldCreateInsert = `  const result = await executor.query(
    \`INSERT INTO student_nominations
       (student_id, company_id, company_name, role, package, nominated_by, remarks, college_id)
     SELECT s.id, $2, $3, $4, $5, $6, $7, $8
     FROM students s
     WHERE s.id = $1 AND s.college_id = $8
     ON CONFLICT (student_id, company_id) DO UPDATE
     SET role = EXCLUDED.role,
         package = EXCLUDED.package,
         remarks = COALESCE(EXCLUDED.remarks, student_nominations.remarks),
         updated_at = CURRENT_TIMESTAMP
     RETURNING *\`,
    [student_id, company_id, company_name, role, pkg ?? 0, nominated_by, remarks, validCollegeId]
  );`;

const newCreateInsert = `  const result = await executor.query(
    \`INSERT INTO student_nominations
       (student_id, company_id, company_name, role, package, nominated_by, remarks, college_id, drive_id)
     SELECT s.id, $2, $3, $4, $5, $6, $7, $8, $9
     FROM students s
     WHERE s.id = $1 AND s.college_id = $8
     ON CONFLICT (student_id, company_id) DO UPDATE
     SET role = EXCLUDED.role,
         package = EXCLUDED.package,
         remarks = COALESCE(EXCLUDED.remarks, student_nominations.remarks),
         drive_id = COALESCE(EXCLUDED.drive_id, student_nominations.drive_id),
         updated_at = CURRENT_TIMESTAMP
     RETURNING *\`,
    [student_id, company_id, company_name, role, pkg ?? 0, nominated_by, remarks, validCollegeId, drive_id ? Number(drive_id) : null]
  );`;

if (modelContent.includes(oldCreateInsert)) {
  modelContent = modelContent.replace(oldCreateInsert, newCreateInsert);
  console.log('Updated createNomination insert query');
}

// In bulkCreateNominations: add drive_id parameter and column insertion
const oldBulkCreate = `export const bulkCreateNominations = async ({
  student_ids = [],
  company_id,
  company_name,
  role,
  package: pkg,
  nominated_by,
  remarks,
  college_id,
}, executor = pool) => {`;

const newBulkCreate = `export const bulkCreateNominations = async ({
  student_ids = [],
  company_id,
  company_name,
  role,
  package: pkg,
  nominated_by,
  remarks,
  college_id,
  drive_id,
}, executor = pool) => {`;

if (modelContent.includes(oldBulkCreate)) {
  modelContent = modelContent.replace(oldBulkCreate, newBulkCreate);
  console.log('Updated bulkCreateNominations signature');
}

const oldBulkInsert = `      const res = await client.query(
        \`INSERT INTO student_nominations
           (student_id, company_id, company_name, role, package, nominated_by, remarks, college_id)
         SELECT s.id, $2, $3, $4, $5, $6, $7, $8
         FROM students s
         WHERE s.id = $1 AND s.college_id = $8
         ON CONFLICT (student_id, company_id) DO UPDATE
         SET role = EXCLUDED.role,
             package = EXCLUDED.package,
             remarks = COALESCE(EXCLUDED.remarks, student_nominations.remarks),
             updated_at = CURRENT_TIMESTAMP
         RETURNING *\`,
        [student_id, company_id, company_name, role, pkg ?? 0, nominated_by, remarks, validCollegeId]
      );`;

const newBulkInsert = `      const res = await client.query(
        \`INSERT INTO student_nominations
           (student_id, company_id, company_name, role, package, nominated_by, remarks, college_id, drive_id)
         SELECT s.id, $2, $3, $4, $5, $6, $7, $8, $9
         FROM students s
         WHERE s.id = $1 AND s.college_id = $8
         ON CONFLICT (student_id, company_id) DO UPDATE
         SET role = EXCLUDED.role,
             package = EXCLUDED.package,
             remarks = COALESCE(EXCLUDED.remarks, student_nominations.remarks),
             drive_id = COALESCE(EXCLUDED.drive_id, student_nominations.drive_id),
             updated_at = CURRENT_TIMESTAMP
         RETURNING *\`,
        [student_id, company_id, company_name, role, pkg ?? 0, nominated_by, remarks, validCollegeId, drive_id ? Number(drive_id) : null]
      );`;

if (modelContent.includes(oldBulkInsert)) {
  modelContent = modelContent.replace(oldBulkInsert, newBulkInsert);
  console.log('Updated bulkCreateNominations insert query');
}

if (isCrlf) {
  modelContent = modelContent.replace(/\n/g, '\r\n');
}
fs.writeFileSync(modelPath, modelContent, 'utf8');
console.log('Saved collegeNominations.model.js');

// 2. Update backend/services/collegeNominations.service.js
const servicePath = path.resolve('backend/services/collegeNominations.service.js');
let serviceContent = fs.readFileSync(servicePath, 'utf8');
const isServiceCrlf = serviceContent.includes('\r\n');
serviceContent = serviceContent.replace(/\r\n/g, '\n');

const oldNominateCall = `  const nomination = await createNomination({
    student_id,
    company_id: Number(targetCompanyId),
    company_name: targetCompanyName,
    role: targetRole,
    package: numericPackage,
    nominated_by,
    remarks,
    college_id: targetCollegeId,
  }, executor);`;

const newNominateCall = `  const nomination = await createNomination({
    student_id,
    company_id: Number(targetCompanyId),
    company_name: targetCompanyName,
    role: targetRole,
    package: numericPackage,
    nominated_by,
    remarks,
    college_id: targetCollegeId,
    drive_id: targetDriveId ? Number(targetDriveId) : null,
  }, executor);`;

if (serviceContent.includes(oldNominateCall)) {
  serviceContent = serviceContent.replace(oldNominateCall, newNominateCall);
  console.log('Updated nominateStudentService call to createNomination');
}

const oldBulkCall = `  const results = await bulkCreateNominations({
    student_ids,
    company_id: Number(company_id),
    company_name,
    role,
    package: numericPackage,
    nominated_by,
    remarks,
    college_id: targetCollegeId,
  }, executor);`;

const newBulkCall = `  const results = await bulkCreateNominations({
    student_ids,
    company_id: Number(company_id),
    company_name,
    role,
    package: numericPackage,
    nominated_by,
    remarks,
    college_id: targetCollegeId,
    drive_id: targetDriveId ? Number(targetDriveId) : null,
  }, executor);`;

if (serviceContent.includes(oldBulkCall)) {
  serviceContent = serviceContent.replace(oldBulkCall, newBulkCall);
  console.log('Updated bulkNominateStudentsService call to bulkCreateNominations');
}

if (isServiceCrlf) {
  serviceContent = serviceContent.replace(/\n/g, '\r\n');
}
fs.writeFileSync(servicePath, serviceContent, 'utf8');
console.log('Saved collegeNominations.service.js');
