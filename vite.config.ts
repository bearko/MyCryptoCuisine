/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  // どのパスに置いても動くように相対パスで出力する
  base: './',
  build: {
    assetsInlineLimit: 0,
  },
  test: {
    testTimeout: 60_000,
    exclude: ['**/node_modules/**', '**/dist/**', 'vendor/**'],
  },
});
