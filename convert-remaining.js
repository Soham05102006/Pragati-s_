import fs from 'fs';
const files = [
  'backend/utils/notificationUtils.js',
  'backend/validators/mentor.validator.js',
  'backend/utils/dashboardSecurity.js',
  'backend/src/utils/learningSecurity.js',
  'backend/src/utils/resourceUtils.js',
  'backend/services/trainingService.js',
  'backend/middleware/mentorAuth.middleware.js',
  'backend/controllers/trainingController.js'
];

for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  content = content.replace(/module\.exports\s*=\s*\{/g, 'export {');
  content = content.replace(/module\.exports\s*=\s*([a-zA-Z0-9_]+);/g, 'export default $1;');
  fs.writeFileSync(file, content);
}
console.log('Converted remaining module.exports');
