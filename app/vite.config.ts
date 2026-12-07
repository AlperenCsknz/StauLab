import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages /StauLab/ alt yolunda çalışsın diye göreli yollar
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: '../dist', emptyOutDir: true }
});
