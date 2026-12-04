import type { Section } from './tutorial';

/**
 * Rêverie, mapped from the note data rather than from memory: the melody
 * arrives in bar 9 and returns at 83 an octave lower (bars 84–87 repeat
 * 11–12 note for note), bars 27–30 repeat 25–28, bar 34 is the right hand
 * alone, bar 50 is a single A4, and bar 75 is the piece's only 3/4 bar.
 */
export const REVERIE_SECTIONS_A: Section[] = [
{
    id: 'opening',
    name: 'The rocking opening',
    from: 1,
    to: 8,
    tip:
      'Two bars of left hand alone before anything else happens, then the right hand joins — a held G5 on the downbeat of bar 3, a short triplet figure at bar 5. The whole piece is already in these eight bars: a rocking accompaniment that never quite lands where you expect.',
    left:
      'One shape per bar, eight eighths: B♭3–C4–D4–G4 down to D4–C4–B♭3, with the G held across the middle of the bar. Keep the eighths perfectly even and quiet; the rocking is the music, not a warm-up.',
    right:
      'You have very little to do, which is why it has to be beautiful. The first note is a held G5 on the downbeat of bar 3; bar 5 turns the same idea into a triplet before settling on a long D5. Find each note while the left hand is still rocking.',
  },
  {
    id: 'theme',
    name: 'The theme, in F',
    from: 9,
    to: 16,
    tip:
      'The melody arrives: an A4 held across the bar while the left hand walks F–C–A–F up and back. It is a two-bar phrase repeated with the melody moving, so learn one bar properly and follow the shape.',
    left:
      'One bar, repeated throughout: F2–C3–A3–F4–D4–A3–C4–F4. Nothing changes inside the bar, so the only difficulty is keeping it beneath the melody without accenting the thumb on the way up.',
    right:
      'Long notes first, then short ones. Start by holding A4 for the whole bar with the left hand underneath, then add the quicker phrases from bar 11 — the fingers move, the wrist stays still.',
  },
  {
    id: 'verse',
    name: 'The theme continues, and grows',
    from: 17,
    to: 32,
    tip:
      'The same tune over new harmony. The left hand drops to A2 and E3 at bar 17, and by bar 25 the right hand is up at C6 and D6 over a B♭ pedal. Bars 27–30 are bars 25–28 again, so half this section is a repeat.',
    left:
      'Bars 17–24 rock on A and E; bars 25–32 sit on B♭ with a walking line above it. Learn the two positions on their own, then notice how little else changes between them.',
    right:
      'The line climbs: A4 at bar 17, C6 at 25, D6 at 26. Practise the top of the climb first, hands alone, then fill in the notes underneath it.',
  },
  {
    id: 'middle',
    name: 'Chords, then the climb',
    from: 33,
    to: 48,
    tip:
      'The texture changes. Bar 34 is the right hand alone, a broken chord from C5 up to C6 and back; then E♭ colours (35–40), G♯ (41–44) and a C-major plateau (45–48) where the left hand holds a chord for half a bar at a time.',
    left:
      'Mostly single notes and fifths until bar 45, where the hand takes three notes at once — C4–B♭3–G3 — and holds them. Find those chords as one hand shape rather than three fingers.',
    right:
      'Bar 34 is a pure broken chord: practise it as an exercise, up and down, until the thumb turns without a bump. After it, the right hand runs in eighths beneath a held top note — keep the top note singing while the inner notes move.',
  },
];
