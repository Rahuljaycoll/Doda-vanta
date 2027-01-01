import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DropPhoneApp } from './components/DropPhoneApp';
import './styles/globals.css';

const rootEl = document.getElementById('drop-root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <DropPhoneApp />
    </StrictMode>,
  );
}
