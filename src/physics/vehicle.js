const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// Realistic city bus handling: forward/reverse gears, engine braking, drag,
// speed-limit compliance, fuel burn and collision damage.
export const BUS = {
  maxForwardSpeed: 22.2, // 80 km/h
  maxReverseSpeed: 6.9, // ~25 km/h
  accel: 1.6,
  reverseAccel: 1.4,
  brakeDecel: 5.5,
  coastDecel: 0.4,
  fuelCapacity: 100,
};

// state: { speed (m/s, negative = reverse), steering, gear 'R'|'N'|'D', fuel, damage }
// input: { throttle, brake, steer, gear?, speedLimit? (km/h) }
export function stepVehicle(state, input, deltaSeconds) {
  const dt = clamp(Number(deltaSeconds) || 0, 0, 1);
  const throttle = clamp(Number(input.throttle) || 0, 0, 1);
  const brake = clamp(Number(input.brake) || 0, 0, 1);
  const steer = clamp(Number(input.steer) || 0, -1, 1);
  const gear = input.gear || state.gear || 'D';
  const speedLimit = clamp(Number(input.speedLimit) || 80, 10, 120) / 3.6;
  const fuel = clamp(Number.isFinite(Number(state.fuel)) ? Number(state.fuel) : BUS.fuelCapacity, 0, BUS.fuelCapacity);
  const damage = clamp(Number(state.damage) || 0, 0, 100);

  const damageFactor = 1 - 0.6 * (damage / 100);
  const maxForward = Math.min(BUS.maxForwardSpeed * damageFactor, speedLimit);
  const maxReverse = BUS.maxReverseSpeed;
  const hasFuel = fuel > 0;
  let speed = Number(state.speed) || 0;

  if (gear === 'D' && hasFuel && speed >= 0) {
    speed += throttle * BUS.accel * (1 - clamp(speed / Math.max(maxForward, 1), 0, 1)) * dt;
  } else if (gear === 'R' && hasFuel && speed <= 0) {
    speed -= throttle * BUS.reverseAccel * (1 - clamp(-speed / maxReverse, 0, 1)) * dt;
  }

  // Brakes pull the bus toward zero from either direction, never through it.
  if (speed > 0) speed = Math.max(0, speed - brake * BUS.brakeDecel * dt);
  else if (speed < 0) speed = Math.min(0, speed + brake * BUS.brakeDecel * dt);

  // Engine braking and rolling drag when coasting.
  if (throttle === 0 || !hasFuel) {
    if (speed > 0) speed = Math.max(0, speed - (BUS.coastDecel + 0.015 * speed) * dt);
    else if (speed < 0) speed = Math.min(0, speed + (BUS.coastDecel + 0.015 * -speed) * dt);
  }
  speed = clamp(speed, -maxReverse, maxForward);

  // Steering: less steering lock at speed, wheel eases toward the input.
  const maxLock = 1 / (1 + Math.abs(speed) * 0.09);
  const target = steer * maxLock;
  const prev = clamp(Number(state.steering) || 0, -1, 1);
  const rate = 3.2 * dt;
  const steering = Math.abs(target - prev) <= rate ? target : prev + Math.sign(target - prev) * rate;

  const fuelBurn = hasFuel ? throttle * (0.1 + Math.abs(speed) * 0.012) * dt : 0;

  return {
    speed,
    steering,
    gear,
    fuel: clamp(fuel - fuelBurn, 0, BUS.fuelCapacity),
    damage,
  };
}

export function applyDamage(state, amount) {
  return {
    ...state,
    damage: clamp((Number(state.damage) || 0) + (Number(amount) || 0), 0, 100),
  };
}
