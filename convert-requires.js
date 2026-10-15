import fs from 'fs';
import path from 'path';

function getFiles(dir, files = []) {
  const fileList = fs.readdirSync(dir);
  for (const file of fileList) {
    const name = path.join(dir, file);
    if (fs.statSync(name).isDirectory()) {
      if (!name.includes('node_modules')) {
        getFiles(name, files);
      }
    } else {
      if (name.endsWith('.js')) {
        files.push(name);
      }
    }
  }
  return files;
}

const files = getFiles('backend');
for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  let changed = false;

  // Convert const { x } = require('y')
  const newContent1 = content.replace(/const\s+\{([^}]+)\}\s*=\s*require\(['"]([^'"]+)['"]\);?/g, (match, p1, p2) => {
    changed = true;
    let p2fixed = (!p2.startsWith('.') || p2.endsWith('.js')) ? p2 : p2 + '.js';
    return `import {${p1}} from '${p2fixed}';`;
  });
  
  // Convert const x = require('y')
  const newContent2 = newContent1.replace(/const\s+([a-zA-Z0-9_]+)\s*=\s*require\(['"]([^'"]+)['"]\);?/g, (match, p1, p2) => {
    changed = true;
    let p2fixed = (!p2.startsWith('.') || p2.endsWith('.js')) ? p2 : p2 + '.js';
    return `import ${p1} from '${p2fixed}';`;
  });
  
  // Convert let x = require('y')
  const newContent3 = newContent2.replace(/let\s+([a-zA-Z0-9_]+)\s*=\s*require\(['"]([^'"]+)['"]\);?/g, (match, p1, p2) => {
    changed = true;
    let p2fixed = (!p2.startsWith('.') || p2.endsWith('.js')) ? p2 : p2 + '.js';
    return `import ${p1} from '${p2fixed}';`;
  });

  if (changed) {
    fs.writeFileSync(file, newContent3);
  }
}
console.log('Done converting remaining requires');
