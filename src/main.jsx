import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { SiteDataProvider } from './lib/siteData.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <SiteDataProvider>
    <App />
  </SiteDataProvider>
);
