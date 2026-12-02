// Keyboard input: arrows/WASD steer, Space drifts, Shift spends
// nitro, P opens the pit, R restarts instantly. Keys are polled once
// a frame; wasPressed fires on the edge only.
export function makeInput() {
  const keys = new Set();
  const pressed = new Set();
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!keys.has(e.key)) pressed.add(e.key);
    keys.add(e.key);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key));
  window.addEventListener('blur', () => keys.clear());
  return { keys, pressed };
}

export function pollInput(input) {
  return {
    steer: (input.keys.has('ArrowLeft') || input.keys.has('a') || input.keys.has('A') ? -1 : 0)
      + (input.keys.has('ArrowRight') || input.keys.has('d') || input.keys.has('D') ? 1 : 0),
    gas: (input.keys.has('ArrowUp') || input.keys.has('w') || input.keys.has('W')) ? 1 : 1,
    brake: (input.keys.has('ArrowDown') || input.keys.has('s') || input.keys.has('S')) ? 1 : 0,
    drift: input.keys.has(' ') || input.keys.has('Spacebar'),
    nitro: input.keys.has('Shift'),
  };
}

export function wasPressed(input, key) {
  return input.pressed.has(key);
}

export function endFrameInput(input) {
  input.pressed.clear();
}
