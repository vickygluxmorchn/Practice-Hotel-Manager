import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Login from '../admin/pages/Login';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <div className="bg-kitchen-page">
      <Login onLogin={() => window.location.replace('/admin.html')} />
    </div>
  </StrictMode>,
);
