const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'client');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.html'));

const adminSvg = `<a href="index.html" class="sidebar-brand flex-center" style="gap: 8px; justify-content: flex-start; text-decoration: none;">
          <svg width="24" height="24" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
            <text x="50" y="75" font-family="'Bebas Neue', Impact, sans-serif" font-size="75" font-weight="bold" fill="var(--accent-primary)" text-anchor="middle">W</text>
            <path d="M0 50C20 30 30 70 50 50C70 30 80 70 100 50" stroke="var(--accent-primary)" stroke-width="4" fill="none"/>
            <path d="M0 55C20 35 30 75 50 55C70 35 80 75 100 55" stroke="var(--accent-primary)" stroke-width="2" fill="none" opacity="0.6"/>
            <path d="M0 45C20 25 30 65 50 45C70 25 80 65 100 45" stroke="var(--accent-primary)" stroke-width="2" fill="none" opacity="0.6"/>
          </svg>
          Wavlenth
        </a>`;

for (const file of files) {
  const filePath = path.join(dir, file);
  let content = fs.readFileSync(filePath, 'utf8');
  
  if (content.includes('<span class="sidebar-brand">Wavlenth</span>')) {
    content = content.replace(/<span class="sidebar-brand">Wavlenth<\/span>/g, adminSvg);
    fs.writeFileSync(filePath, content);
    console.log('Updated admin logo in', file);
  }
}
