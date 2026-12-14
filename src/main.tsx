import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/app.css';
import { ART } from './variant';
import { installSparkle } from './fx/sparkle';
import { loadOverrides } from './live/overrides';

document.documentElement.classList.add(`art-${ART}`);
if (ART === 'cgi') {
  // the CGI copy's type: Oxanium for names and headings, Exo 2 for reading text
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Oxanium:wght@400;500;600;700;800&family=Exo+2:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,500&display=swap';
  document.head.appendChild(l);
  installSparkle();
}

// studio edits first (short timeout), then the game
loadOverrides().finally(() => createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>));
