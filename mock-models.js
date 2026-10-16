import fs from 'fs';
import path from 'path';

const modelsDir = 'backend/models';
const files = fs.readdirSync(modelsDir);
for (const file of files) {
  if (file.endsWith('.js')) {
    let filePath = path.join(modelsDir, file);
    let content = fs.readFileSync(filePath, 'utf8');
    
    // Replace the import and sequelize with a dummy
    content = content.replace(/import connectDB from '\.\.\/config\/db\.js';\s*const sequelize = connectDB\.sequelize;/, 
      "const sequelize = { define: () => ({ hasMany: () => {}, belongsTo: () => {}, prototype: {} }) };");
    
    fs.writeFileSync(filePath, content);
  }
}
console.log('Done mocking sequelize in models');
