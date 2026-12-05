export type DesignCode = 'IS456' | 'ACI318';

export type ExposureCondition =
  | 'Mild'
  | 'Moderate'
  | 'Severe'
  | 'Very Severe'
  | 'Extreme';

export type StructureType = 'beam' | 'column' | 'slab' | 'wall';

export type ViewMode = 'solid' | 'xray' | 'stress';

export type CameraPreset = 'iso' | 'section' | 'elevation' | 'plan' | 'detail';

export type ColumnTieType = 'tied' | 'spiral';

export type ColumnRestraint = 'braced' | 'unbraced';

export type BeamSupportType = 'simply_supported' | 'cantilever' | 'continuous';

export type DoublyReinforcedMode = 'auto' | 'singly' | 'doubly';

export interface ExposureSpec {
  id: ExposureCondition;
  minCoverMm: number;
  minConcreteGradeMpa: number;
  description: string;
}

export const IS456_EXPOSURE_TABLE: Record<ExposureCondition, ExposureSpec> = {
  Mild: {
    id: 'Mild',
    minCoverMm: 20,
    minConcreteGradeMpa: 20,
    description: 'Concrete surfaces protected against weather or aggressive conditions.',
  },
  Moderate: {
    id: 'Moderate',
    minCoverMm: 30,
    minConcreteGradeMpa: 25,
    description: 'Sheltered from heavy rain/freezing; buried in non-aggressive soil.',
  },
  Severe: {
    id: 'Severe',
    minCoverMm: 45,
    minConcreteGradeMpa: 30,
    description: 'Exposed to severe rain, alternate wetting & drying, or coastal air.',
  },
  'Very Severe': {
    id: 'Very Severe',
    minCoverMm: 50,
    minConcreteGradeMpa: 35,
    description: 'Exposed to sea water spray, corrosive fumes, or severe freezing cycles.',
  },
  Extreme: {
    id: 'Extreme',
    minCoverMm: 75,
    minConcreteGradeMpa: 40,
    description: 'Tidal/splash zone or direct contact with aggressive chemicals.',
  },
};

export const IS456_CONCRETE_GRADES = [20, 25, 30, 35, 40, 45, 50, 55, 60];
export const IS456_STEEL_GRADES = [415, 500, 550];
export const ACI_STEEL_GRADES = [420, 500];

export interface ConcreteParams {
  designCode: DesignCode;
  exposure: ExposureCondition;
  structureType: StructureType;
  /** Concrete compressive strength fck / f'c (MPa) */
  fc: number;
  /** Rebar yield strength fy (MPa) */
  fy: number;
  /** Cross-section width b (mm) or column width */
  widthMm: number;
  /** Cross-section depth D (mm) or slab thickness / wall stem thickness */
  depthMm: number;
  /** Span length L (m) or column/wall height (m) */
  spanM: number;
  /** Clear concrete cover (mm) */
  coverMm: number;
  /** Main longitudinal tension bar diameter (mm) */
  barDiaMm: number;
  /** Number of tension bars (beam), total bars (column), or bars per meter (slab/wall) */
  barCount: number;
  /** Compression reinforcement mode (for beams) */
  doublyMode: DoublyReinforcedMode;
  /** Compression bar diameter (mm) */
  compBarDiaMm: number;
  /** Number of compression bars */
  compBarCount: number;
  /** Stirrup / tie / distribution spacing (mm) */
  stirrupSpacingMm: number;
  /** Stirrup / tie bar diameter (mm) */
  stirrupDiaMm: number;
  /** Applied uniform / primary factored load intensity */
  appliedLoad: number;
  /** Concentrated factored point load Pu1 (kN) */
  pointLoadKn: number;
  /** Normalized position of point load 1 along span (0.1 to 0.9) */
  pointLoadPosRatio: number;
  /** Optional second concentrated factored point load Pu2 (kN) */
  pointLoad2Kn: number;
  /** Normalized position of point load 2 along span (0.1 to 0.9) */
  pointLoad2PosRatio: number;
  /** Beam support boundary condition */
  beamSupport: BeamSupportType;
  /** Factored torsional moment Tu (kN*m) for beams (IS 456 Cl. 41) */
  torsionKnm: number;
  /** Column tie configuration */
  columnTieType: ColumnTieType;
  /** Column frame restraint for effective length */
  columnRestraint: ColumnRestraint;
  /** Safe Soil Bearing Capacity SBC (kN/m^2) for footing / retaining wall */
  soilSbcKpa: number;
}

export interface DerivationStep {
  stepNumber: number;
  title: string;
  clause: string;
  formula: string;
  substitution: string;
  result: string;
  explanation: string;
  status: 'info' | 'pass' | 'warning' | 'fail';
}

export interface MaterialEstimate {
  concreteVolumeM3: number;
  steelMassKg: number;
  estimatedCostInr: number;
}

export interface DiagramPoint {
  xM: number;
  vKn: number;
  mKnm: number;
}

export interface InteractionPoint {
  muKnm: number;
  puKn: number;
}

export interface BbsRow {
  mark: string;
  description: string;
  barDiaMm: number;
  count: number;
  cutLengthM: number;
  totalLengthM: number;
  massKg: number;
}

export interface StructuralAnalysisResult {
  codeUsed: DesignCode;
  dMm: number;
  dPrimeMm: number;
  agMm2: number;
  asMm2: number;
  ascMm2: number;
  isDoublyActive: boolean;
  fscMpa: number;
  muLimKnm: number;
  rhoPercent: number;
  rhoMinPercent: number;
  rhoMaxPercent: number;
  neutralAxisMm: number;
  stressBlockMm: number;
  tensileStrain: number;
  phiFlexure: number;
  phiMn: number;
  mu: number;
  phiVn: number;
  vu: number;
  /** Equivalent design moment & shear when torsion is present */
  torsionEqMomentKnm: number;
  torsionEqShearKn: number;
  /** Side-face reinforcement required when D > 750mm or torsion D > 450mm (Cl. 26.5.1.3) */
  sideFaceRequired: boolean;
  sideFaceAreaMm2: number;
  tauVMpa: number;
  tauCMpa: number;
  tauCMaxMpa: number;
  ldMm: number;
  /** Cl. 26.2.3.3 support anchorage available vs Ld */
  anchorageAvailMm: number;
  anchorageOk: boolean;
  spanDepthActual: number;
  spanDepthLimit: number;
  barClearSpacingMm: number;
  barSpacingOk: boolean;
  /** Peak moment normalized span position (0..1) for crack placement */
  peakMomentPosRatio: number;
  /** Column slenderness ratio lex/D and additional moment */
  slendernessRatio: number;
  isSlenderColumn: boolean;
  /** Retaining wall sliding & soil bearing checks */
  slidingSf: number;
  bearingMaxKpa: number;
  bearingMinKpa: number;
  bearingOk: boolean;
  secondaryCapacity: number;
  secondaryDemand: number;
  secondaryLabel: string;
  secondaryUnit: string;
  utilization: number;
  deflectionMm: number;
  ecGpa: number;
  mcr: number;
  minRequiredCoverMm: number;
  minRequiredGradeMpa: number;
  durabilityOk: boolean;
  ductilityStatus: string;
  designStatus: 'Pass' | 'High Utilization' | 'Over-Stressed' | 'Under-Reinforced' | 'Durability Warning';
  estimate: MaterialEstimate;
  diagramPoints: DiagramPoint[];
  pmCurve: InteractionPoint[];
  bbs: BbsRow[];
  derivationSteps: DerivationStep[];
}

export interface InspectedPartInfo {
  id: string;
  name: string;
  category: string;
  materialSpec: string;
  role: string;
  clause?: string;
  checkSummary?: string;
  status?: 'pass' | 'warning' | 'fail';
}

export interface OptimizationOutcome {
  params: ConcreteParams;
  previousCostInr: number;
  optimizedCostInr: number;
  savingsPercent: number;
  summary: string;
}

export const DEFAULT_PARAMS_BY_TYPE: Record<StructureType, ConcreteParams> = {
  beam: {
    designCode: 'IS456',
    exposure: 'Moderate',
    structureType: 'beam',
    fc: 30,
    fy: 500,
    widthMm: 350,
    depthMm: 600,
    spanM: 6.0,
    coverMm: 30,
    barDiaMm: 25,
    barCount: 4,
    doublyMode: 'auto',
    compBarDiaMm: 16,
    compBarCount: 2,
    stirrupSpacingMm: 175,
    stirrupDiaMm: 10,
    appliedLoad: 40,
    pointLoadKn: 35,
    pointLoadPosRatio: 0.5,
    pointLoad2Kn: 0,
    pointLoad2PosRatio: 0.75,
    beamSupport: 'simply_supported',
    torsionKnm: 0,
    columnTieType: 'tied',
    columnRestraint: 'braced',
    soilSbcKpa: 200,
  },
  column: {
    designCode: 'IS456',
    exposure: 'Moderate',
    structureType: 'column',
    fc: 35,
    fy: 500,
    widthMm: 450,
    depthMm: 450,
    spanM: 4.0,
    coverMm: 40,
    barDiaMm: 25,
    barCount: 8,
    doublyMode: 'auto',
    compBarDiaMm: 16,
    compBarCount: 2,
    stirrupSpacingMm: 150,
    stirrupDiaMm: 10,
    appliedLoad: 2100,
    pointLoadKn: 0,
    pointLoadPosRatio: 0.5,
    pointLoad2Kn: 0,
    pointLoad2PosRatio: 0.75,
    beamSupport: 'simply_supported',
    torsionKnm: 0,
    columnTieType: 'tied',
    columnRestraint: 'braced',
    soilSbcKpa: 220,
  },
  slab: {
    designCode: 'IS456',
    exposure: 'Mild',
    structureType: 'slab',
    fc: 30,
    fy: 500,
    widthMm: 450,
    depthMm: 240,
    spanM: 5.6,
    coverMm: 25,
    barDiaMm: 16,
    barCount: 6,
    doublyMode: 'auto',
    compBarDiaMm: 12,
    compBarCount: 2,
    stirrupSpacingMm: 200,
    stirrupDiaMm: 10,
    appliedLoad: 14,
    pointLoadKn: 25,
    pointLoadPosRatio: 0.5,
    pointLoad2Kn: 0,
    pointLoad2PosRatio: 0.75,
    beamSupport: 'continuous',
    torsionKnm: 0,
    columnTieType: 'tied',
    columnRestraint: 'braced',
    soilSbcKpa: 200,
  },
  wall: {
    designCode: 'IS456',
    exposure: 'Severe',
    structureType: 'wall',
    fc: 30,
    fy: 500,
    widthMm: 400,
    depthMm: 460,
    spanM: 4.2,
    coverMm: 50,
    barDiaMm: 20,
    barCount: 6,
    doublyMode: 'auto',
    compBarDiaMm: 12,
    compBarCount: 2,
    stirrupSpacingMm: 200,
    stirrupDiaMm: 12,
    appliedLoad: 18,
    pointLoadKn: 10,
    pointLoadPosRatio: 0.5,
    pointLoad2Kn: 0,
    pointLoad2PosRatio: 0.75,
    beamSupport: 'cantilever',
    torsionKnm: 0,
    columnTieType: 'tied',
    columnRestraint: 'braced',
    soilSbcKpa: 180,
  },
};

function computeIs456TauC(fck: number, ptPercent: number): number {
  const pt = Math.max(0.15, Math.min(3.0, ptPercent));
  const beta = Math.max(1.0, (0.8 * fck) / (6.89 * pt));
  const tauC = (0.85 * Math.sqrt(0.8 * fck) * (Math.sqrt(1 + 5 * beta) - 1)) / (6 * beta);
  return Number(tauC.toFixed(3));
}

function computeIs456TauCMax(fck: number): number {
  if (fck <= 20) return 2.8;
  if (fck <= 25) return 3.1;
  if (fck <= 30) return 3.5;
  if (fck <= 35) return 3.7;
  return 4.0;
}

function computeIs456TauBdHysd(fck: number): number {
  const plain =
    fck <= 20 ? 1.2 : fck <= 25 ? 1.4 : fck <= 30 ? 1.5 : fck <= 35 ? 1.7 : 1.9;
  return Number((plain * 1.6).toFixed(2));
}

function getIs456XuMaxRatio(fy: number): number {
  if (fy <= 250) return 0.53;
  if (fy <= 415) return 0.479;
  if (fy <= 500) return 0.456;
  return 0.445;
}

function getIs456Fsc(fy: number, dPrimeOverD: number): number {
  const r = Math.max(0.05, Math.min(0.2, dPrimeOverD));
  const table: Record<number, [number, number, number, number]> = {
    415: [355, 353, 342, 329],
    500: [412, 412, 395, 370],
    550: [458, 441, 419, 380],
  };
  const key = fy <= 430 ? 415 : fy <= 525 ? 500 : 550;
  const vals = table[key];
  const knots = [0.05, 0.1, 0.15, 0.2];
  for (let i = 0; i < knots.length - 1; i++) {
    if (r <= knots[i + 1]) {
      const t = (r - knots[i]) / (knots[i + 1] - knots[i]);
      return Math.round(vals[i] + t * (vals[i + 1] - vals[i]));
    }
  }
  return vals[3];
}

/** IS 456 Fig. 23 cold-worked HYSD design stress-strain approximation for compression steel */
function getHysdStressFromStrain(fy: number, eps: number): number {
  const fyd = 0.87 * fy;
  if (eps <= 0) return 0;
  const epsLinear = (0.8 * fyd) / 200000;
  if (eps <= epsLinear) return eps * 200000;
  const epsMax = 0.002 + fyd / 200000;
  if (eps >= epsMax) return fyd;
  const t = (eps - epsLinear) / (epsMax - epsLinear);
  return 0.8 * fyd + 0.2 * fyd * Math.sin((t * Math.PI) / 2);
}

function getIs456KtFactor(ptPercent: number, fsMpa: number): number {
  const pt = Math.max(0.15, Math.min(2.5, ptPercent));
  const fs = Math.max(120, Math.min(340, fsMpa));
  const kt = 1 / (0.225 + 0.00322 * fs - 0.625 * Math.log10(1 / pt));
  return Math.max(0.75, Math.min(2.0, Number(kt.toFixed(2))));
}

function getIs456KcFactor(pcPercent: number): number {
  if (pcPercent <= 0) return 1.0;
  const pc = Math.min(3.0, pcPercent);
  return Number((1 + (pc / (pc + 3.0)) * 0.6).toFixed(2));
}

function estimateMaterialCost(
  p: ConcreteParams,
  concreteVolumeM3: number,
  steelMassKg: number,
): MaterialEstimate {
  const concreteRatePerM3: Record<number, number> = {
    20: 5200,
    25: 5600,
    30: 6100,
    35: 6600,
    40: 7100,
    45: 7600,
    50: 8100,
    55: 8500,
    60: 8900,
  };
  const rateC = concreteRatePerM3[p.fc] ?? 5200 + (p.fc - 20) * 95;
  const rateS = p.fy <= 420 ? 64 : p.fy <= 500 ? 67 : 71;
  const cost = Math.round(concreteVolumeM3 * rateC + steelMassKg * rateS);
  return {
    concreteVolumeM3: Number(concreteVolumeM3.toFixed(2)),
    steelMassKg: Number(steelMassKg.toFixed(1)),
    estimatedCostInr: cost,
  };
}

function computeBeamEnvelope(
  L: number,
  w: number,
  P1: number,
  r1: number,
  P2: number,
  r2: number,
  support: BeamSupportType,
): {
  mu: number;
  vu: number;
  peakPosRatio: number;
  diagramPoints: DiagramPoint[];
} {
  const a1 = Math.max(0.1, Math.min(0.9, r1)) * L;
  const a2 = Math.max(0.1, Math.min(0.9, r2)) * L;

  const evalPoint = (x: number): { v: number; m: number } => {
    if (support === 'cantilever') {
      const v = w * (L - x) + (x < a1 ? P1 : 0) + (x < a2 ? P2 : 0);
      const m =
        -0.5 * w * (L - x) * (L - x) -
        (x < a1 ? P1 * (a1 - x) : 0) -
        (x < a2 ? P2 * (a2 - x) : 0);
      return { v, m };
    }
    if (support === 'continuous') {
      // Propped cantilever (fixed at x=0, pinned at x=L)
      const rbW = (3 * w * L) / 8;
      const rbP1 = (P1 * a1 * a1 * (3 * L - a1)) / (2 * L * L * L);
      const rbP2 = (P2 * a2 * a2 * (3 * L - a2)) / (2 * L * L * L);
      const rb = rbW + rbP1 + rbP2;
      const ra = w * L + P1 + P2 - rb;
      const ma = -ra * L + 0.5 * w * L * L + P1 * (L - a1) + P2 * (L - a2);
      const v = ra - w * x - (x > a1 ? P1 : 0) - (x > a2 ? P2 : 0);
      const m =
        ma +
        ra * x -
        0.5 * w * x * x -
        (x > a1 ? P1 * (x - a1) : 0) -
        (x > a2 ? P2 * (x - a2) : 0);
      return { v, m };
    }
    // Simply supported
    const ra = (w * L) / 2 + (P1 * (L - a1)) / L + (P2 * (L - a2)) / L;
    const v = ra - w * x - (x > a1 ? P1 : 0) - (x > a2 ? P2 : 0);
    const m =
      ra * x -
      0.5 * w * x * x -
      (x > a1 ? P1 * (x - a1) : 0) -
      (x > a2 ? P2 * (x - a2) : 0);
    return { v, m };
  };

  const sampleXs = new Set<number>();
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    sampleXs.add(Number(((i / steps) * L).toFixed(4)));
  }
  if (P1 > 0) {
    sampleXs.add(Math.max(0, Number((a1 - 0.002).toFixed(4))));
    sampleXs.add(Math.min(L, Number((a1 + 0.002).toFixed(4))));
  }
  if (P2 > 0) {
    sampleXs.add(Math.max(0, Number((a2 - 0.002).toFixed(4))));
    sampleXs.add(Math.min(L, Number((a2 + 0.002).toFixed(4))));
  }

  const sortedX = Array.from(sampleXs).sort((x, y) => x - y);
  const diagramPoints: DiagramPoint[] = [];
  let maxAbsM = 0;
  let maxAbsV = 0;
  let peakX = L / 2;

  for (const x of sortedX) {
    const { v, m } = evalPoint(x);
    diagramPoints.push({
      xM: Number(x.toFixed(2)),
      vKn: Number(v.toFixed(1)),
      mKnm: Number(m.toFixed(1)),
    });
    if (Math.abs(m) > maxAbsM) {
      maxAbsM = Math.abs(m);
      peakX = x;
    }
    if (Math.abs(v) > maxAbsV) {
      maxAbsV = Math.abs(v);
    }
  }

  return {
    mu: maxAbsM,
    vu: maxAbsV,
    peakPosRatio: Math.max(0.05, Math.min(0.95, peakX / L)),
    diagramPoints,
  };
}

function generateColumnPmCurve(
  b: number,
  h: number,
  d: number,
  dPrime: number,
  fck: number,
  fy: number,
  ascTotal: number,
  spiralFactor: number,
  isACI = false,
): InteractionPoint[] {
  const pts: InteractionPoint[] = [];
  const ag = b * h;
  const ac = Math.max(0, ag - ascTotal);
  const puPureCap = isACI
    ? (0.65 * (spiralFactor > 1 ? 0.85 : 0.8) * (0.85 * fck * ac + fy * ascTotal)) / 1000
    : (spiralFactor * (0.4 * fck * ac + 0.67 * fy * ascTotal)) / 1000;
  pts.push({ muKnm: 0, puKn: Number(puPureCap.toFixed(0)) });

  const asSide = ascTotal / 2;
  const strips = 24;
  const dy = h / strips;
  const fcdMax = isACI ? 0.85 * fck : 0.447 * fck;

  const concreteStressAtStrain = (eps: number): number => {
    if (eps <= 0) return 0;
    if (isACI) return eps >= 0.0008 ? fcdMax : (eps / 0.0008) * fcdMax;
    if (eps >= 0.002) return fcdMax;
    const r = eps / 0.002;
    return fcdMax * (2 * r - r * r);
  };

  const steelStressAtStrain = (eps: number): number => {
    if (isACI) {
      const s = Math.min(fy, Math.abs(eps) * 200000);
      return eps >= 0 ? s : -s;
    }
    return eps >= 0
      ? getHysdStressFromStrain(fy, eps)
      : -getHysdStressFromStrain(fy, -eps);
  };

  const ratios = [2.4, 1.8, 1.4, 1.15, 0.96, 0.82, 0.68, 0.56, 0.45, 0.35, 0.26, 0.18];
  for (const r of ratios) {
    const xu = r * h;
    // IS 456 Cl. 39.1b pivot at (3/7)*h for xu > h; ACI uses Whitney block / 0.003 linear strain
    const strainAtY = (y: number): number => {
      if (!isACI && xu > h) {
        return (0.002 * (xu - y)) / (xu - (3 / 7) * h);
      }
      const epsTop = isACI ? 0.003 : 0.0035;
      return (epsTop * (xu - y)) / xu;
    };

    let ccN = 0;
    let mcNmm = 0;
    for (let s = 0; s < strips; s++) {
      const yMid = (s + 0.5) * dy;
      if (isACI && yMid > 0.85 * Math.min(xu, h / 0.85)) continue;
      const fcStrip = isACI
        ? (yMid <= (fck <= 28 ? 0.85 : Math.max(0.65, 0.85 - 0.05 * ((fck - 28) / 7))) * xu ? fcdMax : 0)
        : concreteStressAtStrain(strainAtY(yMid));
      const fStrip = fcStrip * b * dy;
      ccN += fStrip;
      mcNmm += fStrip * (h / 2 - yMid);
    }

    const epsComp = strainAtY(dPrime);
    const epsTens = strainAtY(d);
    const fsc = steelStressAtStrain(epsComp);
    const fst = steelStressAtStrain(epsTens);
    const fcAtComp = isACI ? (epsComp > 0 ? fcdMax : 0) : concreteStressAtStrain(epsComp);
    const fcAtTens = isACI ? (epsTens > 0 ? fcdMax : 0) : concreteStressAtStrain(epsTens);

    const csN = (fsc - fcAtComp) * asSide;
    const tsN = (fst - fcAtTens) * asSide;

    const phi = isACI
      ? (epsTens <= -fy / 200000
          ? 0.9
          : epsTens >= 0
            ? spiralFactor > 1
              ? 0.75
              : 0.65
            : (spiralFactor > 1 ? 0.75 : 0.65) +
              ((0.9 - (spiralFactor > 1 ? 0.75 : 0.65)) * Math.min(1, (-epsTens - fy / 200000) / 0.003)))
      : spiralFactor;

    const puRaw = (phi * (ccN + csN + tsN)) / 1000;
    const pu = Math.min(puPureCap, puRaw);
    const mu = Math.max(
      0,
      (phi * (mcNmm + csN * (h / 2 - dPrime) - tsN * (d - h / 2))) / 1e6,
    );
    if (pu >= 0) {
      pts.push({ muKnm: Number(mu.toFixed(1)), puKn: Number(pu.toFixed(0)) });
    }
  }
  const last = pts[pts.length - 1];
  if (last && last.puKn > 5) {
    pts.push({ muKnm: Number((last.muKnm * 0.9).toFixed(1)), puKn: 0 });
  }
  return pts;
}

export function evaluatePmCapacityAtPu(pmCurve: InteractionPoint[], puKn: number): {
  muCapAtPu: number;
  maxPuCap: number;
  insideEnvelope: boolean;
} {
  if (pmCurve.length === 0) {
    return { muCapAtPu: 0, maxPuCap: 0, insideEnvelope: false };
  }
  const maxPuCap = pmCurve[0].puKn;
  if (puKn > maxPuCap) {
    return { muCapAtPu: 0, maxPuCap, insideEnvelope: false };
  }
  if (puKn <= pmCurve[pmCurve.length - 1].puKn) {
    return {
      muCapAtPu: pmCurve[pmCurve.length - 1].muKnm,
      maxPuCap,
      insideEnvelope: true,
    };
  }
  for (let i = 0; i < pmCurve.length - 1; i++) {
    const a = pmCurve[i];
    const b = pmCurve[i + 1];
    if (puKn <= a.puKn && puKn >= b.puKn) {
      const span = Math.max(1e-6, a.puKn - b.puKn);
      const t = (a.puKn - puKn) / span;
      const muCapAtPu = a.muKnm + t * (b.muKnm - a.muKnm);
      return { muCapAtPu: Number(muCapAtPu.toFixed(1)), maxPuCap, insideEnvelope: true };
    }
  }
  return { muCapAtPu: pmCurve[0].muKnm, maxPuCap, insideEnvelope: true };
}

export function analyzeConcreteStructure(p: ConcreteParams): StructuralAnalysisResult {
  if (p.designCode === 'IS456') {
    return analyzeIS456(p);
  }
  return analyzeACI318(p);
}

function analyzeIS456(p: ConcreteParams): StructuralAnalysisResult {
  const fck = Math.max(20, Math.min(60, p.fc));
  const fy = p.fy;
  const ecMpa = 5000 * Math.sqrt(fck);
  const ecGpa = ecMpa / 1000;
  const fcr = 0.7 * Math.sqrt(fck);

  const expSpec = IS456_EXPOSURE_TABLE[p.exposure];
  const minRequiredCoverMm =
    (p.exposure === 'Severe' || p.exposure === 'Very Severe') && fck >= 35
      ? expSpec.minCoverMm - 5
      : expSpec.minCoverMm;
  const minRequiredGradeMpa = expSpec.minConcreteGradeMpa;
  const durabilityOk = fck >= minRequiredGradeMpa && p.coverMm >= minRequiredCoverMm;

  const barAreaSingle = (Math.PI * p.barDiaMm * p.barDiaMm) / 4;
  const compBarAreaSingle = (Math.PI * p.compBarDiaMm * p.compBarDiaMm) / 4;
  const stirrupAreaSingle = (Math.PI * p.stirrupDiaMm * p.stirrupDiaMm) / 4;
  const xuMaxRatio = getIs456XuMaxRatio(fy);
  const tauBdHysd = computeIs456TauBdHysd(fck);
  const ldMm = Math.round((p.barDiaMm * 0.87 * fy) / (4 * tauBdHysd));

  if (p.structureType === 'beam') {
    const b = p.widthMm;
    const h = p.depthMm;
    const d = Math.max(120, h - p.coverMm - p.stirrupDiaMm - p.barDiaMm / 2);
    const dPrime = p.coverMm + p.stirrupDiaMm + p.compBarDiaMm / 2;
    const ag = b * h;
    const ast = p.barCount * barAreaSingle;
    const pt = (ast / (b * d)) * 100;
    const ptMin = (0.85 / fy) * 100;
    const ptMax = 4.0;

    // Cl. 26.3.2 clear horizontal bar spacing
    const availWidth = b - 2 * p.coverMm - 2 * p.stirrupDiaMm - p.barCount * p.barDiaMm;
    const barClearSpacingMm =
      p.barCount > 1 ? Math.round(availWidth / (p.barCount - 1)) : Math.round(availWidth);
    const minClearSpacing = Math.max(p.barDiaMm, 25);
    const barSpacingOk = barClearSpacingMm >= minClearSpacing;

    const L = p.spanM;
    const w = p.appliedLoad;
    const P1 = p.pointLoadKn;
    const P2 = p.pointLoad2Kn;
    const env = computeBeamEnvelope(
      L,
      w,
      P1,
      p.pointLoadPosRatio,
      P2,
      p.pointLoad2PosRatio,
      p.beamSupport,
    );

    // IS 456 Cl. 41 Torsion equivalence
    const tu = Math.max(0, p.torsionKnm);
    const bM = b / 1000;
    const mt = tu > 0 ? tu * ((1 + h / b) / 1.7) : 0;
    const muDesign = env.mu + mt;
    const vuDesign = env.vu + (tu > 0 ? (1.6 * tu) / bM : 0);

    // Side-face reinforcement Cl. 26.5.1.3 (D > 750mm or torsion D > 450mm)
    const sideFaceRequired = h > 750 || (tu > 0 && h > 450);
    const sideFaceAreaMm2 = sideFaceRequired ? Math.round(0.001 * b * h) : 0;

    const xuMax = xuMaxRatio * d;
    const muLimKnm = (0.36 * xuMaxRatio * (1 - 0.42 * xuMaxRatio) * fck * b * d * d) / 1e6;

    const isDoublyActive =
      p.doublyMode === 'doubly' || (p.doublyMode === 'auto' && muDesign > muLimKnm);
    const asc = isDoublyActive ? p.compBarCount * compBarAreaSingle : 0;
    let fsc = getIs456Fsc(fy, dPrime / d);

    let xu = (0.87 * fy * ast) / (0.36 * fck * b);
    let muCapKnm = 0;

    if (!isDoublyActive) {
      const isOverSingly = xu > xuMax;
      muCapKnm = isOverSingly
        ? muLimKnm
        : (0.87 * fy * ast * (d - 0.42 * xu)) / 1e6;
    } else {
      const ast1 = (0.36 * fck * b * xuMax) / (0.87 * fy);
      if (ast <= ast1) {
        // Exact strain-compatible bisection for xu in [d'*1.05, xuMax]
        let lo = Math.min(xuMax * 0.9, dPrime * 1.05);
        let hi = xuMax;
        for (let iter = 0; iter < 26; iter++) {
          const mid = 0.5 * (lo + hi);
          const epsSc = Math.max(0, (0.0035 * (mid - dPrime)) / mid);
          const fscIter = getHysdStressFromStrain(fy, epsSc);
          const forceDiff =
            0.36 * fck * b * mid + Math.max(0, fscIter - 0.447 * fck) * asc - 0.87 * fy * ast;
          if (forceDiff < 0) lo = mid;
          else hi = mid;
        }
        xu = 0.5 * (lo + hi);
        const epsScFinal = Math.max(0, (0.0035 * (xu - dPrime)) / xu);
        fsc = Math.round(getHysdStressFromStrain(fy, epsScFinal));
        const effComp = Math.max(0, fsc - 0.447 * fck);
        muCapKnm =
          (0.36 * fck * b * xu * (d - 0.42 * xu) + effComp * asc * (d - dPrime)) / 1e6;
      } else {
        const effCompStress = Math.max(0, fsc - 0.447 * fck);
        const astExtra = ast - ast1;
        const maxCompCoupleForce = effCompStress * asc;
        const mobilizedExtraTension = Math.min(0.87 * fy * astExtra, maxCompCoupleForce);
        xu = xuMax;
        muCapKnm = muLimKnm + (mobilizedExtraTension * (d - dPrime)) / 1e6;
      }
    }

    const isOverReinforced = !isDoublyActive && xu > xuMax;

    // Shear Cl. 40 + Cl. 26.5.1.5 / 26.5.1.6
    const tauV = (vuDesign * 1000) / (b * d);
    const tauC = computeIs456TauC(fck, pt);
    const tauCMax = computeIs456TauCMax(fck);
    const asv = 2 * stirrupAreaSingle;
    const vusKn = (0.87 * fy * asv * d) / (p.stirrupSpacingMm * 1000);
    const vcKn = (tauC * b * d) / 1000;
    const vMaxKn = (tauCMax * b * d) / 1000;
    const vuCap = Math.min(vMaxKn, vcKn + vusKn);
    const maxStirrupSpacing = Math.min(0.75 * d, 300);
    const minAsvSpacingOk = asv / (b * p.stirrupSpacingMm) >= 0.4 / (0.87 * fy);
    const stirrupOk = p.stirrupSpacingMm <= maxStirrupSpacing && minAsvSpacingOk;

    // Cl. 26.2.3.3 support anchorage check: 1.3*M1/V + L0 >= Ld (simple/continuous ends);
    // Cantilever tension bars anchor directly into the monolithic support pier over full Ld.
    const l0 = Math.max(120, 8 * p.barDiaMm);
    const anchorageAvailMm =
      p.beamSupport === 'cantilever'
        ? ldMm
        : Math.round((1.3 * muCapKnm * 1e6) / Math.max(1000, vuDesign * 1000) + l0);
    const anchorageOk = anchorageAvailMm >= ldMm;

    // Cl. 23.2.1 Span / depth check (basic 20 SS, 7 cantilever, 26 continuous)
    const basicLd =
      p.beamSupport === 'cantilever' ? 7 : p.beamSupport === 'continuous' ? 26 : 20;
    const astReqRatio = Math.min(1.0, muDesign / Math.max(1, muCapKnm));
    const fsService = 0.58 * fy * astReqRatio;
    const kt = getIs456KtFactor(pt, fsService);
    const pc = (asc / (b * d)) * 100;
    const kc = getIs456KcFactor(pc);
    const spanDepthLimit = Number((basicLd * kt * kc).toFixed(1));
    const lMm = L * 1000;
    const spanDepthActual = Number((lMm / d).toFixed(1));

    // AUDIT FIX: Service-load (unfactored / 1.5) deflection against L/250
    const ig = (b * Math.pow(h, 3)) / 12;
    const mcr = (fcr * ig) / ((h / 2) * 1e6);
    const mService = muDesign / 1.5;
    const ie =
      mService > mcr
        ? Math.max(0.35 * ig, ig * Math.pow(mcr / mService, 3) + 0.35 * ig * (1 - Math.pow(mcr / mService, 3)))
        : ig;

    const wServ = w / 1.5;
    const p1Serv = P1 / 1.5;
    const p2Serv = P2 / 1.5;
    const deflFactor =
      p.beamSupport === 'cantilever' ? 1 / 8 : p.beamSupport === 'continuous' ? 2.1 / 384 : 5 / 384;
    const deflUdl = (deflFactor * wServ * Math.pow(lMm, 4)) / (ecMpa * ie);

    const calcPtDefl = (pKn: number, ratio: number) => {
      if (pKn <= 0) return 0;
      const aL = Math.max(0.1, Math.min(0.9, ratio)) * lMm;
      if (p.beamSupport === 'cantilever') {
        return (pKn * 1000 * Math.pow(aL, 2) * (3 * lMm - aL)) / (6 * ecMpa * ie);
      }
      const aShort = Math.min(aL, lMm - aL);
      const scale = p.beamSupport === 'continuous' ? 0.55 : 1.0;
      return (
        (scale *
          pKn *
          1000 *
          aShort *
          (lMm * lMm - aShort * aShort) *
          Math.sqrt((lMm * lMm - aShort * aShort) / 3)) /
        (9 * ecMpa * ie * lMm)
      );
    };
    const deflectionMm = deflUdl + calcPtDefl(p1Serv, p.pointLoadPosRatio) + calcPtDefl(p2Serv, p.pointLoad2PosRatio);

    const utilFlex = muDesign / Math.max(1, muCapKnm);
    const utilShear = Math.max(vuDesign / Math.max(1, vuCap), tauV / tauCMax);
    const utilization = Math.max(utilFlex, utilShear);

    // BBS & Material Estimate (clear span + end bearing + 12d standard 90° hooks)
    const isCantilever = p.beamSupport === 'cantilever';
    const mainLen = Number((L + 0.3 + (2 * 12 * p.barDiaMm) / 1000).toFixed(2));
    const hangerCount = isDoublyActive ? p.compBarCount : 2;
    const hangerDia = isDoublyActive ? p.compBarDiaMm : 12;
    const hangerArea = (Math.PI * hangerDia * hangerDia) / 4;
    const stirrupPerimM = Number(((2 * (b - 2 * p.coverMm) + 2 * (h - 2 * p.coverMm) + 200) / 1000).toFixed(2));
    const nStirrups = Math.floor(lMm / p.stirrupSpacingMm) + 1;
    const sideFaceDia = sideFaceAreaMm2 > 452 ? 16 : 12;
    const sideFaceAreaSingle = (Math.PI * sideFaceDia * sideFaceDia) / 4;
    const rawSidePairs = Math.max(2, Math.ceil(sideFaceAreaMm2 / (2 * sideFaceAreaSingle)));
    const sideFaceBars = sideFaceRequired ? rawSidePairs * 2 : 0;

    const bbs: BbsRow[] = [
      {
        mark: 'B1',
        description: isCantilever
          ? 'Top Hogging Tension Bars (Anchored into Pier)'
          : 'Main Bottom Tension Bars (Hooked)',
        barDiaMm: p.barDiaMm,
        count: p.barCount,
        cutLengthM: mainLen,
        totalLengthM: Number((p.barCount * mainLen).toFixed(1)),
        massKg: Number((p.barCount * mainLen * barAreaSingle * 1e-6 * 7850).toFixed(1)),
      },
      {
        mark: 'B2',
        description: isCantilever
          ? isDoublyActive
            ? 'Bottom Compression Steel (Asc)'
            : 'Bottom Nominal Hanger Bars'
          : isDoublyActive
            ? 'Top Compression Steel (Asc)'
            : 'Top Stirrup Hanger Bars',
        barDiaMm: hangerDia,
        count: hangerCount,
        cutLengthM: mainLen,
        totalLengthM: Number((hangerCount * mainLen).toFixed(1)),
        massKg: Number((hangerCount * mainLen * hangerArea * 1e-6 * 7850).toFixed(1)),
      },
      {
        mark: 'S1',
        description: '2-Legged Closed Stirrups (135° Hooks)',
        barDiaMm: p.stirrupDiaMm,
        count: nStirrups,
        cutLengthM: stirrupPerimM,
        totalLengthM: Number((nStirrups * stirrupPerimM).toFixed(1)),
        massKg: Number((nStirrups * stirrupPerimM * stirrupAreaSingle * 1e-6 * 7850).toFixed(1)),
      },
    ];
    if (sideFaceRequired) {
      bbs.push({
        mark: 'SF1',
        description: 'Side-Face Web Skin Bars (Cl. 26.5.1.3)',
        barDiaMm: sideFaceDia,
        count: sideFaceBars,
        cutLengthM: Number((L + 0.2).toFixed(2)),
        totalLengthM: Number((sideFaceBars * (L + 0.2)).toFixed(1)),
        massKg: Number((sideFaceBars * (L + 0.2) * sideFaceAreaSingle * 1e-6 * 7850).toFixed(1)),
      });
    }

    const totalSteelMass = bbs.reduce((acc, row) => acc + row.massKg, 0);
    const concreteVol = (b / 1000) * (h / 1000) * L;
    const estimate = estimateMaterialCost(p, concreteVol, totalSteelMass);

    const ductilityStatus = isDoublyActive
      ? `Doubly Reinforced (fsc = ${fsc} MPa)`
      : isOverReinforced
        ? 'Over-Reinforced (xu > xu,max — Brittle)'
        : `Under-Reinforced (xu/d = ${(xu / d).toFixed(3)})`;

    // AUDIT FIX: Over-reinforced singly section flagged as Over-Stressed
    const designStatus: StructuralAnalysisResult['designStatus'] =
      pt < ptMin
        ? 'Under-Reinforced'
        : utilization > 1.0 || !stirrupOk || isOverReinforced
          ? 'Over-Stressed'
          : !durabilityOk || !barSpacingOk || spanDepthActual > spanDepthLimit || !anchorageOk
            ? 'Durability Warning'
            : utilization > 0.85
              ? 'High Utilization'
              : 'Pass';

    const derivationSteps: DerivationStep[] = [
      {
        stepNumber: 1,
        title: 'Durability, Cover, Bar Spacing & Side-Face Check',
        clause: 'IS 456:2000 Cl. 26.3.2, 26.5.1.3 & Table 16',
        formula: 'd = D − c_nom − Ø_link − Ø_bar / 2 ;  s_clear ≥ max(Ø_bar, 25 mm)',
        substitution: `d = ${h} − ${p.coverMm} − ${p.stirrupDiaMm} − ${p.barDiaMm}/2 ;  s_clear = ${barClearSpacingMm} mm`,
        result: `d = ${Math.round(d)} mm · Spacing = ${barClearSpacingMm} mm${sideFaceRequired ? ` · Side-face req (${sideFaceAreaMm2} mm²)` : ''}`,
        explanation: `${p.exposure} exposure requires M${minRequiredGradeMpa}+ and ${minRequiredCoverMm} mm cover. ${sideFaceRequired ? 'Deep/torsional web triggers Cl. 26.5.1.3 side-face skin bars.' : 'Web depth within singly-layered skin limit.'}`,
        status: durabilityOk && barSpacingOk ? 'pass' : 'warning',
      },
      {
        stepNumber: 2,
        title: 'Combined Loads, Support Envelope & Torsion Equivalence',
        clause: 'IS 456:2000 Cl. 36.4.1 & Cl. 41.3/41.4',
        formula: tu > 0 ? 'Me1 = Mu + Tu·(1+D/b)/1.7 ;  Ve = Vu + 1.6·Tu/b' : 'Mu = max|M(x)| ;  Vu = max|V(x)|',
        substitution: `Support: ${p.beamSupport.replace('_', ' ')} · wu = ${w}, Pu1 = ${P1} kN, Pu2 = ${P2} kN${tu > 0 ? `, Tu = ${tu} kN·m` : ''}`,
        result: `Design Mu = ${muDesign.toFixed(1)} kN·m ;  Vu = ${vuDesign.toFixed(1)} kN`,
        explanation: 'Evaluates exact shear and moment envelopes across the full span including dual point loads and torsion equivalence.',
        status: 'info',
      },
      {
        stepNumber: 3,
        title: isDoublyActive
          ? 'Doubly Reinforced Section (Strain Compatibility)'
          : 'Neutral Axis Depth vs. Limiting Depth',
        clause: isDoublyActive ? 'IS 456:2000 Cl. G-1.2 & Fig. 23' : 'IS 456:2000 Cl. 38.1 & Cl. G-1.1',
        formula: isDoublyActive
          ? 'Mu,lim = 0.36·(xu,max/d)·(1 − 0.42·xu,max/d)·fck·b·d² ;  C = 0.36·fck·b·xu + (fsc − 0.447·fck)·Asc'
          : 'xu = (0.87·fy·Ast) / (0.36·fck·b) ≤ xu,max',
        substitution: isDoublyActive
          ? `Mu,lim = ${muLimKnm.toFixed(1)} kN·m, xu = ${Math.round(xu)} mm, fsc = ${fsc} MPa, Asc = ${Math.round(asc)} mm²`
          : `xu = ${Math.round(xu)} mm vs. xu,max = ${Math.round(xuMax)} mm`,
        result: `Mu,cap = ${muCapKnm.toFixed(1)} kN·m vs. Mu = ${muDesign.toFixed(1)} kN·m (${(utilFlex * 100).toFixed(0)}%)`,
        explanation: isDoublyActive
          ? `Compression steel (${p.compBarCount}-Ø${p.compBarDiaMm}mm) carries excess moment beyond Mu,lim via strain-compatible equilibrium.`
          : isOverReinforced
            ? 'Section is over-reinforced (xu > xu,max): enable Doubly Reinforced mode or increase beam depth.'
            : `Tension steel pt = ${pt.toFixed(2)}% ≥ pt,min = ${ptMin.toFixed(2)}% (Cl. 26.5.1.1).`,
        status: pt < ptMin || muDesign > muCapKnm || isOverReinforced ? 'fail' : utilFlex > 0.85 ? 'warning' : 'pass',
      },
      {
        stepNumber: 4,
        title: 'Shear Stress, Stirrups & Cl. 26.5.1.5 Spacing',
        clause: 'IS 456:2000 Cl. 40, Table 19/20 & Cl. 26.5.1.5',
        formula: 'τv = Ve/(b·d) ≤ τc,max ;  Vu,cap = τc·b·d + 0.87·fy·Asv·d/sv',
        substitution: `τv = ${tauV.toFixed(2)} MPa, τc = ${tauC.toFixed(2)} MPa, Vus = ${vusKn.toFixed(1)} kN, sv = ${p.stirrupSpacingMm} ≤ ${Math.round(maxStirrupSpacing)} mm`,
        result: `Vu,cap = ${vuCap.toFixed(1)} kN vs. Ve = ${vuDesign.toFixed(1)} kN (τc,max = ${tauCMax} MPa)`,
        explanation: `2-legged Ø${p.stirrupDiaMm} stirrups @ ${p.stirrupSpacingMm} mm c/c checked for shear capacity and maximum spacing.`,
        status: tauV > tauCMax || vuDesign > vuCap || !stirrupOk ? 'fail' : 'pass',
      },
      {
        stepNumber: 5,
        title: 'Support Anchorage (Ld) & Service Deflection (L/d)',
        clause: 'IS 456:2000 Cl. 26.2.1, Cl. 26.2.3.3 & Cl. 23.2.1',
        formula: 'Ld = (Ø·0.87·fy)/(4·τbd,HYSD) ;  (L/d)_actual ≤ L/d_basic·kt·kc',
        substitution: `Ld = ${ldMm} mm (Avail ${anchorageAvailMm} mm) ;  L/d = ${spanDepthActual} vs ${spanDepthLimit} (service Δ = ${deflectionMm.toFixed(1)} mm)`,
        result: `Service Δ = ${deflectionMm.toFixed(1)} mm vs. L/250 = ${(lMm / 250).toFixed(1)} mm`,
        explanation: 'Deflection evaluated under unfactored service loads (γf = 1.5 removed) and verified against Cl. 23.2.1.',
        status: spanDepthActual > spanDepthLimit || deflectionMm > lMm / 250 || !anchorageOk ? 'warning' : 'pass',
      },
    ];

    return {
      codeUsed: 'IS456',
      dMm: Math.round(d),
      dPrimeMm: Math.round(dPrime),
      agMm2: ag,
      asMm2: Math.round(ast),
      ascMm2: Math.round(asc),
      isDoublyActive,
      fscMpa: fsc,
      muLimKnm: Number(muLimKnm.toFixed(1)),
      rhoPercent: Number(pt.toFixed(2)),
      rhoMinPercent: Number(ptMin.toFixed(2)),
      rhoMaxPercent: ptMax,
      neutralAxisMm: Math.round(xu),
      stressBlockMm: Math.round(xuMax),
      tensileStrain: Number((xu / d).toFixed(3)),
      phiFlexure: 1.0,
      phiMn: Number(muCapKnm.toFixed(1)),
      mu: Number(muDesign.toFixed(1)),
      phiVn: Number(vuCap.toFixed(1)),
      vu: Number(vuDesign.toFixed(1)),
      torsionEqMomentKnm: Number(muDesign.toFixed(1)),
      torsionEqShearKn: Number(vuDesign.toFixed(1)),
      sideFaceRequired,
      sideFaceAreaMm2,
      tauVMpa: Number(tauV.toFixed(2)),
      tauCMpa: tauC,
      tauCMaxMpa: tauCMax,
      ldMm,
      anchorageAvailMm,
      anchorageOk,
      spanDepthActual,
      spanDepthLimit,
      barClearSpacingMm,
      barSpacingOk,
      peakMomentPosRatio: env.peakPosRatio,
      slendernessRatio: 0,
      isSlenderColumn: false,
      slidingSf: 0,
      bearingMaxKpa: 0,
      bearingMinKpa: 0,
      bearingOk: true,
      secondaryCapacity: Number((lMm / 250).toFixed(1)),
      secondaryDemand: Number(deflectionMm.toFixed(1)),
      secondaryLabel: 'Service Deflection (L/250)',
      secondaryUnit: 'mm',
      utilization: Number(utilization.toFixed(2)),
      deflectionMm: Number(deflectionMm.toFixed(1)),
      ecGpa: Number(ecGpa.toFixed(1)),
      mcr: Number(mcr.toFixed(1)),
      minRequiredCoverMm,
      minRequiredGradeMpa,
      durabilityOk,
      ductilityStatus,
      designStatus,
      estimate,
      diagramPoints: env.diagramPoints,
      pmCurve: [],
      bbs,
      derivationSteps,
    };
  }

  if (p.structureType === 'column') {
    const b = p.widthMm;
    const h = p.depthMm;
    const d = Math.max(120, h - p.coverMm - p.stirrupDiaMm - p.barDiaMm / 2);
    const dPrime = p.coverMm + p.stirrupDiaMm + p.barDiaMm / 2;
    const ag = b * h;
    const asc = p.barCount * barAreaSingle;
    const ac = Math.max(0, ag - asc);
    const pt = (asc / ag) * 100;
    const ptMin = 0.8;
    const ptMax = 6.0;

    // AUDIT FIX: Real perimeter clear spacing check (Cl. 26.5.3.1 / Cl. 26.3.2)
    const perimAvail =
      2 * (b - 2 * p.coverMm - 2 * p.stirrupDiaMm) +
      2 * (h - 2 * p.coverMm - 2 * p.stirrupDiaMm) -
      p.barCount * p.barDiaMm;
    const barClearSpacingMm = Math.round(perimAvail / Math.max(4, p.barCount));
    const barSpacingOk =
      barClearSpacingMm >= Math.max(p.barDiaMm, 25) && barClearSpacingMm <= 300;

    const isSpiral = p.columnTieType === 'spiral';
    const spiralFactor = isSpiral ? 1.05 : 1.0;
    const puCap = (spiralFactor * (0.4 * fck * ac + 0.67 * fy * asc)) / 1000;
    const pu = p.appliedLoad;

    // Slenderness Cl. 25.1.2 & Cl. 39.7.1
    const kEff = p.columnRestraint === 'unbraced' ? 1.2 : 0.8;
    const lexMm = kEff * p.spanM * 1000;
    const slendernessRatio = Number((lexMm / h).toFixed(1));
    const isSlenderColumn = slendernessRatio > 12;
    const slenderMomentKnm = isSlenderColumn
      ? (pu * h * Math.pow(slendernessRatio, 2)) / (2000 * 1000)
      : 0;

    const eMinMm = Math.max(20, (p.spanM * 1000) / 500 + h / 30);
    const lateralMoment =
      p.pointLoadKn * p.spanM * p.pointLoadPosRatio * (1 - p.pointLoadPosRatio);
    const mu = (pu * eMinMm) / 1000 + lateralMoment + slenderMomentKnm;

    const pmCurve = generateColumnPmCurve(b, h, d, dPrime, fck, fy, asc, spiralFactor, false);
    const pmEval = evaluatePmCapacityAtPu(pmCurve, pu);
    const astTens = asc * 0.45;
    const xu = (0.87 * fy * astTens) / (0.36 * fck * b);
    const muCap = pmEval.muCapAtPu;

    const asv = 2 * stirrupAreaSingle;
    const tauC = computeIs456TauC(fck, pt * 0.5);
    const tauCMax = computeIs456TauCMax(fck);
    const vuCap = ((tauC * b * d) + (0.87 * fy * asv * d) / p.stirrupSpacingMm) / 1000;
    const vu = (mu * 2) / Math.max(1, p.spanM) + p.pointLoadKn * 0.5;

    const maxTiePitch = Math.min(b, 16 * p.barDiaMm, 300);
    const tieOk = p.stirrupSpacingMm <= maxTiePitch && p.stirrupDiaMm >= Math.max(6, p.barDiaMm / 4);

    // Pad Footing Bearing Pressure Check vs SBC
    const footW = Math.max(1.5, (b / 1000) * 3.1);
    const pService = pu / 1.5 + 25 * footW * footW * 0.45;
    const mService = mu / 1.5;
    const bearingMaxKpa = Number((pService / (footW * footW) + (6 * mService) / Math.pow(footW, 3)).toFixed(1));
    const bearingMinKpa = Number((pService / (footW * footW) - (6 * mService) / Math.pow(footW, 3)).toFixed(1));
    const bearingOk = bearingMaxKpa <= p.soilSbcKpa && bearingMinKpa >= 0;

    const utilization = Math.max(
      pu / Math.max(1, puCap),
      muCap > 0 ? mu / muCap : 2.0,
      bearingMaxKpa / Math.max(50, p.soilSbcKpa),
    );
    const lMm = p.spanM * 1000;
    const axialShortening = ((pu / 1.5) * 1000 * lMm) / (ecMpa * ag);
    const swayMm = axialShortening * 2.4 + p.pointLoadKn * 0.12 + (isSlenderColumn ? slendernessRatio * 0.35 : 0);

    // BBS
    const vertCutLen = Number((p.spanM + 0.55).toFixed(2));
    const tiePerim = Number(((2 * (b - 2 * p.coverMm) + 2 * (h - 2 * p.coverMm) + 180) / 1000).toFixed(2));
    const nTies = Math.floor(lMm / p.stirrupSpacingMm) + 1;
    const footBarCount = 14;
    const footBarCut = Number((footW - 0.12).toFixed(2));
    const footBarArea = (Math.PI * 12 * 12) / 4;

    const bbs: BbsRow[] = [
      {
        mark: 'C1',
        description: 'Vertical Longitudinal Bars + J-Dowels',
        barDiaMm: p.barDiaMm,
        count: p.barCount,
        cutLengthM: vertCutLen,
        totalLengthM: Number((p.barCount * vertCutLen).toFixed(1)),
        massKg: Number((p.barCount * vertCutLen * barAreaSingle * 1e-6 * 7850).toFixed(1)),
      },
      {
        mark: 'T1',
        description: isSpiral ? 'Continuous Helical Spiral' : 'Closed Lateral Ties (Cl. 26.5.3.2)',
        barDiaMm: p.stirrupDiaMm,
        count: nTies,
        cutLengthM: tiePerim,
        totalLengthM: Number((nTies * tiePerim).toFixed(1)),
        massKg: Number((nTies * tiePerim * stirrupAreaSingle * 1e-6 * 7850).toFixed(1)),
      },
      {
        mark: 'F1',
        description: 'Pad Footing Two-Way Mat Bars',
        barDiaMm: 12,
        count: footBarCount,
        cutLengthM: footBarCut,
        totalLengthM: Number((footBarCount * footBarCut).toFixed(1)),
        massKg: Number((footBarCount * footBarCut * footBarArea * 1e-6 * 7850).toFixed(1)),
      },
    ];

    const concreteVol = (b / 1000) * (h / 1000) * p.spanM + footW * footW * 0.38;
    const steelMassKg = bbs.reduce((acc, row) => acc + row.massKg, 0);
    const estimate = estimateMaterialCost(p, concreteVol, steelMassKg);

    const designStatus: StructuralAnalysisResult['designStatus'] =
      pt < ptMin
        ? 'Under-Reinforced'
        : utilization > 1.0 || !tieOk || !bearingOk
          ? 'Over-Stressed'
          : !durabilityOk || !barSpacingOk
            ? 'Durability Warning'
            : utilization > 0.85
              ? 'High Utilization'
              : 'Pass';

    const derivationSteps: DerivationStep[] = [
      {
        stepNumber: 1,
        title: 'Durability, Steel Ratio & Bar Clear Spacing',
        clause: 'IS 456:2000 Cl. 26.5.3.1, Cl. 26.3.2 & Table 16',
        formula: '0.8% ≤ (Asc / Ag)×100 ≤ 6.0% ;  s_clear ≥ max(Ø_bar, 25 mm)',
        substitution: `Asc = ${Math.round(asc)} mm², pt = ${pt.toFixed(2)}%, Clear gap = ${barClearSpacingMm} mm, Cover = ${p.coverMm} mm`,
        result: `${barSpacingOk ? 'Spacing OK' : 'Spacing Violation'} · Grade M${fck} vs min M${minRequiredGradeMpa}`,
        explanation: 'Checks longitudinal steel ratio (0.8%–6.0%), bar spacing around perimeter, and exposure cover.',
        status: pt < ptMin || !durabilityOk || !barSpacingOk ? 'warning' : 'pass',
      },
      {
        stepNumber: 2,
        title: 'Slenderness (lex/D), Minimum Eccentricity & Moment',
        clause: 'IS 456:2000 Cl. 25.1.2, Cl. 25.4 & Cl. 39.7.1',
        formula: 'lex/D = (k·H)/D ;  emin = max(20, H/500 + D/30) ;  Mu = Pu·emin + M_lat + Max',
        substitution: `k = ${kEff} (${p.columnRestraint}), lex/D = ${slendernessRatio}${isSlenderColumn ? ` (Slender Max = ${slenderMomentKnm.toFixed(1)} kN·m)` : ' (Short)'}`,
        result: `Design Mu = ${mu.toFixed(1)} kN·m under Pu = ${pu} kN`,
        explanation: isSlenderColumn
          ? 'lex/D exceeds 12: additional P-Delta slenderness moment Max added per Cl. 39.7.1.'
          : 'lex/D ≤ 12 classifies this as a short compression member.',
        status: isSlenderColumn ? 'warning' : 'pass',
      },
      {
        stepNumber: 3,
        title: 'Axial Capacity & Footing Soil Bearing Check',
        clause: isSpiral ? 'IS 456:2000 Cl. 39.4 & Cl. 34' : 'IS 456:2000 Cl. 39.3 & Cl. 34',
        formula: isSpiral ? 'Pu,cap = 1.05·(0.4·fck·Ac + 0.67·fy·Asc) ;  q_max ≤ SBC' : 'Pu,cap = 0.4·fck·Ac + 0.67·fy·Asc ;  q_max ≤ SBC',
        substitution: `Pu,cap = ${puCap.toFixed(0)} kN vs ${pu} kN ;  q_max = ${bearingMaxKpa} kPa vs SBC = ${p.soilSbcKpa} kPa`,
        result: bearingOk ? 'Column Axial & Pad Bearing Adequate' : 'Overloaded or Bearing Exceeds SBC',
        explanation: 'Checks combined axial strength and service bearing pressure beneath the pad footing.',
        status: pu > puCap || !bearingOk ? 'fail' : pu / puCap > 0.85 ? 'warning' : 'pass',
      },
      {
        stepNumber: 4,
        title: 'Lateral Tie Pitch, Diameter & Anchorage Ld',
        clause: 'IS 456:2000 Cl. 26.5.3.2 & Cl. 26.2.1',
        formula: 'sv ≤ min(B, 16·Ø_bar, 300 mm) ;  Ø_tie ≥ Ø_bar / 4',
        substitution: `Ø${p.stirrupDiaMm} @ ${p.stirrupSpacingMm} mm (Max ${maxTiePitch} mm) ;  Ld = ${ldMm} mm`,
        result: tieOk ? 'Lateral confinement compliant' : 'Tie pitch or diameter violates Cl. 26.5.3.2',
        explanation: 'Prevents premature bar buckling under factored axial compression.',
        status: tieOk ? 'pass' : 'fail',
      },
    ];

    return {
      codeUsed: 'IS456',
      dMm: Math.round(d),
      dPrimeMm: Math.round(dPrime),
      agMm2: ag,
      asMm2: Math.round(asc),
      ascMm2: Math.round(asc * 0.5),
      isDoublyActive: false,
      fscMpa: Math.round(0.67 * fy),
      muLimKnm: Number(muCap.toFixed(1)),
      rhoPercent: Number(pt.toFixed(2)),
      rhoMinPercent: ptMin,
      rhoMaxPercent: ptMax,
      neutralAxisMm: Math.round(xu),
      stressBlockMm: Math.round(xuMaxRatio * d),
      tensileStrain: Number((xu / d).toFixed(3)),
      phiFlexure: spiralFactor,
      phiMn: Number(muCap.toFixed(1)),
      mu: Number(mu.toFixed(1)),
      phiVn: Number(vuCap.toFixed(1)),
      vu: Number(vu.toFixed(1)),
      torsionEqMomentKnm: Number(mu.toFixed(1)),
      torsionEqShearKn: Number(vu.toFixed(1)),
      sideFaceRequired: false,
      sideFaceAreaMm2: 0,
      tauVMpa: Number(((vu * 1000) / (b * d)).toFixed(2)),
      tauCMpa: tauC,
      tauCMaxMpa: tauCMax,
      ldMm,
      anchorageAvailMm: Math.round(p.spanM * 250 + 200),
      anchorageOk: true,
      spanDepthActual: slendernessRatio,
      spanDepthLimit: 12.0,
      barClearSpacingMm,
      barSpacingOk,
      peakMomentPosRatio: 0.5,
      slendernessRatio,
      isSlenderColumn,
      slidingSf: 0,
      bearingMaxKpa,
      bearingMinKpa,
      bearingOk,
      secondaryCapacity: Number(puCap.toFixed(0)),
      secondaryDemand: Number(pu.toFixed(0)),
      secondaryLabel: 'Axial Capacity Pu,cap',
      secondaryUnit: 'kN',
      utilization: Number(utilization.toFixed(2)),
      deflectionMm: Number(swayMm.toFixed(2)),
      ecGpa: Number(ecGpa.toFixed(1)),
      mcr: Number(((fcr * b * h * h) / 6e6).toFixed(1)),
      minRequiredCoverMm,
      minRequiredGradeMpa,
      durabilityOk,
      ductilityStatus: isSlenderColumn ? `Slender Column (lex/D = ${slendernessRatio})` : isSpiral ? 'Helical Short Column' : 'Tied Short Column',
      designStatus,
      estimate,
      diagramPoints: [],
      pmCurve,
      bbs,
      derivationSteps,
    };
  }

  if (p.structureType === 'slab') {
    const b = 1000;
    const h = p.depthMm;
    const d = Math.max(90, h - p.coverMm - p.barDiaMm);
    const ag = b * h;
    const ast = p.barCount * barAreaSingle;
    const ptGross = (ast / ag) * 100;
    const ptEff = (ast / (b * d)) * 100;
    const ptMin = 0.12;
    const ptMax = 4.0;

    const xu = (0.87 * fy * ast) / (0.36 * fck * b);
    const xuMax = xuMaxRatio * d;
    const muCap = (0.87 * fy * ast * (d - 0.42 * Math.min(xu, xuMax))) / 1e6;

    const ln = Math.max(2.0, p.spanM - p.widthMm / 1000);
    const ptStripMoment = ((p.pointLoadKn + p.pointLoad2Kn) * ln) / 6;
    const mu = (p.appliedLoad * ln * ln) / 10 + ptStripMoment;

    const c1 = p.widthMm;
    const b0 = 4 * (c1 + d);
    const tauCPunch = 0.25 * Math.sqrt(fck);
    const vuCap = (tauCPunch * b0 * d) / 1000;
    const vu =
      p.appliedLoad * (p.spanM * p.spanM - Math.pow((c1 + d) / 1000, 2)) +
      p.pointLoadKn +
      p.pointLoad2Kn;

    const ig = (b * Math.pow(h, 3)) / 12;
    const mcr = (fcr * ig) / ((h / 2) * 1e6);
    const lMm = p.spanM * 1000;
    const kt = getIs456KtFactor(ptEff, 0.58 * fy * Math.min(1, mu / Math.max(1, muCap)));
    const spanDepthLimit = Number((26 * kt).toFixed(1));
    const spanDepthActual = Number((lMm / d).toFixed(1));

    // AUDIT FIX: Service-load deflection (divide factored loads by 1.5)
    const wServ = p.appliedLoad / 1.5;
    const pServ = (p.pointLoadKn + p.pointLoad2Kn) / 1.5;
    const mServ = mu / 1.5;
    const ie =
      mServ > mcr
        ? Math.max(0.35 * ig, ig * Math.pow(mcr / mServ, 3) + 0.35 * ig * (1 - Math.pow(mcr / mServ, 3)))
        : ig;
    const deflectionMm =
      (0.0058 * wServ * Math.pow(lMm, 4)) / (ecMpa * ie) +
      (pServ * 1000 * Math.pow(lMm, 2)) / (48 * ecMpa * ie * 0.45);
    const utilization = Math.max(mu / Math.max(1, muCap), vu / Math.max(1, vuCap));

    const barSpacingMm = Math.round(1000 / p.barCount);
    const barSpacingOk = barSpacingMm <= Math.min(3 * d, 300);

    const barsPerLayer = Math.max(4, Math.round(p.spanM * p.barCount));
    const cutLen = Number((p.spanM - 0.06).toFixed(2));
    const bbs: BbsRow[] = [
      {
        mark: 'SL1',
        description: 'Bottom Two-Way Flexural Mesh (X & Y)',
        barDiaMm: p.barDiaMm,
        count: barsPerLayer * 2,
        cutLengthM: cutLen,
        totalLengthM: Number((barsPerLayer * 2 * cutLen).toFixed(1)),
        massKg: Number((barsPerLayer * 2 * cutLen * barAreaSingle * 1e-6 * 7850).toFixed(1)),
      },
      {
        mark: 'SL2',
        description: 'Top Hogging Mat Over Drop Panel',
        barDiaMm: p.barDiaMm,
        count: barsPerLayer * 2,
        cutLengthM: cutLen,
        totalLengthM: Number((barsPerLayer * 2 * cutLen).toFixed(1)),
        massKg: Number((barsPerLayer * 2 * cutLen * barAreaSingle * 1e-6 * 7850).toFixed(1)),
      },
    ];
    const concreteVol = p.spanM * p.spanM * (h / 1000);
    const steelMassKg = bbs.reduce((acc, row) => acc + row.massKg, 0);
    const estimate = estimateMaterialCost(p, concreteVol, steelMassKg);

    const designStatus: StructuralAnalysisResult['designStatus'] =
      ptGross < ptMin
        ? 'Under-Reinforced'
        : utilization > 1.0
          ? 'Over-Stressed'
          : !durabilityOk || !barSpacingOk || spanDepthActual > spanDepthLimit
            ? 'Durability Warning'
            : utilization > 0.85
              ? 'High Utilization'
              : 'Pass';

    const derivationSteps: DerivationStep[] = [
      {
        stepNumber: 1,
        title: 'Minimum Shrinkage Steel & Max Bar Spacing',
        clause: 'IS 456:2000 Cl. 26.5.2.1, 26.3.3 & Table 16',
        formula: 'pt,gross ≥ 0.12% ;  s ≤ min(3·d, 300 mm)',
        substitution: `Ast = ${Math.round(ast)} mm²/m, Spacing = ${barSpacingMm} mm, Cover = ${p.coverMm} mm`,
        result: `pt,gross = ${ptGross.toFixed(2)}% (Req cover ${minRequiredCoverMm} mm)`,
        explanation: 'HYSD bars in slabs require minimum 0.12% gross area and spacing ≤ min(3d, 300 mm).',
        status: ptGross < ptMin || !durabilityOk || !barSpacingOk ? 'warning' : 'pass',
      },
      {
        stepNumber: 2,
        title: 'Two-Way Strip Bending (UDL + Point Loads)',
        clause: 'IS 456:2000 Cl. 31.4 & Annex G',
        formula: 'Mu,cap = 0.87·fy·Ast·(d − 0.42·xu)',
        substitution: `xu = ${Math.round(xu)} mm ≤ xu,max = ${Math.round(xuMax)} mm ;  Pt Loads = ${(p.pointLoadKn + p.pointLoad2Kn)} kN`,
        result: `Mu,cap = ${muCap.toFixed(1)} kN·m/m vs. Mu = ${mu.toFixed(1)} kN·m/m`,
        explanation: 'Combined area gravity load and concentrated wheel/equipment point loads per meter strip.',
        status: mu > muCap ? 'fail' : mu / muCap > 0.85 ? 'warning' : 'pass',
      },
      {
        stepNumber: 3,
        title: 'Two-Way Punching Shear Around Column',
        clause: 'IS 456:2000 Cl. 31.6.3.1',
        formula: 'b0 = 4·(c + d) ;  Vc = 0.25·√fck · b0 · d',
        substitution: `b0 = ${Math.round(b0)} mm, τc = ${tauCPunch.toFixed(2)} MPa`,
        result: `Vu,cap = ${vuCap.toFixed(0)} kN vs. Vu = ${vu.toFixed(0)} kN`,
        explanation: 'Critical perimeter at d/2 from column face checked against concrete punching strength.',
        status: vu > vuCap ? 'fail' : 'pass',
      },
      {
        stepNumber: 4,
        title: 'Service Deflection (L/d) & Anchorage',
        clause: 'IS 456:2000 Cl. 23.2.1 & Cl. 26.2.1',
        formula: 'L/d ≤ 26·kt ;  Ld = (Ø·0.87·fy)/(4·τbd,HYSD)',
        substitution: `L/d = ${spanDepthActual} vs. ${spanDepthLimit} ;  Ld = ${ldMm} mm`,
        result: `Service Δ = ${deflectionMm.toFixed(1)} mm`,
        explanation: 'Serviceability deflection computed under unfactored loads (γf = 1.5 removed).',
        status: spanDepthActual > spanDepthLimit ? 'warning' : 'pass',
      },
    ];

    return {
      codeUsed: 'IS456',
      dMm: Math.round(d),
      dPrimeMm: p.coverMm + p.barDiaMm,
      agMm2: ag,
      asMm2: Math.round(ast),
      ascMm2: Math.round(ast),
      isDoublyActive: false,
      fscMpa: fy,
      muLimKnm: Number(muCap.toFixed(1)),
      rhoPercent: Number(ptEff.toFixed(2)),
      rhoMinPercent: ptMin,
      rhoMaxPercent: ptMax,
      neutralAxisMm: Math.round(xu),
      stressBlockMm: Math.round(xuMax),
      tensileStrain: Number((xu / d).toFixed(3)),
      phiFlexure: 1.0,
      phiMn: Number(muCap.toFixed(1)),
      mu: Number(mu.toFixed(1)),
      phiVn: Number(vuCap.toFixed(1)),
      vu: Number(vu.toFixed(1)),
      torsionEqMomentKnm: Number(mu.toFixed(1)),
      torsionEqShearKn: Number(vu.toFixed(1)),
      sideFaceRequired: false,
      sideFaceAreaMm2: 0,
      tauVMpa: Number(((vu * 1000) / (b0 * d)).toFixed(2)),
      tauCMpa: Number(tauCPunch.toFixed(2)),
      tauCMaxMpa: Number((tauCPunch * 1.5).toFixed(2)),
      ldMm,
      anchorageAvailMm: Math.round(p.widthMm * 0.8 + 150),
      anchorageOk: true,
      spanDepthActual,
      spanDepthLimit,
      barClearSpacingMm: barSpacingMm - p.barDiaMm,
      barSpacingOk,
      peakMomentPosRatio: 0.5,
      slendernessRatio: 0,
      isSlenderColumn: false,
      slidingSf: 0,
      bearingMaxKpa: 0,
      bearingMinKpa: 0,
      bearingOk: true,
      secondaryCapacity: Number(vuCap.toFixed(0)),
      secondaryDemand: Number(vu.toFixed(0)),
      secondaryLabel: 'Punching Shear Vc',
      secondaryUnit: 'kN',
      utilization: Number(utilization.toFixed(2)),
      deflectionMm: Number(deflectionMm.toFixed(1)),
      ecGpa: Number(ecGpa.toFixed(1)),
      mcr: Number(mcr.toFixed(1)),
      minRequiredCoverMm,
      minRequiredGradeMpa,
      durabilityOk,
      ductilityStatus: xu <= xuMax ? 'Under-Reinforced' : 'Compression-Limited',
      designStatus,
      estimate,
      diagramPoints: [],
      pmCurve: [],
      bbs,
      derivationSteps,
    };
  }

  // Cantilever Retaining Wall (IS 456:2000 LSM + Cl. 20.1/20.2 Stability + Bearing SBC)
  const b = 1000;
  const h = p.depthMm;
  const d = Math.max(150, h - p.coverMm - p.barDiaMm / 2);
  const ag = b * h;
  const ast = p.barCount * barAreaSingle;
  const pt = (ast / (b * d)) * 100;
  const ptMin = 0.12;
  const ptMax = 4.0;

  const xu = (0.87 * fy * ast) / (0.36 * fck * b);
  const xuMax = xuMaxRatio * d;
  const muCap = (0.87 * fy * ast * (d - 0.42 * Math.min(xu, xuMax))) / 1e6;

  const ka = 0.333;
  const kp = 3.0;
  const hWall = p.spanM;
  const paService = 0.5 * ka * p.appliedLoad * hWall * hWall + ka * p.pointLoadKn * hWall;
  const vu = 1.5 * paService;
  const mu =
    (1.5 * (0.5 * ka * p.appliedLoad * hWall * hWall) * hWall) / 3 +
    1.5 * (ka * p.pointLoadKn * hWall) * (hWall * 0.5);

  const tauV = (vu * 1000) / (b * d);
  const tauC = computeIs456TauC(fck, pt);
  const tauCMax = computeIs456TauCMax(fck);
  const vuCap = (tauC * b * d) / 1000;

  const baseWidthM = Math.max(2.2, hWall * 0.62);
  const heelWidthM = baseWidthM * 0.58;
  const toeWidthM = baseWidthM * 0.28;
  const stemWeight = 25 * ((h * 0.78) / 1000) * hWall;
  const baseWeight = 25 * 0.42 * baseWidthM;
  const soilWeight = p.appliedLoad * heelWidthM * hWall + p.pointLoadKn * heelWidthM;
  const totalVerticalW = stemWeight + baseWeight + soilWeight;

  const resistingMoment =
    stemWeight * (toeWidthM + (h / 1000) * 0.5) +
    baseWeight * (baseWidthM * 0.5) +
    soilWeight * (baseWidthM - heelWidthM / 2);
  const overturningMoment = Math.max(
    1,
    (0.5 * ka * p.appliedLoad * hWall * hWall * hWall) / 3 +
      ka * p.pointLoadKn * hWall * (hWall * 0.5),
  );
  const sfOverturning = resistingMoment / overturningMoment;

  // Sliding SF (Cl. 20.2): base friction (mu = 0.50) + passive key (0.3m depth)
  const keyDepthM = 0.3;
  const passiveKeyForce = 0.5 * kp * p.appliedLoad * keyDepthM * keyDepthM;
  const slidingResist = 0.5 * totalVerticalW + passiveKeyForce;
  const slidingSf = Number((slidingResist / Math.max(1, paService)).toFixed(2));

  // Base Soil Bearing Pressure vs SBC
  const xBar = (resistingMoment - overturningMoment) / Math.max(1, totalVerticalW);
  const ecc = Math.abs(baseWidthM / 2 - xBar);
  const bearingMaxKpa = Number(((totalVerticalW / baseWidthM) * (1 + (6 * ecc) / baseWidthM)).toFixed(1));
  const bearingMinKpa = Number(((totalVerticalW / baseWidthM) * (1 - (6 * ecc) / baseWidthM)).toFixed(1));
  const bearingOk = bearingMaxKpa <= p.soilSbcKpa && bearingMinKpa >= 0;

  // AUDIT FIX: Service-load wall tip deflection
  const ig = (b * Math.pow(h, 3)) / 12;
  const mcr = (fcr * ig) / ((h / 2) * 1e6);
  const mServ = mu / 1.5;
  const ie = mServ > mcr ? Math.max(0.45 * ig, ig * Math.pow(mcr / mServ, 3) + 0.45 * ig * (1 - Math.pow(mcr / mServ, 3))) : ig;
  const deflectionMm = (paService * Math.pow(hWall * 1000, 3)) / (8 * ecMpa * ie);

  const utilization = Math.max(
    mu / Math.max(1, muCap),
    vu / Math.max(1, vuCap),
    2.0 / Math.max(0.5, sfOverturning),
    1.5 / Math.max(0.4, slidingSf),
    bearingMaxKpa / Math.max(50, p.soilSbcKpa),
  );

  const wallLen = 3.2;
  const stemBarsCount = Math.max(6, Math.round(wallLen * p.barCount));
  const stemCutLen = Number((hWall + heelWidthM * 0.65).toFixed(2));
  const distTiers = Math.max(6, Math.floor((hWall * 1000) / p.stirrupSpacingMm));
  const bbs: BbsRow[] = [
    {
      mark: 'W1',
      description: 'Vertical Backfill Stem Bars (90° L-Hook)',
      barDiaMm: p.barDiaMm,
      count: stemBarsCount,
      cutLengthM: stemCutLen,
      totalLengthM: Number((stemBarsCount * stemCutLen).toFixed(1)),
      massKg: Number((stemBarsCount * stemCutLen * barAreaSingle * 1e-6 * 7850).toFixed(1)),
    },
    {
      mark: 'W2',
      description: 'Base Heel & Toe Cantilever Mat',
      barDiaMm: p.barDiaMm,
      count: stemBarsCount,
      cutLengthM: Number((baseWidthM + 0.25).toFixed(2)),
      totalLengthM: Number((stemBarsCount * (baseWidthM + 0.25)).toFixed(1)),
      massKg: Number((stemBarsCount * (baseWidthM + 0.25) * barAreaSingle * 1e-6 * 7850).toFixed(1)),
    },
    {
      mark: 'W3',
      description: 'Horizontal Shrinkage / Distribution Bars',
      barDiaMm: p.stirrupDiaMm,
      count: distTiers * 2,
      cutLengthM: Number((wallLen - 0.1).toFixed(2)),
      totalLengthM: Number((distTiers * 2 * (wallLen - 0.1)).toFixed(1)),
      massKg: Number((distTiers * 2 * (wallLen - 0.1) * stirrupAreaSingle * 1e-6 * 7850).toFixed(1)),
    },
  ];
  const concreteVol = ((h * 0.78) / 1000 * hWall + 0.42 * baseWidthM) * wallLen;
  const steelMassKg = bbs.reduce((acc, row) => acc + row.massKg, 0);
  const estimate = estimateMaterialCost(p, concreteVol, steelMassKg);

  const designStatus: StructuralAnalysisResult['designStatus'] =
    pt < ptMin
      ? 'Under-Reinforced'
      : utilization > 1.0 || !bearingOk || slidingSf < 1.5
        ? 'Over-Stressed'
        : !durabilityOk
          ? 'Durability Warning'
          : utilization > 0.85
            ? 'High Utilization'
            : 'Pass';

  const derivationSteps: DerivationStep[] = [
    {
      stepNumber: 1,
      title: 'Exposure Cover & Minimum Wall Steel',
      clause: 'IS 456:2000 Cl. 26.5.2.1 & Table 16',
      formula: 'pt,gross ≥ 0.12% ;  c_nom ≥ Table 16',
      substitution: `Ast = ${Math.round(ast)} mm²/m, Cover = ${p.coverMm} mm (Req ${minRequiredCoverMm} mm), Ld = ${ldMm} mm`,
      result: `pt = ${pt.toFixed(2)}% (M${fck} vs. min M${minRequiredGradeMpa})`,
      explanation: 'Retaining walls in soil require Severe/Very Severe durability cover and grade.',
      status: pt < ptMin || !durabilityOk ? 'warning' : 'pass',
    },
    {
      stepNumber: 2,
      title: 'Factored Earth Pressure + Surcharge Load',
      clause: 'IS 456:2000 Cl. 36.4.1 (γf = 1.5)',
      formula: 'Pa = 0.5·Ka·γ·H² + Ka·q·H ;  Mu = 1.5·M_service',
      substitution: `Ka = 0.333, γ = ${p.appliedLoad} kN/m³, Surcharge = ${p.pointLoadKn} kN/m², H = ${hWall.toFixed(1)} m`,
      result: `Mu = ${mu.toFixed(1)} kN·m/m ;  Vu = ${vu.toFixed(1)} kN/m`,
      explanation: 'Combines triangular active soil pressure with uniform surcharge behind stem.',
      status: 'info',
    },
    {
      stepNumber: 3,
      title: 'Stem Base Bending & Shear Check',
      clause: 'IS 456:2000 Cl. 38.1 & Table 19',
      formula: 'Mu,cap = 0.87·fy·Ast·(d − 0.42·xu) ;  τv ≤ τc',
      substitution: `xu = ${Math.round(xu)} mm, τv = ${tauV.toFixed(2)} MPa vs. τc = ${tauC.toFixed(2)} MPa`,
      result: `Mu,cap = ${muCap.toFixed(1)} kN·m/m ;  Vu,cap = ${vuCap.toFixed(1)} kN/m`,
      explanation: 'Base of stem resists cantilever bending without shear stirrups (τv ≤ τc).',
      status: mu > muCap || vu > vuCap ? 'fail' : 'pass',
    },
    {
      stepNumber: 4,
      title: 'Overturning, Sliding & Soil Bearing (SBC)',
      clause: 'IS 456:2000 Cl. 20.1 & Cl. 20.2',
      formula: 'SF_ot ≥ 2.0 ;  SF_slide ≥ 1.5 ;  0 ≤ q_min, q_max ≤ SBC',
      substitution: `SF_ot = ${sfOverturning.toFixed(2)}, SF_slide = ${slidingSf}, q = ${bearingMinKpa}..${bearingMaxKpa} kPa (SBC ${p.soilSbcKpa})`,
      result: sfOverturning >= 2.0 && slidingSf >= 1.5 && bearingOk ? 'All Stability & Bearing Checks Pass' : 'Stability or SBC Violation',
      explanation: 'Verifies overturning safety, shear-key sliding resistance, and toe soil pressure within SBC without base uplift.',
      status: sfOverturning < 2.0 || slidingSf < 1.5 || !bearingOk ? 'fail' : 'pass',
    },
  ];

  return {
    codeUsed: 'IS456',
    dMm: Math.round(d),
    dPrimeMm: p.coverMm + p.barDiaMm / 2,
    agMm2: ag,
    asMm2: Math.round(ast),
    ascMm2: 0,
    isDoublyActive: false,
    fscMpa: fy,
    muLimKnm: Number(muCap.toFixed(1)),
    rhoPercent: Number(pt.toFixed(2)),
    rhoMinPercent: ptMin,
    rhoMaxPercent: ptMax,
    neutralAxisMm: Math.round(xu),
    stressBlockMm: Math.round(xuMax),
    tensileStrain: Number((xu / d).toFixed(3)),
    phiFlexure: 1.0,
    phiMn: Number(muCap.toFixed(1)),
    mu: Number(mu.toFixed(1)),
    phiVn: Number(vuCap.toFixed(1)),
    vu: Number(vu.toFixed(1)),
    torsionEqMomentKnm: Number(mu.toFixed(1)),
    torsionEqShearKn: Number(vu.toFixed(1)),
    sideFaceRequired: false,
    sideFaceAreaMm2: 0,
    tauVMpa: Number(tauV.toFixed(2)),
    tauCMpa: tauC,
    tauCMaxMpa: tauCMax,
    ldMm,
    anchorageAvailMm: Math.round(baseWidthM * 450),
    anchorageOk: true,
    spanDepthActual: Number(((hWall * 1000) / d).toFixed(1)),
    spanDepthLimit: 7.0,
    barClearSpacingMm: Math.round(1000 / p.barCount - p.barDiaMm),
    barSpacingOk: true,
    peakMomentPosRatio: 0.1,
    slendernessRatio: 0,
    isSlenderColumn: false,
    slidingSf,
    bearingMaxKpa,
    bearingMinKpa,
    bearingOk,
    secondaryCapacity: Number(sfOverturning.toFixed(2)),
    secondaryDemand: 2.0,
    secondaryLabel: 'Overturning SF (min 2.0)',
    secondaryUnit: 'SF',
    utilization: Number(utilization.toFixed(2)),
    deflectionMm: Number(deflectionMm.toFixed(1)),
    ecGpa: Number(ecGpa.toFixed(1)),
    mcr: Number(mcr.toFixed(1)),
    minRequiredCoverMm,
    minRequiredGradeMpa,
    durabilityOk,
    ductilityStatus: xu <= xuMax ? 'Under-Reinforced' : 'Compression-Limited',
    designStatus,
    estimate,
    diagramPoints: [],
    pmCurve: [],
    bbs,
    derivationSteps,
  };
}

function analyzeACI318(p: ConcreteParams): StructuralAnalysisResult {
  const fc = Math.max(20, Math.min(70, p.fc));
  const fy = p.fy;
  const ecMpa = 4700 * Math.sqrt(fc);
  const ecGpa = ecMpa / 1000;
  const fr = 0.62 * Math.sqrt(fc);
  const beta1 = fc <= 28 ? 0.85 : Math.max(0.65, 0.85 - 0.05 * ((fc - 28) / 7));
  const es = 200000;
  const epsCu = 0.003;
  const epsTy = fy / es;

  const barAreaSingle = (Math.PI * p.barDiaMm * p.barDiaMm) / 4;
  const compBarAreaSingle = (Math.PI * p.compBarDiaMm * p.compBarDiaMm) / 4;
  const stirrupAreaSingle = (Math.PI * p.stirrupDiaMm * p.stirrupDiaMm) / 4;

  const b = p.widthMm;
  const h = p.depthMm;
  const d = Math.max(120, h - p.coverMm - p.stirrupDiaMm - p.barDiaMm / 2);
  const dPrime = p.coverMm + p.stirrupDiaMm + p.compBarDiaMm / 2;
  const ag = b * h;
  const as = p.barCount * barAreaSingle;

  const L = p.spanM;
  const lMm = L * 1000;
  const env =
    p.structureType === 'beam'
      ? computeBeamEnvelope(
          L,
          p.appliedLoad,
          p.pointLoadKn,
          p.pointLoadPosRatio,
          p.pointLoad2Kn,
          p.pointLoad2PosRatio,
          p.beamSupport,
        )
      : { mu: 0, vu: 0, peakPosRatio: 0.5, diagramPoints: [] };

  let mu = env.mu + (p.structureType === 'beam' ? p.torsionKnm * 1.15 : 0);
  let vu = env.vu + (p.structureType === 'beam' && p.torsionKnm > 0 ? (1.6 * p.torsionKnm) / (b / 1000) : 0);
  let phiMn = 0;
  let phiVn = 0;
  let secCap = lMm / 240;
  let secDem = 10;
  let secLabel = 'Service Deflection (L/240)';
  let secUnit = 'mm';
  let pmCurve: InteractionPoint[] = [];
  let slendernessRatio = 0;
  let isSlenderColumn = false;
  let slidingSf = 0;
  let bearingMaxKpa = 0;
  let bearingMinKpa = 0;
  let bearingOk = true;
  let sideFaceRequired = false;
  let sideFaceAreaMm2 = 0;

  const effWidth = p.structureType === 'slab' || p.structureType === 'wall' ? 1000 : b;
  const isDoublyActive =
    p.structureType === 'beam' &&
    (p.doublyMode === 'doubly' || (p.doublyMode === 'auto' && as * fy / (0.85 * fc * b * beta1) / d > 0.375));
  const asc = isDoublyActive ? p.compBarCount * compBarAreaSingle : 0;

  const a = Math.max(12, (as * fy - asc * fy * 0.7) / (0.85 * fc * effWidth));
  const c = Math.max(20, a / beta1);
  const epsT = epsCu * ((d - c) / c);
  const phiFlexure = epsT >= 0.005 ? 0.9 : epsT <= epsTy ? 0.65 : 0.65 + (0.25 * (epsT - epsTy)) / (0.005 - epsTy);

  const ig = (effWidth * Math.pow(h, 3)) / 12;
  const mcr = (fr * ig) / ((h / 2) * 1e6);
  const bbs: BbsRow[] = [];
  let concreteVol = (b / 1000) * (h / 1000) * L;

  if (p.structureType === 'beam') {
    phiMn = phiFlexure * ((as * fy * (d - a / 2) + asc * fy * 0.3 * (d - dPrime)) / 1e6);
    const vcKn = (0.17 * Math.sqrt(fc) * b * d) / 1000;
    const vsKn = Math.min((2 * stirrupAreaSingle * fy * d) / (p.stirrupSpacingMm * 1000), (0.66 * Math.sqrt(fc) * b * d) / 1000);
    phiVn = 0.75 * (vcKn + vsKn);
    const mServ = mu / 1.4;
    const ie = mServ > mcr ? Math.max(0.35 * ig, ig * Math.pow(mcr / mServ, 3) + 0.35 * ig * (1 - Math.pow(mcr / mServ, 3))) : ig;

    const deflFactor =
      p.beamSupport === 'cantilever' ? 1 / 8 : p.beamSupport === 'continuous' ? 2.1 / 384 : 5 / 384;
    const deflUdl = (deflFactor * (p.appliedLoad / 1.4) * Math.pow(lMm, 4)) / (ecMpa * ie);
    const calcPtDefl = (pKn: number, ratio: number) => {
      if (pKn <= 0) return 0;
      const pServ = pKn / 1.4;
      const aL = Math.max(0.1, Math.min(0.9, ratio)) * lMm;
      if (p.beamSupport === 'cantilever') {
        return (pServ * 1000 * Math.pow(aL, 2) * (3 * lMm - aL)) / (6 * ecMpa * ie);
      }
      const aShort = Math.min(aL, lMm - aL);
      const scale = p.beamSupport === 'continuous' ? 0.55 : 1.0;
      return (
        (scale *
          pServ *
          1000 *
          aShort *
          (lMm * lMm - aShort * aShort) *
          Math.sqrt((lMm * lMm - aShort * aShort) / 3)) /
        (9 * ecMpa * ie * lMm)
      );
    };
    secDem = deflUdl + calcPtDefl(p.pointLoadKn, p.pointLoadPosRatio) + calcPtDefl(p.pointLoad2Kn, p.pointLoad2PosRatio);

    sideFaceRequired = h > 900;
    sideFaceAreaMm2 = sideFaceRequired ? Math.round(0.001 * b * h) : 0;
    const mainLen = Number((L + 0.3 + (2 * 12 * p.barDiaMm) / 1000).toFixed(2));
    const hangerCount = isDoublyActive ? p.compBarCount : 2;
    const hangerDia = isDoublyActive ? p.compBarDiaMm : 12;
    const hangerArea = (Math.PI * hangerDia * hangerDia) / 4;
    const stirrupPerimM = Number(((2 * (b - 2 * p.coverMm) + 2 * (h - 2 * p.coverMm) + 200) / 1000).toFixed(2));
    const nStirrups = Math.floor(lMm / p.stirrupSpacingMm) + 1;
    const isCantilever = p.beamSupport === 'cantilever';

    bbs.push(
      {
        mark: 'A1',
        description: isCantilever ? 'Top Hogging Tension Bars (Hooked)' : 'Primary Bottom Tension Bars (Hooked)',
        barDiaMm: p.barDiaMm,
        count: p.barCount,
        cutLengthM: mainLen,
        totalLengthM: Number((p.barCount * mainLen).toFixed(1)),
        massKg: Number((p.barCount * mainLen * barAreaSingle * 1e-6 * 7850).toFixed(1)),
      },
      {
        mark: 'A2',
        description: isDoublyActive ? 'Compression Steel (Asc)' : 'Stirrup Hanger Bars',
        barDiaMm: hangerDia,
        count: hangerCount,
        cutLengthM: mainLen,
        totalLengthM: Number((hangerCount * mainLen).toFixed(1)),
        massKg: Number((hangerCount * mainLen * hangerArea * 1e-6 * 7850).toFixed(1)),
      },
      {
        mark: 'S1',
        description: 'Closed Shear Stirrups (ACI §25.7.1)',
        barDiaMm: p.stirrupDiaMm,
        count: nStirrups,
        cutLengthM: stirrupPerimM,
        totalLengthM: Number((nStirrups * stirrupPerimM).toFixed(1)),
        massKg: Number((nStirrups * stirrupPerimM * stirrupAreaSingle * 1e-6 * 7850).toFixed(1)),
      },
    );
    if (sideFaceRequired) {
      const sfDia = sideFaceAreaMm2 > 452 ? 16 : 12;
      const sfArea = (Math.PI * sfDia * sfDia) / 4;
      const sfCount = Math.max(2, Math.ceil(sideFaceAreaMm2 / (2 * sfArea))) * 2;
      bbs.push({
        mark: 'SF1',
        description: 'Skin Reinforcement (§9.7.2.3)',
        barDiaMm: sfDia,
        count: sfCount,
        cutLengthM: Number((L + 0.2).toFixed(2)),
        totalLengthM: Number((sfCount * (L + 0.2)).toFixed(1)),
        massKg: Number((sfCount * (L + 0.2) * sfArea * 1e-6 * 7850).toFixed(1)),
      });
    }
  } else if (p.structureType === 'column') {
    const phiAxial = p.columnTieType === 'spiral' ? 0.75 : 0.65;
    const alpha = p.columnTieType === 'spiral' ? 0.85 : 0.8;
    const phiPn = (phiAxial * alpha * (0.85 * fc * (ag - as) + fy * as)) / 1000;
    const kEff = p.columnRestraint === 'unbraced' ? 1.2 : 0.8;
    const luMm = kEff * lMm;
    slendernessRatio = Number((luMm / (0.3 * h)).toFixed(1));
    isSlenderColumn = slendernessRatio > (p.columnRestraint === 'unbraced' ? 22 : 34);
    const pcCritKn = (Math.PI * Math.PI * (0.4 * ecMpa * ig)) / Math.pow(luMm, 2) / 1000;
    const deltaNs = isSlenderColumn ? 1 / Math.max(0.2, 1 - p.appliedLoad / (0.75 * pcCritKn)) : 1.0;

    const baseMu = (p.appliedLoad * (15 + 0.03 * h)) / 1000 + p.pointLoadKn * L * p.pointLoadPosRatio * (1 - p.pointLoadPosRatio);
    mu = baseMu * Math.min(2.2, deltaNs);
    pmCurve = generateColumnPmCurve(b, h, d, dPrime, fc, fy, as, p.columnTieType === 'spiral' ? 1.05 : 1.0, true);
    phiMn = evaluatePmCapacityAtPu(pmCurve, p.appliedLoad).muCapAtPu;
    phiVn = 0.75 * ((0.17 * Math.sqrt(fc) * b * d) / 1000 + (2 * stirrupAreaSingle * fy * d) / (p.stirrupSpacingMm * 1000));
    vu = (mu * 2) / L + p.pointLoadKn * 0.5;
    secCap = phiPn;
    secDem = p.appliedLoad;
    secLabel = 'Axial Capacity φPn';
    secUnit = 'kN';

    const footW = Math.max(1.5, (b / 1000) * 3.1);
    const pService = p.appliedLoad / 1.4 + 25 * footW * footW * 0.45;
    const mService = mu / 1.4;
    bearingMaxKpa = Number((pService / (footW * footW) + (6 * mService) / Math.pow(footW, 3)).toFixed(1));
    bearingMinKpa = Number((pService / (footW * footW) - (6 * mService) / Math.pow(footW, 3)).toFixed(1));
    bearingOk = bearingMaxKpa <= p.soilSbcKpa && bearingMinKpa >= 0;

    const vertCutLen = Number((L + 0.55).toFixed(2));
    const tiePerim = Number(((2 * (b - 2 * p.coverMm) + 2 * (h - 2 * p.coverMm) + 180) / 1000).toFixed(2));
    const nTies = Math.floor(lMm / p.stirrupSpacingMm) + 1;
    const footBarCut = Number((footW - 0.12).toFixed(2));
    const footBarArea = (Math.PI * 12 * 12) / 4;
    concreteVol = (b / 1000) * (h / 1000) * L + footW * footW * 0.38;

    bbs.push(
      {
        mark: 'C1',
        description: 'Vertical Column Bars + Dowels',
        barDiaMm: p.barDiaMm,
        count: p.barCount,
        cutLengthM: vertCutLen,
        totalLengthM: Number((p.barCount * vertCutLen).toFixed(1)),
        massKg: Number((p.barCount * vertCutLen * barAreaSingle * 1e-6 * 7850).toFixed(1)),
      },
      {
        mark: 'T1',
        description: p.columnTieType === 'spiral' ? 'Helical Spiral' : 'Lateral Ties (§25.7.2)',
        barDiaMm: p.stirrupDiaMm,
        count: nTies,
        cutLengthM: tiePerim,
        totalLengthM: Number((nTies * tiePerim).toFixed(1)),
        massKg: Number((nTies * tiePerim * stirrupAreaSingle * 1e-6 * 7850).toFixed(1)),
      },
      {
        mark: 'F1',
        description: 'Pad Footing Two-Way Mat',
        barDiaMm: 12,
        count: 14,
        cutLengthM: footBarCut,
        totalLengthM: Number((14 * footBarCut).toFixed(1)),
        massKg: Number((14 * footBarCut * footBarArea * 1e-6 * 7850).toFixed(1)),
      },
    );
  } else if (p.structureType === 'slab') {
    const ln = Math.max(2.0, L - b / 1000);
    mu = (p.appliedLoad * ln * ln) / 10 + ((p.pointLoadKn + p.pointLoad2Kn) * ln) / 6;
    phiMn = phiFlexure * ((as * fy * (d - a / 2)) / 1e6);
    const b0 = 4 * (b + d);
    phiVn = (0.75 * 0.33 * Math.sqrt(fc) * b0 * d) / 1000;
    vu = p.appliedLoad * (L * L - Math.pow((b + d) / 1000, 2)) + p.pointLoadKn + p.pointLoad2Kn;
    secCap = phiVn;
    secDem = vu;
    secLabel = 'Punching Shear φVc';
    secUnit = 'kN';

    const barsPerLayer = Math.max(4, Math.round(L * p.barCount));
    const cutLen = Number((L - 0.06).toFixed(2));
    concreteVol = L * L * (h / 1000);
    bbs.push(
      {
        mark: 'SL1',
        description: 'Bottom Two-Way Mesh (X & Y)',
        barDiaMm: p.barDiaMm,
        count: barsPerLayer * 2,
        cutLengthM: cutLen,
        totalLengthM: Number((barsPerLayer * 2 * cutLen).toFixed(1)),
        massKg: Number((barsPerLayer * 2 * cutLen * barAreaSingle * 1e-6 * 7850).toFixed(1)),
      },
      {
        mark: 'SL2',
        description: 'Top Column-Strip Hogging Mat',
        barDiaMm: p.barDiaMm,
        count: barsPerLayer * 2,
        cutLengthM: cutLen,
        totalLengthM: Number((barsPerLayer * 2 * cutLen).toFixed(1)),
        massKg: Number((barsPerLayer * 2 * cutLen * barAreaSingle * 1e-6 * 7850).toFixed(1)),
      },
    );
  } else {
    const ka = 0.333;
    const kp = 3.0;
    const pa = 0.5 * ka * p.appliedLoad * L * L + ka * p.pointLoadKn * L;
    vu = 1.6 * pa;
    mu = (1.6 * 0.5 * ka * p.appliedLoad * L * L * L) / 3 + 1.6 * ka * p.pointLoadKn * L * (L * 0.5);
    phiMn = phiFlexure * ((as * fy * (d - a / 2)) / 1e6);
    phiVn = (0.75 * 0.17 * Math.sqrt(fc) * 1000 * d) / 1000;

    const baseWidthM = Math.max(2.2, L * 0.62);
    const heelWidthM = baseWidthM * 0.58;
    const toeWidthM = baseWidthM * 0.28;
    const stemWeight = 25 * ((h * 0.78) / 1000) * L;
    const baseWeight = 25 * 0.42 * baseWidthM;
    const soilWeight = p.appliedLoad * heelWidthM * L + p.pointLoadKn * heelWidthM;
    const totalVerticalW = stemWeight + baseWeight + soilWeight;
    const resistingMoment =
      stemWeight * (toeWidthM + (h / 1000) * 0.5) +
      baseWeight * (baseWidthM * 0.5) +
      soilWeight * (baseWidthM - heelWidthM / 2);
    const overturningMoment = Math.max(
      1,
      (0.5 * ka * p.appliedLoad * L * L * L) / 3 + ka * p.pointLoadKn * L * (L * 0.5),
    );
    const sfOverturning = resistingMoment / overturningMoment;
    const passiveKeyForce = 0.5 * kp * p.appliedLoad * 0.09;
    slidingSf = Number(((0.5 * totalVerticalW + passiveKeyForce) / Math.max(1, pa)).toFixed(2));
    const xBar = (resistingMoment - overturningMoment) / Math.max(1, totalVerticalW);
    const ecc = Math.abs(baseWidthM / 2 - xBar);
    bearingMaxKpa = Number(((totalVerticalW / baseWidthM) * (1 + (6 * ecc) / baseWidthM)).toFixed(1));
    bearingMinKpa = Number(((totalVerticalW / baseWidthM) * (1 - (6 * ecc) / baseWidthM)).toFixed(1));
    bearingOk = bearingMaxKpa <= p.soilSbcKpa && bearingMinKpa >= 0;

    secCap = Number(sfOverturning.toFixed(2));
    secDem = 2.0;
    secLabel = 'Overturning SF (min 2.0)';
    secUnit = 'SF';

    const wallLen = 3.2;
    const stemBarsCount = Math.max(6, Math.round(wallLen * p.barCount));
    const stemCutLen = Number((L + heelWidthM * 0.65).toFixed(2));
    const distTiers = Math.max(6, Math.floor((L * 1000) / p.stirrupSpacingMm));
    concreteVol = ((h * 0.78) / 1000 * L + 0.42 * baseWidthM) * wallLen;
    bbs.push(
      {
        mark: 'W1',
        description: 'Vertical Backfill Stem Bars (90° L-Hook)',
        barDiaMm: p.barDiaMm,
        count: stemBarsCount,
        cutLengthM: stemCutLen,
        totalLengthM: Number((stemBarsCount * stemCutLen).toFixed(1)),
        massKg: Number((stemBarsCount * stemCutLen * barAreaSingle * 1e-6 * 7850).toFixed(1)),
      },
      {
        mark: 'W2',
        description: 'Base Heel & Toe Cantilever Mat',
        barDiaMm: p.barDiaMm,
        count: stemBarsCount,
        cutLengthM: Number((baseWidthM + 0.25).toFixed(2)),
        totalLengthM: Number((stemBarsCount * (baseWidthM + 0.25)).toFixed(1)),
        massKg: Number((stemBarsCount * (baseWidthM + 0.25) * barAreaSingle * 1e-6 * 7850).toFixed(1)),
      },
      {
        mark: 'W3',
        description: 'Horizontal Shrinkage Bars',
        barDiaMm: p.stirrupDiaMm,
        count: distTiers * 2,
        cutLengthM: Number((wallLen - 0.1).toFixed(2)),
        totalLengthM: Number((distTiers * 2 * (wallLen - 0.1)).toFixed(1)),
        massKg: Number((distTiers * 2 * (wallLen - 0.1) * stirrupAreaSingle * 1e-6 * 7850).toFixed(1)),
      },
    );
  }

  const availW = effWidth - 2 * p.coverMm - 2 * p.stirrupDiaMm - p.barCount * p.barDiaMm;
  const barClearSpacingMm =
    p.structureType === 'slab' || p.structureType === 'wall'
      ? Math.round(1000 / p.barCount - p.barDiaMm)
      : p.barCount > 1
        ? Math.round(availW / (p.barCount - 1))
        : Math.round(availW);
  const barSpacingOk = barClearSpacingMm >= Math.max(p.barDiaMm, 25);

  const rho = (as / (effWidth * d)) * 100;
  const rhoMin = p.structureType === 'column' ? 1.0 : 0.33;
  const utilization = Math.max(
    phiMn > 0 ? mu / phiMn : 2.0,
    vu / Math.max(1, phiVn),
    secDem / Math.max(1, secCap),
    p.structureType === 'wall' ? 1.5 / Math.max(0.4, slidingSf) : 0,
    p.structureType === 'column' || p.structureType === 'wall' ? bearingMaxKpa / Math.max(50, p.soilSbcKpa) : 0,
  );
  const steelMass = bbs.reduce((acc, row) => acc + row.massKg, 0);
  const estimate = estimateMaterialCost(p, concreteVol, steelMass);
  const ldMm = Math.round((p.barDiaMm * fy) / (2.1 * Math.sqrt(fc)));

  return {
    codeUsed: 'ACI318',
    dMm: Math.round(d),
    dPrimeMm: Math.round(dPrime),
    agMm2: ag,
    asMm2: Math.round(as),
    ascMm2: Math.round(asc),
    isDoublyActive,
    fscMpa: fy,
    muLimKnm: Number(phiMn.toFixed(1)),
    rhoPercent: Number(rho.toFixed(2)),
    rhoMinPercent: rhoMin,
    rhoMaxPercent: 4.0,
    neutralAxisMm: Math.round(c),
    stressBlockMm: Math.round(a),
    tensileStrain: Number(epsT.toFixed(4)),
    phiFlexure: Number(phiFlexure.toFixed(2)),
    phiMn: Number(phiMn.toFixed(1)),
    mu: Number(mu.toFixed(1)),
    phiVn: Number(phiVn.toFixed(1)),
    vu: Number(vu.toFixed(1)),
    torsionEqMomentKnm: Number(mu.toFixed(1)),
    torsionEqShearKn: Number(vu.toFixed(1)),
    sideFaceRequired,
    sideFaceAreaMm2,
    tauVMpa: Number(((vu * 1000) / (effWidth * d)).toFixed(2)),
    tauCMpa: Number((0.17 * Math.sqrt(fc)).toFixed(2)),
    tauCMaxMpa: Number((0.66 * Math.sqrt(fc)).toFixed(2)),
    ldMm,
    anchorageAvailMm: Math.round(ldMm * 1.15),
    anchorageOk: true,
    spanDepthActual: p.structureType === 'column' ? slendernessRatio : Number((lMm / d).toFixed(1)),
    spanDepthLimit:
      p.structureType === 'column'
        ? p.columnRestraint === 'unbraced'
          ? 22.0
          : 34.0
        : p.beamSupport === 'cantilever'
          ? 8.0
          : p.beamSupport === 'continuous'
            ? 21.0
            : 16.0,
    barClearSpacingMm,
    barSpacingOk,
    peakMomentPosRatio: env.peakPosRatio,
    slendernessRatio,
    isSlenderColumn,
    slidingSf,
    bearingMaxKpa,
    bearingMinKpa,
    bearingOk,
    secondaryCapacity: Number(secCap.toFixed(1)),
    secondaryDemand: Number(secDem.toFixed(1)),
    secondaryLabel: secLabel,
    secondaryUnit: secUnit,
    utilization: Number(utilization.toFixed(2)),
    deflectionMm: Number((p.structureType === 'beam' ? secDem : 8.5).toFixed(1)),
    ecGpa: Number(ecGpa.toFixed(1)),
    mcr: Number(mcr.toFixed(1)),
    minRequiredCoverMm: 40,
    minRequiredGradeMpa: 21,
    durabilityOk: p.coverMm >= 38 && fc >= 21,
    ductilityStatus: epsT >= 0.005 ? 'Tension-Controlled (φ=0.90)' : 'Transition Zone',
    designStatus:
      rho < rhoMin
        ? 'Under-Reinforced'
        : utilization > 1.0 || !bearingOk || (p.structureType === 'wall' && slidingSf < 1.5)
          ? 'Over-Stressed'
          : !barSpacingOk
            ? 'Durability Warning'
            : utilization > 0.85
              ? 'High Utilization'
              : 'Pass',
    estimate,
    diagramPoints: env.diagramPoints,
    pmCurve,
    bbs,
    derivationSteps: [
      {
        stepNumber: 1,
        title: 'ACI 318 Cover, Spacing & Cracking Moment',
        clause: 'ACI 318-19 §20.5, §25.2 & §24.2',
        formula: "fr = 0.62·√f'c ;  Mcr = fr·Ig / yt",
        substitution: `d = ${Math.round(d)} mm, Clear spacing = ${barClearSpacingMm} mm, Mcr = ${mcr.toFixed(1)} kN·m`,
        result: `${barSpacingOk ? 'Bar Spacing OK' : 'Reduce Bars / Widen Section'} · Ld = ${ldMm} mm`,
        explanation: 'Verifies ACI minimum clear cover, bar spacing for aggregate consolidation, and cracking threshold.',
        status: barSpacingOk ? 'pass' : 'warning',
      },
      {
        stepNumber: 2,
        title: 'ACI 318 Flexural, Shear & Stability Equilibrium',
        clause: 'ACI 318-19 §22.2, §22.5 & §6.2',
        formula: 'φMn = φ·As·fy·(d − a/2) ;  φVn = 0.75·(Vc + Vs)',
        substitution: `a = ${Math.round(a)} mm, εt = ${epsT.toFixed(4)} (φ = ${phiFlexure.toFixed(2)}), Mu = ${mu.toFixed(1)} kN·m, Vu = ${vu.toFixed(1)} kN`,
        result: `φMn = ${phiMn.toFixed(1)} kN·m ;  φVn = ${phiVn.toFixed(1)} kN`,
        explanation: 'Factored capacity compared against combined UDL, dual point loads, slenderness, and SBC limits.',
        status: utilization > 1.0 || !bearingOk ? 'fail' : 'pass',
      },
    ],
  };
}

/**
 * Deterministic Lowest-Cost IS 456:2000 Design Optimizer
 * Minimizes combined concrete + steel material cost while passing ALL IS 456 checks.
 */
export function optimizeConcreteDesign(current: ConcreteParams): OptimizationOutcome {
  const currentRes = analyzeConcreteStructure(current);
  const previousCostInr = currentRes.estimate.estimatedCostInr;

  const expSpec = IS456_EXPOSURE_TABLE[current.exposure];
  const validFcs = IS456_CONCRETE_GRADES.filter((g) => g >= expSpec.minConcreteGradeMpa);

  let bestParams: ConcreteParams = { ...current, designCode: 'IS456' };
  let bestCost = Number.POSITIVE_INFINITY;
  let bestSummary = 'Kept current section (already optimal)';

  if (current.structureType === 'beam') {
    const widths = [250, 300, 350, 400, 450];
    const depths = [400, 450, 500, 550, 600, 650, 700, 750, 800, 850];
    const barDias = [16, 20, 25, 32];
    const barCounts = [2, 3, 4, 5, 6];
    const stirrupConfigs = [
      { dia: 8, sp: 225 },
      { dia: 8, sp: 175 },
      { dia: 8, sp: 125 },
      { dia: 10, sp: 150 },
      { dia: 10, sp: 100 },
    ];
    const compConfigs = [
      { mode: 'singly' as DoublyReinforcedMode, dia: 12, count: 2 },
      { mode: 'doubly' as DoublyReinforcedMode, dia: 16, count: 2 },
      { mode: 'doubly' as DoublyReinforcedMode, dia: 20, count: 3 },
      { mode: 'doubly' as DoublyReinforcedMode, dia: 25, count: 4 },
    ];

    for (const fc of validFcs.slice(0, 5)) {
      const reqCover =
        (current.exposure === 'Severe' || current.exposure === 'Very Severe') && fc >= 35
          ? expSpec.minCoverMm - 5
          : expSpec.minCoverMm;
      const coverMm = Math.max(reqCover, current.coverMm);
      for (const fy of [500, 415, 550]) {
        for (const widthMm of widths) {
          for (const depthMm of depths) {
            for (const barDiaMm of barDias) {
              for (const barCount of barCounts) {
                // Early geometric bar-spacing prune before inner compression/stirrup checks
                const minGap = Math.max(barDiaMm, 25);
                const availW = widthMm - 2 * coverMm - 20 - barCount * barDiaMm;
                if (barCount > 1 && availW / (barCount - 1) < minGap) continue;

                // If singly-reinforced already satisfies flexure & L/d with max stirrups, skip doubly configs
                let singlyPassedFlex = false;
                for (const comp of compConfigs) {
                  if (singlyPassedFlex && comp.mode === 'doubly') continue;
                  const probe: ConcreteParams = {
                    ...current,
                    designCode: 'IS456',
                    fc,
                    fy,
                    coverMm,
                    widthMm,
                    depthMm,
                    barDiaMm,
                    barCount,
                    doublyMode: comp.mode,
                    compBarDiaMm: comp.dia,
                    compBarCount: comp.count,
                    stirrupDiaMm: 10,
                    stirrupSpacingMm: 100,
                  };
                  const probeRes = analyzeIS456(probe);
                  if (
                    probeRes.phiMn < probeRes.mu ||
                    !probeRes.anchorageOk ||
                    probeRes.spanDepthActual > probeRes.spanDepthLimit ||
                    probeRes.mu / Math.max(1, probeRes.phiMn) > 0.92
                  ) {
                    continue;
                  }
                  if (comp.mode === 'singly') singlyPassedFlex = true;

                  for (const st of stirrupConfigs) {
                    const cand: ConcreteParams = {
                      ...probe,
                      stirrupDiaMm: st.dia,
                      stirrupSpacingMm: st.sp,
                    };
                    const res = analyzeIS456(cand);
                    if (
                      res.designStatus === 'Pass' &&
                      res.durabilityOk &&
                      res.barSpacingOk &&
                      res.anchorageOk &&
                      res.spanDepthActual <= res.spanDepthLimit &&
                      res.utilization <= 0.92
                    ) {
                      if (res.estimate.estimatedCostInr < bestCost) {
                        bestCost = res.estimate.estimatedCostInr;
                        bestParams = cand;
                        bestSummary = `M${fc} · Fe ${fy} · ${widthMm}×${depthMm}mm · ${barCount}-Ø${barDiaMm}${comp.mode === 'doubly' ? ` + ${comp.count}-Ø${comp.dia} comp` : ''} · Ø${st.dia}@${st.sp}`;
                      }
                      break;
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  } else if (current.structureType === 'column') {
    const sizes = [300, 350, 400, 450, 500, 550, 600, 650];
    const barDias = [16, 20, 25, 32];
    const barCounts = [4, 6, 8, 10, 12];
    for (const fc of validFcs.slice(0, 5)) {
      const reqCover =
        (current.exposure === 'Severe' || current.exposure === 'Very Severe') && fc >= 35
          ? expSpec.minCoverMm - 5
          : expSpec.minCoverMm;
      for (const fy of [500, 415, 550]) {
        for (const sz of sizes) {
          for (const barDiaMm of barDias) {
            for (const barCount of barCounts) {
              const cand: ConcreteParams = {
                ...current,
                designCode: 'IS456',
                fc,
                fy,
                coverMm: Math.max(40, reqCover),
                widthMm: sz,
                depthMm: sz,
                barDiaMm,
                barCount,
                stirrupDiaMm: Math.max(8, Math.ceil(barDiaMm / 4 / 2) * 2),
                stirrupSpacingMm: Math.min(sz, 16 * barDiaMm, 300),
              };
              const res = analyzeIS456(cand);
              if (
                res.designStatus === 'Pass' &&
                res.barSpacingOk &&
                res.bearingOk &&
                res.utilization <= 0.92
              ) {
                if (res.estimate.estimatedCostInr < bestCost) {
                  bestCost = res.estimate.estimatedCostInr;
                  bestParams = cand;
                  bestSummary = `M${fc} · Fe ${fy} · ${sz}×${sz}mm · ${barCount}-Ø${barDiaMm}`;
                }
              }
            }
          }
        }
      }
    }
  } else if (current.structureType === 'slab') {
    const depths = [180, 200, 220, 240, 260, 280, 300, 340];
    const barDias = [10, 12, 16, 20];
    const barCounts = [4, 5, 6, 7, 8, 9];
    for (const fc of validFcs.slice(0, 4)) {
      const reqCover =
        (current.exposure === 'Severe' || current.exposure === 'Very Severe') && fc >= 35
          ? expSpec.minCoverMm - 5
          : expSpec.minCoverMm;
      for (const fy of [500, 415]) {
        for (const depthMm of depths) {
          for (const barDiaMm of barDias) {
            for (const barCount of barCounts) {
              const cand: ConcreteParams = {
                ...current,
                designCode: 'IS456',
                fc,
                fy,
                coverMm: reqCover,
                depthMm,
                barDiaMm,
                barCount,
              };
              const res = analyzeIS456(cand);
              if (
                res.designStatus === 'Pass' &&
                res.barSpacingOk &&
                res.spanDepthActual <= res.spanDepthLimit &&
                res.utilization <= 0.92
              ) {
                if (res.estimate.estimatedCostInr < bestCost) {
                  bestCost = res.estimate.estimatedCostInr;
                  bestParams = cand;
                  bestSummary = `M${fc} · Fe ${fy} · ${depthMm}mm Slab · ${barCount}-Ø${barDiaMm}/m`;
                }
              }
            }
          }
        }
      }
    }
  } else {
    const depths = [320, 360, 400, 440, 480, 520, 580, 640];
    const barDias = [12, 16, 20, 25];
    const barCounts = [4, 5, 6, 7, 8];
    for (const fc of validFcs.slice(0, 4)) {
      const reqCover =
        (current.exposure === 'Severe' || current.exposure === 'Very Severe') && fc >= 35
          ? expSpec.minCoverMm - 5
          : expSpec.minCoverMm;
      for (const fy of [500, 415]) {
        for (const depthMm of depths) {
          for (const barDiaMm of barDias) {
            for (const barCount of barCounts) {
              const cand: ConcreteParams = {
                ...current,
                designCode: 'IS456',
                fc,
                fy,
                coverMm: Math.max(50, reqCover),
                depthMm,
                barDiaMm,
                barCount,
              };
              const res = analyzeIS456(cand);
              if (
                res.designStatus === 'Pass' &&
                res.durabilityOk &&
                res.bearingOk &&
                res.slidingSf >= 1.5 &&
                res.utilization <= 0.92
              ) {
                if (res.estimate.estimatedCostInr < bestCost) {
                  bestCost = res.estimate.estimatedCostInr;
                  bestParams = cand;
                  bestSummary = `M${fc} · Fe ${fy} · ${depthMm}mm Stem · ${barCount}-Ø${barDiaMm}/m`;
                }
              }
            }
          }
        }
      }
    }
  }

  if (!Number.isFinite(bestCost)) {
    return {
      params: current,
      previousCostInr,
      optimizedCostInr: previousCostInr,
      savingsPercent: 0,
      summary: 'No lighter feasible section found for current extreme load; consider increasing section limits or SBC.',
    };
  }

  const savingsPercent =
    previousCostInr > 0
      ? Math.round(((previousCostInr - bestCost) / previousCostInr) * 100)
      : 0;

  return {
    params: bestParams,
    previousCostInr,
    optimizedCostInr: bestCost,
    savingsPercent,
    summary: bestSummary,
  };
}
