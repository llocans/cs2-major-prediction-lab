import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: [
      'engine/**/*.test.ts',
      'scripts/**/*.test.ts',
      'data/schemas/**/*.test.ts',
      '.claude/hooks/**/*.test.ts',
      'site/src/lib/**/*.test.ts',
      'site/src/sim/**/*.test.ts',
      'site/tests/**/*.test.ts',
    ],
    environment: 'node',
    // `npm run coverage`: line and branch coverage of the code the tests exercise (report in
    // coverage/, git-ignored). Measured, not enforced: it shows where tests are missing.
    coverage: {
      provider: 'v8',
      include: [
        'engine/**/*.ts',
        'scripts/**/*.ts',
        'data/schemas/**/*.ts',
        'site/src/lib/**/*.ts',
      ],
      exclude: ['**/*.test.ts', '**/fixtures/**'],
      reporter: ['text-summary', 'json-summary', 'html'],
      reportsDirectory: 'coverage',
    },
  },
})
