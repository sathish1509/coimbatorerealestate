import React from 'react';
import ReactDOM from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import AdminApp from '@/apps/admin/AdminApp';
import '@/shared/styles/index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HelmetProvider>
      <AdminApp />
    </HelmetProvider>
  </React.StrictMode>
);

