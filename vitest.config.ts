import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    exclude: ['node_modules', 'dist'],
    environment: 'node',
    pool: 'threads',
    isolate: true,
    testTimeout: 8_000,
    hookTimeout: 8_000,
    clearMocks: true,
    restoreMocks: true,
    mockReset: true,
    reporters: process.env.CI ? ['github-actions', 'verbose'] : ['default'],
    coverage: {
      provider: 'v8',
      // lcov is required for Codecov; html is nice locally
      reporter: ['text', 'lcov', 'html'],
      reportsDirectory: './coverage',
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 75,
        statements: 80,
      },
      exclude: [
        'node_modules',
        'dist',
        'coverage',
        '**/*.d.ts',
        '**/*.config.{ts,js}',
        '**/types/**',
        'src/components/**',
        'src/schemas/**',
        // Dispatcher and monolithic command table — covered via src/cli/commands/*.test.ts
        'src/cli/index.ts',
        'src/cli/legacy-commands.ts',
      ],
    },
  },
})
