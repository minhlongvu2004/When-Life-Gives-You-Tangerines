// How big the tangerines are and where they stand, from the room the page leaves them.
// Kept free of three.js so the page can line its numbers up underneath.

/** The space between the headline and the numbers, in pixels. `bottom` is measured from the top of the canvas. */
export interface Frame {
  bottom: number;
  width: number;
  height: number;
}

const narrow = (f: Frame) => f.width < 700;

/** How far each tangerine stands from the middle, in 3D units: closer together on a phone. */
export const spread = (f: Frame) => (narrow(f) ? 2.15 : 2.75);

/** Pixels per 3D unit, so both fit. */
export const unitOf = (f: Frame) => Math.max(20, Math.min(f.height / (narrow(f) ? 3.7 : 3.95), f.width / (narrow(f) ? 9 : 10.6)));

/** Height of the ground in 3D units, with the canvas centred on 0. */
export const groundY = (canvasHeight: number, f: Frame) => (canvasHeight / 2 - f.bottom) / unitOf(f);
