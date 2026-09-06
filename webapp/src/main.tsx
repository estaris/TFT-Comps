import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import './index.css';

// HashRouter, not BrowserRouter: this is a static SPA with no server-side
// rewrite rules, so a real path (e.g. /cards/groceries) would 404 on a
// hard refresh or a shared link under most static hosts. Hash routing
// works everywhere with zero server config.
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </React.StrictMode>,
);
