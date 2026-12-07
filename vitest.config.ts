// The unit tests' settings: every file in tests/ ending .test.ts, each file in its own process, 20 seconds a test.
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/**/*.test.ts'], pool: 'forks', testTimeout: 20000 } });
