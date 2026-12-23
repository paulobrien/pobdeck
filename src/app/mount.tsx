import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '../styles/app.css'
import { startLook } from './appearance.js'
import { startLanguage } from './apply-language.js'

export async function mount(page: ReactNode) {
  startLook()
  await startLanguage()
  createRoot(document.getElementById('root')!).render(<StrictMode>{page}</StrictMode>)
}
