import {defineConfig} from 'vitest/config'
export default defineConfig({base: '/MORPH-Anime/', build: {target: 'es2022', chunkSizeWarningLimit: 2500}, test: {include: ['tests/**/*.test.ts']}})
