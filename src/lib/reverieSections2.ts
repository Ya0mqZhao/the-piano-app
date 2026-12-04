import type { Section } from './tutorial';

/**
 * Rêverie, mapped from the note data rather than from memory: the melody
 * arrives in bar 9 and returns at 83 an octave lower (bars 84–87 repeat
 * 11–12 note for note), bars 27–30 repeat 25–28, bar 34 is the right hand
 * alone, bar 50 is a single A4, and bar 75 is the piece's only 3/4 bar.
 */
export const REVERIE_SECTIONS_B: Section[] = [
  {
    id: 'fall',
    name: 'Falling away, then a darker turn',
    from: 49,
    to: 64,
    tip:
      'The music drops to F1 in bar 49 and almost stops in bar 50, where there is one note and nothing else. From 57 the colour darkens — B♭, C♯ and G♯ arrive in the same bar — and the melody settles into the middle of the keyboard.',
    left:
      'Bar 49 is the lowest note in the piece: let the hand fall into it rather than reaching for it. Bars 57–64 alternate bass notes with chords on the offbeat, so the left hand has to keep a pulse on its own.',
    right:
      'Bar 50 is a single A4 held for two beats, and it has to sound like a breath rather than a mistake — wait for it. After that the line stays between E4 and C♯6; read it one bar at a time, in small groups.',
  },
  {
    id: 'climax',
    name: 'The climax, and the build to the return',
    from: 65,
    to: 82,
    tip:
      'The densest, loudest stretch. It opens on C♯6 at bar 65, breaks into sixteenth-note triplets at 69, and at bar 75 the right hand descends a scale — that is the piece’s only 3/4 bar, so the fourth beat is a rest here.',
    left:
      'Bars 65–72 alternate held notes with triplet arpeggios — three notes in the left hand against two in the right. Count the triplets out loud as "three" until they stop needing to be counted.',
    right:
      'From the triplet figure at 69 to the top F6 at 80 this is one long climb in register. Learn the top three bars first; the rest is much easier once your hand knows where it is going.',
  },
  {
    id: 'return',
    name: 'The theme in the left hand',
    from: 83,
    to: 90,
    tip:
      'The opening melody comes back, but in the left hand this time, with the right hand floating above it. Bars 84–87 repeat bars 11–12 note for note: the notes are already in your fingers, only the hand has changed.',
    left:
      'The tune is yours now: F2–C3–A3–F4–D4–A3–C4–F4 — the same shape you played as an accompaniment, but it has to sing. Bring out the top note of each group and let the bass notes go.',
    right:
      'The right hand is the accompaniment here — quiet chords and short figures over the melody. Play it as softly as you can and still be heard, and let the left hand lead.',
  },
  {
    id: 'coda',
    name: 'Coda',
    from: 91,
    to: 101,
    tip:
      'The last page: a chromatic turn at 91, A5 at 99, then the close — an A6 over a left-hand roll, and a final three-note chord. Everything here is about letting the sound die away rather than finishing it off.',
    left:
      'Bars 91–96 move in half notes beneath the right hand; bar 100 is a rising arpeggio from F1 that has to arrive with the top note in the right hand. Slow it right down and place the last chord exactly.',
    right:
      'The melody ends on A5 and then A6, the highest note in the piece. Do not hit it — arrive at it. The last bar is three notes, A5–C5–A4, and wants to be as quiet as the opening.',
  },
];
