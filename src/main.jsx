import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import './index.css';

// Recover cleanly if a new deployment changes lazy chunk hashes while a session is open
window.addEventListener('vite:preloadError', () => {
  const key = 'aqua_erp_chunk_reload_at';
  const lastReload = Number(window.sessionStorage.getItem(key) || 0);
  if (Date.now() - lastReload > 10000) {
    window.sessionStorage.setItem(key, String(Date.now()));
    window.location.reload();
  }
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
