import fs from 'fs';
import path from 'path';

function findJsFiles(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat && stat.isDirectory()) {
      if (file !== 'node_modules') {
        results = results.concat(findJsFiles(fullPath));
      }
    } else if (file.endsWith('.js')) {
      results.push(fullPath);
    }
  });
  return results;
}

const files = findJsFiles('backend');
console.log(`Searching across ${files.length} files in backend...`);

for (const f of files) {
  const content = fs.readFileSync(f, 'utf8');
  // Match .query(...) calls
  // A pattern where query takes (text, [params])
  // Let's look for pool.query or client.query or executor.query
  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes('.query(')) {
      // Gather lines around it
      const chunk = lines.slice(Math.max(0, i - 15), Math.min(lines.length, i + 15)).join('\n');
      // If there are 2 parameters in array, check placeholders
      if (chunk.includes('$') || chunk.includes('params')) {
        // Let's inspect
      }
    }
  }
}
