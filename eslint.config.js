const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    ignores: [
      'dist/*',
      '.expo/*',
      '.expo-verify-dist/*',
      'coverage/*',
      'node_modules/*',
      'expo-env.d.ts',
      'pixel-perfect-screenshot-main/**',
    ],
  },
  {
    files: ['public/sw.js'],
    languageOptions: {
      globals: {
        self: 'readonly',
        caches: 'readonly',
        fetch: 'readonly',
        URL: 'readonly',
        Response: 'readonly',
      },
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/database/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'expo-sqlite',
              message:
                'Apenas a camada src/database/ pode importar expo-sqlite diretamente (ADR-0006).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/domain/**/*.{ts,tsx}', 'src/utils/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react',
              message: 'Domínio e utilitários devem permanecer puros (sem React).',
            },
            {
              name: 'react-native',
              message: 'Domínio e utilitários devem permanecer puros (sem React Native).',
            },
            {
              name: 'expo',
              message: 'Domínio e utilitários devem permanecer puros (sem Expo).',
            },
            {
              name: 'expo-router',
              message: 'Domínio e utilitários não podem depender de navegação.',
            },
            {
              name: 'expo-sqlite',
              message: 'Domínio e utilitários não podem depender de SQLite.',
            },
            {
              name: 'react-native-svg',
              message: 'Domínio e utilitários não podem depender de componentes SVG.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/app/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}', 'src/hooks/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'expo-sqlite',
              message: 'Componentes visuais e rotas nunca acessam SQLite diretamente.',
            },
          ],
          patterns: [
            {
              group: ['@/database', '@/database/*', '../database/*', '../../database/*'],
              message: 'Presentation não pode importar src/database diretamente.',
            },
            {
              group: [
                '@/repositories',
                '@/repositories/*',
                '../repositories/*',
                '../../repositories/*',
              ],
              message: 'Presentation não pode importar repositórios diretamente.',
            },
          ],
        },
      ],
    },
  },
]);
