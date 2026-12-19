import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { registerSW } from 'virtual:pwa-register';
import 'leaflet/dist/leaflet.css';
import './index.css';
import App from './App';
import { AuthProvider } from './hooks/use-auth';
import { ThemeProvider } from './hooks/use-theme';

registerSW({
  immediate: true,
  onOfflineReady() {
    // app shell cached; no noisy toast on first load
  },
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 15_000,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <App />
          <Toaster
            richColors
            position="top-right"
            closeButton
            toastOptions={{ className: 'rounded-xl border border-slate-200 dark:border-slate-700 shadow-lg dark:border-slate-700 dark:bg-slate-900' }}
          />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </QueryClientProvider>,
);
