/**
 * Runs a long building job in short bursts, so the page can answer a finger in between.
 * why a message, not a timer: timers are held to 4 ms each, and to a full second in a background tab.
 * why not a worker: it would download three.js a second time, and everything here ends up on this thread anyway.
 */
const BURST = 8;   // ms of work before the page gets a turn
const { port1, port2 } = new MessageChannel(); let since = 0, go = () => {};
port1.onmessage = () => { since = performance.now(); go(); };
const rest = () => new Promise<void>((r) => { const was = go; go = () => { go = () => {}; was(); r(); }; port2.postMessage(0); });

/** Lets the page have a turn, if this one has gone on long enough. */
export const breathe = async () => { if (performance.now() - since > BURST) await rest(); };
/** Runs a generator to its end. Every `yield` in it is a spot where it may be paused. */
export async function calm<T>(job: Generator<unknown, T>) { for (;;) { const r = job.next(); if (r.done) return r.value; await breathe(); } }
