// People who ask their device for less motion get no shaking or confetti
const query = globalThis.matchMedia("(prefers-reduced-motion: reduce)");

export const prefersReducedMotion = () => query.matches;
