import { useContext } from 'react';
import { AppearanceControls } from '#features/ui-primitives';
import { ThemeContext } from './theme/ThemeProvider';
import { themes, accents } from './theme/appearance';
import type { ReactNode } from 'react';
import styles from './Shell.module.css';
export function Shell({
  navigation,
  children,
}: {
  navigation: ReactNode;
  children: ReactNode;
}): React.JSX.Element {
  const theme = useContext(ThemeContext);
  return (
    <div className={styles['shell']}>
      <a className={styles['skip']} href="#messagebox-content">
        К содержимому
      </a>
      <header className={styles['header']}>
        <h1>MessageBox</h1>
        {navigation}
      </header>
      {theme && !theme.fixed && (
        <AppearanceControls
          theme={theme.appearance.theme}
          accent={theme.appearance.accent}
          themes={themes}
          accents={accents}
          onChange={theme.change}
        />
      )}
      <main id="messagebox-content" tabIndex={-1} className={styles['content']}>
        {children}
      </main>
    </div>
  );
}
