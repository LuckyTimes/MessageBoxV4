import { useLayoutEffect, useState, type ReactElement } from 'react';
import { Button } from '#shared/ui';
import { maxDocumentBytes } from '../api/delivery';
import styles from './View.module.css';

type Preview = { url: string } | { error: string };
type PdfPreviewProps = Readonly<{ file: File; signal: AbortSignal }>;

function usePdfPreview({ file, signal }: PdfPreviewProps): Preview | null {
  const [preview, setPreview] = useState<Preview | null>(null);
  useLayoutEffect(() => {
    if (signal.aborted) return;
    let active = true;
    let url: string | undefined;
    function release() {
      active = false;
      if (url) URL.revokeObjectURL(url);
      url = undefined;
    }
    signal.addEventListener('abort', release, { once: true });
    void file
      .slice(0, 8)
      .text()
      .then((header) => {
        if (!active) return;
        if (!/^%PDF-[12]\.[0-9]$/u.test(header)) {
          setPreview({ error: 'Содержимое файла не распознано как PDF.' });
          return;
        }
        // Keep the selected bytes in the browser's native PDF viewer with a fixed PDF MIME.
        url = URL.createObjectURL(new Blob([file], { type: 'application/pdf' }));
        setPreview({ url });
      })
      .catch(() => {
        if (active) setPreview({ error: 'Не удалось прочитать PDF.' });
      });
    return () => {
      signal.removeEventListener('abort', release);
      release();
    };
  }, [file, signal]);
  return preview;
}

function PdfFrame(props: PdfPreviewProps): ReactElement {
  const preview = usePdfPreview(props);
  if (!preview) return <p role="status">Открываем предпросмотр PDF.</p>;
  if ('error' in preview) return <p role="status">{preview.error}</p>;
  return (
    <iframe
      className={styles['pdfPreview']}
      title="Предпросмотр PDF"
      referrerPolicy="no-referrer"
      src={preview.url}
    />
  );
}

export function PdfPreview({ file, signal }: PdfPreviewProps): ReactElement | null {
  const [selected, setSelected] = useState<File | null>(null);
  if (file.type !== 'application/pdf' || file.size === 0 || file.size > maxDocumentBytes)
    return null;
  if (signal.aborted) return null;
  if (!navigator.pdfViewerEnabled)
    return <p role="status">Браузер не поддерживает встроенный предпросмотр PDF.</p>;
  const open = selected === file;
  return (
    <>
      <Button
        variant="secondary"
        aria-expanded={open}
        onClick={() => {
          setSelected(open ? null : file);
        }}
      >
        {open ? 'Закрыть предпросмотр PDF' : 'Предпросмотр PDF'}
      </Button>
      {open && <PdfFrame file={file} signal={signal} />}
    </>
  );
}
