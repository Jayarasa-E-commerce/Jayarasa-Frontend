import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { App } from './App';
import { StoreProvider } from './session';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/playfair-display';
import './styles.css';
import './storefront.css';
import './account.css';

const router = createBrowserRouter([
  { path: '*', element: <StoreProvider><App /></StoreProvider> },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
