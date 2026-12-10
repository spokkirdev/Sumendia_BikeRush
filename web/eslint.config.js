// Lint del proyecto web: errores reales de JavaScript y reglas de los hooks de React.
// Uso: npm run lint  (también lo ejecuta la integración continua antes de publicar).
import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'

export default [
  { ignores: ['dist/**', 'node_modules/**'] },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx,mjs}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // las variables usadas solo en JSX cuentan como usadas
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]', argsIgnorePattern: '^_', ignoreRestSiblings: true }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      // el espacio de no separación entre cifra y unidad ("13 %") es intencionado en los textos
      'no-irregular-whitespace': ['error', { skipStrings: true, skipTemplates: true, skipComments: true, skipJSXText: true }],
    },
  },
  {
    files: ['tools/**', '*.config.js', 'test/**'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
]
