import { useRef, useState } from 'react';
import { useModal } from '../lib/useModal';

interface Props {
  onSubmit: (text: string) => void;
  onClose: () => void;
}

export function AddTextSheet({ onSubmit, onClose }: Props) {
  const [text, setText] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const ref = useModal<HTMLElement>(onClose, { initialFocus: 'textarea' });

  const pasteFromClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setNote('The clipboard is empty.');
        return;
      }
      setText((current) => (current ? `${current}\n\n${clip}` : clip));
      setNote(null);
    } catch {
      setNote('Clipboard permission was declined - paste with Ctrl/Cmd+V instead.');
    }
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    const body = await file.text();
    setText((current) => (current ? `${current}\n\n${body}` : body));
  };

  return (
    <div className="sheet-backdrop" onClick={onClose} role="presentation">
      <section
        ref={ref}
        tabIndex={-1}
        className="settings-sheet add-sheet"
        data-sheet
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <h2 id="add-title">Read your own text</h2>
          <button type="button" className="icon-button tide-target" data-tide-target onClick={onClose} aria-label="Close">
            Close
          </button>
        </header>
        <p className="fine">
          Paste anything - an article, notes, a letter. It stays in this tab's memory; nothing is uploaded or saved.
        </p>
        <label className="field add-field">
          <span>Text</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={12}
            placeholder="Paste text here..."
            autoFocus
          />
        </label>
        <div className="button-row">
          <button type="button" className="btn primary" disabled={!text.trim()} onClick={() => onSubmit(text)}>
            Read it
          </button>
          <button type="button" className="btn ghost" onClick={pasteFromClipboard}>
            Paste from clipboard
          </button>
          <button type="button" className="btn ghost" onClick={() => fileRef.current?.click()}>
            Open a .txt / .md file
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".txt,.md,text/plain,text/markdown"
            hidden
            onChange={(e) => void readFile(e.target.files?.[0])}
          />
        </div>
        {note ? <p className="fine" role="status">{note}</p> : null}
      </section>
    </div>
  );
}
