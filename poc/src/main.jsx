import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import WeatherWidget from './WeatherWidget.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <main>
      <h1>Widget météo configurable</h1>
      <p className="lede">
        Preuve de concept de la pile choisie : un composant <strong>React</strong> appelle
        une API <strong>FastAPI</strong>, qui interroge elle-même <strong>Open-Meteo</strong>.
      </p>
      <WeatherWidget />
    </main>
  </StrictMode>,
);
