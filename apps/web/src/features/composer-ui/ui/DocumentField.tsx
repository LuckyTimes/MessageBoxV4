import { useId, type ReactElement } from 'react';
import { Button } from '#shared/ui';
import type { useComposerState } from '../model/use-state';
import styles from './View.module.css';

export interface DocumentPreview {
  renderPreview?: (file: File) => ReactElement;
}

type DocumentFieldProps = Readonly<{
  editor: ReturnType<typeof useComposerState>;
  disabled: boolean;
}> &
  DocumentPreview;

export function DocumentField({
  editor,
  disabled,
  renderPreview,
}: DocumentFieldProps): ReactElement | null {
  const errorId = useId();
  const { file } = editor.draft;
  if (!editor.documentAccept && !file) return null;
  return (
    <div className={styles['document']}>
      {editor.documentAccept && (
        <label>
          Документ
          <input
            type="file"
            accept={editor.documentAccept}
            disabled={disabled}
            aria-describedby={editor.fileError ? errorId : undefined}
            onChange={(event) => {
              editor.chooseFiles(Array.from(event.currentTarget.files ?? []));
              event.currentTarget.value = '';
            }}
          />
        </label>
      )}
      {file && (
        <div className={styles['actions']}>
          <span>{file.name}</span>
          <span>{`${file.type} · ${file.size} Б`}</span>
          <Button variant="quiet" disabled={disabled} onClick={editor.chooseFiles.bind(null, [])}>
            Удалить документ
          </Button>
        </div>
      )}
      {file && !editor.fileError && renderPreview?.(file)}
      {editor.fileError && (
        <p id={errorId} role="status" className={styles['error']}>
          {editor.fileError}
        </p>
      )}
    </div>
  );
}
