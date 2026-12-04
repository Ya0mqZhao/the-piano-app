import { useState } from 'react';
import { SheetReader } from './components/SheetReader';
import { Tutorial } from './components/Tutorial';
import { courseFor, type Course } from './lib/courses';
import { PIECE_CARDS, type PieceId } from './lib/pieces';

export default function App() {
  const [started, setStarted] = useState<PieceId | null>(null);
  const [photo, setPhoto] = useState<Course | null>(null);
  const course = started ? courseFor(started) : null;

  if (photo) return <Tutorial key={photo.id} course={photo} onRestart={() => setPhoto(null)} />;
  if (course) return <Tutorial key={course.id} course={course} onRestart={() => setStarted(null)} />;

  return (
    <div className="app landing">
      <header className="topbar">
        <div className="wordmark">
          the <strong>piano</strong> app
        </div>
        <span className="topbar-note">plays in your browser · nothing uploaded</span>
      </header>

      <main className="hero">
        <p className="eyebrow">three exam pieces · ABRSM Grade 8 · 2025 &amp; 2026 · and Rêverie</p>
        <h1>
          learned
          <br />
          <span className="hero-sub">hand by hand</span>
        </h1>
        <p className="lede">
          Pick a piece. Each one is broken into short steps — one hand, then the other, then together — looped at a
          tempo you can manage, with the keyboard showing which hand takes which key, and which finger.
        </p>

        <div className="piece-picker">
          {PIECE_CARDS.map((card) => (
            <article key={card.id} className={`piece-card ${card.ready ? '' : 'is-pending'}`}>
              <p className="piece-card-exam">{card.exam}</p>
              <h2>{card.title}</h2>
              <p className="piece-card-composer">{card.composer}</p>
              <p className="piece-card-blurb">{card.blurb}</p>
              <p className="piece-card-meta">{card.meta}</p>

              {card.ready ? (
                <div className="start-row">
                  <button type="button" className="primary-btn big" onClick={() => setStarted(card.id)}>
                    Start the tutorial
                  </button>
                </div>
              ) : (
                <>
                  <span className="pending-chip">notes to come</span>
                  {card.pending && <p className="piece-card-pending">{card.pending}</p>}
                </>
              )}

              {card.links && (
                <ul className="piece-card-links">
                  {card.links.map((l) => (
                    <li key={l.href + l.label}>
                      <a href={l.href} target="_blank" rel="noreferrer">
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>

        <SheetReader onOpen={setPhoto} />

        <ol className="steps">
          <li>
            <span className="step-num">1</span>
            <div>
              <strong>One hand at a time</strong>
              <p>Left hand alone, then right, then both — every section, at a slow tempo first.</p>
            </div>
          </li>
          <li>
            <span className="step-num">2</span>
            <div>
              <strong>Loop the section</strong>
              <p>Play eight or sixteen bars on repeat until the shape is in your hands, not in your eyes.</p>
            </div>
          </li>
          <li>
            <span className="step-num">3</span>
            <div>
              <strong>Watch the line</strong>
              <p>The playhead crosses the notes as they sound, so you always know where you are.</p>
            </div>
          </li>
        </ol>

        <p className="footnote">
          Three of the pieces are set on the ABRSM 2025 &amp; 2026 syllabus at Grade 8; Rêverie is not — it is here as
          repertoire, from the same public-domain first edition. The tutorials follow the syllabus’s own rules: repeats and first-time bars are not taken unless they are very short, and for pieces that are not
          arrangements ABRSM allows any edition — so where a public-domain text exists it is used, and where the piece
          is still in copyright the notes wait for your own copy of the score. Bar numbers may sit a bar or two away
          from your book, so check each step against your own copy before committing it to memory.
        </p>
      </main>
    </div>
  );
}
