import { useRef, useState } from 'react';
import type { Course } from '../lib/courses';
import type { OmrResult } from '../lib/omr';
import { photoCourse, readImageFile, readPage } from '../lib/photo';

/** The recogniser still carries notes about its old editor, which this screen doesn't have. */
function usefulWarnings(warnings: string[]): string[] {
  return warnings.filter((w) => !/tap a note/i.test(w)).slice(0, 4);
}

type View =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'ready'; result: OmrResult; course: Course; notes: number }
  | { kind: 'error'; message: string; warnings: string[] };

export function SheetReader({ onOpen }: { onOpen: (course: Course) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [view, setView] = useState<View>({ kind: 'idle' });

  const handle = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setView({
        kind: 'error',
        message: 'That isn’t an image. A photo or a scan (JPG or PNG) of one page works best.',
        warnings: [],
      });
      return;
    }

    setView({ kind: 'busy' });
    // give the busy state a frame to paint before the recogniser takes the thread
    await new Promise((resolve) => setTimeout(resolve, 40));

    try {
      const pixels = await readImageFile(file);
      const result = readPage(pixels);
      const notes = result.piece.measures.reduce((n, m) => n + m.notes.length, 0);

      if (notes === 0) {
        setView({
          kind: 'error',
          message:
            'No notes were found on that page. A flat, well-lit photo taken straight on — one page at a time — reads best.',
          warnings: result.warnings,
        });
        return;
      }

      const name = file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').trim() || 'Your page';
      setView({ kind: 'ready', result, course: photoCourse(result, name), notes });
    } catch (err) {
      setView({
        kind: 'error',
        message: err instanceof Error ? err.message : 'That image could not be read.',
        warnings: [],
      });
    }
  };

  const reset = () => {
    setView({ kind: 'idle' });
    if (input.current) input.current.value = '';
  };

  return (
    <section className="reader">
      <h2>Or read your own copy</h2>
      <p className="reader-lede">
        For a piece that isn’t in the app — still in copyright, or just not here — photograph a page of the copy you
        own. It’s read in this tab by the browser itself: the image is never uploaded, and the notes stay on your
        machine.
      </p>

      <input
        ref={input}
        type="file"
        accept="image/*"
        className="reader-input"
        onChange={(e) => handle(e.target.files?.[0])}
      />

      {view.kind === 'ready' ? (
        <div className="reader-result">
          <p className="reader-stats">
            <span>
              <strong>{view.result.piece.measures.length}</strong> bars
            </span>
            <span>
              <strong>{view.notes}</strong> notes
            </span>
            <span>
              <strong>{view.result.stats.systems}</strong> systems
            </span>
            <span>
              key <strong>{view.result.piece.key}</strong>
            </span>
            <span>
              <strong>{Math.round(view.result.confidence * 100)}%</strong> confident
            </span>
          </p>

          {usefulWarnings(view.result.warnings).length > 0 && (
            <ul className="reader-warnings">
              {usefulWarnings(view.result.warnings).map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}

          <p className="reader-note">
            Check it against your copy as you play: the reader leaves out anything it can’t read, and a photographed
            bar line can shift a note into the next bar.
          </p>

          <div className="reader-actions">
            <button type="button" className="primary-btn" onClick={() => onOpen(view.course)}>
              Practise these bars
            </button>
            <button type="button" className="ghost-btn" onClick={reset}>
              Read another page
            </button>
          </div>
        </div>
      ) : (
        <div
          className={`dropzone ${dragging ? 'is-dragging' : ''} ${view.kind === 'busy' ? 'is-busy' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handle(e.dataTransfer.files?.[0]);
          }}
          onClick={() => input.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              input.current?.click();
            }
          }}
        >
          {view.kind === 'busy' ? (
            <>
              <p className="drop-title">Reading the page…</p>
              <p className="drop-sub">Finding staves, noteheads and bar lines.</p>
            </>
          ) : (
            <>
              <p className="drop-title">Drop a photo of the page here</p>
              <p className="drop-sub">or click to choose one · JPG or PNG · nothing is uploaded</p>
            </>
          )}
        </div>
      )}

      {view.kind === 'error' && (
        <div className="reader-error">
          <p>{view.message}</p>
          {view.warnings.length > 0 && (
            <ul>
              {view.warnings.slice(0, 3).map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
