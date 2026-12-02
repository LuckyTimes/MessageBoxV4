import { useId, type ReactNode } from 'react';
import styles from './Field.module.css';

interface FieldControlProps {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': true | undefined;
}
interface FieldProps {
  label: string;
  help?: string;
  error?: string;
  children: (props: FieldControlProps) => ReactNode;
}
export function Field({ label, help, error, children }: FieldProps): React.JSX.Element {
  const id = useId();
  const description =
    [help ? id + '-help' : '', error ? id + '-error' : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className={styles['field']}>
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-describedby': description, 'aria-invalid': error ? true : undefined })}
      {help && <span id={id + '-help'}>{help}</span>}
      {error && (
        <span id={id + '-error'} className={styles['error']}>
          {error}
        </span>
      )}
    </div>
  );
}
