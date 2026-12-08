import js from '@eslint/js';
import jest from 'eslint-plugin-jest';
import prettierRecommended from 'eslint-plugin-prettier/recommended';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const TEST_FILES = ['**/__tests__/**/*', '**/*.{test,spec}.{js,ts}'];

export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', 'coverage/**', 'src/**/*.js'],
  },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.node,
      },
    },
    rules: {
      indent: 'off',
      semi: 'off',
      // 운영 로그는 console.info / warn / error 로 남기고, console.log 는 디버깅용으로 보고 막는다.
      'no-console': ['warn', { allow: ['info', 'warn', 'error'] }],
      'no-implicit-coercion': 'error',
      'getter-return': 'warn',
      'prefer-const': 'error',
      'no-var': 'error',
      curly: ['error', 'all'],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-duplicate-imports': ['error', { allowSeparateTypeImports: true }],
      // Fastify 플러그인·훅, Next 라우트 핸들러, Nest 컨트롤러처럼 프레임워크가 async 함수를
      // 요구하는 자리가 많아, await 가 없다는 이유만으로 막지 않는다.
      'require-await': 'off',
      'no-await-in-loop': 'error',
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
      '@typescript-eslint/no-require-imports': 'warn',
    },
  },

  {
    files: TEST_FILES,
    ...jest.configs['flat/recommended'],
  },

  // prettier 는 마지막에 둬서 서식 관련 규칙 충돌을 끈다
  prettierRecommended,
);
