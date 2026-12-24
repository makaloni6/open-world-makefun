// Keyboard and mouse. Keys are read by position (KeyW...), so other layouts keep the same hand shape.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.pressed = new Set();
    this.lookX = 0;
    this.lookY = 0;
    this.wheel = 0;
    this.dragging = false;
    this.onUnlock = null;
    addEventListener('keydown', (e) => {
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
    canvas.addEventListener('mousedown', () => { this.dragging = true; });
    addEventListener('mouseup', () => { this.dragging = false; });
    addEventListener('mousemove', (e) => {
      if (!this.locked && !this.dragging) return;
      if (Math.abs(e.movementX) > 700 || Math.abs(e.movementY) > 700) return; // browsers report a leap as they take the mouse
      this.lookX += e.movementX;
      this.lookY += e.movementY;
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.wheel += Math.sign(e.deltaY);
    }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      if (!this.locked && this.onUnlock) this.onUnlock();
    });
  }

  get locked() { return document.pointerLockElement === this.canvas; }

  /** Ask for the mouse; where the browser refuses, dragging still turns the camera. */
  capture() {
    try {
      const asked = this.canvas.requestPointerLock();
      if (asked && asked.catch) asked.catch(() => {});
    } catch { /* dragging remains */ }
  }

  release() { if (this.locked) document.exitPointerLock(); }

  held(...codes) { return codes.some((c) => this.down.has(c)); }
  hit(...codes) { return codes.some((c) => this.pressed.has(c)); }
  get forward() { return (this.held('KeyW', 'ArrowUp') ? 1 : 0) - (this.held('KeyS', 'ArrowDown') ? 1 : 0); }
  get sideways() { return (this.held('KeyD', 'ArrowRight') ? 1 : 0) - (this.held('KeyA', 'ArrowLeft') ? 1 : 0); }

  endFrame() {
    this.pressed.clear();
    this.lookX = 0;
    this.lookY = 0;
    this.wheel = 0;
  }
}
