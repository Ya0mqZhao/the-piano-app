import type { Section } from './tutorial';

export const SECTIONS_A: Section[] = [
  {
    id: 'theme',
    name: 'Theme, in A minor',
    from: 1,
    to: 16,
    tip:
      'The rondo’s opening: an eight-bar statement and an eight-bar answer. Almost everything hard about the piece is here in miniature — a held note, then a fast turn that has to stay quiet and even.',
    left:
      'A bass A on the beat with a C–E dyad on every quaver, eight to the bar, and it never changes shape for the first eight bars. Play it as one gesture: down on the bass, light on the dyad, no accent anywhere.',
    right:
      'Bar 1 is a held C5 with the turn D–C–B–C tucked in after it; bar 3 is the same turn twice over, B–A–G♯–A. The fingers do all of it — the wrist stays still, or the semiquavers will sound lumpy.',
  },
  {
    id: 'theme-close',
    name: 'Theme, varied close',
    from: 17,
    to: 24,
    tip:
      'The first three bars are the opening again, note for note. Then Mozart swerves: a diminished chord on F♯ in bar 20, E major in 21, C major in 22, and a cadence whose last bass note is C♯ — the hinge that lets the music turn into A major.',
    left:
      'Bars 20–23 are the ones to isolate: F♯ with D♯ and A, then E, then C, then back to A. Read each chord by name before you play it, and notice that the C♯ in the last bar is a leading note, not a wrong note.',
    right:
      'The tune leaves its turn figures and becomes a falling scale — C6 down to G♯5 in bar 21, then A5–E5–F5–D5. Keep the top note of each group on the beat and let the rest fall away.',
  },
  {
    id: 'march',
    name: 'March theme, in A major',
    from: 25,
    to: 32,
    tip:
      'The “Turkish” music proper: repeated dyads in the right hand over a drumming left, in A major. This is the passage audiences remember, and the one most often played too loudly.',
    left:
      'Repeated A quavers for two bars, then D and E major — the bass changes chord under a right hand that barely moves. Keep the quavers short and dry; they are a drum, not a melody.',
    right:
      'Two-note chords, C♯6 over C♯5 and A5 over A4, alternating. Play them with a light, high wrist and let the lower note be softer than the top one, or the whole passage turns to mud.',
  },
  {
    id: 'episode-fsharp',
    name: 'F♯ minor episode',
    from: 33,
    to: 40,
    tip:
      'The first real key change: F♯ minor, four sharps, and the left hand switches to the pattern that carries the rest of the middle section — bass note, then chord, on every quaver.',
    left:
      'F♯3 with C♯4–A3, then G♯3 with C♯4–B3. Two shapes only, and they alternate; find the shape under the hand once and stop reading the individual notes.',
    right:
      'The melody is a dyad line, F♯5 over A5, G♯5 over B5, with a chromatic slip in bars 38–39 (D♯–E–F♯). Those semitones are the character of the passage — make them deliberate, not smudged.',
  },
  {
    id: 'march-continues',
    name: 'March continuation and B minor',
    from: 41,
    to: 56,
    tip:
      'Sixteen bars in two halves: A major rising figures first, then the F♯ minor material again, this time sliding down to B minor before the music turns back towards A.',
    left:
      'The bass is A3–E4–C♯4 through the first eight bars, then the F♯ minor shape returns, then B2 with B3–F♯3 in bars 53–54. Mark those three bass notes in your score — they are the map of the section.',
    right:
      'Bars 41–44 are a rising figure, A–B–C♯–D, answered an octave up. Keep the thumb light: the pattern is one continuous line even though it looks like a chord.',
  },
];
