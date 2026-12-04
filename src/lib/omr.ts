/**
 * Sheet-music recognition, in the browser, with no model download.
 *
 * Pipeline:
 *   grayscale -> deskew (shear search) -> adaptive threshold ->
 *   staff lines -> run-length filter -> noteheads as blobs ->
 *   pitch from staff position -> stems/beams/opens/dots -> rhythm ->
 *   barlines per system -> bars -> key signature -> hands
 *   (treble = right, bass = left).
 *
 * Everything is expressed in staff spaces, so the same code reads a cropped
 * single staff and a full photographed page.
 *
 * It is deliberately conservative: when something looks ambiguous it is left
 * out rather than guessed, and the caller shows the result for review.
 */

export { recognizeSheet } from './omr/pipeline';
export { OMR_TUNING } from './omr/base';
export type { OmrResult, OmrTuning } from './omr/base';
