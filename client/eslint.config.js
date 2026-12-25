//  @ts-check

import { tanstackConfig } from '@tanstack/eslint-config'

export default [
  ...tanstackConfig,
  {
    name: 'local/typescript-projects',
    files: ['**/*.{js,ts,tsx}'],
    languageOptions: {
      parserOptions: {
        // Browser code and the config files that run in Node have separate
        // tsconfigs. The shared config's `project: true` finds only
        // tsconfig.json, so list both.
        project: ['./tsconfig.json', './tsconfig.node.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
]
