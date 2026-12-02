import type { ReactElement } from 'react';

import { useApiHealth } from '../model/use-api-health';

export function HomePage(): ReactElement {
  const health = useApiHealth();

  let apiStatus = 'checking…';
  if (health.isError) {
    apiStatus = 'unavailable';
  } else if (health.data) {
    apiStatus = health.data.status;
  }

  return (
    <main>
      <h1>App</h1>
      <p>API: {apiStatus}</p>
    </main>
  );
}
