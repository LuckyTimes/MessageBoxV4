import './src/app/styles/tokens.css';

// The gateway supplies the exact Web bundle from the same build as the asset list.
const root = globalThis.document.getElementById('root');
if (root) {
  const status = globalThis.document.createElement('p');
  status.setAttribute('role', 'status');
  status.textContent = 'Загружаем кабинет…';
  root.replaceChildren(status);
  globalThis.setTimeout(() => {
    if (!status.isConnected) return;
    globalThis.history.replaceState(null, '', '?relaunch=' + root.dataset.relaunch);
    status.textContent = 'Не удалось загрузить кабинет. Откройте его заново из внешней системы.';
  }, 20000);
}
