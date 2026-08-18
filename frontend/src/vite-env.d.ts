/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 后端 API base URL（默认 /api，开发期走 Vite proxy） */
  readonly VITE_API_BASE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
