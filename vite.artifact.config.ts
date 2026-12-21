// 단일 HTML 빌드 (Claude 아티팩트 미리보기용)
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({ base: './', plugins: [react(), viteSingleFile()], build: { outDir: 'dist-artifact' } })
