import { BMW_CATALOG, SHAHDOL_PROPERTIES } from './bmwCatalog';

export interface SaveState {
  cash: number;
  pendingIncome: number;
  activeCarId: string;
  ownedCarIds: string[];
  carColors: Record<string, string>;
  carTunes: Record<string, number>; // 0..3
  ownedPropertyIds: string[];
  propertyLevels: Record<string, number>; // 1..3
  completedMissionIds: string[];
  topSpeedKmh: number;
  bestDriftScore: number;
  distanceKm: number;
  xp: number;
  lastSavedAt: number;
}

const SAVE_KEY = 'shahdol_bmw_empire_save_v1';

export function createDefaultSave(): SaveState {
  const starterCar = BMW_CATALOG[0]; // BMW 220i M Sport
  return {
    cash: 6500000, // ₹65 L starter capital so players can immediately buy a 330i or upgrade!
    pendingIncome: 0,
    activeCarId: starterCar.id,
    ownedCarIds: ['220i_gc', '330i_msport'],
    carColors: {
      '220i_gc': '#144c9e',
      '330i_msport': '#f1f3f5',
    },
    carTunes: {
      '220i_gc': 0,
      '330i_msport': 0,
    },
    ownedPropertyIds: ['hq_showroom'],
    propertyLevels: {
      hq_showroom: 1,
    },
    completedMissionIds: [],
    topSpeedKmh: 0,
    bestDriftScore: 0,
    distanceKm: 0,
    xp: 0,
    lastSavedAt: Date.now(),
  };
}

export function loadSave(): SaveState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const def = createDefaultSave();
    return {
      ...def,
      ...parsed,
      ownedCarIds: Array.isArray(parsed.ownedCarIds) && parsed.ownedCarIds.length > 0 ? parsed.ownedCarIds : def.ownedCarIds,
      ownedPropertyIds: Array.isArray(parsed.ownedPropertyIds) && parsed.ownedPropertyIds.length > 0 ? parsed.ownedPropertyIds : def.ownedPropertyIds,
      carColors: { ...def.carColors, ...(parsed.carColors || {}) },
      carTunes: { ...def.carTunes, ...(parsed.carTunes || {}) },
      propertyLevels: { ...def.propertyLevels, ...(parsed.propertyLevels || {}) },
      completedMissionIds: Array.isArray(parsed.completedMissionIds) ? parsed.completedMissionIds : [],
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(save: SaveState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...save, lastSavedAt: Date.now() }));
  } catch {
    // Ignore storage quota errors
  }
}

export function getEmpireIncomePerMin(save: SaveState): number {
  let total = 0;
  for (const propId of save.ownedPropertyIds) {
    const prop = SHAHDOL_PROPERTIES.find((p) => p.id === propId);
    if (!prop) continue;
    const lvl = save.propertyLevels[propId] || 1;
    total += Math.round(prop.incomePerMin * (1 + (lvl - 1) * 0.75));
  }
  for (const carId of save.ownedCarIds) {
    const car = BMW_CATALOG.find((c) => c.id === carId);
    if (car) total += car.passiveIncomePerMin;
  }
  return total;
}

export function getEmpireLevel(xp: number, ownedCars: number, ownedProps: number): number {
  const score = xp + ownedCars * 250 + ownedProps * 600;
  return Math.max(1, Math.floor(score / 750) + 1);
}
