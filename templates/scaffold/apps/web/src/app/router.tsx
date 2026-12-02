import { createBrowserRouter } from 'react-router';

import { HomePage } from '#pages/home';

// Verify the router API against installed react-router types before extending (rules/versions.md).
export const router = createBrowserRouter([{ path: '/', element: <HomePage /> }]);
