import React from 'react';
import ReactDOM from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import PublicApp from '@/apps/public/PublicApp';
import '@/shared/styles/index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HelmetProvider>
      <PublicApp />
    </HelmetProvider>
  </React.StrictMode>
);
