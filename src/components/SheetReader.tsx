import { useMemo, useRef, useState } from 'react';
import type { Course } from '../lib/courses';
import type { OmrResult } from '../lib/omr';
import { photoCourse, readImageFile, readPage } from '../lib/photo';

/** The recogniser still carries notes about its old editor, which this screen doesn't have. */
function usefulWarnings(warnings: string[]): string[] {
  return warnings.filter((w) => !/tap a note/i.test(w)).slice(0, 4);
}

function notesIn(result: OmrResult): number {
  return result.piece.measures.reduce((n, m) => n + m.notes.length, 0);
}

export function SheetReader({ onOpen }: { onOpen: (course: Course) => void }) {
  const input = useRef<HTMLInputElement>(null);
  /** which slot the next chosen file fills: an index to replace, or null to append */
  const target = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyAt, setBusyAt] = useState<number | null>(null);
  const [pages, setPages] = useState<OmrResult[]>([]);
  const [name, setName] = useState('Your score');
  const [error, setError] = useState<{ message: string; warnings: string[] } | null>(null);

  const course = useMemo(() => (pages.length ? photoCourse(pages, name) : null), [pages, name]);

  const bars = pages.reduce((n, p) => n + p.piece.measures.length, 0);
  const notes = pages.reduce((n, p) => n + notesIn(p), 0);
  const key = pages.find((p) => p.piece.key !== 'C')?.piece.key ?? pages[0]?.piece.key ?? 'C';
  const confidence = pages.length
    ? Math.round((pages.reduce((n, p) => n + p.confidence, 0) / pages.length) * 100)
    : 0;
  const warnings = pages.length ? usefulWarnings(pages[pages.length - 1].warnings) : [];

  const handle = async (file: File | undefined, index: number | null) => {
    if (!file || busy) return;
    setError(null);

    if (!file.type.startsWith('image/')) {
      setError({
        message: 'That isn’t an image. A photo or a scan (JPG or PNG) of one page works best.',
        warnings: [],
      });
      return;
    }

    setBusy(true);
    setBusyAt(index);
    // give the busy state a frame to paint before the recogniser takes the thread
    await new Promise((resolve) => setTimeout(resolve, 40));

    try {
      const result = readPage(await readImageFile(file));

      if (notesIn(result) === 0) {
        setError({
          message:
            'No notes were found on that page. A flat, well-lit photo taken straight on — one page at a time — reads best.',
          warnings: result.warnings,
        });
        return;
      }

      if (index === null) {
        if (pages.length === 0) {
          const trimmed = file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').trim();
          setName(trimmed || 'Your score');
        }
        setPages((prev) => [...prev, result]);
      } else {
        setPages((prev) => prev.map((p, i) => (i === index ? result : p)));
      }
    } catch (err) {
      setError({
        message: err instanceof Error ? err.message : 'That image could not be read.',
        warnings: [],
      });
    } finally {
      setBusy(false);
      setBusyAt(null);
      target.current = null;
      if (input.current) input.current.value = '';
    }
  };

  const pick = (index: number | null) => {
    target.current = index;
    input.current?.click();
  };

  const startOver = () => {
    setPages([]);
    setError(null);
  };

  return (
    <section className="reader">
      <h2>Or read your own copy</h2>
      <p className="reader-lede">
        For a piece that isn’t in the app — still in copyright, or just not here — photograph the pages of the copy you
        own, one at a time. Each one is read in this tab by the browser itself: the images are never uploaded, and the
        notes live only on your machine.
      </p>

      <input
        ref={input}
        type="file"
        accept="image/*"
        className="reader-input"
        onChange={(e) => handle(e.target.files?.[0], target.current)}
      />

      {pages.length > 0 && course ? (
        <div className="reader-result">
          <p className="reader-stats">
            <span>
              <strong>{bars}</strong> bar{bars === 1 ? '' : 's'}
            </span>
            <span>
              <strong>{notes}</strong> notes
            </span>
            <span>
              <strong>{pages.length}</strong> {pages.length === 1 ? 'page' : 'pages'}
            </span>
            <span>
              key <strong>{key}</strong>
            </span>
            <span>
              <strong>{confidence}%</strong> confident
            </span>
          </p>

          <ul className="reader-pages">
            {pages.map((page, i) => (
              <li
                key={i}
                className={`reader-page ${busyAt === i ? 'is-busy' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handle(e.dataTransfer.files?.[0], i);
                }}
              >
                <span className="reader-page-label">
                  Page {i + 1} · {page.piece.measures.length} bars · {notesIn(page)} notes ·{' '}
                  {Math.round(page.confidence * 100)}%
                </span>
                <button
                  type="button"
                  className="reader-page-swap"
                  onClick={() => pick(i)}
                  disabled={busy}
                >
                  {busyAt === i ? 'Reading…' : 'Replace'}
                </button>
              </li>
            ))}
          </ul>

          {warnings.length > 0 && (
            <ul className="reader-warnings">
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}

          <p className="reader-note">
            Check it against your copy as you play: the reader leaves out anything it can’t read, and a photographed
            bar line can shift a note into the next bar. A page that read badly can be replaced on its own — drop a
            better photo on its row.
          </p>

          <div className="reader-actions">
            <button type="button" className="primary-btn" onClick={() => onOpen(course)} disabled={busy}>
              Practise these bars
            </button>
            <button type="button" className="ghost-btn" onClick={() => pick(null)} disabled={busy}>
              Add page {pages.length + 1}
            </button>
            <button type="button" className="ghost-btn" onClick={startOver} disabled={busy}>
              Start over
            </button>
          </div>
        </div>
      ) : (
        <div
          className={`dropzone ${dragging ? 'is-dragging' : ''} ${busy ? 'is-busy' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handle(e.dataTransfer.files?.[0], null);
          }}
          onClick={() => pick(null)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              pick(null);
            }
          }}
        >
          {busy ? (
            <>
              <p className="drop-title">Reading the page…</p>
              <p className="drop-sub">Finding staves, noteheads and bar lines.</p>
            </>
          ) : (
            <>
              <p className="drop-title">Drop a photo of a page here</p>
              <p className="drop-sub">or click to choose one · JPG or PNG · nothing is uploaded</p>
            </>
          )}
        </div>
      )}

      {error && (
        <div className="reader-error">
          <p>{error.message}</p>
          {error.warnings.length > 0 && (
            <ul>
              {error.warnings.slice(0, 3).map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
