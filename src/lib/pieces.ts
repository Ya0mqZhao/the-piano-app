/** The pieces the app offers, and what is actually known about each. */

export type PieceId = 'maple-leaf-rag' | 'il-porco-rosso' | 'alla-turca' | 'reverie';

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
    meta: 'A minor · 2/4 · 127 bars · target 93 bpm (ABRSM recording 2:45)',
    ready: true,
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
  {
    id: 'reverie',
    title: 'Rêverie',
    composer: 'Claude Debussy · 1890',
    exam: 'Repertoire · not on the ABRSM 2025 & 2026 syllabus',
    blurb:
      'Debussy’s dreamiest piece, taken apart the same way: the rocking opening, the theme in F, the chordal middle and the climb to the climax, then the theme coming back in the left hand. Twenty-six steps, one section at a time, each looped at a tempo you can manage.',
    meta: 'F major · 4/4 · 101 bars · target 92 bpm (a typical recording runs 4:20)',
    ready: true,
    links: [
      {
        label: 'Public-domain score (IMSLP · Fromont, 1905)',
        href: 'https://imslp.org/wiki/R%C3%AAverie,_CD_76_(Debussy,_Claude)',
      },
      {
        label: 'The note data behind this tutorial (DCML corpus)',
        href: 'https://github.com/DCMLab/debussy_other_piano_pieces',
      },
    ],
  },
];
