import { Button } from './Button';
import { LoadingIndicator } from './LoadingIndicator';
import styles from './State.module.css';
interface StateProps {
  kind: 'loading' | 'empty' | 'error' | 'uncertain';
  message: string;
  retry?: () => void;
}
export function State({ kind, message, retry }: StateProps): React.JSX.Element {
  return (
    <section className={styles['state']} aria-live="polite" aria-busy={kind === 'loading'}>
      {kind === 'loading' && <LoadingIndicator decorative />}
      <p>{message}</p>
      {retry && kind !== 'loading' && (
        <Button variant="secondary" onClick={retry}>
          Повторить
        </Button>
      )}
    </section>
  );
}
