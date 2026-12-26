const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function passengerDemand(stopId) {
  const text = String(stopId || 'unmapped-stop');
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return 3 + ((hash >>> 0) % 6);
}

// Boarding demand is simulated gameplay, not a claim about real passenger counts.
// The stop identity and location come from OpenStreetMap; demand is generated locally.
export function boardPassengers(state, stop, { capacity = 50, ticketFare = 12 } = {}) {
  if (!stop?.id || !stop?.name) return state;
  const served = Array.isArray(state.servedStopIds) ? state.servedStopIds : [];
  if (served.includes(stop.id)) return state;
  const current = clamp(Number(state.passengers) || 0, 0, capacity);
  const boarded = Math.min(passengerDemand(stop.id), capacity - current);
  return {
    ...state,
    passengers: current + boarded,
    wallet: (Number(state.wallet) || 0) + boarded * ticketFare,
    servedStopIds: [...served, stop.id],
    lastStopName: stop.name,
    lastBoarded: boarded,
  };
}

export function completePassengerTrip(state, { arrivalFare = 18 } = {}) {
  const passengers = clamp(Number(state.passengers) || 0, 0, 50);
  const fare = passengers * arrivalFare;
  return {
    ...state,
    passengers: 0,
    wallet: (Number(state.wallet) || 0) + fare,
    completedTrips: (Number(state.completedTrips) || 0) + 1,
    lastArrivalFare: fare,
    servedStopIds: [],
  };
}
