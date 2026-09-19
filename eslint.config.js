import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'figma-plugin-companion/dist'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // This codebase intentionally keeps component-specific helpers beside their components, and
      // shadcn-style primitives export variants/hooks from the same files. The rule produced dozens
      // of non-actionable warnings, hiding the hook and type issues lint is meant to surface.
      'react-refresh/only-export-components': 'off'
    }
  }
);
