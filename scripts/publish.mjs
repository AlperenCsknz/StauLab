// Derlenen siteyi depo köküne kopyalar: GitHub Pages "main / (root)" ayarı değişmeden çalışır.
import { rmSync, cpSync, writeFileSync } from 'node:fs';
rmSync('assets', { recursive: true, force: true });
cpSync('dist', '.', { recursive: true });
writeFileSync('.nojekyll', '');
console.log('Yayın dosyaları köke kopyalandı.');
