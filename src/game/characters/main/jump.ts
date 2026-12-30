// How a jump moves, in world units and seconds. Letting go early cuts the
// jump short: a tap is a low hop, holding on goes higher and further
const takeOffSpeed = 7;
// Gravity while rising with the button held, rising after letting go, falling
const heldGravity = 15.3;
const releasedGravity = 40;
const fallGravity = 22;
// Even the quickest tap clears the obstacles on the ground
const minHoldSeconds = 0.08;
// A press this shortly before landing counts as the next jump
const bufferSeconds = 0.13;
// Small fixed steps, so a jump is the same at any frame rate
const stepSeconds = 1 / 240;

export class Jump {
  public isInAir = false;
  public height = 0;

  private speed = 0;
  private airTime = 0;
  private isHeld = false;
  private leftoverTime = 0;
  // Counts down after a press in the air
  private bufferLeft = 0;

  // True when the runner takes off right away
  public press() {
    this.isHeld = true;
    if (this.isInAir) {
      this.bufferLeft = bufferSeconds;
      return false;
    }
    this.takeOff();
    return true;
  }

  public release() {
    this.isHeld = false;
  }

  // "again" means it landed and a buffered press took off right after
  public update(deltaTime: number): "landed" | "again" | null {
    if (!this.isInAir) {
      return null;
    }
    this.bufferLeft -= deltaTime;
    this.leftoverTime += deltaTime;
    while (this.leftoverTime >= stepSeconds) {
      this.leftoverTime -= stepSeconds;
      this.step();
      if (this.height > 0) {
        continue;
      }
      this.height = 0;
      this.isInAir = false;
      if (this.bufferLeft > 0) {
        this.takeOff();
        return "again";
      }
      return "landed";
    }
    return null;
  }

  // 0 at take-off, 0.5 at the top, 1 on landing
  public getProgress() {
    const share = this.speed / takeOffSpeed;
    return Math.min(1, Math.max(0, (1 - share) / 2));
  }

  private takeOff() {
    this.isInAir = true;
    this.height = 0;
    this.speed = takeOffSpeed;
    this.airTime = 0;
    this.leftoverTime = 0;
    this.bufferLeft = 0;
  }

  private step() {
    this.airTime += stepSeconds;
    const isBoosted = this.isHeld || this.airTime < minHoldSeconds;
    const gravity = this.speed <= 0
      ? fallGravity
      : isBoosted
      ? heldGravity
      : releasedGravity;
    this.speed -= gravity * stepSeconds;
    this.height += this.speed * stepSeconds;
  }
}
