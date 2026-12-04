/** The pieces the app offers, and what is actually known about each. */

export type PieceId = 'maple-leaf-rag' | 'il-porco-rosso' | 'alla-turca';

export type PieceCard = {
  id: PieceId;
  title: string;
  composer: string;
  /** syllabus entry, verified against the ABRSM 2025 & 2026 specification */
  exam: string;
  blurb: string;
  /** one line of hard facts: key, length, tempo */
  meta: string;
  ready: boolean;
  /** shown instead of the start button when the notes aren't in yet */
  pending?: string;
  links?: Array<{ label: string; href: string }>;
};

export const PIECE_CARDS: PieceCard[] = [
  {
    id: 'maple-leaf-rag',
    title: 'Maple Leaf Rag',
    composer: 'Scott Joplin · 1899',
    exam: 'ABRSM Grade 8 · 2025 & 2026 · List C, No. 2',
    blurb:
      'Joplin’s rag, taken apart bar by bar: the introduction, both strains, the trio in D♭ and the close. Twenty short steps, each one looped at a tempo you can actually manage, with the keyboard showing which hand takes which key — and which finger.',
    meta: 'A♭ major · 2/4 · 80 bars · target 82 bpm (ABRSM recording 1:58)',
    ready: true,
    links: [
      {
        label: 'ABRSM’s own recording · 1:58',
        href: 'https://abrsm.ffm.to/pianoexampieces20252026abrsmgrade8',
      },
      {
        label: 'The whole Grade 8 book, played through (19:32)',
        href: 'https://www.youtube.com/watch?v=O9_7LUlF6_Q',
      },
    ],
  },
  {
    id: 'alla-turca',
    title: 'Alla Turca',
    composer: 'W. A. Mozart · Sonata in A, K. 331',
    exam: 'ABRSM Grade 8 · 2025 & 2026 · List A, No. 1',
    blurb:
      'The third movement of K. 331: an A-minor rondo that keeps breaking into march, with the Turkish episode in A major and its drumming repeated chords. The syllabus asks for it “with first, third and final repeat”, so those repeats stay in.',
    meta: 'A minor · 2/4 · 127 bars · 2:45 on ABRSM’s recording',
    ready: false,
    pending:
      'Sourced, not yet built. Mozart is public domain, so I already have the Mutopia engraving parsed into 127 bars of note data — what is missing is the section map and the step briefs, which I want to take from the engraving rather than guess. Nothing to send me for this one.',
    links: [
      {
        label: 'ABRSM’s own recording · 2:45',
        href: 'https://abrsm.ffm.to/pianoexampieces20252026abrsmgrade8',
      },
      {
        label: 'Public-domain score (Mutopia, KV 331)',
        href: 'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=108',
      },
    ],
  },
  {
    id: 'il-porco-rosso',
    title: 'il porco rosso',
    composer: 'Joe Hisaishi · from Porco Rosso',
    exam: 'ABRSM Grade 8 · 2025 & 2026 · List B, No. 2',
    blurb:
      'Hisaishi’s theme in the exam’s four-page arrangement: a slow A-major melody carried over a freely unfolding, dense texture that runs from A3 up to F♯6 — the most “film” of the Grade 8 pieces.',
    meta: 'A major · 4 pages · 3:26 on ABRSM’s recording',
    ready: false,
    pending:
      'The notes aren’t in yet. Unlike the Joplin and the Mozart there is no public-domain edition of this piece — it is still in copyright with the publisher, so I can’t transcribe it from an open score. Send me the four exam-book pages and I’ll turn them into the same hand-by-hand steps.',
    links: [
      {
        label: 'Performance of the Grade 8 version you linked',
        href: 'https://youtu.be/sZk1MGpX-Xk',
      },
      {
        label: 'ABRSM’s own recording · 3:26',
        href: 'https://abrsm.ffm.to/pianoexampieces20252026abrsmgrade8',
      },
    ],
  },
];
