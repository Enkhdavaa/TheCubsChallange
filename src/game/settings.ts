// The world is 9 units tall; its width follows the screen
// between these aspect ratios (narrower or wider screens get black bars)
const viewHeight = 9;
const minAspect = 4 / 3;
const maxAspect = 2.4;
// Phones held upright see less of the road but much more sky
const tallViewWidth = 11;

const mainCharacterScale = 2;

// Player sprite frames are 48px square; the body spans px 10 (head) to 40 (feet)
const playerPixel = mainCharacterScale / 48;

export const SETTINGS = {
  VIEW_HEIGHT: viewHeight,
  MIN_ASPECT: minAspect,
  MAX_ASPECT: maxAspect,
  // Below an aspect of 1 the view is this many units wide, however tall
  TALL_VIEW_WIDTH: tallViewWidth,
  MIN_TALL_ASPECT: 0.42,
  // Share of a tall screen under the world for the pace buttons; the same
  // as --controls in game.css
  TALL_CONTROLS_SHARE: 0.24,
  MAIN_CHARACTER_SCALE: mainCharacterScale,
  PLAYER_PIXEL: playerPixel,
  // Distance from the sprite center down to the feet
  PLAYER_FEET_OFFSET: 16 * playerPixel,
  // Collision box, slightly smaller than the visible body to feel fair
  PLAYER_HITBOX: {
    width: 12 * playerPixel,
    bottom: -14 * playerPixel,
    top: 12 * playerPixel,
  },
  // Seconds an obstacle is announced at the right edge before it appears
  WARNING_LEAD_TIME: 0.8,
  METERS_PER_UNIT: 10,
  // One second of play stands for this many seconds of real running,
  // so the race clock and paces read like a real run
  TIME_SCALE: 25,
  DEBUG: new URLSearchParams(globalThis.location?.search).has("debug"),
};
