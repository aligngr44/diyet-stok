import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Tarayıcı, yer darlığında IndexedDB verisini silebilir (özellikle iOS Safari).
// Kalıcı depolama istemek bu riski azaltır; yine de asıl güvence 2. aşamadaki yedek dosyası.
navigator.storage?.persist?.().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
