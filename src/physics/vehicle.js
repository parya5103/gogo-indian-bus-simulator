const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function stepVehicle(state, input, deltaSeconds) {
  const dt = clamp(Number(deltaSeconds) || 0, 0, 0.1);
  const throttle = clamp(Number(input.throttle) || 0, 0, 1);
  const brake = clamp(Number(input.brake) || 0, 0, 1);
  const steer = clamp(Number(input.steer) || 0, -1, 1);
  let speed = Math.max(0, Number(state.speed) || 0);
  speed += throttle * 4.5 * dt;
  speed -= brake * 14 * dt;
  if (throttle === 0 && brake === 0) speed -= 0.45 * dt;
  speed = clamp(speed, 0, 33.3);
  const steering = clamp((Number(state.steering) || 0) * 0.72 + steer * 0.28, -1, 1);
  return { speed, steering };
}
