import { useCallback, useRef, useState } from 'react';
import { Practice } from './components/Practice';
import { recognizeSheet, type OmrResult } from './lib/omr';
import { samplePiece, type Piece } from './lib/model';

type Meta = {
  warnings: string[];
  confidence: number;
  stats?: { staffs: number; noteheads: number; bars: number };
};

const EMPTY_META: Meta = { warnings: [], confidence: 1 };

async function readImage(file: File): Promise<ImageData> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('That file could not be opened as an image.'));
      el.src = url;
    });
    const maxW = 1500;
    const maxH = 2100;
    const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser would not give us a canvas to read the photo.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function App() {
  const [piece, setPiece] = useState<Piece | null>(null);
  const [meta, setMeta] = useState<Meta>(EMPTY_META);
  const [stage, setStage] = useState<'idle' | 'reading' | 'error'>('idle');
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const runRecognition = useCallback(async (file: File) => {
    setStage('reading');
    setError('');
    try {
      const data = await readImage(file);
      // let the loading state paint before the (synchronous) recognition pass
      await new Promise((r) => setTimeout(r, 80));
      const result: OmrResult = recognizeSheet(data);
      setPiece(result.piece);
      setMeta({ warnings: result.warnings, confidence: result.confidence, stats: result.stats });
      setStage('idle');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong reading that photo.');
      setStage('error');
    }
  }, []);

  const onFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (file) void runRecognition(file);
  };

  const updatePiece = useCallback((update: (p: Piece) => Piece) => {
    setPiece((p) => (p ? update(p) : p));
  }, []);

  if (piece) {
    return (
      <Practice
        piece={piece}
        meta={meta}
        setPiece={updatePiece}
        onNewPhoto={() => {
          setPiece(null);
          setMeta(EMPTY_META);
          setStage('idle');
          if (inputRef.current) inputRef.current.value = '';
        }}
      />
    );
  }

  return (
    <div className="app landing">
      <header className="topbar">
        <div className="wordmark">
          the <strong>piano</strong> app
        </div>
        <span className="topbar-note">plays in your browser · nothing uploaded</span>
      </header>

      <main className="hero">
        <p className="eyebrow">for absolute beginners</p>
        <h1>
          Photograph the music.
          <br />
          Play the music.
        </h1>
        <p className="lede">
          Upload a photo of any sheet music — even something that looks far too hard. The Piano App turns it into
          bars you can hear, slow right down, and play one at a time, with a keyboard underneath showing exactly
          which hand takes which key.
        </p>

        <div
          className={`dropzone ${dragging ? 'is-dragging' : ''} ${stage === 'reading' ? 'is-busy' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            onFiles(e.dataTransfer.files);
          }}
        >
          {stage === 'reading' ? (
            <div className="reading">
              <span className="spinner" />
              <strong>Reading your sheet music…</strong>
              <span>finding the staffs, the notes and the bar lines</span>
            </div>
          ) : (
            <>
              <div className="drop-icon" aria-hidden="true">
                <svg viewBox="0 0 48 48" width="40" height="40">
                  <rect x="5" y="9" width="38" height="30" rx="4" fill="none" stroke="currentColor" strokeWidth="2.4" />
                  <circle cx="18" cy="20" r="3.4" fill="currentColor" />
                  <path d="M8 34l10-10 7 7 6-5 9 8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
                </svg>
              </div>
              <strong className="drop-title">Drop a photo of your sheet music</strong>
              <span className="drop-sub">a phone snap is fine — straighten it as best you can</span>
              <div className="drop-actions">
                <button type="button" className="primary-btn" onClick={() => inputRef.current?.click()}>
                  Choose a photo
                </button>
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => {
                    setPiece(samplePiece());
                    setMeta(EMPTY_META);
                  }}
                >
                  Try the sample piece
                </button>
              </div>
            </>
          )}
        </div>

        {stage === 'error' && <p className="error-line">{error}</p>}

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => onFiles(e.target.files)}
        />

        <ol className="steps">
          <li>
            <span className="step-num">1</span>
            <div>
              <strong>Photograph a page</strong>
              <p>Printed music reads best. Any photo app, any angle you can straighten.</p>
            </div>
          </li>
          <li>
            <span className="step-num">2</span>
            <div>
              <strong>We find the bars</strong>
              <p>Staffs, note heads, note lengths and bar lines become bars you can scroll.</p>
            </div>
          </li>
          <li>
            <span className="step-num">3</span>
            <div>
              <strong>Play it bar by bar</strong>
              <p>Hear each bar, watch the keys light up, and see which hand takes the notes.</p>
            </div>
          </li>
        </ol>

        <p className="footnote">
          Note reading is done on your device with classical image processing, so it is a first draft: check a bar or
          two below and tap any note to correct it. The two clefs become the two hands, and the keys under the music
          show which finger to use.
        </p>
      </main>
    </div>
  );
}
