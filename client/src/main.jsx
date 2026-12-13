import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Weight, width and optical size axes; optical size follows the font size on its own
import '@fontsource-variable/bricolage-grotesque/standard.css';
import '@fontsource-variable/martian-mono/standard.css';
import './index.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
