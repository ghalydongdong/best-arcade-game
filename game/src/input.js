// Keyboard and mouse state, read once per frame by the game loop. The world never touches
// the DOM: the loop turns this state into a plain intent object each step.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    keys,
    pointer: { x: -1, y: -1, down: false, active: false },
    pressed: new Set(),
  };

  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) state.pressed.add(e.code);
    keys.add(e.code);
  };
  const up = (e) => keys.delete(e.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => { keys.clear(); state.pointer.down = false; });

  const toField = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  };
  canvas.addEventListener('pointermove', (e) => {
    const p = toField(e);
    state.pointer.x = p.x; state.pointer.y = p.y; state.pointer.active = true;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toField(e);
    state.pointer.x = p.x; state.pointer.y = p.y; state.pointer.active = true;
    state.pointer.down = true;
    state.pressed.add('PointerDown');
  });
  window.addEventListener('pointerup', () => { state.pointer.down = false; });

  /** The intent for one step: axes in -1..1, whether fire is held, and edge-triggered keys. */
  state.intent = () => {
    const k = keys;
    const axisX = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    const axisY = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    return {
      axisX,
      axisY,
      pointer: state.pointer.active ? { x: state.pointer.x, y: state.pointer.y } : null,
      keyboardUsed: axisX !== 0 || axisY !== 0,
      fire: k.has('Space') || state.pointer.down,
      start: state.pressed.has('Enter') || state.pressed.has('PointerDown'),
      pause: state.pressed.has('KeyP'),
      mute: state.pressed.has('KeyM'),
    };
  };
  state.endFrame = () => state.pressed.clear();
  return state;
}
