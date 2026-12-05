import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { GoogleAuthProvider } from './auth/GoogleAuthProvider.tsx'
import { ToastProvider } from './components/ToastProvider.tsx'
import { SyncProvider } from './sync/SyncProvider.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <GoogleAuthProvider>
        <SyncProvider>
          <App />
        </SyncProvider>
      </GoogleAuthProvider>
    </ToastProvider>
  </StrictMode>,
)
