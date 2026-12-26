const TRAFFIC = {
  low: { car: 6, bus: 1, auto: 3 },
  medium: { car: 10, bus: 2, auto: 4 },
  high: { car: 16, bus: 4, auto: 8 },
};

const PROFILES = {
  low: {
    tier: 'low',
    pixelRatio: 1,
    antialias: false,
    shadows: false,
    shadowMapSize: 512,
    traffic: TRAFFIC.low,
  },
  medium: {
    tier: 'medium',
    pixelRatio: 1.25,
    antialias: true,
    shadows: true,
    shadowMapSize: 512,
    traffic: TRAFFIC.medium,
  },
  high: {
    tier: 'high',
    pixelRatio: 1.6,
    antialias: true,
    shadows: true,
    shadowMapSize: 1024,
    traffic: TRAFFIC.high,
  },
};

export function getQualityProfile({
  deviceMemory,
  hardwareConcurrency,
  viewportWidth = 390,
} = {}) {
  const memory = Number.isFinite(deviceMemory) ? deviceMemory : 4;
  const cores = Number.isFinite(hardwareConcurrency) ? hardwareConcurrency : 4;
  const width = Number.isFinite(viewportWidth) ? viewportWidth : 390;

  let tier = 'medium';
  if (memory <= 3 || cores <= 4) tier = 'low';
  else if (memory >= 8 && cores >= 8 && width >= 900) tier = 'high';

  return {
    ...PROFILES[tier],
    traffic: { ...PROFILES[tier].traffic },
  };
}
