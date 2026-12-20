import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

const reactFreeImports = {
  'no-restricted-imports': ['error', {
    patterns: [
      {
        group: ['react', 'react-dom', 'react/*', 'antd', '@ant-design/*'],
        message: 'domain/features 必須保持 React-free（見 docs/CODE_REFACTOR_PLAN.md §5）。',
      },
      {
        group: ['**/app/**', '**/ui/**'],
        message: 'domain/features 不得依賴 app/ui；SVG 與亂數請以參數注入。',
      },
    ],
  }],
}

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: ['src/domain/**/*.ts', 'src/features/**/*.ts'],
    rules: {
      ...reactFreeImports,
      'no-restricted-globals': ['error',
        { name: 'Date', message: 'domain/features 不得直接讀取時間；請以參數注入 now()。' },
        { name: 'window', message: 'domain/features 不得直接存取 window。' },
        { name: 'document', message: 'DOM 請透過注入的 Parser/serialize 存取。' },
        { name: 'crypto', message: '亂數請以參數注入 crypto provider。' },
        { name: 'btoa', message: 'Base64 請使用 domain/shared/bytesToBase64。' },
        { name: 'atob', message: 'Base64 請使用 domain/shared/bytesToBase64。' },
        { name: 'fetch', message: '網路請求請以參數注入 fetcher。' },
      ],
      'no-restricted-properties': ['error',
        { object: 'globalThis', property: 'crypto', message: '亂數請以參數注入 crypto provider。' },
      ],
    },
  },
  {
    files: ['src/domain/shared/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          ...reactFreeImports['no-restricted-imports'][1].patterns,
          {
            group: ['../**'],
            message: 'domain/shared 不得反向依賴其他 domain 模組；需要共用時請放在 shared 內。',
          },
        ],
      }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'prefer-const': 'error',
      eqeqeq: ['error', 'always'],
      'no-param-reassign': ['error', { props: false }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'max-lines': ['warn', { max: 600, skipBlankLines: true, skipComments: true }],
      complexity: ['warn', 20],
    },
  },
  {
    files: ['src/App.tsx'],
    rules: {
      // 已知例外：現況 2366 行，目標是逐步拆小（docs/CODE_REFACTOR_PLAN.md P3）。
      'max-lines': ['warn', { max: 2400, skipBlankLines: true, skipComments: true }],
    },
  },
])
