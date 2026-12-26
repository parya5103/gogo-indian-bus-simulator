// Touch steering wheel and gear display helpers (pure, unit-tested).

// Horizontal drag in pixels to a -1..1 steering value.
export function steerFromDrag(dx, maxPixels = 72) {
  const max = Number(maxPixels) > 0 ? Number(maxPixels) : 72;
  return Math.max(-1, Math.min(1, (Number(dx) || 0) / max));
}

// HUD gear text: R/N gears shown directly, D shows the automatic gear number.
export function gearDisplay(gear, speed) {
  if (gear === 'R') return 'R';
  if (gear === 'N') return 'N';
  const kmh = Math.abs(Number(speed) || 0) * 3.6;
  if (kmh < 10) return '1';
  if (kmh < 25) return '2';
  if (kmh < 40) return '3';
  if (kmh < 55) return '4';
  return '5';
}
