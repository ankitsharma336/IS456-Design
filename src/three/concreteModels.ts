import * as THREE from 'three';
import {
  ConcreteParams,
  InspectedPartInfo,
  StructuralAnalysisResult,
} from '../engineering/concreteDesign';
import { MaterialLibrary } from './materials';

export interface ExplodeTarget {
  object: THREE.Object3D;
  basePos: THREE.Vector3;
  offset: THREE.Vector3;
}

export interface BuiltStructureAssembly {
  root: THREE.Group;
  explodeTargets: ExplodeTarget[];
  inspectables: THREE.Object3D[];
  concreteMeshes: THREE.Mesh[];
  sfdOverlayGroup: THREE.Group | null;
  bmdOverlayGroup: THREE.Group | null;
  stressOverlayGroup: THREE.Group | null;
  disposables: THREE.BufferGeometry[];
  localMaterials: THREE.Material[];
  localTextures: THREE.Texture[];
  updateDeflection: (phaseScale: number) => void;
  recommendedRadius: number;
}

const _animDummy = new THREE.Object3D();

interface DeformableAxisEntry {
  geometry: THREE.BufferGeometry;
  axis: 'x' | 'y';
  baseCoords: Float32Array;
  weights: Float32Array;
  recomputeNormals: boolean;
}

function createDeformableAxisEntry(
  geometry: THREE.BufferGeometry,
  axis: 'x' | 'y',
  weightFn: (x: number, y: number, z: number) => number,
  recomputeNormals = false,
): DeformableAxisEntry {
  const pos = geometry.attributes.position;
  const baseCoords = new Float32Array(pos.count);
  const weights = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    baseCoords[i] = axis === 'y' ? y : x;
    weights[i] = weightFn(x, y, z);
  }
  return { geometry, axis, baseCoords, weights, recomputeNormals };
}

function applyDeformableAxis(entry: DeformableAxisEntry, amplitude: number) {
  const pos = entry.geometry.attributes.position;
  const { baseCoords, weights, axis } = entry;
  for (let i = 0; i < pos.count; i++) {
    const v = baseCoords[i] + amplitude * weights[i];
    if (axis === 'y') pos.setY(i, v);
    else pos.setX(i, v);
  }
  pos.needsUpdate = true;
  if (entry.recomputeNormals) {
    entry.geometry.computeVertexNormals();
  }
}

function createDiagramLabelSprite(
  title: string,
  subtitle: string,
  accentHex: string,
  scaleW: number,
  localMaterials: THREE.Material[],
  localTextures: THREE.Texture[],
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 420;
  canvas.height = 104;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;

  const r = 12;
  const x = 6;
  const y = 6;
  const w = canvas.width - 12;
  const h = canvas.height - 12;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accentHex;
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 24, 38);

  ctx.fillStyle = '#1c1e21';
  ctx.font = '600 23px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, 24, 73);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  localTextures.push(tex);

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  localMaterials.push(mat);

  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scaleW, scaleW * (canvas.height / canvas.width), 1);
  sprite.renderOrder = 12;
  return sprite;
}

function buildRibbonDiagramGroup(
  samples: Array<{ x: number; val: number }>,
  datumY: number,
  zPos: number,
  scaleY: number,
  colorHex: number,
  disposables: THREE.BufferGeometry[],
  localMaterials: THREE.Material[],
): THREE.Group {
  const group = new THREE.Group();
  if (samples.length < 2) return group;

  // Insert zero-crossings so signed triangles never twist across baseline
  const pts: Array<{ x: number; yOff: number }> = [];
  for (let i = 0; i < samples.length; i++) {
    const cur = samples[i];
    const curOff = cur.val * scaleY;
    if (i > 0) {
      const prev = pts[pts.length - 1];
      if ((prev.yOff > 0 && curOff < 0) || (prev.yOff < 0 && curOff > 0)) {
        const frac = Math.abs(prev.yOff) / (Math.abs(prev.yOff) + Math.abs(curOff));
        const zx = prev.x + (cur.x - prev.x) * frac;
        pts.push({ x: zx, yOff: 0 });
      }
    }
    pts.push({ x: cur.x, yOff: curOff });
  }

  // Translucent filled ribbon
  const triCoords: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    triCoords.push(
      a.x, datumY, zPos,
      b.x, datumY, zPos,
      b.x, datumY + b.yOff, zPos,

      a.x, datumY, zPos,
      b.x, datumY + b.yOff, zPos,
      a.x, datumY + a.yOff, zPos,
    );
  }
  const fillGeo = new THREE.BufferGeometry();
  fillGeo.setAttribute('position', new THREE.Float32BufferAttribute(triCoords, 3));
  fillGeo.computeVertexNormals();
  disposables.push(fillGeo);

  const fillMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  localMaterials.push(fillMat);
  const fillMesh = new THREE.Mesh(fillGeo, fillMat);
  fillMesh.renderOrder = 4;
  group.add(fillMesh);

  // Baseline datum
  const baseGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(pts[0].x, datumY, zPos + 0.002),
    new THREE.Vector3(pts[pts.length - 1].x, datumY, zPos + 0.002),
  ]);
  disposables.push(baseGeo);
  const baseMat = new THREE.LineBasicMaterial({
    color: 0x64748b,
    transparent: true,
    opacity: 0.85,
  });
  localMaterials.push(baseMat);
  group.add(new THREE.Line(baseGeo, baseMat));

  // Crisp envelope curve + end closure ticks
  const outlinePts: THREE.Vector3[] = [new THREE.Vector3(pts[0].x, datumY, zPos + 0.004)];
  for (const p of pts) {
    outlinePts.push(new THREE.Vector3(p.x, datumY + p.yOff, zPos + 0.004));
  }
  outlinePts.push(new THREE.Vector3(pts[pts.length - 1].x, datumY, zPos + 0.004));

  const lineGeo = new THREE.BufferGeometry().setFromPoints(outlinePts);
  disposables.push(lineGeo);
  const lineMat = new THREE.LineBasicMaterial({ color: colorHex });
  localMaterials.push(lineMat);
  group.add(new THREE.Line(lineGeo, lineMat));

  return group;
}

function tagInspectable(
  obj: THREE.Object3D,
  info: InspectedPartInfo,
  inspectables: THREE.Object3D[],
) {
  obj.userData.partInfo = info;
  obj.layers.enable(1);
  obj.traverse((child) => {
    child.userData.partInfo = info;
    child.layers.enable(1);
  });
  inspectables.push(obj);
}

function createChamferedRectShape(w: number, h: number, chamfer = 0.018): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const c = Math.min(chamfer, hw * 0.25, hh * 0.25);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, -hh);
  shape.lineTo(hw - c, -hh);
  shape.lineTo(hw, -hh + c);
  shape.lineTo(hw, hh - c);
  shape.lineTo(hw - c, hh);
  shape.lineTo(-hw + c, hh);
  shape.lineTo(-hw, hh - c);
  shape.lineTo(-hw, -hh + c);
  shape.closePath();
  return shape;
}

function createExtrudedChamferBox(
  w: number,
  h: number,
  depth: number,
  chamfer = 0.015,
  bevelSize = 0.008,
): THREE.ExtrudeGeometry {
  const shape = createChamferedRectShape(w, h, chamfer);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, depth - bevelSize * 2),
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize,
    bevelThickness: bevelSize,
  });
  geo.center();
  return geo;
}

function createClosedStirrupGeometry(
  innerW: number,
  innerH: number,
  barRadius: number,
): THREE.TubeGeometry {
  const hw = innerW / 2;
  const hh = innerH / 2;
  const r = Math.min(0.028, hw * 0.25, hh * 0.25);
  const hookLen = Math.min(0.075, hw * 0.55);

  const pts = [
    new THREE.Vector3(-hw + r, hh - hookLen * 0.55, 0.008),
    new THREE.Vector3(-hw, hh - r, 0),
    new THREE.Vector3(-hw, -hh + r, 0),
    new THREE.Vector3(-hw + r, -hh, 0),
    new THREE.Vector3(hw - r, -hh, 0),
    new THREE.Vector3(hw, -hh + r, 0),
    new THREE.Vector3(hw, hh - r, 0),
    new THREE.Vector3(hw - r, hh, 0),
    new THREE.Vector3(-hw + r, hh, 0),
    new THREE.Vector3(-hw + hookLen * 0.5, hh - hookLen * 0.65, -0.008),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.18);
  return new THREE.TubeGeometry(curve, 52, barRadius, 8, false);
}

function createHookedBarGeometry(
  length: number,
  barRadius: number,
  hookDropY: number,
  sagAmount = 0,
  sagAtT?: (t: number) => number,
): THREE.TubeGeometry {
  const half = length / 2;
  const bend = Math.min(0.1, length * 0.04);
  const evalSag = (t: number) => (sagAtT ? sagAtT(t) : Math.sin(t * Math.PI));
  const sagStart = -sagAmount * evalSag(0);
  const sagEnd = -sagAmount * evalSag(1);
  const pts: THREE.Vector3[] = [
    new THREE.Vector3(-half, hookDropY + sagStart, 0),
    new THREE.Vector3(-half, sagStart, 0),
    new THREE.Vector3(-half + bend, -sagAmount * evalSag(bend / length), 0),
  ];

  const segs = 14;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const x = -half + bend + t * (length - bend * 2);
    const tFull = (x + half) / length;
    pts.push(new THREE.Vector3(x, -sagAmount * evalSag(tFull), 0));
  }

  pts.push(
    new THREE.Vector3(half - bend, -sagAmount * evalSag(1 - bend / length), 0),
    new THREE.Vector3(half, sagEnd, 0),
    new THREE.Vector3(half, hookDropY + sagEnd, 0),
  );

  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.15);
  return new THREE.TubeGeometry(curve, 64, barRadius, 10, false);
}

function createLoadArrowsGroup(
  spanM: number,
  topY: number,
  intensityRatio: number,
  mats: MaterialLibrary,
  disposables: THREE.BufferGeometry[],
): THREE.Group {
  const group = new THREE.Group();
  const arrowCount = Math.max(5, Math.min(11, Math.round(spanM * 1.4)));
  const scaleH = 0.22 + Math.min(0.4, intensityRatio * 0.32);

  const shaftGeo = new THREE.CylinderGeometry(0.011, 0.011, scaleH, 10);
  const coneGeo = new THREE.ConeGeometry(0.033, 0.085, 12);
  const headerGeo = new THREE.BoxGeometry(spanM * 0.88, 0.02, 0.02);
  disposables.push(shaftGeo, coneGeo, headerGeo);

  const header = new THREE.Mesh(headerGeo, mats.loadArrow);
  header.position.set(0, topY + scaleH + 0.15, 0);
  group.add(header);

  for (let i = 0; i < arrowCount; i++) {
    const t = arrowCount === 1 ? 0.5 : i / (arrowCount - 1);
    const x = (t - 0.5) * (spanM * 0.86);
    const shaft = new THREE.Mesh(shaftGeo, mats.loadArrow);
    shaft.position.set(x, topY + 0.13 + scaleH / 2, 0);
    const cone = new THREE.Mesh(coneGeo, mats.loadArrow);
    cone.rotation.x = Math.PI;
    cone.position.set(x, topY + 0.085, 0);
    group.add(shaft, cone);
  }

  return group;
}

export function buildConcreteAssembly(
  params: ConcreteParams,
  analysis: StructuralAnalysisResult,
  mats: MaterialLibrary,
): BuiltStructureAssembly {
  const root = new THREE.Group();
  const explodeTargets: ExplodeTarget[] = [];
  const inspectables: THREE.Object3D[] = [];
  const concreteMeshes: THREE.Mesh[] = [];
  const disposables: THREE.BufferGeometry[] = [];
  const localMaterials: THREE.Material[] = [];
  const localTextures: THREE.Texture[] = [];
  let sfdOverlayGroup: THREE.Group | null = null;
  let bmdOverlayGroup: THREE.Group | null = null;
  let stressOverlayGroup: THREE.Group | null = null;
  let updateDeflection = (_phaseScale: number) => {};

  const registerExplode = (object: THREE.Object3D, offset: THREE.Vector3) => {
    explodeTargets.push({
      object,
      basePos: object.position.clone(),
      offset,
    });
  };

  if (params.structureType === 'beam') {
    const span = Math.max(3.2, Math.min(9.0, params.spanM));
    const b = params.widthMm / 1000;
    const h = params.depthMm / 1000;
    const cover = params.coverMm / 1000;
    const barR = Math.max(0.01, (params.barDiaMm / 1000) * 0.55);
    const compBarR = Math.max(0.008, (params.compBarDiaMm / 1000) * 0.55);
    const stirrupR = Math.max(0.006, (params.stirrupDiaMm / 1000) * 0.55);

    const pedestalH = 0.42;
    const padH = 0.06;
    const beamBottomY = pedestalH + padH;
    const beamCenterY = beamBottomY + h / 2;
    const isCantilever = params.beamSupport === 'cantilever';
    const isContinuous = params.beamSupport === 'continuous';

    // 1. Support Assembly (Simply Supported, Cantilever Fixed Root, or Continuous End Span)
    const supportsGroup = new THREE.Group();
    const pedW = Math.max(0.46, b + 0.18);
    const pedGeo = createExtrudedChamferBox(pedW, pedestalH, pedW, 0.025, 0.01);
    const plateGeo = new THREE.BoxGeometry(b + 0.06, 0.022, 0.24);
    const padGeo = new THREE.BoxGeometry(b + 0.02, padH - 0.022, 0.2);
    const boltGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.04, 10);
    disposables.push(pedGeo, plateGeo, padGeo, boltGeo);

    const supportX = span / 2 - 0.22;
    if (isCantilever || isContinuous) {
      // Monolithic fixed concrete support pier/column at left end
      const wallH = beamBottomY + h + 0.48;
      const fixedGeo = createExtrudedChamferBox(0.46, wallH, Math.max(pedW, b + 0.28), 0.03, 0.012);
      disposables.push(fixedGeo);
      const fixedWall = new THREE.Mesh(fixedGeo, mats.concretePedestal);
      fixedWall.position.set(-span / 2 - 0.18, wallH / 2, 0);
      fixedWall.castShadow = true;
      fixedWall.receiveShadow = true;
      supportsGroup.add(fixedWall);
    }

    const pedestalDirs = isCantilever ? [] : isContinuous ? [1] : [-1, 1];
    for (const dir of pedestalDirs) {
      const ped = new THREE.Mesh(pedGeo, mats.concretePedestal);
      ped.position.set(dir * supportX, pedestalH / 2, 0);
      ped.castShadow = true;
      ped.receiveShadow = true;

      const plate = new THREE.Mesh(plateGeo, mats.steelPlate);
      plate.position.set(dir * supportX, pedestalH + 0.011, 0);
      plate.castShadow = true;

      const pad = new THREE.Mesh(padGeo, mats.neoprenePad);
      pad.position.set(dir * supportX, pedestalH + 0.022 + (padH - 0.022) / 2, 0);

      for (const bz of [-0.08, 0.08]) {
        const bolt = new THREE.Mesh(boltGeo, mats.steelPlate);
        bolt.position.set(dir * supportX + dir * 0.12, pedestalH + 0.02, bz);
        supportsGroup.add(bolt);
      }

      supportsGroup.add(ped, plate, pad);
    }
    tagInspectable(
      supportsGroup,
      {
        id: 'beam-supports',
        name: isCantilever
          ? 'Monolithic Fixed Cantilever Support Wall'
          : isContinuous
            ? 'Fixed Continuity Pier & Right Bearing Pedestal'
            : 'Bearing Pedestals & Elastomeric Pads',
        category: 'Support Assembly',
        materialSpec: `Boundary: ${params.beamSupport.replace('_', ' ')} · End Shear Vu = ${analysis.vu} kN`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. 26.2.3.3' : 'ACI 318 §9.7.3',
        checkSummary: `Anchorage: ${analysis.anchorageAvailMm} mm avail vs Ld = ${analysis.ldMm} mm`,
        status: analysis.anchorageOk ? 'pass' : 'warning',
        role: 'Transfers factored end shear Vu and restraint moments into substructure.',
      },
      inspectables,
    );
    root.add(supportsGroup);
    registerExplode(supportsGroup, new THREE.Vector3(0, -0.35, 0));

    // 2. Concrete Beam Shell with Support-Aware Elastic Deflection Curve (Continuously Animatable)
    const sagVisual = Math.max(0.022, Math.min(0.105, (analysis.deflectionMm / 1000) * 5.2));
    const ptRatio = Math.max(0.1, Math.min(0.9, params.pointLoadPosRatio));
    const sagAtT = (t: number) => {
      if (isCantilever) return t * t * (1.25 - 0.25 * t);
      if (isContinuous) return Math.sin(t * Math.PI) * t * 1.15;
      return Math.sin(t * Math.PI) * (1 - Math.abs(t - ptRatio) * 0.35);
    };
    const beamDeformEntries: DeformableAxisEntry[] = [];

    const beamGeo = new THREE.BoxGeometry(span, h, b, 28, 4, 2);
    disposables.push(beamGeo);
    beamDeformEntries.push(
      createDeformableAxisEntry(
        beamGeo,
        'y',
        (vx) => {
          const t = Math.max(0, Math.min(1, (vx + span / 2) / span));
          return -sagVisual * sagAtT(t);
        },
        true,
      ),
    );

    const beamMesh = new THREE.Mesh(beamGeo, mats.concreteMain);
    beamMesh.position.set(0, beamCenterY, 0);
    beamMesh.castShadow = true;
    beamMesh.receiveShadow = true;
    concreteMeshes.push(beamMesh);
    tagInspectable(
      beamMesh,
      {
        id: 'beam-concrete',
        name: `Reinforced Concrete Beam Web (${params.widthMm}×${params.depthMm}mm)`,
        category: 'Primary Compression Zone',
        materialSpec: `${params.designCode === 'IS456' ? `M${params.fc}` : `f'c ${params.fc} MPa`} · Ec = ${analysis.ecGpa} GPa · Cover ${params.coverMm} mm`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. 38.1 & Cl. 23.2.1' : 'ACI 318 §22.2 & §24.2',
        checkSummary: `Mu = ${analysis.mu} / ${analysis.phiMn} kN·m · L/d = ${analysis.spanDepthActual} (lim ${analysis.spanDepthLimit}) · Δ = ${analysis.deflectionMm} mm`,
        status:
          analysis.mu > analysis.phiMn
            ? 'fail'
            : !analysis.durabilityOk || analysis.spanDepthActual > analysis.spanDepthLimit
              ? 'warning'
              : 'pass',
        role: `Resists flexural compression (xu = ${analysis.neutralAxisMm} mm) & diagonal shear.`,
      },
      inspectables,
    );
    root.add(beamMesh);
    registerExplode(beamMesh, new THREE.Vector3(0, 0.72, 0));

    // 3. Longitudinal Tension Rebar (Top face for cantilever hogging, bottom face otherwise)
    const rebarGroup = new THREE.Group();
    const usableW = Math.max(0.08, b - cover * 2 - stirrupR * 4 - barR * 2);
    const botFaceY = beamBottomY + cover + stirrupR * 2 + barR;
    const topFaceY = beamBottomY + h - cover - stirrupR * 2 - barR;
    const tensionY = isCantilever ? topFaceY : botFaceY;
    const barSpanLen = span - cover * 2;

    const tensionGeo = createHookedBarGeometry(
      barSpanLen,
      barR,
      isCantilever ? -0.13 : 0.13,
      0,
      sagAtT,
    );
    beamDeformEntries.push(
      createDeformableAxisEntry(tensionGeo, 'y', (vx) => {
        const t = Math.max(0, Math.min(1, (vx + span / 2) / span));
        return -sagVisual * sagAtT(t);
      }),
    );

    const couplerGeo = new THREE.CylinderGeometry(barR * 1.45, barR * 1.45, 0.11, 12);
    couplerGeo.rotateZ(Math.PI / 2);
    disposables.push(tensionGeo, couplerGeo);

    const couplerX = -span * 0.18;
    const couplerT = (couplerX + span / 2) / span;
    const couplerBaseY = tensionY;
    const couplers: THREE.Mesh[] = [];
    const nTension = params.barCount;
    for (let i = 0; i < nTension; i++) {
      const z = nTension === 1 ? 0 : -usableW / 2 + (i / (nTension - 1)) * usableW;
      const bar = new THREE.Mesh(tensionGeo, mats.rebarLongitudinal);
      bar.position.set(0, tensionY, z);
      bar.castShadow = true;
      rebarGroup.add(bar);

      const coupler = new THREE.Mesh(couplerGeo, mats.steelPlate);
      coupler.position.set(couplerX, couplerBaseY, z);
      couplers.push(coupler);
      rebarGroup.add(coupler);
    }

    tagInspectable(
      rebarGroup,
      {
        id: 'beam-rebar',
        name: `${nTension}-Ø${params.barDiaMm}mm Longitudinal Tension Rebar`,
        category: isCantilever ? 'Top Hogging Tension Steel (Ast)' : 'Primary Tension Steel (Ast)',
        materialSpec: `fy = ${params.fy} MPa · Ast = ${analysis.asMm2} mm² (pt = ${analysis.rhoPercent}%)`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. 26.3.2 & Cl. 26.2.1' : 'ACI 318 §25.2 & §25.4',
        checkSummary: `Clear gap ${analysis.barClearSpacingMm} mm (${analysis.barSpacingOk ? 'OK' : 'Tight'}) · Ld = ${analysis.ldMm} mm`,
        status:
          analysis.rhoPercent < analysis.rhoMinPercent
            ? 'fail'
            : !analysis.barSpacingOk || !analysis.anchorageOk
              ? 'warning'
              : 'pass',
        role: `Carries flexural tension force across ${span.toFixed(1)} m span with hooked end anchorage.`,
      },
      inspectables,
    );
    root.add(rebarGroup);
    registerExplode(rebarGroup, new THREE.Vector3(0, isCantilever ? 0.36 : -0.08, 0.52));

    // 4. Compression / Hanger Rebar Group
    const compGroup = new THREE.Group();
    const topBarCount = analysis.isDoublyActive ? Math.max(2, params.compBarCount) : 2;
    const topBarR = analysis.isDoublyActive ? compBarR : barR * 0.65;
    const compY = isCantilever
      ? beamBottomY + cover + stirrupR * 2 + topBarR
      : beamBottomY + h - cover - stirrupR * 2 - topBarR;
    const compUsableW = Math.max(0.08, b - cover * 2 - stirrupR * 4 - topBarR * 2);

    const compGeo = createHookedBarGeometry(
      barSpanLen,
      topBarR,
      isCantilever ? 0.11 : analysis.isDoublyActive ? -0.14 : -0.09,
      0,
      sagAtT,
    );
    beamDeformEntries.push(
      createDeformableAxisEntry(compGeo, 'y', (vx) => {
        const t = Math.max(0, Math.min(1, (vx + span / 2) / span));
        return -sagVisual * sagAtT(t);
      }),
    );
    disposables.push(compGeo);

    for (let i = 0; i < topBarCount; i++) {
      const z = topBarCount === 1 ? 0 : -compUsableW / 2 + (i / (topBarCount - 1)) * compUsableW;
      const compBar = new THREE.Mesh(
        compGeo,
        analysis.isDoublyActive ? mats.rebarCompression : mats.rebarLongitudinal,
      );
      compBar.position.set(0, compY, z);
      compBar.castShadow = true;
      compGroup.add(compBar);
    }

    tagInspectable(
      compGroup,
      {
        id: 'beam-comp-rebar',
        name: analysis.isDoublyActive
          ? `${topBarCount}-Ø${params.compBarDiaMm}mm Compression Steel (Asc)`
          : '2-Ø12mm Stirrup Hanger Bars',
        category: analysis.isDoublyActive ? 'Doubly Reinforced Compression Zone' : 'Nominal Hangers',
        materialSpec: analysis.isDoublyActive
          ? `Asc = ${analysis.ascMm2} mm² · fsc = ${analysis.fscMpa} MPa`
          : `Mu,lim = ${analysis.muLimKnm} kN·m (Singly adequate)`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. G-1.2 & Fig. 23' : 'ACI 318 §22.2.2',
        checkSummary: analysis.isDoublyActive
          ? `Mu = ${analysis.mu} > Mu,lim = ${analysis.muLimKnm} kN·m · Cap = ${analysis.phiMn} kN·m`
          : 'Holds stirrup cage alignment and improves long-term creep stiffness.',
        status: analysis.mu > analysis.phiMn ? 'fail' : 'pass',
        role: analysis.isDoublyActive
          ? 'Carries excess compression beyond Mu,lim and increases long-term deflection stiffness (kc).'
          : 'Provides cage rigidity and anchorage for 135° closed stirrup hooks.',
      },
      inspectables,
    );
    root.add(compGroup);
    registerExplode(compGroup, new THREE.Vector3(0, isCantilever ? -0.12 : 0.36, 0.36));

    // 4b. Side-Face Web Reinforcement (IS 456 Cl. 26.5.1.3)
    if (analysis.sideFaceRequired) {
      const sfRow = analysis.bbs.find((r) => r.mark === 'SF1');
      const sfCount = sfRow?.count ?? 4;
      const sfDia = sfRow?.barDiaMm ?? 12;
      const sfBarR = Math.max(0.006, (sfDia / 1000) * 0.55);
      const rowsPerFace = Math.max(2, Math.round(sfCount / 2));

      const sideGroup = new THREE.Group();
      const sfGeo = new THREE.CylinderGeometry(sfBarR, sfBarR, barSpanLen, 8, 16);
      sfGeo.rotateZ(Math.PI / 2);
      disposables.push(sfGeo);
      beamDeformEntries.push(
        createDeformableAxisEntry(sfGeo, 'y', (vx) => {
          const t = Math.max(0, Math.min(1, (vx + span / 2) / span));
          return -sagVisual * sagAtT(t);
        }),
      );
      const zSide = Math.max(0.04, b / 2 - cover - stirrupR * 2 - sfBarR);
      const webZoneH = Math.max(0.12, h - cover * 2 - 0.14);
      for (let r = 0; r < rowsPerFace; r++) {
        const yOff = ((r / (rowsPerFace - 1)) - 0.5) * webZoneH * 0.55;
        for (const zDir of [-1, 1]) {
          const sfBar = new THREE.Mesh(sfGeo, mats.rebarCompression);
          sfBar.position.set(0, beamCenterY + yOff, zDir * zSide);
          sideGroup.add(sfBar);
        }
      }
      tagInspectable(
        sideGroup,
        {
          id: 'beam-sideface',
          name: `${sfCount}-Ø${sfDia}mm Side-Face Web Skin Bars`,
          category: 'Web Crack Control Steel',
          materialSpec: `Asf,req = ${analysis.sideFaceAreaMm2} mm² (0.1% of web area)`,
          clause: params.designCode === 'IS456' ? 'IS 456 Cl. 26.5.1.3' : 'ACI 318 §9.7.2.3',
          checkSummary: `Provided ${sfCount}-Ø${sfDia} (${Math.round(sfCount * Math.PI * (sfDia / 2) ** 2)} mm²) ≥ ${analysis.sideFaceAreaMm2} mm²`,
          status: 'pass',
          role: 'Controls mid-depth flexural/torsional web cracking when beam depth exceeds 750 mm (or 450 mm under torsion).',
        },
        inspectables,
      );
      root.add(sideGroup);
      registerExplode(sideGroup, new THREE.Vector3(0, 0.14, 0.42));
    }

    // 5. Closed Shear Stirrups
    const stirrupInnerW = Math.max(0.08, b - cover * 2);
    const stirrupInnerH = Math.max(0.14, h - cover * 2);
    const stirrupGeo = createClosedStirrupGeometry(stirrupInnerW, stirrupInnerH, stirrupR);
    disposables.push(stirrupGeo);

    const spacingM = params.stirrupSpacingMm / 1000;
    const stirrupSpan = span - 0.24;
    const count = Math.max(6, Math.min(48, Math.floor(stirrupSpan / spacingM) + 1));
    const stirrupInst = new THREE.InstancedMesh(stirrupGeo, mats.rebarStirrup, count);
    stirrupInst.castShadow = true;
    stirrupInst.frustumCulled = false;

    const stirrupMeta: Array<{ x: number; t: number }> = [];
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const x = -stirrupSpan / 2 + t * stirrupSpan;
      const tFull = Math.max(0, Math.min(1, (x + span / 2) / span));
      stirrupMeta.push({ x, t: tFull });
    }

    tagInspectable(
      stirrupInst,
      {
        id: 'beam-stirrups',
        name: `Closed Seismic Stirrups Ø${params.stirrupDiaMm} @ ${params.stirrupSpacingMm}mm`,
        category: 'Transverse Shear Cage',
        materialSpec: `135° Hooked Ties · Vu = ${analysis.vu} / ${analysis.phiVn} kN`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. 40 & Cl. 26.5.1.5' : 'ACI 318 §22.5 & §9.7.6',
        checkSummary: `τv = ${analysis.tauVMpa} MPa · τc = ${analysis.tauCMpa} MPa · τc,max = ${analysis.tauCMaxMpa} MPa`,
        status: analysis.vu > analysis.phiVn || analysis.tauVMpa > analysis.tauCMaxMpa ? 'fail' : 'pass',
        role: 'Confines compression core and resists diagonal shear/torsion tension.',
      },
      inspectables,
    );
    root.add(stirrupInst);
    registerExplode(stirrupInst, new THREE.Vector3(0, 0.22, -0.48));

    // 6. Uniformly Distributed Load Arrows (track deflected beam top)
    let loadGroup: THREE.Group | null = null;
    if (params.appliedLoad > 0) {
      loadGroup = createLoadArrowsGroup(
        span,
        beamBottomY + h,
        analysis.utilization,
        mats,
        disposables,
      );
      tagInspectable(
        loadGroup,
        {
          id: 'beam-udl',
          name: `Factored Uniform Load wu = ${params.appliedLoad} kN/m`,
          category: 'Applied Distributed Load',
          materialSpec: `Total UDL = ${(params.appliedLoad * span).toFixed(1)} kN over ${span.toFixed(1)} m span`,
          clause: params.designCode === 'IS456' ? 'IS 456 Cl. 36.4.1 (γf = 1.5)' : 'ACI 318 §5.3.1',
          checkSummary: `Combined Peak: Mu = ${analysis.mu} kN·m · Vu = ${analysis.vu} kN`,
          status: analysis.utilization > 1.0 ? 'fail' : analysis.utilization > 0.85 ? 'warning' : 'pass',
          role: 'Produces parabolic bending moment and linear shear force variation along the span.',
        },
        inspectables,
      );
      root.add(loadGroup);
    }

    // 7. Dual Movable Concentrated Point Load Arrows & Bearing Shoes
    const ptLoadHolders: Array<{ group: THREE.Group; t: number }> = [];
    const addBeamPointLoad = (loadKn: number, ratio: number, index: 1 | 2) => {
      if (loadKn <= 0) return;
      const clampedR = Math.max(0.1, Math.min(0.9, ratio));
      const ptX = (clampedR - 0.5) * (span - 0.3);
      const ptH = 0.52 + Math.min(0.4, loadKn / 180);
      const ptGroup = new THREE.Group();
      const padGeo2 = new THREE.BoxGeometry(0.18, 0.03, b * 0.72);
      const ptShaftGeo = new THREE.CylinderGeometry(0.026, 0.026, ptH, 14);
      const ptConeGeo = new THREE.ConeGeometry(0.072, 0.16, 16);
      disposables.push(padGeo2, ptShaftGeo, ptConeGeo);

      const loadShoe = new THREE.Mesh(padGeo2, mats.steelPlate);
      loadShoe.position.set(ptX, beamBottomY + h + 0.015, 0);
      const shaft = new THREE.Mesh(ptShaftGeo, mats.pointLoadArrow);
      shaft.position.set(ptX, beamBottomY + h + 0.17 + ptH / 2, 0);
      const cone = new THREE.Mesh(ptConeGeo, mats.pointLoadArrow);
      cone.rotation.x = Math.PI;
      cone.position.set(ptX, beamBottomY + h + 0.11, 0);

      ptGroup.add(loadShoe, shaft, cone);
      tagInspectable(
        ptGroup,
        {
          id: `beam-point-load-${index}`,
          name: `Point Load Pu${index} = ${loadKn} kN`,
          category: 'Applied Concentrated Load',
          materialSpec: `Position a${index}/L = ${clampedR.toFixed(2)} (${(clampedR * span).toFixed(2)} m from left)`,
          clause: 'Superposition Shear & Moment Envelope',
          checkSummary: `Envelope Peak @ ${(analysis.peakMomentPosRatio * 100).toFixed(0)}% L · Mu = ${analysis.mu} kN·m`,
          status: analysis.utilization > 1.0 ? 'fail' : 'pass',
          role: 'Produces a step discontinuity in shear force (SFD) and concentrated peak in bending moment (BMD).',
        },
        inspectables,
      );
      ptLoadHolders.push({ group: ptGroup, t: Math.max(0, Math.min(1, (ptX + span / 2) / span)) });
      root.add(ptGroup);
    };
    addBeamPointLoad(params.pointLoadKn, params.pointLoadPosRatio, 1);
    addBeamPointLoad(params.pointLoad2Kn, params.pointLoad2PosRatio, 2);

    // 7b. Applied Torsion Vector Arc if Tu > 0
    if (params.torsionKnm > 0) {
      const torGroup = new THREE.Group();
      const torRadius = Math.max(b, h) * 0.68;
      const arcGeo = new THREE.TorusGeometry(torRadius, 0.016, 10, 28, Math.PI * 1.45);
      arcGeo.rotateY(Math.PI / 2);
      const tipGeo = new THREE.ConeGeometry(0.048, 0.11, 12);
      disposables.push(arcGeo, tipGeo);
      const arc = new THREE.Mesh(arcGeo, mats.pointLoadArrow);
      arc.position.set(span * 0.22, beamCenterY, 0);
      const tip = new THREE.Mesh(tipGeo, mats.pointLoadArrow);
      tip.position.set(span * 0.22, beamCenterY - torRadius, 0.02);
      tip.rotation.x = Math.PI / 2;
      torGroup.add(arc, tip);
      tagInspectable(
        torGroup,
        {
          id: 'beam-torsion',
          name: `Factored Torsion Tu = ${params.torsionKnm} kN·m`,
          category: 'Torsional Equilibrium',
          materialSpec: `Eq. Me1 = ${analysis.torsionEqMomentKnm} kN·m · Eq. Ve = ${analysis.torsionEqShearKn} kN`,
          clause: params.designCode === 'IS456' ? 'IS 456 Cl. 41.3 & Cl. 41.4' : 'ACI 318 §22.7',
          checkSummary: analysis.sideFaceRequired
            ? `Triggers Cl. 26.5.1.3 side-face skin bars (D > 450 mm)`
            : `Included in equivalent flexural & shear demand`,
          status: analysis.utilization > 1.0 ? 'fail' : 'warning',
          role: 'Increases equivalent bending moment and diagonal shear demand along the web perimeter.',
        },
        inspectables,
      );
      root.add(torGroup);
    }

    // 8. Flexural Tension Cracks aligned to Peak Moment Zone
    if (analysis.mu > analysis.mcr) {
      const crackPts: THREE.Vector3[] = [];
      const crackCount = Math.min(11, 3 + Math.floor((analysis.mu / Math.max(1, analysis.mcr)) * 3));
      const peakCenter = (analysis.peakMomentPosRatio - 0.5) * span;
      const spread = span * 0.42;
      for (let c = 0; c < crackCount; c++) {
        const rawX = peakCenter + ((c / (crackCount - 1)) - 0.5) * spread;
        const cx = Math.max(-span * 0.45, Math.min(span * 0.45, rawX));
        const crackH = Math.min(h * 0.55, 0.08 + analysis.utilization * 0.18);
        if (isCantilever) {
          const yStart = h / 2 - 0.004;
          crackPts.push(
            new THREE.Vector3(cx, yStart, b / 2 + 0.003),
            new THREE.Vector3(cx + 0.02, yStart - crackH * 0.55, b / 2 + 0.003),
            new THREE.Vector3(cx + 0.02, yStart - crackH * 0.55, b / 2 + 0.003),
            new THREE.Vector3(cx - 0.01, yStart - crackH, b / 2 + 0.003),
          );
        } else {
          const yStart = -h / 2 + 0.004;
          crackPts.push(
            new THREE.Vector3(cx, yStart, b / 2 + 0.003),
            new THREE.Vector3(cx + 0.02, yStart + crackH * 0.55, b / 2 + 0.003),
            new THREE.Vector3(cx + 0.02, yStart + crackH * 0.55, b / 2 + 0.003),
            new THREE.Vector3(cx - 0.01, yStart + crackH, b / 2 + 0.003),
          );
        }
      }
      const crackGeo = new THREE.BufferGeometry().setFromPoints(crackPts);
      disposables.push(crackGeo);
      beamDeformEntries.push(
        createDeformableAxisEntry(crackGeo, 'y', (vx) => {
          const t = Math.max(0, Math.min(1, (vx + span / 2) / span));
          return -sagVisual * sagAtT(t);
        }),
      );
      const cracks = new THREE.LineSegments(crackGeo, mats.crackLine);
      beamMesh.add(cracks);
    }

    // 9. 3D SFD & BMD Ribbons Near Beam Bottom / Top as Relevant
    if (analysis.diagramPoints.length > 1) {
      const beamTopY = beamBottomY + h;
      const frontZ = b / 2 + 0.24;
      const backZ = -b / 2 - 0.22;

      const maxAbsM = Math.max(10, ...analysis.diagramPoints.map((p) => Math.abs(p.mKnm)));
      const maxAbsV = Math.max(10, ...analysis.diagramPoints.map((p) => Math.abs(p.vKn)));

      // BMD: Tension-side convention -> bottom for simply supported, top for cantilever, top+bottom for continuous
      const bmdSamples = analysis.diagramPoints.map((p) => {
        const x = (p.xM / span - 0.5) * span;
        // Positive sagging moment drops downward (-Y), negative hogging rises upward (+Y)
        const val = -p.mKnm;
        return { x, val };
      });
      const bmdDatumY = isCantilever
        ? beamTopY + 0.14
        : isContinuous
          ? beamCenterY
          : beamBottomY - 0.08;
      const bmdAmp = isCantilever
        ? 0.36
        : isContinuous
          ? Math.min(0.48, h * 0.65 + 0.18)
          : Math.min(0.32, beamBottomY - 0.16);
      const bmdGroup = buildRibbonDiagramGroup(
        bmdSamples,
        bmdDatumY,
        frontZ,
        bmdAmp / maxAbsM,
        0xd93829,
        disposables,
        localMaterials,
      );
      const peakXScene = (analysis.peakMomentPosRatio - 0.5) * span;
      const bmdPeakPt = analysis.diagramPoints.reduce(
        (best, cur) => (Math.abs(cur.mKnm) > Math.abs(best.mKnm) ? cur : best),
        analysis.diagramPoints[0],
      );
      const bmdPeakY = bmdDatumY + (-bmdPeakPt.mKnm / maxAbsM) * bmdAmp;
      const bmdSprite = createDiagramLabelSprite(
        isCantilever ? 'BMD (Top Hogging)' : isContinuous ? 'BMD (+Sag Bot / −Hog Top)' : 'BMD (Bottom Sagging)',
        `Max |M| = ${analysis.mu} kN·m`,
        '#d93829',
        1.05,
        localMaterials,
        localTextures,
      );
      bmdSprite.position.set(
        Math.max(-span * 0.36, Math.min(span * 0.36, peakXScene)),
        isCantilever ? bmdPeakY + 0.17 : Math.max(0.18, bmdPeakY - 0.15),
        frontZ + 0.04,
      );
      bmdGroup.add(bmdSprite);

      tagInspectable(
        bmdGroup,
        {
          id: 'diagram-bmd',
          name: isCantilever
            ? '3D Bending Moment Diagram (Top Tension)'
            : isContinuous
              ? '3D Bending Moment Diagram (Hogging Top / Sagging Bottom)'
              : '3D Bending Moment Diagram (Bottom Tension)',
          category: '3D Moment Envelope (BMD)',
          materialSpec: `Max |Mu| = ${analysis.mu} kN·m · Capacity = ${analysis.phiMn} kN·m`,
          clause: params.designCode === 'IS456' ? 'IS 456 Cl. 22.1 & Cl. 38.1' : 'ACI 318 §22.2',
          checkSummary: `Peak @ ${(analysis.peakMomentPosRatio * 100).toFixed(0)}% L · Mcr = ${analysis.mcr} kN·m`,
          status: analysis.mu > analysis.phiMn ? 'fail' : 'pass',
          role: isCantilever
            ? 'Plotted above the beam top face where cantilever hogging induces tension.'
            : isContinuous
              ? 'Plotted above fixed end (hogging) and below midspan (sagging) on the tension face.'
              : 'Plotted below the beam soffit on the sagging tension face.',
        },
        inspectables,
      );
      bmdOverlayGroup = bmdGroup;
      root.add(bmdOverlayGroup);

      // SFD: Placed near beam bottom for cantilever (open soffit) or near beam top behind UDL for others
      const sfdSamples = analysis.diagramPoints.map((p) => ({
        x: (p.xM / span - 0.5) * span,
        val: p.vKn,
      }));
      const sfdDatumY = isCantilever ? beamBottomY - 0.22 : beamTopY + 0.36;
      const sfdZ = isCantilever ? frontZ : backZ;
      const sfdAmp = isCantilever ? 0.16 : 0.24;
      const sfdGroup = buildRibbonDiagramGroup(
        sfdSamples,
        sfdDatumY,
        sfdZ,
        sfdAmp / maxAbsV,
        0x2e8555,
        disposables,
        localMaterials,
      );
      const sfdSprite = createDiagramLabelSprite(
        isCantilever ? 'SFD (Near Bottom)' : 'SFD (Near Top)',
        `Max |V| = ${analysis.vu} kN`,
        '#2e8555',
        0.96,
        localMaterials,
        localTextures,
      );
      sfdSprite.position.set(-span * 0.28, sfdDatumY + sfdAmp + 0.14, sfdZ + 0.04);
      sfdGroup.add(sfdSprite);

      tagInspectable(
        sfdGroup,
        {
          id: 'diagram-sfd',
          name: isCantilever
            ? '3D Shear Force Diagram (Below Soffit)'
            : '3D Shear Force Diagram (Above Top Face)',
          category: '3D Shear Envelope (SFD)',
          materialSpec: `Max |Vu| = ${analysis.vu} kN · Cap Vu,cap = ${analysis.phiVn} kN`,
          clause: params.designCode === 'IS456' ? 'IS 456 Cl. 40.1–40.4' : 'ACI 318 §22.5',
          checkSummary: `τv = ${analysis.tauVMpa} MPa · τc = ${analysis.tauCMpa} MPa · Stirrups Ø${params.stirrupDiaMm} @ ${params.stirrupSpacingMm}mm`,
          status: analysis.vu > analysis.phiVn ? 'fail' : 'pass',
          role: 'Shows shear force variation and step jumps at concentrated point loads along the span.',
        },
        inspectables,
      );
      sfdOverlayGroup = sfdGroup;
      root.add(sfdOverlayGroup);

      // 10. 3D Cross-Section Flexural Stress Block Diagram beside Peak Moment Section
      stressOverlayGroup = new THREE.Group();
      const peakMomentSigned = bmdPeakPt.mKnm;
      const peakSagging = peakMomentSigned >= 0 && !isCantilever;
      const stressX = Math.max(-span * 0.42, Math.min(span * 0.34, peakXScene));
      const stressZ = b / 2 + 0.46;
      const blockMaxW = 0.34;
      const xuFrac = Math.max(0.14, Math.min(0.72, analysis.neutralAxisMm / Math.max(100, params.depthMm)));
      const xuLen = xuFrac * h;

      // Vertical section reference line
      const secRefGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(stressX, beamBottomY, stressZ),
        new THREE.Vector3(stressX, beamTopY, stressZ),
      ]);
      disposables.push(secRefGeo);
      const secRefMat = new THREE.LineBasicMaterial({ color: 0x334155 });
      localMaterials.push(secRefMat);
      stressOverlayGroup.add(new THREE.Line(secRefGeo, secRefMat));

      // Parabolic-Rectangular (IS 456) or Rectangular (ACI) Compression Block
      const yCompEdge = peakSagging ? beamTopY : beamBottomY;
      const yNa = peakSagging ? beamTopY - xuLen : beamBottomY + xuLen;
      const blockShape = new THREE.Shape();
      blockShape.moveTo(0, yNa);
      const stepsSB = 14;
      for (let i = 0; i <= stepsSB; i++) {
        const f = i / stepsSB; // 0 at NA, 1 at compression face
        const y = yNa + (yCompEdge - yNa) * f;
        let wFrac = 1.0;
        if (params.designCode === 'IS456') {
          const eps = f * 0.0035;
          wFrac = eps >= 0.002 ? 1.0 : 2 * (eps / 0.002) - (eps / 0.002) ** 2;
        }
        blockShape.lineTo(blockMaxW * wFrac, y);
      }
      blockShape.lineTo(0, yCompEdge);
      blockShape.closePath();

      const blockGeo = new THREE.ExtrudeGeometry(blockShape, {
        depth: 0.026,
        bevelEnabled: false,
      });
      blockGeo.translate(stressX, 0, stressZ - 0.013);
      disposables.push(blockGeo);
      const blockMat = new THREE.MeshStandardMaterial({
        color: 0x246bb8,
        transparent: true,
        opacity: 0.78,
        roughness: 0.35,
      });
      localMaterials.push(blockMat);
      stressOverlayGroup.add(new THREE.Mesh(blockGeo, blockMat));

      // Neutral axis horizontal line
      const naGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(stressX - 0.06, yNa, stressZ + 0.015),
        new THREE.Vector3(stressX + blockMaxW + 0.08, yNa, stressZ + 0.015),
      ]);
      disposables.push(naGeo);
      const naMat = new THREE.LineBasicMaterial({ color: 0x0f172a });
      localMaterials.push(naMat);
      stressOverlayGroup.add(new THREE.Line(naGeo, naMat));

      // Compression Resultant Arrow Cu (pointing left into section) & Tension Arrow Tu (pointing right)
      const cuY = peakSagging ? beamTopY - 0.416 * xuLen : beamBottomY + 0.416 * xuLen;
      const tuY = peakSagging
        ? beamBottomY + cover + stirrupR * 2 + barR
        : beamTopY - cover - stirrupR * 2 - barR;

      const cuShaftGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.24, 10);
      cuShaftGeo.rotateZ(Math.PI / 2);
      const cuConeGeo = new THREE.ConeGeometry(0.036, 0.085, 12);
      cuConeGeo.rotateZ(Math.PI / 2);
      const tuConeGeo = new THREE.ConeGeometry(0.036, 0.085, 12);
      tuConeGeo.rotateZ(-Math.PI / 2);
      disposables.push(cuShaftGeo, cuConeGeo, tuConeGeo);

      const compArrowMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.3 });
      const tensArrowMat = new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.3 });
      localMaterials.push(compArrowMat, tensArrowMat);

      const cuShaft = new THREE.Mesh(cuShaftGeo, compArrowMat);
      cuShaft.position.set(stressX + blockMaxW + 0.17, cuY, stressZ);
      const cuCone = new THREE.Mesh(cuConeGeo, compArrowMat);
      cuCone.position.set(stressX + blockMaxW + 0.04, cuY, stressZ);

      const tuShaft = new THREE.Mesh(cuShaftGeo, tensArrowMat);
      tuShaft.position.set(stressX + 0.14, tuY, stressZ);
      const tuCone = new THREE.Mesh(tuConeGeo, tensArrowMat);
      tuCone.position.set(stressX + 0.29, tuY, stressZ);

      stressOverlayGroup.add(cuShaft, cuCone, tuShaft, tuCone);

      const stressLabel = createDiagramLabelSprite(
        `Stress Block · xu = ${analysis.neutralAxisMm} mm`,
        `${params.designCode === 'IS456' ? `0.447fck=${(0.447 * params.fc).toFixed(1)}` : `0.85f'c=${(0.85 * params.fc).toFixed(1)}`} MPa`,
        '#246bb8',
        1.1,
        localMaterials,
        localTextures,
      );
      stressLabel.position.set(stressX + blockMaxW + 0.38, yNa, stressZ + 0.05);
      stressOverlayGroup.add(stressLabel);

      tagInspectable(
        stressOverlayGroup,
        {
          id: 'diagram-stress-block',
          name: '3D Flexural Stress Block & Force Couple',
          category: 'Cross-Section Stress Distribution',
          materialSpec: `xu = ${analysis.neutralAxisMm} mm · z = ${(analysis.dMm - 0.416 * analysis.neutralAxisMm).toFixed(0)} mm · ${analysis.ductilityStatus}`,
          clause: params.designCode === 'IS456' ? 'IS 456 Cl. 38.1 (Fig. 21)' : 'ACI 318 §22.2.2',
          checkSummary: `Cu = Tu · Mu = ${analysis.mu} / ${analysis.phiMn} kN·m${analysis.isDoublyActive ? ` · Asc = ${analysis.ascMm2} mm²` : ''}`,
          status: analysis.mu > analysis.phiMn ? 'fail' : 'pass',
          role: 'Visualizes concrete compressive stress block above/below neutral axis xu and steel tension couple Tu.',
        },
        inspectables,
      );
      root.add(stressOverlayGroup);
    }

    // Continuous 3D Deflection Updater (zero allocations per frame)
    updateDeflection = (phaseScale: number) => {
      for (const entry of beamDeformEntries) {
        applyDeformableAxis(entry, phaseScale);
      }
      for (const coupler of couplers) {
        coupler.position.y = couplerBaseY - sagVisual * phaseScale * sagAtT(couplerT);
      }
      for (let i = 0; i < stirrupMeta.length; i++) {
        const sm = stirrupMeta[i];
        _animDummy.position.set(sm.x, beamCenterY - sagVisual * phaseScale * sagAtT(sm.t), 0);
        _animDummy.rotation.set(0, Math.PI / 2, 0);
        _animDummy.updateMatrix();
        stirrupInst.setMatrixAt(i, _animDummy.matrix);
      }
      stirrupInst.instanceMatrix.needsUpdate = true;

      if (loadGroup) {
        loadGroup.position.y = -sagVisual * phaseScale * 0.68;
      }
      for (const holder of ptLoadHolders) {
        holder.group.position.y = -sagVisual * phaseScale * sagAtT(holder.t);
      }
    };
    updateDeflection(1.0);

    return {
      root,
      explodeTargets,
      inspectables,
      concreteMeshes,
      sfdOverlayGroup,
      bmdOverlayGroup,
      stressOverlayGroup,
      disposables,
      localMaterials,
      localTextures,
      updateDeflection,
      recommendedRadius: Math.max(3.6, span * 0.72),
    };
  }

  if (params.structureType === 'column') {
    const b = params.widthMm / 1000;
    const h = params.depthMm / 1000;
    const colH = Math.max(2.6, Math.min(6.0, params.spanM));
    const cover = params.coverMm / 1000;
    const barR = Math.max(0.01, (params.barDiaMm / 1000) * 0.55);
    const tieR = Math.max(0.006, (params.stirrupDiaMm / 1000) * 0.55);

    const blindingH = 0.07;
    const footingH = 0.38;
    const footingW = Math.max(1.5, b * 3.1);
    const colBaseY = blindingH + footingH;

    const footingGroup = new THREE.Group();
    const blindGeo = createExtrudedChamferBox(footingW + 0.16, blindingH, footingW + 0.16, 0.02, 0.006);
    const footGeo = createExtrudedChamferBox(footingW, footingH, footingW, 0.04, 0.014);
    disposables.push(blindGeo, footGeo);

    const blindMesh = new THREE.Mesh(blindGeo, mats.concreteBlinding);
    blindMesh.position.set(0, blindingH / 2, 0);
    blindMesh.receiveShadow = true;

    const footMesh = new THREE.Mesh(footGeo, mats.concretePedestal);
    footMesh.position.set(0, blindingH + footingH / 2, 0);
    footMesh.castShadow = true;
    footMesh.receiveShadow = true;

    const matBarGeo = new THREE.CylinderGeometry(0.008, 0.008, footingW - 0.14, 8);
    disposables.push(matBarGeo);
    const matCount = 7;
    for (let i = 0; i < matCount; i++) {
      const off = ((i / (matCount - 1)) - 0.5) * (footingW - 0.22);
      const bx = new THREE.Mesh(matBarGeo, mats.rebarLongitudinal);
      bx.rotation.z = Math.PI / 2;
      bx.position.set(0, blindingH + 0.08, off);
      const bz = new THREE.Mesh(matBarGeo, mats.rebarLongitudinal);
      bz.rotation.x = Math.PI / 2;
      bz.position.set(off, blindingH + 0.1, 0);
      footingGroup.add(bx, bz);
    }

    footingGroup.add(blindMesh, footMesh);
    tagInspectable(
      footingGroup,
      {
        id: 'col-footing',
        name: 'Isolated Pad Footing & Lean Blinding',
        category: 'Substructure Foundation',
        materialSpec: `${footingW.toFixed(2)}m × ${footingW.toFixed(2)}m Pad · SBC ${params.soilSbcKpa} kPa`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. 34' : 'ACI 318 §13.3',
        checkSummary: `Bearing q = ${analysis.bearingMinKpa}..${analysis.bearingMaxKpa} kPa (${analysis.bearingOk ? 'Within SBC' : 'Exceeds SBC / Uplift'})`,
        status: analysis.bearingOk ? 'pass' : 'fail',
        role: `Distributes column axial load Pu = ${params.appliedLoad} kN within soil bearing limits.`,
      },
      inspectables,
    );
    root.add(footingGroup);
    registerExplode(footingGroup, new THREE.Vector3(0, -0.45, 0));

    const colDeformEntries: DeformableAxisEntry[] = [];
    const sway = Math.max(0.024, Math.min(0.075, (analysis.deflectionMm / 1000) * 3.2));
    const colGeo = new THREE.BoxGeometry(b, colH, h, 2, 16, 2);
    disposables.push(colGeo);
    colDeformEntries.push(
      createDeformableAxisEntry(
        colGeo,
        'x',
        (_vx, vy) => {
          const t = Math.max(0, Math.min(1, (vy + colH / 2) / colH));
          return sway * t * t;
        },
        true,
      ),
    );

    const colMesh = new THREE.Mesh(colGeo, mats.concreteMain);
    colMesh.position.set(0, colBaseY + colH / 2, 0);
    colMesh.castShadow = true;
    colMesh.receiveShadow = true;
    concreteMeshes.push(colMesh);
    tagInspectable(
      colMesh,
      {
        id: 'col-shaft',
        name: `Reinforced Column Shaft (${params.widthMm}×${params.depthMm}mm)`,
        category: 'Axial Compression Member',
        materialSpec: `${params.designCode === 'IS456' ? `M${params.fc}` : `f'c ${params.fc} MPa`} · Pu = ${params.appliedLoad} / ${analysis.secondaryCapacity} kN`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. 39.3 & Cl. 25.1.2' : 'ACI 318 §22.4 & §6.2.5',
        checkSummary: `Slenderness ${analysis.slendernessRatio} (${analysis.isSlenderColumn ? 'Slender' : 'Short'}) · Mu = ${analysis.mu} / ${analysis.phiMn} kN·m`,
        status:
          params.appliedLoad > analysis.secondaryCapacity || analysis.mu > analysis.phiMn
            ? 'fail'
            : analysis.isSlenderColumn
              ? 'warning'
              : 'pass',
        role: 'Resists combined axial compression Pu, minimum eccentricity, and lateral sway moments.',
      },
      inspectables,
    );
    root.add(colMesh);
    registerExplode(colMesh, new THREE.Vector3(0.75, 0.15, 0));

    const rebarGroup = new THREE.Group();
    const coreW = b - cover * 2 - tieR * 2 - barR * 2;
    const coreH = h - cover * 2 - tieR * 2 - barR * 2;
    const nBars = Math.max(4, params.barCount);

    const barPositions: Array<[number, number]> = [
      [-coreW / 2, -coreH / 2],
      [coreW / 2, -coreH / 2],
      [coreW / 2, coreH / 2],
      [-coreW / 2, coreH / 2],
    ];
    const remaining = nBars - 4;
    for (let i = 0; i < remaining; i++) {
      const side = i % 4;
      const tier = Math.floor(i / 4) + 1;
      const perSide = Math.ceil(remaining / 4);
      const frac = tier / (perSide + 1);
      if (side === 0) barPositions.push([-coreW / 2 + coreW * frac, -coreH / 2]);
      else if (side === 1) barPositions.push([coreW / 2, -coreH / 2 + coreH * frac]);
      else if (side === 2) barPositions.push([coreW / 2 - coreW * frac, coreH / 2]);
      else barPositions.push([-coreW / 2, coreH / 2 - coreH * frac]);
    }

    const barCurvePts = (bx: number, bz: number) => [
      new THREE.Vector3(bx + (bx >= 0 ? 0.16 : -0.16), blindingH + 0.11, bz),
      new THREE.Vector3(bx, blindingH + 0.11, bz),
      new THREE.Vector3(bx, colBaseY + colH * 0.45, bz),
      new THREE.Vector3(bx, colBaseY + colH + 0.08, bz),
    ];

    for (const [bx, bz] of barPositions) {
      const curve = new THREE.CatmullRomCurve3(barCurvePts(bx, bz), false, 'catmullrom', 0.12);
      const g = new THREE.TubeGeometry(curve, 36, barR, 8, false);
      disposables.push(g);
      colDeformEntries.push(
        createDeformableAxisEntry(g, 'x', (_vx, vy) => {
          const t = Math.max(0, Math.min(1, (vy - colBaseY) / colH));
          return sway * t * t;
        }),
      );
      const m = new THREE.Mesh(g, mats.rebarLongitudinal);
      m.castShadow = true;
      rebarGroup.add(m);
    }

    tagInspectable(
      rebarGroup,
      {
        id: 'col-rebar',
        name: `${nBars}-Ø${params.barDiaMm}mm Longitudinal Bars & J-Dowels`,
        category: 'Longitudinal Reinforcement',
        materialSpec: `Asc = ${analysis.asMm2} mm² (pt = ${analysis.rhoPercent}%) · fy = ${params.fy} MPa`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. 26.5.3.1' : 'ACI 318 §10.6.1',
        checkSummary: `Ratio ${analysis.rhoPercent}% (min ${analysis.rhoMinPercent}%) · Clear gap ${analysis.barClearSpacingMm} mm`,
        status:
          analysis.rhoPercent < analysis.rhoMinPercent
            ? 'fail'
            : !analysis.barSpacingOk
              ? 'warning'
              : 'pass',
        role: 'Shares axial compressive load, resists bending tension, and transfers load to footing via dowels.',
      },
      inspectables,
    );
    root.add(rebarGroup);
    registerExplode(rebarGroup, new THREE.Vector3(-0.6, 0.1, 0));

    const tieGroup = new THREE.Group();
    let tieInst: THREE.InstancedMesh | null = null;
    const tieMeta: Array<{ u: number; y: number }> = [];
    if (params.columnTieType === 'spiral') {
      const pitch = Math.max(0.06, params.stirrupSpacingMm / 1000);
      const turns = Math.max(8, Math.floor((colH - 0.12) / pitch));
      const radius = Math.min(b, h) / 2 - cover;
      const pts: THREE.Vector3[] = [];
      const totalPts = turns * 18;
      for (let i = 0; i <= totalPts; i++) {
        const u = i / totalPts;
        const angle = u * turns * Math.PI * 2;
        const y = colBaseY + 0.06 + u * (colH - 0.12);
        pts.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
      }
      const helixCurve = new THREE.CatmullRomCurve3(pts);
      const helixGeo = new THREE.TubeGeometry(helixCurve, totalPts, tieR, 8, false);
      disposables.push(helixGeo);
      colDeformEntries.push(
        createDeformableAxisEntry(helixGeo, 'x', (_vx, vy) => {
          const t = Math.max(0, Math.min(1, (vy - colBaseY) / colH));
          return sway * t * t;
        }),
      );
      const helixMesh = new THREE.Mesh(helixGeo, mats.rebarStirrup);
      helixMesh.castShadow = true;
      tieGroup.add(helixMesh);
    } else {
      const tieW = b - cover * 2;
      const tieH = h - cover * 2;
      const tieGeo = createClosedStirrupGeometry(tieW, tieH, tieR);
      tieGeo.rotateX(Math.PI / 2);
      disposables.push(tieGeo);

      const spacingM = params.stirrupSpacingMm / 1000;
      const count = Math.max(6, Math.min(42, Math.floor((colH - 0.14) / spacingM) + 1));
      tieInst = new THREE.InstancedMesh(tieGeo, mats.rebarStirrup, count);
      tieInst.castShadow = true;
      tieInst.frustumCulled = false;
      for (let i = 0; i < count; i++) {
        const u = count === 1 ? 0.5 : i / (count - 1);
        const y = colBaseY + 0.08 + u * (colH - 0.16);
        tieMeta.push({ u, y });
      }
      tieGroup.add(tieInst);
    }

    tagInspectable(
      tieGroup,
      {
        id: 'col-ties',
        name:
          params.columnTieType === 'spiral'
            ? `Continuous Helical Spiral Ø${params.stirrupDiaMm} @ ${params.stirrupSpacingMm}mm`
            : `Closed Lateral Ties Ø${params.stirrupDiaMm} @ ${params.stirrupSpacingMm}mm`,
        category: 'Core Confinement Cage',
        materialSpec: `Vu = ${analysis.vu} / ${analysis.phiVn} kN · Pitch = ${params.stirrupSpacingMm} mm`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. 26.5.3.2' : 'ACI 318 §25.7.2',
        checkSummary:
          params.columnTieType === 'spiral'
            ? 'Spiral confinement boosts axial capacity by 5%.'
            : `Max tie spacing ≤ min(B, 16·Ø, 300 mm)`,
        status: analysis.vu > analysis.phiVn ? 'fail' : 'pass',
        role: 'Provides triaxial concrete core confinement and braces vertical bars against buckling.',
      },
      inspectables,
    );
    root.add(tieGroup);
    registerExplode(tieGroup, new THREE.Vector3(0, 0.25, 0.65));

    const capGroup = new THREE.Group();
    const capGeo = new THREE.BoxGeometry(b + 0.1, 0.045, h + 0.1);
    const arrowShaft = new THREE.CylinderGeometry(0.025, 0.025, 0.45, 14);
    const arrowCone = new THREE.ConeGeometry(0.075, 0.16, 16);
    disposables.push(capGeo, arrowShaft, arrowCone);

    const capPlate = new THREE.Mesh(capGeo, mats.steelPlate);
    capPlate.position.set(0, colBaseY + colH + 0.022, 0);
    capPlate.castShadow = true;

    const shaft = new THREE.Mesh(arrowShaft, mats.loadArrow);
    shaft.position.set(0, colBaseY + colH + 0.44, 0);
    const cone = new THREE.Mesh(arrowCone, mats.loadArrow);
    cone.rotation.x = Math.PI;
    cone.position.set(0, colBaseY + colH + 0.16, 0);
    capGroup.add(capPlate, shaft, cone);
    tagInspectable(
      capGroup,
      {
        id: 'col-axial-load',
        name: `Factored Axial Load Pu = ${params.appliedLoad} kN`,
        category: 'Applied Compression & Cap Plate',
        materialSpec: `Capacity = ${analysis.secondaryCapacity} kN · Mu = ${analysis.mu} kN·m`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. 39.3 & Cl. 25.4' : 'ACI 318 §22.4',
        checkSummary: `Axial Utilization ${((params.appliedLoad / Math.max(1, analysis.secondaryCapacity)) * 100).toFixed(0)}% · Moment Cap @ Pu = ${analysis.phiMn} kN·m`,
        status: params.appliedLoad > analysis.secondaryCapacity ? 'fail' : 'pass',
        role: 'Transfers factored column axial load and eccentricity moment down the shaft.',
      },
      inspectables,
    );
    root.add(capGroup);
    registerExplode(capGroup, new THREE.Vector3(0, 0.55, 0));

    // Optional Lateral Point Load Vector on Column
    let latGroup: THREE.Group | null = null;
    const latT = Math.max(0.1, Math.min(0.95, params.pointLoadPosRatio));
    if (params.pointLoadKn > 0) {
      const latY = colBaseY + params.pointLoadPosRatio * colH;
      latGroup = new THREE.Group();
      const latShaftGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.5, 12);
      latShaftGeo.rotateZ(Math.PI / 2);
      const latConeGeo = new THREE.ConeGeometry(0.06, 0.14, 14);
      latConeGeo.rotateZ(-Math.PI / 2);
      disposables.push(latShaftGeo, latConeGeo);

      const latShaft = new THREE.Mesh(latShaftGeo, mats.pointLoadArrow);
      latShaft.position.set(-b / 2 - 0.42, latY, 0);
      const latCone = new THREE.Mesh(latConeGeo, mats.pointLoadArrow);
      latCone.position.set(-b / 2 - 0.1, latY, 0);
      latGroup.add(latShaft, latCone);
      tagInspectable(
        latGroup,
        {
          id: 'col-lat-load',
          name: `Lateral Point Load = ${params.pointLoadKn} kN`,
          category: 'Applied Lateral Load',
          materialSpec: `Height ratio = ${(params.pointLoadPosRatio * 100).toFixed(0)}% H · Sway Δ = ${analysis.deflectionMm} mm`,
          clause: 'Combined Axial + Lateral Moment',
          checkSummary: `Resulting Mu = ${analysis.mu} / ${analysis.phiMn} kN·m · Vu = ${analysis.vu} kN`,
          status: analysis.mu > analysis.phiMn ? 'fail' : 'pass',
          role: 'Induces lateral bending moment and horizontal shear across the column shaft.',
        },
        inspectables,
      );
      root.add(latGroup);
    }

    // 3D Column Combined Axial + Bending Stress Diagram beside Shaft
    stressOverlayGroup = new THREE.Group();
    const sY = colBaseY + colH * 0.52;
    const sZ = h / 2 + 0.28;
    const colStressShape = new THREE.Shape();
    const colStressH = 0.28;
    const colCompScale = Math.min(1.0, analysis.utilization);
    const leftH = 0.16 + 0.18 * colCompScale;
    const rightH = Math.max(0.04, 0.16 - 0.12 * colCompScale);
    colStressShape.moveTo(-b / 2, sY);
    colStressShape.lineTo(b / 2, sY);
    colStressShape.lineTo(b / 2, sY + rightH);
    colStressShape.lineTo(-b / 2, sY + leftH);
    colStressShape.closePath();

    const colStressGeo = new THREE.ExtrudeGeometry(colStressShape, {
      depth: 0.02,
      bevelEnabled: false,
    });
    colStressGeo.translate(0, 0, sZ - 0.01);
    disposables.push(colStressGeo);
    const colStressMat = new THREE.MeshStandardMaterial({
      color: 0x246bb8,
      transparent: true,
      opacity: 0.72,
      roughness: 0.35,
    });
    localMaterials.push(colStressMat);
    stressOverlayGroup.add(new THREE.Mesh(colStressGeo, colStressMat));

    const colStressSprite = createDiagramLabelSprite(
      `Axial + Bending Stress`,
      `Pu=${params.appliedLoad}kN · Mu=${analysis.mu}kN·m`,
      '#246bb8',
      1.08,
      localMaterials,
      localTextures,
    );
    colStressSprite.position.set(b / 2 + 0.56, sY + colStressH * 0.65, sZ + 0.04);
    stressOverlayGroup.add(colStressSprite);
    tagInspectable(
      stressOverlayGroup,
      {
        id: 'diagram-col-stress',
        name: '3D Column Combined Stress Distribution',
        category: 'Axial-Flexural Stress Block',
        materialSpec: `Pu = ${params.appliedLoad} / ${analysis.secondaryCapacity} kN · Mu = ${analysis.mu} / ${analysis.phiMn} kN·m`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. 39.5' : 'ACI 318 §22.4',
        checkSummary: `Slenderness lex/D = ${analysis.slendernessRatio} · Sway Δ = ${analysis.deflectionMm} mm`,
        status: params.appliedLoad > analysis.secondaryCapacity || analysis.mu > analysis.phiMn ? 'fail' : 'pass',
        role: 'Displays combined axial compression and lateral moment stress gradient across the column depth.',
      },
      inspectables,
    );
    root.add(stressOverlayGroup);

    updateDeflection = (phaseScale: number) => {
      for (const entry of colDeformEntries) {
        applyDeformableAxis(entry, phaseScale);
      }
      if (tieInst) {
        for (let i = 0; i < tieMeta.length; i++) {
          const tm = tieMeta[i];
          _animDummy.position.set(sway * phaseScale * tm.u * tm.u, tm.y, 0);
          _animDummy.rotation.set(0, 0, 0);
          _animDummy.updateMatrix();
          tieInst.setMatrixAt(i, _animDummy.matrix);
        }
        tieInst.instanceMatrix.needsUpdate = true;
      }
      capGroup.position.x = sway * phaseScale;
      if (latGroup) {
        latGroup.position.x = sway * phaseScale * latT * latT;
      }
    };
    updateDeflection(1.0);

    return {
      root,
      explodeTargets,
      inspectables,
      concreteMeshes,
      sfdOverlayGroup,
      bmdOverlayGroup,
      stressOverlayGroup,
      disposables,
      localMaterials,
      localTextures,
      updateDeflection,
      recommendedRadius: Math.max(3.6, colH * 0.95),
    };
  }

  if (params.structureType === 'slab') {
    const slabSpan = Math.max(3.2, Math.min(6.4, params.spanM));
    const colSize = Math.max(0.32, params.widthMm / 1000);
    const slabThick = Math.max(0.16, params.depthMm / 1000);
    const dropThick = slabThick * 0.55;
    const dropWidth = Math.min(slabSpan * 0.42, colSize * 2.5);
    const colStubH = 1.35;
    const cover = params.coverMm / 1000;
    const barR = Math.max(0.008, (params.barDiaMm / 1000) * 0.52);

    const colGroup = new THREE.Group();
    const basePlateGeo = createExtrudedChamferBox(colSize + 0.28, 0.06, colSize + 0.28, 0.02, 0.008);
    const stubGeo = createExtrudedChamferBox(colSize, colStubH, colSize, 0.025, 0.01);
    const dropGeo = createExtrudedChamferBox(dropWidth, dropThick, dropWidth, 0.03, 0.012);
    disposables.push(basePlateGeo, stubGeo, dropGeo);

    const basePlate = new THREE.Mesh(basePlateGeo, mats.steelPlate);
    basePlate.position.set(0, 0.03, 0);
    basePlate.receiveShadow = true;

    const stub = new THREE.Mesh(stubGeo, mats.concretePedestal);
    stub.position.set(0, 0.06 + colStubH / 2, 0);
    stub.castShadow = true;
    stub.receiveShadow = true;

    const dropPanel = new THREE.Mesh(dropGeo, mats.concretePedestal);
    dropPanel.position.set(0, 0.06 + colStubH + dropThick / 2, 0);
    dropPanel.castShadow = true;
    dropPanel.receiveShadow = true;

    colGroup.add(basePlate, stub, dropPanel);
    tagInspectable(
      colGroup,
      {
        id: 'slab-drop',
        name: 'Supporting Column & Flared Drop Panel',
        category: 'Punching Shear Zone',
        materialSpec: `${params.widthMm}mm Column · ${Math.round(dropThick * 1000)}mm Drop Panel`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. 31.6.1' : 'ACI 318 §22.6.4',
        checkSummary: `Punching Vu = ${analysis.vu} / ${analysis.phiVn} kN (Vc = ${analysis.secondaryCapacity} kN)`,
        status: analysis.vu > analysis.phiVn ? 'fail' : 'pass',
        role: `Increases critical perimeter b0 to resist punching shear Vc = ${analysis.secondaryCapacity} kN.`,
      },
      inspectables,
    );
    root.add(colGroup);
    registerExplode(colGroup, new THREE.Vector3(0, -0.45, 0));

    const slabBottomY = 0.06 + colStubH + dropThick;
    const dishSag = Math.max(0.018, Math.min(0.075, (analysis.deflectionMm / 1000) * 3.5));
    const slabDishWeight = (vx: number, vz: number) => {
      const r = Math.hypot(vx, vz);
      const rEdge = Math.max(0.4, slabSpan * 0.5 - dropWidth * 0.45);
      const norm = Math.max(0, Math.min(1, (r - dropWidth * 0.45) / rEdge));
      return -dishSag * norm * norm;
    };

    const slabGeo = new THREE.BoxGeometry(slabSpan, slabThick, slabSpan, 18, 2, 18);
    disposables.push(slabGeo);
    const slabDeform = createDeformableAxisEntry(
      slabGeo,
      'y',
      (vx, _vy, vz) => slabDishWeight(vx, vz),
      true,
    );
    const slabMesh = new THREE.Mesh(slabGeo, mats.concreteMain);
    slabMesh.position.set(0, slabBottomY + slabThick / 2, 0);
    slabMesh.castShadow = true;
    slabMesh.receiveShadow = true;
    concreteMeshes.push(slabMesh);
    tagInspectable(
      slabMesh,
      {
        id: 'slab-concrete',
        name: `Two-Way Flat Slab (${params.depthMm}mm Thick)`,
        category: 'Primary Plate Element',
        materialSpec: `${params.designCode === 'IS456' ? `M${params.fc}` : `f'c ${params.fc} MPa`} · L/d = ${analysis.spanDepthActual} (Limit ${analysis.spanDepthLimit})`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. 31.2 & Cl. 23.2' : 'ACI 318 §8.3.1',
        checkSummary: `Strip Mu = ${analysis.mu} / ${analysis.phiMn} kN·m/m · Deflection ${analysis.deflectionMm} mm`,
        status:
          analysis.mu > analysis.phiMn || analysis.spanDepthActual > analysis.spanDepthLimit
            ? 'fail'
            : 'pass',
        role: 'Distributes combined area and concentrated wheel/equipment loads across panel strips.',
      },
      inspectables,
    );
    root.add(slabMesh);
    registerExplode(slabMesh, new THREE.Vector3(0, 0.72, 0));

    const matGroup = new THREE.Group();
    const barLen = slabSpan - cover * 2;
    const barGeo = new THREE.CylinderGeometry(barR, barR, barLen, 8, 12);
    disposables.push(barGeo);

    const barsPerSide = Math.max(6, Math.min(18, Math.round(slabSpan * (params.barCount * 0.55))));
    const totalMatBars = barsPerSide * 4;
    const matInst = new THREE.InstancedMesh(barGeo, mats.rebarLongitudinal, totalMatBars);
    matInst.castShadow = true;

    const dummy = new THREE.Object3D();
    let idx = 0;
    const botY = slabBottomY + cover + barR;
    const topY = slabBottomY + slabThick - cover - barR;
    const usableSpan = slabSpan - 0.16;

    for (let i = 0; i < barsPerSide; i++) {
      const off = ((i / (barsPerSide - 1)) - 0.5) * usableSpan;
      dummy.position.set(0, botY, off);
      dummy.rotation.set(0, 0, Math.PI / 2);
      dummy.updateMatrix();
      matInst.setMatrixAt(idx++, dummy.matrix);

      dummy.position.set(off, botY + barR * 2, 0);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      matInst.setMatrixAt(idx++, dummy.matrix);

      dummy.position.set(0, topY, off);
      dummy.rotation.set(0, 0, Math.PI / 2);
      dummy.updateMatrix();
      matInst.setMatrixAt(idx++, dummy.matrix);

      dummy.position.set(off, topY - barR * 2, 0);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      matInst.setMatrixAt(idx++, dummy.matrix);
    }
    matInst.instanceMatrix.needsUpdate = true;
    matInst.computeBoundingSphere();
    matGroup.add(matInst);

    tagInspectable(
      matGroup,
      {
        id: 'slab-rebar',
        name: `Orthogonal Top & Bottom Rebar Mats Ø${params.barDiaMm}mm`,
        category: 'Two-Way Flexural Mesh',
        materialSpec: `Ast = ${analysis.asMm2} mm²/m · Mu,cap = ${analysis.phiMn} kN·m/m`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. 26.5.2.1' : 'ACI 318 §8.6.1',
        checkSummary: `Strip Demand Mu = ${analysis.mu} / ${analysis.phiMn} kN·m/m · ρ = ${analysis.rhoPercent}%`,
        status: analysis.mu > analysis.phiMn ? 'fail' : 'pass',
        role: 'Bottom mat carries midspan positive moment; top mat carries hogging over column.',
      },
      inspectables,
    );
    root.add(matGroup);
    registerExplode(matGroup, new THREE.Vector3(0, 0.25, 0));

    const studGroup = new THREE.Group();
    const studH = slabThick - cover * 2;
    const studShaftGeo = new THREE.CylinderGeometry(0.007, 0.007, studH, 8);
    const studHeadGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.012, 10);
    const railBarGeo = new THREE.BoxGeometry(0.024, 0.012, dropWidth * 0.72);
    disposables.push(studShaftGeo, studHeadGeo, railBarGeo);

    const railDirs = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, Math.PI / 2],
      [0, -1, Math.PI / 2],
    ];
    for (const [dx, dz, rotY] of railDirs) {
      const rail = new THREE.Mesh(railBarGeo, mats.rebarStirrup);
      const rOff = colSize * 0.5 + dropWidth * 0.24;
      rail.position.set(dx * rOff, botY + 0.006, dz * rOff);
      rail.rotation.y = rotY;
      studGroup.add(rail);

      for (let s = 0; s < 4; s++) {
        const dist = colSize * 0.52 + 0.08 + s * 0.14;
        const sx = dx !== 0 ? dx * dist : 0;
        const sz = dz !== 0 ? dz * dist : 0;
        const shaft = new THREE.Mesh(studShaftGeo, mats.rebarStirrup);
        shaft.position.set(sx, slabBottomY + slabThick / 2, sz);
        const head = new THREE.Mesh(studHeadGeo, mats.rebarStirrup);
        head.position.set(sx, slabBottomY + slabThick - cover, sz);
        studGroup.add(shaft, head);
      }
    }
    tagInspectable(
      studGroup,
      {
        id: 'slab-studs',
        name: 'Double-Headed Punching Shear Stud Rails',
        category: 'Shear Reinforcement',
        materialSpec: `4 Radial Rails · Vu,cap = ${analysis.phiVn} kN`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. 31.6.3' : 'ACI 318 §22.6.8',
        checkSummary: `Punching Demand Vu = ${analysis.vu} / ${analysis.phiVn} kN`,
        status: analysis.vu > analysis.phiVn ? 'fail' : 'pass',
        role: 'Prevents brittle punching shear cone failure around the interior column capital.',
      },
      inspectables,
    );
    root.add(studGroup);
    registerExplode(studGroup, new THREE.Vector3(0, -0.1, 0.45));

    const loadArrows = createLoadArrowsGroup(
      slabSpan * 0.85,
      slabBottomY + slabThick,
      analysis.utilization,
      mats,
      disposables,
    );
    tagInspectable(
      loadArrows,
      {
        id: 'slab-udl',
        name: `Factored Area Load wu = ${params.appliedLoad} kN/m²`,
        category: 'Applied Slab Gravity Load',
        materialSpec: `Bay ${slabSpan.toFixed(1)}m × ${slabSpan.toFixed(1)}m · Strip Mu = ${analysis.mu} kN·m/m`,
        clause: params.designCode === 'IS456' ? 'IS 456 Cl. 31.4' : 'ACI 318 §8.10',
        checkSummary: `Flexure ${analysis.mu} / ${analysis.phiMn} kN·m/m · Punching ${analysis.vu} / ${analysis.phiVn} kN`,
        status: analysis.utilization > 1.0 ? 'fail' : 'pass',
        role: 'Distributes uniform gravity load into column and middle strips.',
      },
      inspectables,
    );
    root.add(loadArrows);

    const slabPtHolders: Array<{ group: THREE.Group; w: number }> = [];
    const addSlabPointLoad = (loadKn: number, ratio: number, zOff: number, idxLabel: 1 | 2) => {
      if (loadKn <= 0) return;
      const ptX = (ratio - 0.5) * (slabSpan * 0.65);
      const ptGroup = new THREE.Group();
      const ptShaftGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.48, 12);
      const ptConeGeo = new THREE.ConeGeometry(0.07, 0.15, 14);
      const shoeGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.025, 16);
      disposables.push(ptShaftGeo, ptConeGeo, shoeGeo);

      const shoe = new THREE.Mesh(shoeGeo, mats.steelPlate);
      shoe.position.set(ptX, slabBottomY + slabThick + 0.012, zOff);
      const pShaft = new THREE.Mesh(ptShaftGeo, mats.pointLoadArrow);
      pShaft.position.set(ptX, slabBottomY + slabThick + 0.38, zOff);
      const pCone = new THREE.Mesh(ptConeGeo, mats.pointLoadArrow);
      pCone.rotation.x = Math.PI;
      pCone.position.set(ptX, slabBottomY + slabThick + 0.1, zOff);
      ptGroup.add(shoe, pShaft, pCone);
      tagInspectable(
        ptGroup,
        {
          id: `slab-point-load-${idxLabel}`,
          name: `Wheel / Equipment Load Pu${idxLabel} = ${loadKn} kN`,
          category: 'Concentrated Slab Patch Load',
          materialSpec: `Position a${idxLabel}/L = ${ratio.toFixed(2)} · Punching Vu = ${analysis.vu} kN`,
          clause: params.designCode === 'IS456' ? 'IS 456 Cl. 31.6' : 'ACI 318 §22.6',
          checkSummary: `Punching Shear Cap = ${analysis.phiVn} kN · Strip Mu = ${analysis.mu} kN·m/m`,
          status: analysis.utilization > 1.0 ? 'fail' : 'pass',
          role: 'Increases local strip bending moment and two-way punching shear around the column.',
        },
        inspectables,
      );
      slabPtHolders.push({ group: ptGroup, w: slabDishWeight(ptX, zOff) });
      root.add(ptGroup);
    };
    addSlabPointLoad(params.pointLoadKn, params.pointLoadPosRatio, 0.35, 1);
    addSlabPointLoad(params.pointLoad2Kn, params.pointLoad2PosRatio, -0.35, 2);

    updateDeflection = (phaseScale: number) => {
      applyDeformableAxis(slabDeform, phaseScale);
      loadArrows.position.y = -dishSag * phaseScale * 0.45;
      for (const hld of slabPtHolders) {
        hld.group.position.y = hld.w * phaseScale;
      }
    };
    updateDeflection(1.0);

    return {
      root,
      explodeTargets,
      inspectables,
      concreteMeshes,
      sfdOverlayGroup,
      bmdOverlayGroup,
      stressOverlayGroup,
      disposables,
      localMaterials,
      localTextures,
      updateDeflection,
      recommendedRadius: Math.max(3.8, slabSpan * 0.82),
    };
  }

  // 4. Cantilever Retaining Wall
  const wallH = Math.max(2.6, Math.min(6.0, params.spanM));
  const wallLen = 3.2;
  const stemBaseT = Math.max(0.3, params.depthMm / 1000);
  const stemTopT = Math.max(0.22, stemBaseT * 0.56);
  const baseThick = Math.max(0.32, stemBaseT * 0.88);
  const baseW = Math.max(2.1, wallH * 0.62);
  const toeLen = baseW * 0.28;
  const cover = params.coverMm / 1000;
  const barR = Math.max(0.009, (params.barDiaMm / 1000) * 0.55);

  const keyH = 0.28;
  const blindingH = 0.06;

  const subGroup = new THREE.Group();
  const blindGeo = createExtrudedChamferBox(baseW + 0.24, blindingH, wallLen + 0.2, 0.015, 0.005);
  const keyGeo = createExtrudedChamferBox(stemBaseT * 0.9, keyH, wallLen, 0.02, 0.008);
  disposables.push(blindGeo, keyGeo);

  const blindMesh = new THREE.Mesh(blindGeo, mats.concreteBlinding);
  blindMesh.position.set(0, blindingH / 2, 0);
  blindMesh.receiveShadow = true;

  const stemCenterX = -baseW / 2 + toeLen + stemBaseT / 2;
  const keyMesh = new THREE.Mesh(keyGeo, mats.concretePedestal);
  keyMesh.position.set(stemCenterX, blindingH + keyH / 2, 0);
  keyMesh.castShadow = true;
  keyMesh.receiveShadow = true;
  subGroup.add(blindMesh, keyMesh);
  tagInspectable(
    subGroup,
    {
      id: 'wall-key',
      name: 'Base Shear Key & Lean Subgrade Pad',
      category: 'Sliding & Bearing Resistance',
      materialSpec: `${Math.round(keyH * 1000)}mm Key Depth · Sliding SF = ${analysis.slidingSf}`,
      clause: params.designCode === 'IS456' ? 'IS 456 Cl. 20.1 & Cl. 20.2' : 'ACI 318 §13.3',
      checkSummary: `q = ${analysis.bearingMinKpa}..${analysis.bearingMaxKpa} kPa (SBC ${params.soilSbcKpa} kPa) · Min Sliding SF 1.50`,
      status: analysis.slidingSf < 1.5 || !analysis.bearingOk ? 'fail' : 'pass',
      role: 'Mobilizes passive earth resistance ahead of stem and distributes base pressure within SBC.',
    },
    inspectables,
  );
  root.add(subGroup);
  registerExplode(subGroup, new THREE.Vector3(0, -0.4, 0));

  const baseBottomY = blindingH + keyH * 0.35;

  const wallShape = new THREE.Shape();
  const bx0 = -baseW / 2;
  const bx1 = baseW / 2;
  const stemLeftX = bx0 + toeLen;
  const stemRightX = stemLeftX + stemBaseT;
  const stemSegs = 8;

  wallShape.moveTo(bx0, 0);
  wallShape.lineTo(bx1, 0);
  wallShape.lineTo(bx1, baseThick);
  wallShape.lineTo(stemRightX, baseThick);
  for (let s = 1; s <= stemSegs; s++) {
    const f = s / stemSegs;
    wallShape.lineTo(stemRightX, baseThick + f * (wallH - baseThick));
  }
  wallShape.lineTo(stemRightX - stemTopT, wallH);
  for (let s = 1; s <= stemSegs; s++) {
    const f = s / stemSegs;
    const x = stemRightX - stemTopT + f * (stemLeftX - (stemRightX - stemTopT));
    const y = wallH - f * (wallH - baseThick);
    wallShape.lineTo(x, y);
  }
  wallShape.lineTo(bx0, baseThick);
  wallShape.closePath();

  const wallGeo = new THREE.ExtrudeGeometry(wallShape, {
    depth: wallLen,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  wallGeo.translate(0, baseBottomY, -wallLen / 2);
  disposables.push(wallGeo);

  const wallDeformEntries: DeformableAxisEntry[] = [];
  const stemFlex = Math.max(0.024, Math.min(0.075, (analysis.deflectionMm / 1000) * 3.8));
  const stemHeightAboveBase = Math.max(0.5, wallH - baseThick);
  wallDeformEntries.push(
    createDeformableAxisEntry(
      wallGeo,
      'x',
      (_vx, vy) => {
        const yRel = vy - (baseBottomY + baseThick);
        if (yRel <= 0) return 0;
        const u = Math.max(0, Math.min(1, yRel / stemHeightAboveBase));
        return -stemFlex * u * u;
      },
      true,
    ),
  );

  const wallMesh = new THREE.Mesh(wallGeo, mats.concreteMain);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  concreteMeshes.push(wallMesh);
  tagInspectable(
    wallMesh,
    {
      id: 'wall-stem',
      name: `Cantilever Retaining Stem (${wallH.toFixed(1)}m High)`,
      category: 'Retaining Structure',
      materialSpec: `${params.designCode === 'IS456' ? `M${params.fc}` : `f'c ${params.fc} MPa`} · Overturning SF = ${analysis.secondaryCapacity}`,
      clause: params.designCode === 'IS456' ? 'IS 456 Cl. 38.1 & Cl. 20.1' : 'ACI 318 §11.5',
      checkSummary: `Stem Mu = ${analysis.mu} / ${analysis.phiMn} kN·m/m · Vu = ${analysis.vu} / ${analysis.phiVn} kN/m`,
      status:
        analysis.mu > analysis.phiMn || analysis.vu > analysis.phiVn || analysis.secondaryCapacity < 2.0
          ? 'fail'
          : 'pass',
      role: 'Resists lateral active earth pressure Ka·γ·H + surcharge as a vertical cantilever.',
    },
    inspectables,
  );
  root.add(wallMesh);
  registerExplode(wallMesh, new THREE.Vector3(0, 0.55, -0.55));

  const wallRebarGroup = new THREE.Group();
  const barCountZ = Math.max(6, Math.min(18, Math.round(wallLen * (params.barCount * 0.6))));
  const mainStemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(bx0 + toeLen + cover, baseBottomY + cover + 0.08, 0),
    new THREE.Vector3(stemRightX - cover, baseBottomY + cover + 0.08, 0),
    new THREE.Vector3(stemRightX - cover, baseBottomY + wallH - cover, 0),
    new THREE.Vector3(stemRightX - stemTopT + cover, baseBottomY + wallH - cover, 0),
  ]);
  const stemBarGeo = new THREE.TubeGeometry(mainStemCurve, 32, barR, 8, false);
  wallDeformEntries.push(
    createDeformableAxisEntry(stemBarGeo, 'x', (_vx, vy) => {
      const yRel = vy - (baseBottomY + baseThick);
      if (yRel <= 0) return 0;
      const u = Math.max(0, Math.min(1, yRel / stemHeightAboveBase));
      return -stemFlex * u * u;
    }),
  );

  const heelCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(bx0 + cover, baseBottomY + baseThick - cover, 0),
    new THREE.Vector3(bx1 - cover, baseBottomY + baseThick - cover, 0),
    new THREE.Vector3(bx1 - cover, baseBottomY + cover, 0),
  ]);
  const heelBarGeo = new THREE.TubeGeometry(heelCurve, 24, barR * 0.9, 8, false);
  disposables.push(stemBarGeo, heelBarGeo);

  const stemInst = new THREE.InstancedMesh(stemBarGeo, mats.rebarLongitudinal, barCountZ);
  const heelInst = new THREE.InstancedMesh(heelBarGeo, mats.rebarLongitudinal, barCountZ);
  stemInst.castShadow = true;
  heelInst.castShadow = true;
  stemInst.frustumCulled = false;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < barCountZ; i++) {
    const z = ((i / (barCountZ - 1)) - 0.5) * (wallLen - 0.18);
    dummy.position.set(0, 0, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    stemInst.setMatrixAt(i, dummy.matrix);
    heelInst.setMatrixAt(i, dummy.matrix);
  }
  stemInst.instanceMatrix.needsUpdate = true;
  heelInst.instanceMatrix.needsUpdate = true;
  stemInst.computeBoundingSphere();
  heelInst.computeBoundingSphere();
  wallRebarGroup.add(stemInst, heelInst);

  tagInspectable(
    wallRebarGroup,
    {
      id: 'wall-rebar',
      name: `Backfill Tension Bars Ø${params.barDiaMm}mm & Heel Mat`,
      category: 'Primary Cantilever Steel',
      materialSpec: `Ast = ${analysis.asMm2} mm²/m · Mu,cap = ${analysis.phiMn} kN·m/m`,
      clause: params.designCode === 'IS456' ? 'IS 456 Cl. 32.5 & Cl. 26.2.1' : 'ACI 318 §11.6',
      checkSummary: `Stem Demand Mu = ${analysis.mu} / ${analysis.phiMn} kN·m/m · ρ = ${analysis.rhoPercent}%`,
      status: analysis.mu > analysis.phiMn ? 'fail' : 'pass',
      role: 'Anchors stem moment into base heel slab via continuous 90° L-hooks.',
    },
    inspectables,
  );
  root.add(wallRebarGroup);
  registerExplode(wallRebarGroup, new THREE.Vector3(0, 0.15, 0.55));

  const distGroup = new THREE.Group();
  const distGeo = new THREE.CylinderGeometry(0.007, 0.007, wallLen - 0.14, 8);
  distGeo.rotateX(Math.PI / 2);
  disposables.push(distGeo);

  const tiers = Math.max(6, Math.min(20, Math.floor((wallH - baseThick) / (params.stirrupSpacingMm / 1000))));
  const distInst = new THREE.InstancedMesh(distGeo, mats.rebarStirrup, tiers);
  distInst.frustumCulled = false;
  const distMeta: Array<{ baseX: number; y: number; u: number }> = [];
  for (let i = 0; i < tiers; i++) {
    const y = baseBottomY + baseThick + 0.12 + (i / Math.max(1, tiers - 1)) * (wallH - baseThick - 0.22);
    const u = Math.max(0, Math.min(1, (y - (baseBottomY + baseThick)) / stemHeightAboveBase));
    distMeta.push({ baseX: stemRightX - cover - barR * 2, y, u });
  }
  distGroup.add(distInst);

  tagInspectable(
    distGroup,
    {
      id: 'wall-dist',
      name: `Horizontal Distribution Steel Ø${params.stirrupDiaMm} @ ${params.stirrupSpacingMm}mm`,
      category: 'Crack Control Mesh',
      materialSpec: `Temperature & Shrinkage Control · ${tiers} Horizontal Tiers`,
      clause: params.designCode === 'IS456' ? 'IS 456 Cl. 32.5.2' : 'ACI 318 §11.6.1',
      checkSummary: `Min horizontal steel ratio ≥ 0.12% (HYSD) · Stem Vu = ${analysis.vu} / ${analysis.phiVn} kN/m`,
      status: analysis.vu > analysis.phiVn ? 'fail' : 'pass',
      role: 'Controls thermal/shrinkage cracking along wall length and ties vertical bars.',
    },
    inspectables,
  );
  root.add(distGroup);
  registerExplode(distGroup, new THREE.Vector3(0.45, 0.1, 0.25));

  const pressureGroup = new THREE.Group();
  const arrowCount = 5;
  for (let i = 0; i < arrowCount; i++) {
    const frac = (i + 1) / arrowCount;
    const y = baseBottomY + wallH - frac * (wallH - baseThick * 0.5);
    const len = 0.2 + frac * 0.55;
    const sGeo = new THREE.CylinderGeometry(0.012, 0.012, len, 8);
    sGeo.rotateZ(Math.PI / 2);
    const cGeo = new THREE.ConeGeometry(0.036, 0.09, 10);
    cGeo.rotateZ(Math.PI / 2);
    disposables.push(sGeo, cGeo);

    const shaft = new THREE.Mesh(sGeo, mats.loadArrow);
    shaft.position.set(stemRightX + 0.12 + len / 2, y, 0);
    const cone = new THREE.Mesh(cGeo, mats.loadArrow);
    cone.position.set(stemRightX + 0.08, y, 0);
    pressureGroup.add(shaft, cone);
  }
  if (params.pointLoadKn > 0) {
    const surShaft = new THREE.CylinderGeometry(0.018, 0.018, 0.4, 10);
    const surCone = new THREE.ConeGeometry(0.05, 0.12, 12);
    disposables.push(surShaft, surCone);
    for (const sz of [-0.7, 0, 0.7]) {
      const sh = new THREE.Mesh(surShaft, mats.pointLoadArrow);
      sh.position.set(stemRightX + 0.45, baseBottomY + wallH + 0.25, sz);
      const co = new THREE.Mesh(surCone, mats.pointLoadArrow);
      co.rotation.x = Math.PI;
      co.position.set(stemRightX + 0.45, baseBottomY + wallH + 0.02, sz);
      pressureGroup.add(sh, co);
    }
  }
  tagInspectable(
    pressureGroup,
    {
      id: 'wall-earth-pressure',
      name: `Active Earth Pressure (γ = ${params.appliedLoad} kN/m³${params.pointLoadKn > 0 ? ` + q = ${params.pointLoadKn} kPa` : ''})`,
      category: 'Lateral Soil & Surcharge Load',
      materialSpec: `Ka = 0.333 · Factored Stem Vu = ${analysis.vu} kN/m · Mu = ${analysis.mu} kN·m/m`,
      clause: 'Rankine Active Pressure (Ka = 1/3)',
      checkSummary: `Overturning SF = ${analysis.secondaryCapacity} (≥ 2.0) · Sliding SF = ${analysis.slidingSf} (≥ 1.5)`,
      status:
        analysis.secondaryCapacity < 2.0 || analysis.slidingSf < 1.5 || !analysis.bearingOk
          ? 'fail'
          : 'pass',
      role: 'Applies triangular lateral earth pressure and uniform surcharge behind the retaining stem.',
    },
    inspectables,
  );
  root.add(pressureGroup);

  // 3D Base Soil Bearing Pressure Trapezoid Diagram
  stressOverlayGroup = new THREE.Group();
  const wz = wallLen / 2 + 0.24;
  const maxQRef = Math.max(params.soilSbcKpa, analysis.bearingMaxKpa, 1);
  const qToeH = 0.08 + (Math.max(0, analysis.bearingMaxKpa) / maxQRef) * 0.24;
  const qHeelH = 0.04 + (Math.max(0, analysis.bearingMinKpa) / maxQRef) * 0.24;
  const bearShape = new THREE.Shape();
  bearShape.moveTo(bx0, baseBottomY);
  bearShape.lineTo(bx1, baseBottomY);
  bearShape.lineTo(bx1, baseBottomY + qHeelH);
  bearShape.lineTo(bx0, baseBottomY + qToeH);
  bearShape.closePath();

  const bearGeo = new THREE.ExtrudeGeometry(bearShape, { depth: 0.02, bevelEnabled: false });
  bearGeo.translate(0, 0, wz - 0.01);
  disposables.push(bearGeo);
  const bearMat = new THREE.MeshStandardMaterial({
    color: analysis.bearingOk ? 0x246bb8 : 0xd93829,
    transparent: true,
    opacity: 0.72,
    roughness: 0.35,
  });
  localMaterials.push(bearMat);
  stressOverlayGroup.add(new THREE.Mesh(bearGeo, bearMat));

  const bearSprite = createDiagramLabelSprite(
    `Base Bearing Pressure`,
    `q=${analysis.bearingMinKpa}..${analysis.bearingMaxKpa} kPa (SBC ${params.soilSbcKpa})`,
    analysis.bearingOk ? '#246bb8' : '#d93829',
    1.15,
    localMaterials,
    localTextures,
  );
  bearSprite.position.set(0, baseBottomY + Math.max(qToeH, qHeelH) + 0.16, wz + 0.04);
  stressOverlayGroup.add(bearSprite);
  tagInspectable(
    stressOverlayGroup,
    {
      id: 'diagram-wall-stress',
      name: '3D Base Soil Bearing Pressure Diagram',
      category: 'Foundation Stress Distribution',
      materialSpec: `Toe qmax = ${analysis.bearingMaxKpa} kPa · Heel qmin = ${analysis.bearingMinKpa} kPa`,
      clause: params.designCode === 'IS456' ? 'IS 456 Cl. 20.1 & Cl. 34.1' : 'ACI 318 §13.3',
      checkSummary: `SBC = ${params.soilSbcKpa} kPa · Sliding SF = ${analysis.slidingSf} · Overturning SF = ${analysis.secondaryCapacity}`,
      status: analysis.bearingOk ? 'pass' : 'fail',
      role: 'Shows trapezoidal soil bearing pressure distribution beneath the footing toe and heel.',
    },
    inspectables,
  );
  root.add(stressOverlayGroup);

  updateDeflection = (phaseScale: number) => {
    for (const entry of wallDeformEntries) {
      applyDeformableAxis(entry, phaseScale);
    }
    for (let i = 0; i < distMeta.length; i++) {
      const dm = distMeta[i];
      _animDummy.position.set(dm.baseX - stemFlex * phaseScale * dm.u * dm.u, dm.y, 0);
      _animDummy.rotation.set(0, 0, 0);
      _animDummy.updateMatrix();
      distInst.setMatrixAt(i, _animDummy.matrix);
    }
    distInst.instanceMatrix.needsUpdate = true;
    pressureGroup.position.x = -stemFlex * phaseScale * 0.4;
  };
  updateDeflection(1.0);

  return {
    root,
    explodeTargets,
    inspectables,
    concreteMeshes,
    sfdOverlayGroup,
    bmdOverlayGroup,
    stressOverlayGroup,
    disposables,
    localMaterials,
    localTextures,
    updateDeflection,
    recommendedRadius: Math.max(3.6, wallH * 0.92),
  };
}
