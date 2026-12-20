import { defineConfig } from 'tsup';

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/vue/index.ts',
  ],
  format: ['esm', 'cjs'],
  dts: true,
  // The two entry points share the core modules, and the stores hold state: bundling
  // them separately would give a page that imports both the core and the Vue entry two
  // independent copies, each listening and each holding a different value.
  splitting: true,
  sourcemap: true,
  clean: true,
  external: ['vue'],
  treeshake: true,
});
