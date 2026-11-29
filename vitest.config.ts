import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// SWC keeps decorator metadata, which Nest's injection needs.
export default defineConfig({
  plugins: [swc.vite()],
  test: { include: ['test/**/*.spec.ts'], fileParallelism: false },
});
