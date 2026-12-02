import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { LoadingScreen } from './components/ui/LoadingScreen'
import { registerServiceWorker } from './lib/serviceWorker'

// Écran streaming (/battlemap) : page autonome, sans authentification ni données
// de campagne. Les deux arbres sont chargés à la demande : la fenêtre streaming
// ne télécharge pas l'app, et l'app ne télécharge pas l'écran streaming.
// eslint-disable-next-line react-refresh/only-export-components -- point d'entrée, pas de rechargement à chaud
const PlayerView = lazy(() => import('./pages/PlayerView').then((m) => ({ default: m.PlayerView })))
// eslint-disable-next-line react-refresh/only-export-components -- idem
const AppRoot = lazy(() => import('./AppRoot.tsx'))
const isStreamScreen = window.location.pathname === '/battlemap'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isStreamScreen ? (
      <Suspense fallback={null}>
        <PlayerView />
      </Suspense>
    ) : (
      <Suspense fallback={<LoadingScreen />}>
        <AppRoot />
      </Suspense>
    )}
  </StrictMode>,
)

registerServiceWorker()
