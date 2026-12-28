export type BMWCategory = 'm_power' | 'sedan_coupe' | 'x_suv' | 'i_electric' | 'classic_z';

export type BMWBodyStyle =
  | 'sedan'
  | 'coupe'
  | 'grand_coupe'
  | 'touring'
  | 'suv'
  | 'suv_coupe'
  | 'roadster'
  | 'classic_box'
  | 'super_hybrid';

export type GrilleStyle = 'classic_narrow' | 'wide_modern' | 'vertical_gt' | 'illuminated_xl' | 'sealed_ev';

export interface BMWDimensions {
  length: number;
  width: number;
  height: number;
  wheelbase: number;
  groundClearance: number;
  wheelRadius: number;
  wheelWidth: number;
  cabinLengthRatio: number;
  cabinOffsetZ: number; // positive = back
  roofTaper: number;
}

export interface BMWModel {
  id: string;
  name: string;
  series: string;
  chassisCode: string;
  year: number;
  category: BMWCategory;
  bodyStyle: BMWBodyStyle;
  grilleStyle: GrilleStyle;
  engine: string;
  horsepower: number;
  torqueNm: number;
  topSpeedKmh: number;
  zeroToHundredSec: number;
  drivetrain: 'RWD' | 'xDrive AWD' | 'eDrive' | 'M xDrive';
  price: number; // in INR
  passiveIncomePerMin: number; // rental/showroom income per min when owned
  handling: number; // 0.65 - 1.25
  accelForce: number; // gameplay acceleration rating
  driftFactor: number; // 0.7 - 1.3
  isElectric?: boolean;
  isMModel?: boolean;
  hasWing?: boolean;
  hasQuadExhaust?: boolean;
  hasLightbarGrille?: boolean;
  defaultColor: string;
  caliperColor: string;
  dimensions: BMWDimensions;
}

export interface PaintFinish {
  id: string;
  name: string;
  hex: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  price: number;
}

export interface TuneStage {
  level: number;
  name: string;
  priceMultiplier: number; // relative to base car price (capped neatly)
  speedBonus: number;
  accelBonus: number;
  handlingBonus: number;
  description: string;
}

export const BMW_PAINTS: PaintFinish[] = [
  { id: 'alpine_white', name: 'Alpine White', hex: '#f1f3f5', metalness: 0.15, roughness: 0.22, clearcoat: 1.0, price: 0 },
  { id: 'portimao_blue', name: 'Portimao Blue', hex: '#144c9e', metalness: 0.72, roughness: 0.24, clearcoat: 1.0, price: 150000 },
  { id: 'isle_of_man', name: 'Isle of Man Green', hex: '#0d5940', metalness: 0.75, roughness: 0.23, clearcoat: 1.0, price: 220000 },
  { id: 'toronto_red', name: 'Toronto Red', hex: '#b31d25', metalness: 0.68, roughness: 0.24, clearcoat: 1.0, price: 200000 },
  { id: 'black_sapphire', name: 'Black Sapphire', hex: '#12161d', metalness: 0.8, roughness: 0.18, clearcoat: 1.0, price: 120000 },
  { id: 'brooklyn_grey', name: 'Brooklyn Grey', hex: '#7a8491', metalness: 0.42, roughness: 0.28, clearcoat: 0.95, price: 180000 },
  { id: 'sao_paulo_yellow', name: 'Sao Paulo Yellow', hex: '#c8d41f', metalness: 0.22, roughness: 0.24, clearcoat: 1.0, price: 260000 },
  { id: 'frozen_tansanite', name: 'Frozen Blue', hex: '#1f365c', metalness: 0.55, roughness: 0.52, clearcoat: 0.35, price: 320000 },
  { id: 'twilight_purple', name: 'Twilight Purple', hex: '#482669', metalness: 0.78, roughness: 0.24, clearcoat: 1.0, price: 350000 },
  { id: 'mineral_silver', name: 'Mineral Silver', hex: '#adb6c2', metalness: 0.84, roughness: 0.22, clearcoat: 1.0, price: 140000 },
  { id: 'sunset_orange', name: 'Sunset Orange', hex: '#c74c18', metalness: 0.68, roughness: 0.25, clearcoat: 1.0, price: 210000 },
  { id: 'frozen_bronze', name: 'Cape York Gold', hex: '#947e54', metalness: 0.7, roughness: 0.36, clearcoat: 0.6, price: 290000 },
];

export const TUNE_STAGES: TuneStage[] = [
  { level: 0, name: 'Factory Stock', priceMultiplier: 0, speedBonus: 0, accelBonus: 0, handlingBonus: 0, description: 'Original Munich calibration' },
  { level: 1, name: 'Stage 1 ECU', priceMultiplier: 0.06, speedBonus: 18, accelBonus: 0.12, handlingBonus: 0.05, description: 'Software tune & intake' },
  { level: 2, name: 'Stage 2 Exhaust', priceMultiplier: 0.12, speedBonus: 36, accelBonus: 0.24, handlingBonus: 0.1, description: 'Titanium exhaust & suspension' },
  { level: 3, name: 'M Track Pack', priceMultiplier: 0.22, speedBonus: 58, accelBonus: 0.38, handlingBonus: 0.18, description: 'Carbon ceramics & aero kit' },
];

export function getTuneCost(model: BMWModel, targetLevel: number): number {
  const stage = TUNE_STAGES[targetLevel];
  if (!stage) return 0;
  return Math.round(Math.max(250000, Math.min(4500000, model.price * stage.priceMultiplier)) / 10000) * 10000;
}

const SEDAN_DIM: BMWDimensions = {
  length: 4.7, width: 1.9, height: 1.43, wheelbase: 2.85,
  groundClearance: 0.16, wheelRadius: 0.35, wheelWidth: 0.25,
  cabinLengthRatio: 0.48, cabinOffsetZ: 0.18, roofTaper: 0.82,
};

const COUPE_DIM: BMWDimensions = {
  length: 4.78, width: 1.92, height: 1.38, wheelbase: 2.86,
  groundClearance: 0.14, wheelRadius: 0.36, wheelWidth: 0.27,
  cabinLengthRatio: 0.44, cabinOffsetZ: 0.28, roofTaper: 0.78,
};

const EXEC_DIM: BMWDimensions = {
  length: 5.05, width: 1.94, height: 1.49, wheelbase: 3.1,
  groundClearance: 0.16, wheelRadius: 0.37, wheelWidth: 0.26,
  cabinLengthRatio: 0.52, cabinOffsetZ: 0.16, roofTaper: 0.85,
};

const SUV_COMPACT: BMWDimensions = {
  length: 4.5, width: 1.88, height: 1.62, wheelbase: 2.69,
  groundClearance: 0.22, wheelRadius: 0.38, wheelWidth: 0.26,
  cabinLengthRatio: 0.62, cabinOffsetZ: 0.28, roofTaper: 0.9,
};

const SUV_LARGE: BMWDimensions = {
  length: 4.95, width: 2.04, height: 1.78, wheelbase: 2.98,
  groundClearance: 0.25, wheelRadius: 0.42, wheelWidth: 0.3,
  cabinLengthRatio: 0.64, cabinOffsetZ: 0.26, roofTaper: 0.92,
};

const SUV_XL: BMWDimensions = {
  length: 5.18, width: 2.08, height: 1.84, wheelbase: 3.12,
  groundClearance: 0.26, wheelRadius: 0.44, wheelWidth: 0.32,
  cabinLengthRatio: 0.66, cabinOffsetZ: 0.28, roofTaper: 0.94,
};

const SUV_COUPE: BMWDimensions = {
  length: 4.94, width: 2.04, height: 1.7, wheelbase: 2.98,
  groundClearance: 0.24, wheelRadius: 0.42, wheelWidth: 0.31,
  cabinLengthRatio: 0.55, cabinOffsetZ: 0.22, roofTaper: 0.72,
};

export const BMW_CATALOG: BMWModel[] = [
  // --- STARTER & SEDANS / COUPES ---
  {
    id: '220i_gc',
    name: 'BMW 220i M Sport',
    series: '2 Series Gran Coupe',
    chassisCode: 'F44',
    year: 2024,
    category: 'sedan_coupe',
    bodyStyle: 'grand_coupe',
    grilleStyle: 'wide_modern',
    engine: '2.0L TwinPower I4',
    horsepower: 190,
    torqueNm: 280,
    topSpeedKmh: 238,
    zeroToHundredSec: 7.1,
    drivetrain: 'RWD',
    price: 4400000,
    passiveIncomePerMin: 22000,
    handling: 0.92,
    accelForce: 0.85,
    driftFactor: 0.9,
    defaultColor: '#144c9e',
    caliperColor: '#1d4ed8',
    dimensions: { ...SEDAN_DIM, length: 4.52, width: 1.84, height: 1.42, wheelbase: 2.67 },
  },
  {
    id: '330i_msport',
    name: 'BMW 330i M Sport',
    series: '3 Series Sedan',
    chassisCode: 'G20',
    year: 2024,
    category: 'sedan_coupe',
    bodyStyle: 'sedan',
    grilleStyle: 'wide_modern',
    engine: '2.0L TwinPower I4',
    horsepower: 258,
    torqueNm: 400,
    topSpeedKmh: 250,
    zeroToHundredSec: 5.8,
    drivetrain: 'RWD',
    price: 5800000,
    passiveIncomePerMin: 30000,
    handling: 0.98,
    accelForce: 0.96,
    driftFactor: 1.05,
    defaultColor: '#f1f3f5',
    caliperColor: '#1d4ed8',
    dimensions: SEDAN_DIM,
  },
  {
    id: 'm340i',
    name: 'BMW M340i xDrive',
    series: '3 Series M Performance',
    chassisCode: 'G20 LCI',
    year: 2025,
    category: 'sedan_coupe',
    bodyStyle: 'sedan',
    grilleStyle: 'wide_modern',
    engine: '3.0L B58 Inline-6 Turbo',
    horsepower: 374,
    torqueNm: 500,
    topSpeedKmh: 270,
    zeroToHundredSec: 4.4,
    drivetrain: 'xDrive AWD',
    price: 7400000,
    passiveIncomePerMin: 42000,
    handling: 1.04,
    accelForce: 1.12,
    driftFactor: 1.05,
    isMModel: true,
    hasQuadExhaust: false,
    defaultColor: '#7a8491',
    caliperColor: '#dc2626',
    dimensions: SEDAN_DIM,
  },
  {
    id: '530li',
    name: 'BMW 530Li M Sport',
    series: '5 Series Long Wheelbase',
    chassisCode: 'G68',
    year: 2025,
    category: 'sedan_coupe',
    bodyStyle: 'sedan',
    grilleStyle: 'illuminated_xl',
    engine: '2.0L Mild-Hybrid I4',
    horsepower: 258,
    torqueNm: 400,
    topSpeedKmh: 250,
    zeroToHundredSec: 6.2,
    drivetrain: 'RWD',
    price: 7290000,
    passiveIncomePerMin: 38000,
    handling: 0.93,
    accelForce: 0.94,
    driftFactor: 0.92,
    hasLightbarGrille: true,
    defaultColor: '#12161d',
    caliperColor: '#1d4ed8',
    dimensions: { ...EXEC_DIM, length: 5.02 },
  },
  {
    id: '740i',
    name: 'BMW 740i M Sport',
    series: '7 Series Flagship',
    chassisCode: 'G70',
    year: 2025,
    category: 'sedan_coupe',
    bodyStyle: 'sedan',
    grilleStyle: 'illuminated_xl',
    engine: '3.0L TwinPower I6',
    horsepower: 381,
    torqueNm: 540,
    topSpeedKmh: 255,
    zeroToHundredSec: 5.1,
    drivetrain: 'RWD',
    price: 18500000,
    passiveIncomePerMin: 88000,
    handling: 0.9,
    accelForce: 1.04,
    driftFactor: 0.88,
    hasLightbarGrille: true,
    defaultColor: '#adb6c2',
    caliperColor: '#1d4ed8',
    dimensions: { ...EXEC_DIM, length: 5.25, height: 1.53 },
  },

  // --- M POWER LEGENDS ---
  {
    id: 'm2_g87',
    name: 'BMW M2 Coupe',
    series: 'M2 Series',
    chassisCode: 'G87',
    year: 2025,
    category: 'm_power',
    bodyStyle: 'coupe',
    grilleStyle: 'wide_modern',
    engine: '3.0L S58 Twin-Turbo I6',
    horsepower: 480,
    torqueNm: 600,
    topSpeedKmh: 285,
    zeroToHundredSec: 3.9,
    drivetrain: 'RWD',
    price: 9900000,
    passiveIncomePerMin: 56000,
    handling: 1.12,
    accelForce: 1.24,
    driftFactor: 1.25,
    isMModel: true,
    hasQuadExhaust: true,
    defaultColor: '#144c9e',
    caliperColor: '#dc2626',
    dimensions: { ...COUPE_DIM, length: 4.58, width: 1.9, wheelbase: 2.75 },
  },
  {
    id: 'm3_comp',
    name: 'BMW M3 Competition',
    series: 'M3 Series',
    chassisCode: 'G80',
    year: 2025,
    category: 'm_power',
    bodyStyle: 'sedan',
    grilleStyle: 'vertical_gt',
    engine: '3.0L S58 Twin-Turbo I6',
    horsepower: 530,
    torqueNm: 650,
    topSpeedKmh: 295,
    zeroToHundredSec: 3.5,
    drivetrain: 'M xDrive',
    price: 13800000,
    passiveIncomePerMin: 75000,
    handling: 1.16,
    accelForce: 1.32,
    driftFactor: 1.2,
    isMModel: true,
    hasQuadExhaust: true,
    defaultColor: '#0d5940',
    caliperColor: '#eab308',
    dimensions: { ...SEDAN_DIM, length: 4.8, width: 1.95 },
  },
  {
    id: 'm4_comp',
    name: 'BMW M4 Competition',
    series: 'M4 Series',
    chassisCode: 'G82',
    year: 2025,
    category: 'm_power',
    bodyStyle: 'coupe',
    grilleStyle: 'vertical_gt',
    engine: '3.0L S58 Twin-Turbo I6',
    horsepower: 530,
    torqueNm: 650,
    topSpeedKmh: 300,
    zeroToHundredSec: 3.4,
    drivetrain: 'M xDrive',
    price: 15400000,
    passiveIncomePerMin: 84000,
    handling: 1.18,
    accelForce: 1.35,
    driftFactor: 1.26,
    isMModel: true,
    hasQuadExhaust: true,
    hasWing: true,
    defaultColor: '#c8d41f',
    caliperColor: '#dc2626',
    dimensions: COUPE_DIM,
  },
  {
    id: 'm5_cs',
    name: 'BMW M5 CS',
    series: 'M5 Series',
    chassisCode: 'F90 CS',
    year: 2023,
    category: 'm_power',
    bodyStyle: 'sedan',
    grilleStyle: 'wide_modern',
    engine: '4.4L S63 Twin-Turbo V8',
    horsepower: 635,
    torqueNm: 750,
    topSpeedKmh: 315,
    zeroToHundredSec: 3.0,
    drivetrain: 'M xDrive',
    price: 20500000,
    passiveIncomePerMin: 112000,
    handling: 1.15,
    accelForce: 1.44,
    driftFactor: 1.18,
    isMModel: true,
    hasQuadExhaust: true,
    defaultColor: '#0d5940',
    caliperColor: '#dc2626',
    dimensions: { ...EXEC_DIM, length: 4.98, height: 1.47 },
  },
  {
    id: 'm5_g90',
    name: 'BMW M5 Hybrid',
    series: 'M5 Series',
    chassisCode: 'G90',
    year: 2025,
    category: 'm_power',
    bodyStyle: 'sedan',
    grilleStyle: 'illuminated_xl',
    engine: '4.4L V8 Plug-in Hybrid',
    horsepower: 727,
    torqueNm: 1000,
    topSpeedKmh: 320,
    zeroToHundredSec: 3.2,
    drivetrain: 'M xDrive',
    price: 21500000,
    passiveIncomePerMin: 120000,
    handling: 1.12,
    accelForce: 1.46,
    driftFactor: 1.12,
    isMModel: true,
    hasQuadExhaust: true,
    hasLightbarGrille: true,
    defaultColor: '#b31d25',
    caliperColor: '#eab308',
    dimensions: { ...EXEC_DIM, length: 5.09, width: 1.97, height: 1.5 },
  },
  {
    id: 'm3_touring',
    name: 'BMW M3 Touring',
    series: 'M3 Wagon',
    chassisCode: 'G81',
    year: 2025,
    category: 'm_power',
    bodyStyle: 'touring',
    grilleStyle: 'vertical_gt',
    engine: '3.0L S58 Twin-Turbo I6',
    horsepower: 530,
    torqueNm: 650,
    topSpeedKmh: 288,
    zeroToHundredSec: 3.6,
    drivetrain: 'M xDrive',
    price: 14800000,
    passiveIncomePerMin: 80000,
    handling: 1.13,
    accelForce: 1.3,
    driftFactor: 1.15,
    isMModel: true,
    hasQuadExhaust: true,
    defaultColor: '#482669',
    caliperColor: '#eab308',
    dimensions: { ...SEDAN_DIM, length: 4.8, width: 1.94, height: 1.45, cabinLengthRatio: 0.65, roofTaper: 0.92 },
  },
  {
    id: 'm8_comp',
    name: 'BMW M8 Competition',
    series: '8 Series Gran Coupe',
    chassisCode: 'F92',
    year: 2025,
    category: 'm_power',
    bodyStyle: 'grand_coupe',
    grilleStyle: 'wide_modern',
    engine: '4.4L S63 Twin-Turbo V8',
    horsepower: 625,
    torqueNm: 750,
    topSpeedKmh: 325,
    zeroToHundredSec: 3.1,
    drivetrain: 'M xDrive',
    price: 24400000,
    passiveIncomePerMin: 138000,
    handling: 1.18,
    accelForce: 1.48,
    driftFactor: 1.22,
    isMModel: true,
    hasQuadExhaust: true,
    defaultColor: '#1f365c',
    caliperColor: '#eab308',
    dimensions: { ...COUPE_DIM, length: 5.08, width: 1.96, height: 1.37 },
  },

  // --- X SERIES SUVs ---
  {
    id: 'x1_sdrive',
    name: 'BMW X1 sDrive18i',
    series: 'X1 Compact SUV',
    chassisCode: 'U11',
    year: 2024,
    category: 'x_suv',
    bodyStyle: 'suv',
    grilleStyle: 'wide_modern',
    engine: '1.5L TwinPower I3 Turbo',
    horsepower: 150,
    torqueNm: 230,
    topSpeedKmh: 210,
    zeroToHundredSec: 8.6,
    drivetrain: 'RWD',
    price: 4950000,
    passiveIncomePerMin: 25000,
    handling: 0.88,
    accelForce: 0.78,
    driftFactor: 0.78,
    defaultColor: '#947e54',
    caliperColor: '#64748b',
    dimensions: SUV_COMPACT,
  },
  {
    id: 'x3_30i',
    name: 'BMW X3 xDrive30i',
    series: 'X3 SUV',
    chassisCode: 'G45',
    year: 2025,
    category: 'x_suv',
    bodyStyle: 'suv',
    grilleStyle: 'wide_modern',
    engine: '2.0L TwinPower I4',
    horsepower: 255,
    torqueNm: 400,
    topSpeedKmh: 240,
    zeroToHundredSec: 6.0,
    drivetrain: 'xDrive AWD',
    price: 7580000,
    passiveIncomePerMin: 40000,
    handling: 0.9,
    accelForce: 0.92,
    driftFactor: 0.82,
    defaultColor: '#f1f3f5',
    caliperColor: '#1d4ed8',
    dimensions: { ...SUV_COMPACT, length: 4.75, width: 1.94, height: 1.66, wheelbase: 2.86, wheelRadius: 0.4 },
  },
  {
    id: 'x5_40i',
    name: 'BMW X5 xDrive40i',
    series: 'X5 Luxury SUV',
    chassisCode: 'G05 LCI',
    year: 2025,
    category: 'x_suv',
    bodyStyle: 'suv',
    grilleStyle: 'illuminated_xl',
    engine: '3.0L B58 Inline-6',
    horsepower: 381,
    torqueNm: 540,
    topSpeedKmh: 250,
    zeroToHundredSec: 5.4,
    drivetrain: 'xDrive AWD',
    price: 9800000,
    passiveIncomePerMin: 55000,
    handling: 0.88,
    accelForce: 1.05,
    driftFactor: 0.82,
    hasLightbarGrille: true,
    defaultColor: '#12161d',
    caliperColor: '#1d4ed8',
    dimensions: SUV_LARGE,
  },
  {
    id: 'x6_m',
    name: 'BMW X6 M Competition',
    series: 'X6 Sports Activity Coupe',
    chassisCode: 'F96',
    year: 2025,
    category: 'x_suv',
    bodyStyle: 'suv_coupe',
    grilleStyle: 'wide_modern',
    engine: '4.4L S63 Twin-Turbo V8',
    horsepower: 625,
    torqueNm: 750,
    topSpeedKmh: 290,
    zeroToHundredSec: 3.8,
    drivetrain: 'M xDrive',
    price: 19200000,
    passiveIncomePerMin: 102000,
    handling: 0.98,
    accelForce: 1.32,
    driftFactor: 0.98,
    isMModel: true,
    hasQuadExhaust: true,
    defaultColor: '#b31d25',
    caliperColor: '#dc2626',
    dimensions: SUV_COUPE,
  },
  {
    id: 'x7_40i',
    name: 'BMW X7 xDrive40i',
    series: 'X7 Flagship SUV',
    chassisCode: 'G07 LCI',
    year: 2025,
    category: 'x_suv',
    bodyStyle: 'suv',
    grilleStyle: 'illuminated_xl',
    engine: '3.0L TwinPower I6',
    horsepower: 381,
    torqueNm: 540,
    topSpeedKmh: 245,
    zeroToHundredSec: 5.8,
    drivetrain: 'xDrive AWD',
    price: 13200000,
    passiveIncomePerMin: 72000,
    handling: 0.84,
    accelForce: 1.0,
    driftFactor: 0.76,
    hasLightbarGrille: true,
    defaultColor: '#7a8491',
    caliperColor: '#1d4ed8',
    dimensions: SUV_XL,
  },
  {
    id: 'xm_label_red',
    name: 'BMW XM Label Red',
    series: 'XM Flagship M SUV',
    chassisCode: 'G09',
    year: 2025,
    category: 'x_suv',
    bodyStyle: 'suv',
    grilleStyle: 'illuminated_xl',
    engine: '4.4L V8 Plug-in Hybrid',
    horsepower: 748,
    torqueNm: 1000,
    topSpeedKmh: 295,
    zeroToHundredSec: 3.7,
    drivetrain: 'M xDrive',
    price: 26000000,
    passiveIncomePerMin: 155000,
    handling: 0.96,
    accelForce: 1.42,
    driftFactor: 0.94,
    isMModel: true,
    hasQuadExhaust: true,
    hasLightbarGrille: true,
    defaultColor: '#12161d',
    caliperColor: '#dc2626',
    dimensions: { ...SUV_XL, length: 5.12, width: 2.1, height: 1.76, roofTaper: 0.86 },
  },

  // --- ELECTRIC i SERIES ---
  {
    id: 'i4_edrive40',
    name: 'BMW i4 eDrive40',
    series: 'i4 Electric Gran Coupe',
    chassisCode: 'G26 BEV',
    year: 2025,
    category: 'i_electric',
    bodyStyle: 'grand_coupe',
    grilleStyle: 'sealed_ev',
    engine: 'Single-Motor 83.9 kWh EV',
    horsepower: 340,
    torqueNm: 430,
    topSpeedKmh: 220,
    zeroToHundredSec: 5.5,
    drivetrain: 'eDrive',
    price: 7250000,
    passiveIncomePerMin: 40000,
    handling: 1.0,
    accelForce: 1.12,
    driftFactor: 0.92,
    isElectric: true,
    defaultColor: '#144c9e',
    caliperColor: '#0284c7',
    dimensions: SEDAN_DIM,
  },
  {
    id: 'i5_m60',
    name: 'BMW i5 M60 xDrive',
    series: 'i5 Electric Sedan',
    chassisCode: 'G60 BEV',
    year: 2025,
    category: 'i_electric',
    bodyStyle: 'sedan',
    grilleStyle: 'sealed_ev',
    engine: 'Dual-Motor 84.3 kWh EV',
    horsepower: 601,
    torqueNm: 820,
    topSpeedKmh: 255,
    zeroToHundredSec: 3.7,
    drivetrain: 'eDrive',
    price: 11900000,
    passiveIncomePerMin: 68000,
    handling: 1.06,
    accelForce: 1.38,
    driftFactor: 0.98,
    isElectric: true,
    isMModel: true,
    hasLightbarGrille: true,
    defaultColor: '#adb6c2',
    caliperColor: '#dc2626',
    dimensions: EXEC_DIM,
  },
  {
    id: 'i7_xdrive60',
    name: 'BMW i7 xDrive60',
    series: 'i7 Electric Flagship',
    chassisCode: 'G70 BEV',
    year: 2025,
    category: 'i_electric',
    bodyStyle: 'sedan',
    grilleStyle: 'illuminated_xl',
    engine: 'Dual-Motor 101.7 kWh EV',
    horsepower: 544,
    torqueNm: 745,
    topSpeedKmh: 250,
    zeroToHundredSec: 4.5,
    drivetrain: 'eDrive',
    price: 21300000,
    passiveIncomePerMin: 118000,
    handling: 0.95,
    accelForce: 1.24,
    driftFactor: 0.85,
    isElectric: true,
    hasLightbarGrille: true,
    defaultColor: '#f1f3f5',
    caliperColor: '#0284c7',
    dimensions: { ...EXEC_DIM, length: 5.26, height: 1.54 },
  },
  {
    id: 'ix_m60',
    name: 'BMW iX M60',
    series: 'iX Electric SUV',
    chassisCode: 'I20',
    year: 2025,
    category: 'i_electric',
    bodyStyle: 'suv',
    grilleStyle: 'sealed_ev',
    engine: 'Dual-Motor 111.5 kWh EV',
    horsepower: 619,
    torqueNm: 1100,
    topSpeedKmh: 255,
    zeroToHundredSec: 3.6,
    drivetrain: 'eDrive',
    price: 14000000,
    passiveIncomePerMin: 78000,
    handling: 0.96,
    accelForce: 1.38,
    driftFactor: 0.84,
    isElectric: true,
    isMModel: true,
    defaultColor: '#c74c18',
    caliperColor: '#0284c7',
    dimensions: { ...SUV_LARGE, height: 1.7 },
  },

  // --- CLASSIC & Z / SUPER HYBRID ICONS ---
  {
    id: 'z4_m40i',
    name: 'BMW Z4 M40i',
    series: 'Z4 Roadster',
    chassisCode: 'G29',
    year: 2025,
    category: 'classic_z',
    bodyStyle: 'roadster',
    grilleStyle: 'wide_modern',
    engine: '3.0L B58 Inline-6 Turbo',
    horsepower: 340,
    torqueNm: 500,
    topSpeedKmh: 275,
    zeroToHundredSec: 4.5,
    drivetrain: 'RWD',
    price: 9090000,
    passiveIncomePerMin: 52000,
    handling: 1.18,
    accelForce: 1.18,
    driftFactor: 1.28,
    isMModel: true,
    defaultColor: '#c74c18',
    caliperColor: '#dc2626',
    dimensions: {
      length: 4.35, width: 1.9, height: 1.24, wheelbase: 2.48,
      groundClearance: 0.14, wheelRadius: 0.35, wheelWidth: 0.27,
      cabinLengthRatio: 0.36, cabinOffsetZ: 0.42, roofTaper: 0.78,
    },
  },
  {
    id: 'e30_m3',
    name: 'BMW E30 M3',
    series: 'Classic M Icon',
    chassisCode: 'E30',
    year: 1988,
    category: 'classic_z',
    bodyStyle: 'classic_box',
    grilleStyle: 'classic_narrow',
    engine: '2.3L S14 Naturally Aspirated I4',
    horsepower: 200,
    torqueNm: 240,
    topSpeedKmh: 240,
    zeroToHundredSec: 6.4,
    drivetrain: 'RWD',
    price: 6800000,
    passiveIncomePerMin: 48000,
    handling: 1.14,
    accelForce: 0.98,
    driftFactor: 1.32,
    isMModel: true,
    hasWing: true,
    defaultColor: '#b31d25',
    caliperColor: '#dc2626',
    dimensions: {
      length: 4.36, width: 1.78, height: 1.37, wheelbase: 2.56,
      groundClearance: 0.15, wheelRadius: 0.33, wheelWidth: 0.24,
      cabinLengthRatio: 0.5, cabinOffsetZ: 0.14, roofTaper: 0.88,
    },
  },
  {
    id: 'e46_m3_gtr',
    name: 'BMW E46 M3 GTR',
    series: 'Legend Homologation',
    chassisCode: 'E46 GTR',
    year: 2001,
    category: 'classic_z',
    bodyStyle: 'coupe',
    grilleStyle: 'classic_narrow',
    engine: '4.0L P60B40 V8',
    horsepower: 444,
    torqueNm: 480,
    topSpeedKmh: 305,
    zeroToHundredSec: 3.4,
    drivetrain: 'RWD',
    price: 18000000,
    passiveIncomePerMin: 115000,
    handling: 1.24,
    accelForce: 1.36,
    driftFactor: 1.3,
    isMModel: true,
    hasWing: true,
    hasQuadExhaust: true,
    defaultColor: '#adb6c2',
    caliperColor: '#1d4ed8',
    dimensions: {
      length: 4.55, width: 1.9, height: 1.34, wheelbase: 2.73,
      groundClearance: 0.12, wheelRadius: 0.35, wheelWidth: 0.28,
      cabinLengthRatio: 0.44, cabinOffsetZ: 0.22, roofTaper: 0.8,
    },
  },
  {
    id: 'bmw_i8',
    name: 'BMW i8 Coupe',
    series: 'Hybrid Supercar',
    chassisCode: 'I12',
    year: 2020,
    category: 'classic_z',
    bodyStyle: 'super_hybrid',
    grilleStyle: 'sealed_ev',
    engine: '1.5L Turbo + E-Drive Hybrid',
    horsepower: 374,
    torqueNm: 570,
    topSpeedKmh: 280,
    zeroToHundredSec: 4.1,
    drivetrain: 'xDrive AWD',
    price: 16500000,
    passiveIncomePerMin: 98000,
    handling: 1.22,
    accelForce: 1.28,
    driftFactor: 1.08,
    isElectric: true,
    defaultColor: '#f1f3f5',
    caliperColor: '#0284c7',
    dimensions: {
      length: 4.69, width: 1.98, height: 1.26, wheelbase: 2.8,
      groundClearance: 0.13, wheelRadius: 0.36, wheelWidth: 0.28,
      cabinLengthRatio: 0.42, cabinOffsetZ: 0.08, roofTaper: 0.72,
    },
  },
];

export const CATEGORY_LABELS: Record<BMWCategory | 'all', string> = {
  all: 'All Models',
  m_power: 'M Power',
  sedan_coupe: 'Sedans & Coupes',
  x_suv: 'X SUVs',
  i_electric: 'i Electric',
  classic_z: 'Classics & Z',
};

export interface ShahdolProperty {
  id: string;
  name: string;
  district: string;
  description: string;
  x: number;
  z: number;
  spawnX: number;
  spawnZ: number;
  spawnAngle: number;
  cost: number;
  incomePerMin: number;
  starterOwned?: boolean;
  accentColor: string;
}

export const SHAHDOL_PROPERTIES: ShahdolProperty[] = [
  {
    id: 'hq_showroom',
    name: 'Shahdol BMW Flagship HQ',
    district: 'Indira Chowk',
    description: 'Your primary dealership showroom near Jay Stambh with glass pavilion and test track.',
    x: 92,
    z: -52,
    spawnX: 74,
    spawnZ: -38,
    spawnAngle: -Math.PI / 2,
    cost: 0,
    incomePerMin: 60000,
    starterOwned: true,
    accentColor: '#1c69d4',
  },
  {
    id: 'jay_stambh_boutique',
    name: 'Jay Stambh M Boutique',
    district: 'Jay Stambh Chowk',
    description: 'Corner heritage showroom facing the central memorial roundabout.',
    x: -66,
    z: 66,
    spawnX: -48,
    spawnZ: 48,
    spawnAngle: Math.PI / 4,
    cost: 3500000,
    incomePerMin: 120000,
    accentColor: '#e7222e',
  },
  {
    id: 'budhar_hub',
    name: 'Budhar Road Auto Hub',
    district: 'Budhar Road',
    description: 'High-volume SUV & luxury service center along the main commercial avenue.',
    x: 245,
    z: 70,
    spawnX: 222,
    spawnZ: 52,
    spawnAngle: -Math.PI / 2,
    cost: 7500000,
    incomePerMin: 220000,
    accentColor: '#f59e0b',
  },
  {
    id: 'sohagpur_lounge',
    name: 'Sohagpur Heritage Lounge',
    district: 'Sohagpur · Virateshwar',
    description: 'VIP client gallery overlooking the historic Virateshwar Mandir grounds.',
    x: 205,
    z: 270,
    spawnX: 185,
    spawnZ: 255,
    spawnAngle: 0,
    cost: 12000000,
    incomePerMin: 340000,
    accentColor: '#ea580c',
  },
  {
    id: 'university_ev_lab',
    name: 'Pandit SN Shukla i-Gallery',
    district: 'University Road',
    description: 'All-electric BMW i-series experience center near the university campus.',
    x: 210,
    z: -215,
    spawnX: 190,
    spawnZ: -195,
    spawnAngle: Math.PI,
    cost: 18000000,
    incomePerMin: 480000,
    accentColor: '#06b6d4',
  },
  {
    id: 'nh43_m_center',
    name: 'NH-43 M Performance Arena',
    district: 'NH-43 Bypass · Rewa Road',
    description: 'Highway supercar depot & delivery HQ at the northern fast corridor.',
    x: -290,
    z: -260,
    spawnX: -270,
    spawnZ: -242,
    spawnAngle: Math.PI / 2,
    cost: 28000000,
    incomePerMin: 750000,
    accentColor: '#dc2626',
  },
];

export interface ShahdolLandmark {
  id: string;
  name: string;
  shortName: string;
  x: number;
  z: number;
  type: 'monument' | 'temple' | 'lake' | 'station' | 'university' | 'gov' | 'ground' | 'bridge' | 'highway';
}

export const SHAHDOL_LANDMARKS: ShahdolLandmark[] = [
  { id: 'jay_stambh', name: 'Jay Stambh Chowk', shortName: 'Jay Stambh', x: 0, z: 0, type: 'monument' },
  { id: 'virateshwar', name: 'Virateshwar Mandir, Sohagpur', shortName: 'Virateshwar', x: 270, z: 330, type: 'temple' },
  { id: 'mohan_ram_talab', name: 'Mohan Ram Talab', shortName: 'Mohan Ram Talab', x: -165, z: 185, type: 'lake' },
  { id: 'railway_station', name: 'Shahdol Railway Station', shortName: 'Railway Station', x: -255, z: -72, type: 'station' },
  { id: 'university', name: 'Pt. SN Shukla University', shortName: 'University', x: 275, z: -200, type: 'university' },
  { id: 'collectorate', name: 'Collectorate & Civil Lines', shortName: 'Collectorate', x: -110, z: -225, type: 'gov' },
  { id: 'banganga', name: 'Banganga Mela Ground', shortName: 'Banganga', x: 155, z: 145, type: 'ground' },
  { id: 'son_bridge', name: 'Son River Bridge', shortName: 'Son Bridge', x: -410, z: -340, type: 'bridge' },
  { id: 'nh43_east', name: 'NH-43 Anuppur Bypass', shortName: 'NH-43 East', x: 430, z: 0, type: 'highway' },
  { id: 'nh43_west', name: 'NH-43 Umaria Road', shortName: 'NH-43 West', x: -430, z: 110, type: 'highway' },
];

export interface MissionDef {
  id: string;
  name: string;
  type: 'sprint' | 'speed_trap' | 'drift';
  description: string;
  reward: number;
  startX: number;
  startZ: number;
  checkpoints?: Array<{ x: number; z: number; label: string }>;
  targetSpeedKmh?: number;
  targetDriftScore?: number;
  timeLimitSec?: number;
}

export const SHAHDOL_MISSIONS: MissionDef[] = [
  {
    id: 'temple_run',
    name: 'Sohagpur Heritage Sprint',
    type: 'sprint',
    description: 'Race from Jay Stambh to Virateshwar Mandir through Banganga before time runs out.',
    reward: 1800000,
    startX: 28,
    startZ: 28,
    timeLimitSec: 42,
    checkpoints: [
      { x: 0, z: 95, label: 'South Avenue' },
      { x: 120, z: 125, label: 'Banganga Gate' },
      { x: 185, z: 225, label: 'Sohagpur Road' },
      { x: 245, z: 285, label: 'Virateshwar Plaza' },
    ],
  },
  {
    id: 'station_express',
    name: 'Railway Express Delivery',
    type: 'sprint',
    description: 'VIP executive run from Collectorate to Shahdol Railway Station.',
    reward: 2200000,
    startX: -110,
    startZ: -175,
    timeLimitSec: 36,
    checkpoints: [
      { x: 0, z: -135, label: 'Civil Lines Turn' },
      { x: -120, z: -72, label: 'Station Approach' },
      { x: -215, z: -72, label: 'Shahdol Station' },
    ],
  },
  {
    id: 'nh43_speed_trap',
    name: 'NH-43 Top Speed Trap',
    type: 'speed_trap',
    description: 'Blast down the eastern NH-43 Bypass above 230 km/h!',
    reward: 2800000,
    startX: 430,
    startZ: -140,
    targetSpeedKmh: 230,
  },
  {
    id: 'banganga_drift',
    name: 'Banganga Drift Showdown',
    type: 'drift',
    description: 'Slide around Banganga Mela Ground and bank 2,500 drift points!',
    reward: 2400000,
    startX: 155,
    startZ: 145,
    targetDriftScore: 2500,
  },
  {
    id: 'bypass_grand_tour',
    name: 'Shahdol Grand Bypass Tour',
    type: 'sprint',
    description: 'Full high-speed loop around the Shahdol NH-43 ring road.',
    reward: 4500000,
    startX: 0,
    startZ: -430,
    timeLimitSec: 65,
    checkpoints: [
      { x: 430, z: -160, label: 'NH-43 East' },
      { x: 430, z: 220, label: 'Anuppur Turn' },
      { x: 0, z: 430, label: 'South Bypass' },
      { x: -430, z: 120, label: 'Umaria Gate' },
      { x: -220, z: -430, label: 'Rewa Straight' },
      { x: 0, z: -430, label: 'Finish Line' },
    ],
  },
];

export function formatINR(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10000000) {
    return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
  }
  if (abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(2)} L`;
  }
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

export function getDistrictName(x: number, z: number): string {
  const dCenter = Math.hypot(x, z);
  if (dCenter < 58) return 'Jay Stambh Chowk';
  if (Math.hypot(x - 270, z - 330) < 110) return 'Virateshwar · Sohagpur';
  if (Math.hypot(x + 165, z - 185) < 105) return 'Mohan Ram Talab';
  if (Math.hypot(x + 255, z + 72) < 95) return 'Shahdol Railway Station';
  if (Math.hypot(x - 275, z + 200) < 115) return 'Pt. SN Shukla University';
  if (Math.hypot(x + 110, z + 225) < 95) return 'Collectorate & Civil Lines';
  if (Math.hypot(x - 155, z - 145) < 88) return 'Banganga Mela Ground';
  if (Math.hypot(x - 92, z + 52) < 62) return 'Shahdol BMW Flagship HQ';
  if (x < -340 && z < -220) return 'Rewa Road · Son River';
  if (Math.abs(x) > 365 || Math.abs(z) > 365) {
    if (x > 365) return 'NH-43 Anuppur Bypass';
    if (x < -365) return 'NH-43 Umaria Corridor';
    if (z < -365) return 'NH-43 Rewa Bypass';
    return 'NH-43 South Bypass';
  }
  if (x > 120 && z > 0 && z < 160) return 'Budhar Road';
  if (x > 0 && z < 0) return 'Indira Chowk';
  if (x < 0 && z < 0) return 'Station Road';
  return 'Shahdol Town';
}
