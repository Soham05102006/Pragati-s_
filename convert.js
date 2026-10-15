import fs from 'fs';
import path from 'path';

const dir = 'backend/routes';
const files = fs.readdirSync(dir).filter(f => f.startsWith('admin.') && f.endsWith('.js')).map(f => path.join(dir, f));

for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  
  content = content.replace(/const express = require\(['"']express['"']\);?/g, "import express from 'express';");
  content = content.replace(/const router = express\.Router\(\);?/g, "const router = express.Router();");
  
  content = content.replace(/const \{([^}]+)\} = require\(['"']([^'"]+)['"']\);?/g, (match, p1, p2) => {
    let p2fixed = p2.endsWith('.js') ? p2 : p2 + '.js';
    return `import {${p1}} from '${p2fixed}';`;
  });
  
  content = content.replace(/const ([a-zA-Z0-9_]+) = require\(['"']([^'"]+)['"']\);?/g, (match, p1, p2) => {
    let p2fixed = p2.endsWith('.js') ? p2 : p2 + '.js';
    return `import ${p1} from '${p2fixed}';`;
  });
  
  content = content.replace(/module\.exports = router;?/g, "export default router;");

  content = content.replace(/import\s+\{\s*protect\s*,\s*authorize\s*\}\s*from\s+['"].*?middleware\/auth\.middleware\.js['"];?/g, "import authMiddleware from '../middleware/authMiddleware.js';\nimport roleMiddleware from '../middleware/roleMiddleware.js';");
  
  content = content.replace(/protect/g, 'authMiddleware');
  content = content.replace(/authorize/g, 'roleMiddleware');

  fs.writeFileSync(file, content);
}
console.log('Done converting admin routes');
