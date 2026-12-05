import * as THREE from 'three';

export interface StressUniforms {
  uStressMode: { value: number }; // 0 = off, 1 = active stress heatmap
  uUtilization: { value: number }; // 0..1.5
  uNeutralRatio: { value: number }; // 0..1 position of neutral axis from compression face
  uStructureKind: { value: number }; // 0 = beam, 1 = column, 2 = slab, 3 = wall
  uCrackIntensity: { value: number }; // 0..1
  uSupportKind: { value: number }; // 0 = simply supported, 1 = cantilever, 2 = continuous
  uHalfSpan: { value: number };
  uHalfHeight: { value: number };
}

export interface MaterialLibrary {
  concreteMain: THREE.MeshPhysicalMaterial;
  concretePedestal: THREE.MeshStandardMaterial;
  concreteBlinding: THREE.MeshStandardMaterial;
  rebarLongitudinal: THREE.MeshStandardMaterial;
  rebarCompression: THREE.MeshStandardMaterial;
  rebarStirrup: THREE.MeshStandardMaterial;
  steelPlate: THREE.MeshPhysicalMaterial;
  neoprenePad: THREE.MeshStandardMaterial;
  loadArrow: THREE.MeshStandardMaterial;
  pointLoadArrow: THREE.MeshStandardMaterial;
  crackLine: THREE.LineBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  floorGrid: THREE.MeshStandardMaterial;
  stressUniforms: StressUniforms;
  textures: THREE.Texture[];
  dispose: () => void;
}

function createConcreteTextures(maxAnisotropy: number) {
  const size = 512;

  // Albedo canvas
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;

  cctx.fillStyle = '#c4c8cc';
  cctx.fillRect(0, 0, size, size);

  // Formwork board seams (subtle horizontal architectural cast concrete bands)
  const boardCount = 4;
  const boardH = size / boardCount;
  for (let b = 0; b < boardCount; b++) {
    const shade = 190 + ((b * 13) % 14) - 7;
    cctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 4})`;
    cctx.fillRect(0, b * boardH, size, boardH - 2);
    cctx.fillStyle = 'rgba(95, 102, 110, 0.28)';
    cctx.fillRect(0, (b + 1) * boardH - 2, size, 2);
  }

  // Deterministic mineral aggregate speckle & pores
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.9;
    const dark = rand() > 0.45;
    cctx.fillStyle = dark ? `rgba(88, 94, 100, ${0.06 + rand() * 0.12})` : `rgba(236, 239, 242, ${0.06 + rand() * 0.1})`;
    cctx.beginPath();
    cctx.arc(x, y, r, 0, Math.PI * 2);
    cctx.fill();
  }

  // Tie-rod cone impressions
  const tiePositions = [
    [size * 0.25, size * 0.25],
    [size * 0.75, size * 0.25],
    [size * 0.25, size * 0.75],
    [size * 0.75, size * 0.75],
  ];
  for (const [tx, ty] of tiePositions) {
    const grad = cctx.createRadialGradient(tx, ty, 1, tx, ty, 7);
    grad.addColorStop(0, 'rgba(78, 84, 90, 0.48)');
    grad.addColorStop(0.6, 'rgba(130, 136, 142, 0.22)');
    grad.addColorStop(1, 'rgba(196, 200, 204, 0)');
    cctx.fillStyle = grad;
    cctx.beginPath();
    cctx.arc(tx, ty, 7, 0, Math.PI * 2);
    cctx.fill();
  }

  const albedoMap = new THREE.CanvasTexture(colorCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.RepeatWrapping;
  albedoMap.repeat.set(2, 2);
  albedoMap.anisotropy = maxAnisotropy;

  // Bump / roughness data canvas
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let b = 1; b <= boardCount; b++) {
    bctx.fillStyle = '#555555';
    bctx.fillRect(0, b * boardH - 2, size, 2);
  }
  for (let i = 0; i < 8000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.5 + rand() * 1.7;
    const v = Math.floor(100 + rand() * 70);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return { albedoMap, bumpMap };
}

function createRebarRibTexture(maxAnisotropy: number) {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, w, h);

  // Longitudinal rib + diagonal deformed lugs
  ctx.fillStyle = '#d4d4d4';
  ctx.fillRect(0, 0, 8, h);
  ctx.fillRect(w / 2 - 4, 0, 8, h);

  ctx.strokeStyle = '#e5e5e5';
  ctx.lineWidth = 6;
  for (let y = -32; y < h + 32; y += 20) {
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(w / 2 - 6, y + 12);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(w / 2 + 6, y + 12);
    ctx.lineTo(w - 6, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(15, 23, 34, 0.55)');
  grad.addColorStop(0.45, 'rgba(15, 23, 34, 0.24)');
  grad.addColorStop(0.8, 'rgba(15, 23, 34, 0.06)');
  grad.addColorStop(1, 'rgba(15, 23, 34, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createArchitecturalGridTexture(maxAnisotropy: number, darkTheme: boolean) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = darkTheme ? '#18202b' : '#f1f3f5';
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural drafting sub-grid
  const minor = size / 8;
  ctx.strokeStyle = darkTheme ? 'rgba(148, 163, 184, 0.08)' : 'rgba(46, 133, 85, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const p = i * minor;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major meter line
  ctx.strokeStyle = darkTheme ? 'rgba(148, 163, 184, 0.18)' : 'rgba(82, 88, 96, 0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createMaterialLibrary(maxAnisotropy: number, darkTheme: boolean): MaterialLibrary {
  const { albedoMap, bumpMap } = createConcreteTextures(maxAnisotropy);
  const rebarBump = createRebarRibTexture(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  const gridTex = createArchitecturalGridTexture(maxAnisotropy, darkTheme);

  const stressUniforms: StressUniforms = {
    uStressMode: { value: 0 },
    uUtilization: { value: 0.55 },
    uNeutralRatio: { value: 0.35 },
    uStructureKind: { value: 0 },
    uCrackIntensity: { value: 0 },
    uSupportKind: { value: 0 },
    uHalfSpan: { value: 2.5 },
    uHalfHeight: { value: 0.25 },
  };

  const concreteMain = new THREE.MeshPhysicalMaterial({
    color: 0xd0d4d8,
    map: albedoMap,
    bumpMap,
    bumpScale: 0.014,
    roughness: 0.84,
    metalness: 0.0,
    clearcoat: 0.04,
    clearcoatRoughness: 0.65,
    transparent: false,
    opacity: 1.0,
    depthWrite: true,
  });

  // Extend PBR concrete material with analytical bending/axial stress heatmap shader
  concreteMain.onBeforeCompile = (shader) => {
    shader.uniforms.uStressMode = stressUniforms.uStressMode;
    shader.uniforms.uUtilization = stressUniforms.uUtilization;
    shader.uniforms.uNeutralRatio = stressUniforms.uNeutralRatio;
    shader.uniforms.uStructureKind = stressUniforms.uStructureKind;
    shader.uniforms.uCrackIntensity = stressUniforms.uCrackIntensity;
    shader.uniforms.uSupportKind = stressUniforms.uSupportKind;
    shader.uniforms.uHalfSpan = stressUniforms.uHalfSpan;
    shader.uniforms.uHalfHeight = stressUniforms.uHalfHeight;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLocalPos;
        `,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLocalPos = position;
        `,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLocalPos;
        uniform float uStressMode;
        uniform float uUtilization;
        uniform float uNeutralRatio;
        uniform float uStructureKind;
        uniform float uCrackIntensity;
        uniform float uSupportKind;
        uniform float uHalfSpan;
        uniform float uHalfHeight;
        `,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uStressMode > 0.5) {
          float util = clamp(uUtilization, 0.1, 1.4);
          vec3 compCol = vec3(0.14, 0.42, 0.72);
          vec3 neutCol = vec3(0.74, 0.78, 0.82);
          vec3 tensCol = vec3(0.86, 0.33, 0.12);
          vec3 critCol = vec3(0.75, 0.11, 0.11);

          float signedStress = 0.0;
          if (uStructureKind < 0.5) {
            float xNorm = clamp(vLocalPos.x / max(0.5, uHalfSpan), -1.0, 1.0);
            float yTopFrac = clamp((uHalfHeight - vLocalPos.y) / max(0.05, 2.0 * uHalfHeight), 0.0, 1.0);
            float mShape = 0.0;
            if (uSupportKind < 0.5) {
              mShape = max(0.12, 1.0 - xNorm * xNorm * 0.88);
            } else if (uSupportKind < 1.5) {
              float distFree = clamp((1.0 - xNorm) * 0.5, 0.0, 1.0);
              mShape = -max(0.05, distFree * distFree);
            } else {
              float t = clamp((xNorm + 1.0) * 0.5, 0.0, 1.0);
              mShape = (t < 0.25) ? -(1.0 - t / 0.25) * 0.95 : sin(((t - 0.25) / 0.75) * 3.14159265) * 0.85;
            }
            float na = clamp(uNeutralRatio, 0.18, 0.75);
            float signedDepth = (yTopFrac - na) / max(na, 1.0 - na);
            signedStress = signedDepth * mShape * util;
          } else if (uStructureKind < 1.5) {
            float axial = -0.68 * util;
            float flex = (vLocalPos.x / max(0.15, uHalfHeight)) * 0.35 * util;
            signedStress = axial + flex;
          } else if (uStructureKind < 2.5) {
            float r = length(vLocalPos.xz) / max(0.8, uHalfSpan);
            float radialStress = clamp(1.0 - r * 1.15, -0.7, 1.0) * util;
            signedStress = radialStress;
          } else {
            float hMask = clamp(1.0 - max(0.0, vLocalPos.y) / max(1.0, uHalfSpan * 2.0), 0.15, 1.0);
            signedStress = (-vLocalPos.x * 1.4) * hMask * util;
          }

          vec3 stressRgb = neutCol;
          if (signedStress < 0.0) {
            stressRgb = mix(neutCol, compCol, clamp(-signedStress, 0.0, 1.0));
          } else {
            float t = clamp(signedStress, 0.0, 1.25);
            stressRgb = t < 0.85 ? mix(neutCol, tensCol, t / 0.85) : mix(tensCol, critCol, (t - 0.85) / 0.4);
          }

          // Subtle crack-band striation in high tension zone
          if (signedStress > 0.45 && uCrackIntensity > 0.05) {
            float band = smoothstep(0.92, 1.0, sin(vLocalPos.x * 38.0 + vLocalPos.y * 12.0));
            stressRgb = mix(stressRgb, vec3(0.22, 0.04, 0.03), band * uCrackIntensity * 0.55);
          }

          diffuseColor.rgb = mix(diffuseColor.rgb, stressRgb, 0.78);
        }
        `,
      );
  };

  const concretePedestal = new THREE.MeshStandardMaterial({
    color: 0x7b828a,
    map: albedoMap,
    bumpMap,
    bumpScale: 0.018,
    roughness: 0.9,
    metalness: 0.0,
  });

  const concreteBlinding = new THREE.MeshStandardMaterial({
    color: 0x62686f,
    bumpMap,
    bumpScale: 0.022,
    roughness: 0.94,
    metalness: 0.0,
  });

  const rebarLongitudinal = new THREE.MeshStandardMaterial({
    color: 0x454d59,
    bumpMap: rebarBump,
    bumpScale: 0.015,
    roughness: 0.3,
    metalness: 0.86,
  });

  const rebarCompression = new THREE.MeshStandardMaterial({
    color: 0x264b73,
    bumpMap: rebarBump,
    bumpScale: 0.015,
    roughness: 0.24,
    metalness: 0.88,
  });

  const rebarStirrup = new THREE.MeshStandardMaterial({
    color: 0xc26a3a,
    bumpMap: rebarBump,
    bumpScale: 0.012,
    roughness: 0.34,
    metalness: 0.78,
  });

  const steelPlate = new THREE.MeshPhysicalMaterial({
    color: 0xb6c0ca,
    roughness: 0.22,
    metalness: 0.92,
    clearcoat: 0.15,
    clearcoatRoughness: 0.25,
  });

  const neoprenePad = new THREE.MeshStandardMaterial({
    color: 0x1e2329,
    roughness: 0.92,
    metalness: 0.05,
  });

  const loadArrow = new THREE.MeshStandardMaterial({
    color: 0x2e8555,
    roughness: 0.38,
    metalness: 0.15,
  });

  const pointLoadArrow = new THREE.MeshStandardMaterial({
    color: 0xd93829,
    roughness: 0.32,
    metalness: 0.18,
  });

  const crackLine = new THREE.LineBasicMaterial({
    color: 0x991b1b,
    transparent: true,
    opacity: 0.85,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });

  const floorGrid = new THREE.MeshStandardMaterial({
    map: gridTex,
    roughness: 0.92,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const textures = [albedoMap, bumpMap, rebarBump, shadowTex, gridTex];

  return {
    concreteMain,
    concretePedestal,
    concreteBlinding,
    rebarLongitudinal,
    rebarCompression,
    rebarStirrup,
    steelPlate,
    neoprenePad,
    loadArrow,
    pointLoadArrow,
    crackLine,
    contactShadow,
    floorGrid,
    stressUniforms,
    textures,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      concreteMain.dispose();
      concretePedestal.dispose();
      concreteBlinding.dispose();
      rebarLongitudinal.dispose();
      rebarCompression.dispose();
      rebarStirrup.dispose();
      steelPlate.dispose();
      neoprenePad.dispose();
      loadArrow.dispose();
      pointLoadArrow.dispose();
      crackLine.dispose();
      contactShadow.dispose();
      floorGrid.dispose();
    },
  };
}

export function updateFloorTheme(mats: MaterialLibrary, maxAnisotropy: number, darkTheme: boolean) {
  const newGrid = createArchitecturalGridTexture(maxAnisotropy, darkTheme);
  if (mats.floorGrid.map) {
    const old = mats.floorGrid.map;
    mats.floorGrid.map = newGrid;
    mats.floorGrid.needsUpdate = true;
    old.dispose();
  }
}
