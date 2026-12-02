import { type FormEvent, type ReactElement, useState } from 'react';

import { useCreateNote } from '../model/use-create-note';
import styles from './CreateNoteForm.module.css';

export function CreateNoteForm(): ReactElement {
  const [title, setTitle] = useState('');
  const createNote = useCreateNote();

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    createNote.mutate(
      { title, body: '' },
      {
        onSuccess: () => {
          setTitle('');
        },
      },
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <label htmlFor="note-title">Title</label>
      <input
        id="note-title"
        value={title}
        maxLength={200}
        required
        onChange={(event) => {
          setTitle(event.target.value);
        }}
      />
      <button type="submit" disabled={createNote.isPending}>
        Create
      </button>
      {createNote.isError && (
        <p role="alert" className={styles.error}>
          {createNote.error.message}
        </p>
      )}
    </form>
  );
}
