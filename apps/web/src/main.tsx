import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { MessageBoxRouter } from './app/router';

const container = document.getElementById('root');
if (!container) throw new Error('Root element is missing.');
createRoot(container).render(
  <BrowserRouter>
    <MessageBoxRouter />
  </BrowserRouter>,
);
