import type { ReactNode } from 'react';
import styles from './Badge.module.css';
interface BadgeProps {
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
  children: ReactNode;
}
export function Badge({ tone = 'neutral', children }: BadgeProps): React.JSX.Element {
  return (
    <span className={styles['badge']} data-tone={tone}>
      {children}
    </span>
  );
}
