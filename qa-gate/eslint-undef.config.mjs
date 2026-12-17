/**
 * eslint-undef.config.mjs — 배포 전 '변수 미정의(ReferenceError)' 검사 전용 ESLint 설정
 *
 * 왜 따로 두나
 *  · 저장소 기본 ESLint 설정은 스타일 규칙이 많아 경고가 쏟아진다. qa-gate 는 **변수 미정의만** 본다.
 *  · undefined 변수를 참조하면 그 화면은 열리자마자 흰 화면이 된다(실제로 12/17 말문클릭 동사 타이핑에서 났던 사고).
 *  · JSX 안에서 쓰인 컴포넌트 이름도 no-undef 대상이라, import 빠진 컴포넌트도 함께 잡힌다.
 */
import globals from 'globals';
import pluginJs from '@eslint/js';
import pluginReactHooks from 'eslint-plugin-react-hooks';
import pluginReact from 'eslint-plugin-react';

export default [
  {
    files: ['**/*.{js,mjs,cjs,jsx}'],
    ...pluginJs.configs.recommended,
    languageOptions: {
      globals: { ...globals.browser, ...globals.node, ...globals.builtin },
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
        ecmaFeatures: { jsx: true },
      },
    },
    rules: {
      'no-undef': 'error',
      // 다른 규칙(훅 의존성·미사용 등)은 기본 lint 가 본다. 이 설정은 변수 미정의만 본다.
      'react-hooks/rules-of-hooks': 'off',
      'react-hooks/exhaustive-deps': 'off',
      'react/no-danger': 'off',
      // 스타일·미사용 규칙은 여기서 보지 않는다 (기본 lint 가 따로 본다)
      'no-unused-vars': 'off',
      'no-empty': 'off',
      'no-constant-condition': 'off',
      'no-unsafe-finally': 'off',
      'no-prototype-builtins': 'off',
      'no-useless-escape': 'off',
      'no-inner-declarations': 'off',
      'no-cond-assign': 'off',
      'no-fallthrough': 'off',
      'no-redeclare': 'off',
      'getter-return': 'off',
      'no-dupe-keys': 'off',
      'no-self-assign': 'off',
      'no-sparse-arrays': 'off',
      'no-unreachable': 'off',
      'valid-typeof': 'off',
      'no-control-regex': 'off',
    },
    plugins: {
      'react-hooks': pluginReactHooks,
      react: pluginReact,
    },
  },
];
