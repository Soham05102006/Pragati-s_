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

  // Add .js to imports
  const newContent = content.replace(/from\s+['"](\..*?)(?<!\.js)['"]/g, (match, p1) => {
    changed = true;
    return `from '${p1}.js'`;
  });
  
  if (changed) {
    fs.writeFileSync(file, newContent);
  }
}
console.log('Done adding .js to imports');
