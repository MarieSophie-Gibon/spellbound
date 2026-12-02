import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import App from './App.tsx'
import { GrimoirePopupProvider } from './contexts/GrimoirePopupContext.tsx'
import { GrimoirePopupModal } from './components/grimoire/GrimoirePopupModal.tsx'

// Création du client React Query.
// - staleTime : une donnée chargée il y a moins de 30 s est réutilisée telle quelle
//   en changeant d'écran, au lieu d'être rechargée à chaque montage ;
// - refetchOnWindowFocus : désactivé, sinon chaque passage d'une fenêtre à l'autre
//   (app, combat, écran streaming) relançait toutes les requêtes affichées.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
})

export default function AppRoot() {
  return (
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <GrimoirePopupProvider>
          <App />
          <GrimoirePopupModal />
        </GrimoirePopupProvider>
      </QueryClientProvider>
    </BrowserRouter>
  )
}
