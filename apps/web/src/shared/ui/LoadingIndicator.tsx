import styles from './LoadingIndicator.module.css';
export function LoadingIndicator({
  label = 'Загрузка',
  decorative = false,
}: {
  label?: string;
  decorative?: boolean;
}): React.JSX.Element {
  return (
    <span
      className={styles['indicator']}
      role={decorative ? undefined : 'status'}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative || undefined}
    >
      <span className={styles['dot']} />
    </span>
  );
}
