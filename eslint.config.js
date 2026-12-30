// Solo reglas que detectan errores. El estilo y el formato no son cosa de ESLint.
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import hooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores([
    'dist/',
    '.playwright-dist/',
    '.capturas-dist/',
    'capturas/',
    'public/',
    'data/',
    'municipios/',
    'playwright-report/',
    'test-results/',
    '.venv/',
  ]),
  js.configs.recommended,
  { files: ['**/*.{js,mjs}'], languageOptions: { globals: globals.node } },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommended],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      // Como `tsc`: valen los parámetros que empiezan por `_` y las propiedades que se apartan de un `...resto`.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    // No se usa el preajuste completo: las reglas de React Compiler (`immutability`, `purity`, `refs`...) marcan
    // como error las mutaciones en `useFrame`, que son la forma normal de React Three Fiber, y no se usa el compilador.
    plugins: { 'react-hooks': hooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'react-hooks/set-state-in-render': 'error',
      'react-hooks/static-components': 'error',
    },
  },
  {
    // Deuda: estas pruebas leen las sondas que el visor cuelga de `window` y del canvas, que no tienen tipos.
    files: [
      'ajustes',
      'calidad',
      'campo-envio',
      'campo-muro',
      'campo-tutorial',
      'campo',
      'notas',
      'panel',
      'portada',
      'visor',
      'visual',
    ].map((nombre) => `tests/e2e/${nombre}.spec.ts`),
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },
  {
    // Deuda: estas dos envuelven métodos de WebGL y del navegador con `Function`.
    files: ['tests/e2e/portada.spec.ts', 'tests/e2e/visor.spec.ts'],
    rules: { '@typescript-eslint/no-unsafe-function-type': 'off' },
  },
);
