const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(function(file) {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      if (!file.includes('node_modules') && !file.includes('.git')) {
        results = results.concat(walk(file));
      }
    } else {
      results.push(file);
    }
  });
  return results;
}

const allFiles = walk(__dirname);

let replacedFiles = 0;

allFiles.forEach(file => {
  if (file.endsWith('.js') || file.endsWith('.html') || file.endsWith('.css') || file.endsWith('.json') || file.endsWith('.md')) {
    let content = fs.readFileSync(file, 'utf8');
    let newContent = content;
    
    // Wavlenth -> Wavlenth
    newContent = newContent.replace(/Wavlenth/g, 'Wavlenth');
    
    // wavlenth -> wavlenth
    newContent = newContent.replace(/wavlenth/g, 'wavlenth');
    
    // WAVLENTH -> WAVLENTH
    newContent = newContent.replace(/WAVLENTH/g, 'WAVLENTH');

    if (newContent !== content) {
      fs.writeFileSync(file, newContent, 'utf8');
      replacedFiles++;
    }
  }
});

console.log(`Successfully updated ${replacedFiles} files.`);
