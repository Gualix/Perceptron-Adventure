import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import prettierConfig from 'eslint-config-prettier';

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
      '.playwright-cli/**',
      '.aistudio/**',
      'public/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: [
      'src/**/*.{ts,tsx}',
      'apps/api/src/**/*.ts',
      'packages/contracts/src/**/*.ts',
      'scripts/**/*.ts',
      'vite.config.ts',
    ],
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@google/genai',
              message:
                'No AI/Gemini SDKs allowed in PERCEPTRON runtime (PLAN_MAESTRO §2).',
            },
            {
              name: 'firebase',
              message: 'No Firebase SDK allowed in PERCEPTRON runtime (PLAN_MAESTRO §2).',
            },
            {
              name: 'express',
              message: 'Use Fastify in apps/api; Express is forbidden (PLAN_MAESTRO §4).',
            },
            {
              name: 'dotenv',
              message: 'Use explicit environment configuration without runtime dotenv.',
            },
            {
              name: 'motion',
              message: 'Use lightweight CSS transitions honoring prefers-reduced-motion.',
            },
          ],
        },
      ],
    },
  },
  // Architectural boundary: frontend browser bundle must NEVER import backend packages
  // (Fastify, pg, PGlite, or apps/api) or forbidden SDKs to guarantee 0 KB leakage into Vite cold bundle.
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@google/genai',
              message:
                'No AI/Gemini SDKs allowed in PERCEPTRON runtime (PLAN_MAESTRO §2).',
            },
            {
              name: 'firebase',
              message: 'No Firebase SDK allowed in PERCEPTRON runtime (PLAN_MAESTRO §2).',
            },
            {
              name: 'express',
              message: 'Use Fastify in apps/api; Express is forbidden (PLAN_MAESTRO §4).',
            },
            {
              name: 'dotenv',
              message: 'Use explicit environment configuration without runtime dotenv.',
            },
            {
              name: 'motion',
              message: 'Use lightweight CSS transitions honoring prefers-reduced-motion.',
            },
            {
              name: 'fastify',
              message: 'Frontend bundle must never import Fastify backend server.',
            },
            {
              name: '@fastify/cookie',
              message: 'Frontend bundle must never import Fastify server plugins.',
            },
            {
              name: '@fastify/rate-limit',
              message: 'Frontend bundle must never import Fastify server plugins.',
            },
            {
              name: '@node-rs/argon2',
              message:
                'Frontend bundle must never import server password hashing libraries.',
            },
            {
              name: 'otpauth',
              message:
                'Frontend bundle must never import server TOTP verification libraries.',
            },
            {
              name: 'pg',
              message: 'Frontend bundle must never import PostgreSQL drivers.',
            },
            {
              name: '@electric-sql/pglite',
              message:
                'Frontend bundle must never import embedded PostgreSQL test driver.',
            },
          ],
          patterns: [
            {
              group: ['**/apps/api/*'],
              message:
                'Frontend may import shared Zod contracts from packages/contracts, never apps/api.',
            },
          ],
        },
      ],
    },
  },
  // Architectural boundary: Three.js may ONLY be imported inside src/engine/**
  // and Babylon.js is retired (E11.1 / ADR-003) so title/menu/auth/admin UI never eagerly bundles 3D engines.
  {
    files: [
      'src/App.tsx',
      'src/main.tsx',
      'src/screens/**/*.{ts,tsx}',
      'src/components/**/*.{ts,tsx}',
      'src/adapters/**/*.ts',
      'src/content/**/*.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'three',
              message:
                'Import Three.js only inside src/engine/** and load it lazily via dynamic import() (ADR-003 / E11.1).',
            },
          ],
          patterns: [
            {
              group: ['three/*', '@babylonjs/*'],
              message:
                'Import Three.js only inside src/engine/** via lazy import(); Babylon.js is retired (ADR-003 / E11.1).',
            },
          ],
        },
      ],
    },
  },
  // Architectural boundary: pure domain core must never import React, DOM adapters, or 3D engine layers
  {
    files: ['src/core/**/*.ts'],
    ignores: ['src/core/**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react',
              message: 'src/core must remain framework-agnostic (PLAN_MAESTRO §4).',
            },
            {
              name: 'react-dom',
              message: 'src/core must remain framework-agnostic (PLAN_MAESTRO §4).',
            },
            {
              name: 'three',
              message: 'src/core cannot depend on Three.js.',
            },
          ],
          patterns: [
            {
              group: [
                '../screens/*',
                '../components/*',
                '../adapters/*',
                '../engine/*',
                'three/*',
                '@babylonjs/*',
              ],
              message:
                'src/core cannot depend on UI screens, components, adapters, or 3D engine.',
            },
          ],
        },
      ],
    },
  },
  // Architectural boundary: Admin panel must never import game diorama or 3D engine
  {
    files: [
      'src/screens/AdminMockScreen.tsx',
      'src/components/admin/**/*.{ts,tsx}',
      'src/adapters/adminService.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'three',
              message:
                'Admin panel must remain decoupled from Three.js 3D engine (PLAN_MAESTRO §4).',
            },
          ],
          patterns: [
            {
              group: [
                '../components/diorama/*',
                '../../components/diorama/*',
                '../diorama/*',
                '../engine/*',
                '../../engine/*',
                'three/*',
                '@babylonjs/*',
              ],
              message:
                'Admin panel must remain decoupled from game diorama and 3D engine (PLAN_MAESTRO §4).',
            },
          ],
        },
      ],
    },
  },
  prettierConfig
);
