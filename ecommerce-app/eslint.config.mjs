import js from '@eslint/js';
import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import jest from 'eslint-plugin-jest';
import prettierRecommended from 'eslint-plugin-prettier/recommended';
import testingLibrary from 'eslint-plugin-testing-library';
import globals from 'globals';

const TEST_FILES = ['**/__tests__/**/*', '**/*.{test,spec}.{js,jsx,ts,tsx}'];

/** @type {import('eslint').Linter.Config[]} */
const config = [
  {
    ignores: ['.next/**', 'node_modules/**', 'out/**', 'dist/**', 'coverage/**', 'next-env.d.ts'],
  },

  js.configs.recommended,
  ...nextCoreWebVitals,
  ...nextTypescript,

  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      indent: 'off',
      semi: 'off',
      // 운영 로그는 console.info / warn / error 로 남기고, console.log 는 디버깅용으로 보고 막는다.
      'no-console': ['warn', { allow: ['info', 'warn', 'error'] }],
      'no-implicit-coercion': 'error',
      'no-undef': 'off',
      'getter-return': 'warn',
      'prefer-const': 'error',
      'no-var': 'error',
      curly: ['error', 'all'],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'import/no-duplicates': 'error',
      // Fastify 플러그인·훅, Next 라우트 핸들러, Nest 컨트롤러처럼 프레임워크가 async 함수를
      // 요구하는 자리가 많아, await 가 없다는 이유만으로 막지 않는다.
      'require-await': 'off',
      'no-await-in-loop': 'error',
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'util',
              importNames: ['isArray'],
              message: '`Array.isArray`를 대신 사용해주세요!',
            },
          ],
        },
      ],
      'react/prop-types': 'off',
      'react/display-name': 'off',
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'react/jsx-no-target-blank': 'error',
      'react/react-in-jsx-scope': 'off',
    },
  },

  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/explicit-function-return-type': ['warn', { allowExpressions: true }],
      '@typescript-eslint/naming-convention': [
        'error',
        {
          format: ['camelCase', 'UPPER_CASE', 'PascalCase'],
          selector: 'variable',
          leadingUnderscore: 'allow',
        },
        { format: ['camelCase', 'PascalCase'], selector: 'function' },
        { format: ['PascalCase'], selector: 'interface' },
        { format: ['PascalCase'], selector: 'typeAlias' },
      ],
      '@typescript-eslint/array-type': ['error', { default: 'array-simple' }],
      '@typescript-eslint/member-ordering': [
        'error',
        {
          default: [
            'public-static-field',
            'private-static-field',
            'public-instance-field',
            'private-instance-field',
            'public-constructor',
            'private-constructor',
            'public-instance-method',
            'private-instance-method',
          ],
        },
      ],
    },
  },

  {
    // jest.config.js, jest.setup.js 는 CommonJS 파일이다.
    files: ['**/*.{js,cjs}'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },

  {
    files: TEST_FILES,
    ...jest.configs['flat/recommended'],
  },
  {
    files: TEST_FILES,
    ...testingLibrary.configs['flat/react'],
  },
  {
    files: TEST_FILES,
    languageOptions: {
      globals: { ...globals.jest },
    },
    rules: {
      'testing-library/prefer-screen-queries': 'error',
      'testing-library/no-debugging-utils': 'warn',
      'testing-library/no-node-access': ['error', { allowContainerFirstChild: true }],
    },
  },

  // prettier 는 마지막에 둬서 서식 관련 규칙 충돌을 끈다
  prettierRecommended,
];

export default config;
