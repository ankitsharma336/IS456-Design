import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  CameraPreset,
  ConcreteParams,
  InspectedPartInfo,
  StructuralAnalysisResult,
  ViewMode,
} from '../engineering/concreteDesign';
import { buildConcreteAssembly, BuiltStructureAssembly } from '../three/concreteModels';
import { createMaterialLibrary, MaterialLibrary, updateFloorTheme } from '../three/materials';

// Module-level pre-allocated scratch vectors (zero GC in render loop)
const _targetCamPos = new THREE.Vector3();
const _targetOrbit = new THREE.Vector3();
const _offsetVec = new THREE.Vector3();
const _pointer = new THREE.Vector2();

export interface ConcreteViewportHandle {
  captureSnapshot: () => string | null;
}

interface ConcreteViewportProps {
  params: ConcreteParams;
  analysis: StructuralAnalysisResult;
  viewMode: ViewMode;
  explodeFactor: number;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  darkTheme: boolean;
  animateDeflection: boolean;
  show3dSfd: boolean;
  show3dBmd: boolean;
  show3dStress: boolean;
  onSelectPart: (part: InspectedPartInfo | null) => void;
  exportTrigger: number;
}

function getCameraCoordinates(
  preset: CameraPreset,
  structureType: ConcreteParams['structureType'],
  radius: number,
): { pos: [number, number, number]; target: [number, number, number] } {
  const centerY =
    structureType === 'beam' ? 0.92 : structureType === 'slab' ? 1.55 : 2.1;

  switch (preset) {
    case 'section':
      return {
        pos: [radius * 1.18, centerY + 0.15, 0.01],
        target: [0, centerY, 0],
      };
    case 'elevation':
      return {
        pos: [0.01, centerY + 0.12, radius * 1.25],
        target: [0, centerY, 0],
      };
    case 'plan':
      return {
        pos: [0.01, radius * 1.45 + centerY, 0.25],
        target: [0, centerY * 0.65, 0],
      };
    case 'detail':
      return {
        pos: [radius * 0.48, centerY + 0.35, radius * 0.56],
        target: [0, centerY - 0.15, 0],
      };
    case 'iso':
    default:
      return {
        pos: [radius * 0.92, centerY + radius * 0.48, radius * 1.02],
        target: [0, centerY, 0],
      };
  }
}

export const ConcreteViewport = forwardRef<ConcreteViewportHandle, ConcreteViewportProps>(
  function ConcreteViewport(
    {
      params,
      analysis,
      viewMode,
      explodeFactor,
      cameraPreset,
      cameraTrigger,
      darkTheme,
      animateDeflection,
      show3dSfd,
      show3dBmd,
      show3dStress,
      onSelectPart,
      exportTrigger,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);

  const stateRef = useRef({
    params,
    analysis,
    viewMode,
    explodeTarget: explodeFactor,
    explodeCurrent: explodeFactor,
    darkTheme,
    animateDeflection,
    show3dSfd,
    show3dBmd,
    show3dStress,
    deflectAnimTime: 0,
    lastAppliedPhase: 1.0,
    onSelectPart,
    camAnimActive: false,
    camTargetPos: new THREE.Vector3(4.2, 2.8, 4.6),
    camTargetOrbit: new THREE.Vector3(0, 1.2, 0),
  });

  stateRef.current.params = params;
  stateRef.current.analysis = analysis;
  stateRef.current.viewMode = viewMode;
  stateRef.current.explodeTarget = explodeFactor;
  stateRef.current.darkTheme = darkTheme;
  stateRef.current.animateDeflection = animateDeflection;
  stateRef.current.show3dSfd = show3dSfd;
  stateRef.current.show3dBmd = show3dBmd;
  stateRef.current.show3dStress = show3dStress;
  stateRef.current.onSelectPart = onSelectPart;

  const sceneRefs = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    mats: MaterialLibrary;
    assembly: BuiltStructureAssembly | null;
    shadowDisc: THREE.Mesh;
    floorMesh: THREE.Mesh;
    requestRender: () => void;
    isSoftwareGl: boolean;
  } | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      captureSnapshot: () => {
        const refs = sceneRefs.current;
        if (!refs) return null;
        refs.renderer.render(refs.scene, refs.camera);
        return refs.renderer.domElement.toDataURL('image/png');
      },
    }),
    [],
  );

  // Initialize WebGL scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const bgHex = stateRef.current.darkTheme ? 0x111720 : 0xf3f5f7;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.032);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      120,
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.minDistance = 1.4;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;

    // 3-Point Studio Rig + Warm/Cool Contrast
    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.1);
    keyLight.position.set(6.5, 9.5, 5.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 28;
    const d = 6.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xcfe2ff, 0x8b8680, 0.85);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.95);
    rimLight.position.set(-6, 5.5, -6);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xffffff, 2.2, 6, 3);
      softbox.position.set(-4.5, 6.2, 4.5);
      softbox.lookAt(0, 1.2, 0);
      scene.add(softbox);
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const mats = createMaterialLibrary(maxAniso, stateRef.current.darkTheme);

    // Architectural drafting ground floor & soft contact shadow disc
    const floorGeo = new THREE.PlaneGeometry(48, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMesh = new THREE.Mesh(floorGeo, mats.floorGrid);
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const shadowGeo = new THREE.PlaneGeometry(7.5, 7.5);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowDisc = new THREE.Mesh(shadowGeo, mats.contactShadow);
    shadowDisc.position.y = 0.003;
    scene.add(shadowDisc);

    // Build initial structure
    const initialAssembly = buildConcreteAssembly(
      stateRef.current.params,
      stateRef.current.analysis,
      mats,
    );
    if (initialAssembly.sfdOverlayGroup) {
      initialAssembly.sfdOverlayGroup.visible = stateRef.current.show3dSfd;
    }
    if (initialAssembly.bmdOverlayGroup) {
      initialAssembly.bmdOverlayGroup.visible = stateRef.current.show3dBmd;
    }
    if (initialAssembly.stressOverlayGroup) {
      initialAssembly.stressOverlayGroup.visible = stateRef.current.show3dStress;
    }
    scene.add(initialAssembly.root);

    const initCam = getCameraCoordinates(
      'iso',
      stateRef.current.params.structureType,
      initialAssembly.recommendedRadius,
    );
    camera.position.set(...initCam.pos);
    controls.target.set(...initCam.target);
    stateRef.current.camTargetPos.set(...initCam.pos);
    stateRef.current.camTargetOrbit.set(...initCam.target);
    controls.update();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Coalesced On-Demand Render Loop with Software WebGL afterDraw Pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        const st = stateRef.current;
        const activeAssembly = sceneRefs.current?.assembly;

        // Smooth exponential damping for exploded assembly separation
        let needsAnotherFrame = false;
        const expDiff = Math.abs(st.explodeCurrent - st.explodeTarget);
        if (expDiff > 0.0015 && activeAssembly) {
          st.explodeCurrent = THREE.MathUtils.damp(st.explodeCurrent, st.explodeTarget, 9, dt);
          for (const target of activeAssembly.explodeTargets) {
            _offsetVec.copy(target.offset).multiplyScalar(st.explodeCurrent);
            target.object.position.copy(target.basePos).add(_offsetVec);
          }
          needsAnotherFrame = true;
        } else if (expDiff > 0 && activeAssembly) {
          st.explodeCurrent = st.explodeTarget;
          for (const target of activeAssembly.explodeTargets) {
            _offsetVec.copy(target.offset).multiplyScalar(st.explodeCurrent);
            target.object.position.copy(target.basePos).add(_offsetVec);
          }
        }

        // Smooth exponential damping for scripted camera preset transitions
        if (st.camAnimActive) {
          const factor = 1 - Math.exp(-7.5 * dt);
          camera.position.lerp(st.camTargetPos, factor);
          controls.target.lerp(st.camTargetOrbit, factor);
          if (
            camera.position.distanceTo(st.camTargetPos) < 0.015 &&
            controls.target.distanceTo(st.camTargetOrbit) < 0.015
          ) {
            camera.position.copy(st.camTargetPos);
            controls.target.copy(st.camTargetOrbit);
            st.camAnimActive = false;
          } else {
            needsAnotherFrame = true;
          }
        }

        const dampingChanged = controls.update();
        if (dampingChanged && controls.enableDamping) {
          needsAnotherFrame = true;
        }

        // Continuous cyclic elastic deflection motion (zero per-frame allocations)
        if (activeAssembly) {
          if (st.animateDeflection) {
            st.deflectAnimTime += dt;
            const phase = 0.15 + 1.2 * (0.5 - 0.5 * Math.cos(st.deflectAnimTime * 2.4));
            activeAssembly.updateDeflection(phase);
            st.lastAppliedPhase = phase;
            needsAnotherFrame = true;
          } else if (Math.abs(st.lastAppliedPhase - 1.0) > 0.001) {
            activeAssembly.updateDeflection(1.0);
            st.lastAppliedPhase = 1.0;
          }
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsAnotherFrame) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    };

    const onControlStart = () => {
      stateRef.current.camAnimActive = false;
    };
    const onControlChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    // Raycasting on layer 1 for component inspection
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let downX = 0;
    let downY = 0;
    let lastHoverCheck = 0;

    const pickInspectableHit = (
      hits: THREE.Intersection[],
      concreteMeshes: THREE.Mesh[],
      viewMode: ViewMode,
    ): THREE.Intersection | null => {
      const visibleHits = hits.filter((hit) => {
        let cur: THREE.Object3D | null = hit.object;
        while (cur) {
          if (!cur.visible) return false;
          cur = cur.parent;
        }
        return true;
      });
      if (visibleHits.length === 0) return null;
      if (viewMode === 'xray' && concreteMeshes.length > 0) {
        const concreteSet = new Set<THREE.Object3D>(concreteMeshes);
        const innerHit = visibleHits.find((hit) => {
          let cur: THREE.Object3D | null = hit.object;
          while (cur) {
            if (concreteSet.has(cur)) return false;
            cur = cur.parent;
          }
          return true;
        });
        if (innerHit) return innerHit;
      }
      return visibleHits[0];
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 55) return;
      lastHoverCheck = now;
      const activeAssembly = sceneRefs.current?.assembly;
      if (!activeAssembly) return;

      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointer, camera);
      const hits = raycaster.intersectObjects(activeAssembly.inspectables, true);
      const picked = pickInspectableHit(
        hits,
        activeAssembly.concreteMeshes,
        stateRef.current.viewMode,
      );
      renderer.domElement.style.cursor = picked ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return; // Ignore orbit drag
      const activeAssembly = sceneRefs.current?.assembly;
      if (!activeAssembly) return;

      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointer, camera);
      const hits = raycaster.intersectObjects(activeAssembly.inspectables, true);
      const picked = pickInspectableHit(
        hits,
        activeAssembly.concreteMeshes,
        stateRef.current.viewMode,
      );
      if (picked) {
        const info = picked.object.userData.partInfo as InspectedPartInfo | undefined;
        stateRef.current.onSelectPart(info ?? null);
      } else {
        stateRef.current.onSelectPart(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    sceneRefs.current = {
      renderer,
      scene,
      camera,
      controls,
      mats,
      assembly: initialAssembly,
      shadowDisc,
      floorMesh,
      requestRender,
      isSoftwareGl,
    };

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      if (sceneRefs.current?.assembly) {
        sceneRefs.current.assembly.disposables.forEach((g) => g.dispose());
        sceneRefs.current.assembly.localMaterials.forEach((m) => m.dispose());
        sceneRefs.current.assembly.localTextures.forEach((t) => t.dispose());
      }
      floorGeo.dispose();
      shadowGeo.dispose();
      mats.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current = null;
    };
  }, []);

  // Rebuild procedural structure when engineering params change
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const prevAssembly = refs.assembly;
    const prevStructureType = prevAssembly?.root.userData.structureType;

    if (prevAssembly) {
      refs.scene.remove(prevAssembly.root);
      prevAssembly.disposables.forEach((g) => g.dispose());
      prevAssembly.localMaterials.forEach((m) => m.dispose());
      prevAssembly.localTextures.forEach((t) => t.dispose());
    }

    const nextAssembly = buildConcreteAssembly(params, analysis, refs.mats);
    nextAssembly.root.userData.structureType = params.structureType;

    // Apply current explode immediately so geometry rebuild doesn't jump
    const exp = stateRef.current.explodeCurrent;
    for (const target of nextAssembly.explodeTargets) {
      _offsetVec.copy(target.offset).multiplyScalar(exp);
      target.object.position.copy(target.basePos).add(_offsetVec);
    }

    if (nextAssembly.sfdOverlayGroup) {
      nextAssembly.sfdOverlayGroup.visible = stateRef.current.show3dSfd;
    }
    if (nextAssembly.bmdOverlayGroup) {
      nextAssembly.bmdOverlayGroup.visible = stateRef.current.show3dBmd;
    }
    if (nextAssembly.stressOverlayGroup) {
      nextAssembly.stressOverlayGroup.visible = stateRef.current.show3dStress;
    }
    if (stateRef.current.animateDeflection) {
      const phase = 0.15 + 1.2 * (0.5 - 0.5 * Math.cos(stateRef.current.deflectAnimTime * 2.4));
      nextAssembly.updateDeflection(phase);
      stateRef.current.lastAppliedPhase = phase;
    } else {
      nextAssembly.updateDeflection(1.0);
      stateRef.current.lastAppliedPhase = 1.0;
    }

    refs.scene.add(nextAssembly.root);
    refs.assembly = nextAssembly;

    // Update stress shader uniforms
    refs.mats.stressUniforms.uUtilization.value = analysis.utilization;
    refs.mats.stressUniforms.uNeutralRatio.value = Math.min(0.85, analysis.neutralAxisMm / Math.max(100, params.depthMm));
    refs.mats.stressUniforms.uStructureKind.value =
      params.structureType === 'beam'
        ? 0
        : params.structureType === 'column'
          ? 1
          : params.structureType === 'slab'
            ? 2
            : 3;
    refs.mats.stressUniforms.uCrackIntensity.value =
      analysis.mu > analysis.mcr ? Math.min(1, (analysis.mu - analysis.mcr) / Math.max(10, analysis.phiMn)) : 0;
    refs.mats.stressUniforms.uSupportKind.value =
      params.beamSupport === 'cantilever' ? 1 : params.beamSupport === 'continuous' ? 2 : 0;
    refs.mats.stressUniforms.uHalfSpan.value = Math.max(0.8, params.spanM / 2);
    refs.mats.stressUniforms.uHalfHeight.value =
      params.structureType === 'column'
        ? Math.max(0.12, params.widthMm / 2000)
        : Math.max(0.08, params.depthMm / 2000);

    // Subtle concrete mix tone shift with f'c (higher strength = denser, cooler gray)
    const fcNorm = (params.fc - 25) / 35;
    const baseHex = new THREE.Color().setRGB(
      0.84 - fcNorm * 0.1,
      0.85 - fcNorm * 0.08,
      0.86 - fcNorm * 0.05,
    );
    refs.mats.concreteMain.color.copy(baseHex);

    // Smoothly re-frame camera when switching structure type
    if (prevStructureType && prevStructureType !== params.structureType) {
      const nextCam = getCameraCoordinates('iso', params.structureType, nextAssembly.recommendedRadius);
      stateRef.current.camTargetPos.set(...nextCam.pos);
      stateRef.current.camTargetOrbit.set(...nextCam.target);
      stateRef.current.camAnimActive = true;
    }

    refs.requestRender();
  }, [params, analysis]);

  // Update ViewMode (Solid / X-Ray / Stress Heatmap) & 3D Diagram Overlays
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const cMat = refs.mats.concreteMain;
    if (viewMode === 'xray') {
      cMat.transparent = true;
      cMat.opacity = 0.24;
      cMat.depthWrite = false;
      refs.mats.stressUniforms.uStressMode.value = 0;
    } else if (viewMode === 'stress') {
      cMat.transparent = false;
      cMat.opacity = 1.0;
      cMat.depthWrite = true;
      refs.mats.stressUniforms.uStressMode.value = 1;
    } else {
      cMat.transparent = false;
      cMat.opacity = 1.0;
      cMat.depthWrite = true;
      refs.mats.stressUniforms.uStressMode.value = 0;
    }
    cMat.needsUpdate = true;

    if (refs.assembly?.sfdOverlayGroup) {
      refs.assembly.sfdOverlayGroup.visible = show3dSfd;
    }
    if (refs.assembly?.bmdOverlayGroup) {
      refs.assembly.bmdOverlayGroup.visible = show3dBmd;
    }
    if (refs.assembly?.stressOverlayGroup) {
      refs.assembly.stressOverlayGroup.visible = show3dStress;
    }

    refs.requestRender();
  }, [viewMode, show3dSfd, show3dBmd, show3dStress, animateDeflection]);

  // Trigger smooth explode animation
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.requestRender();
  }, [explodeFactor]);

  // Trigger damped camera preset transition
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || !refs.assembly || cameraTrigger === 0) return;
    const coords = getCameraCoordinates(
      cameraPreset,
      params.structureType,
      refs.assembly.recommendedRadius,
    );
    _targetCamPos.set(...coords.pos);
    _targetOrbit.set(...coords.target);
    stateRef.current.camTargetPos.copy(_targetCamPos);
    stateRef.current.camTargetOrbit.copy(_targetOrbit);
    stateRef.current.camAnimActive = true;
    refs.requestRender();
  }, [cameraPreset, cameraTrigger, params.structureType]);

  // Update Studio Light / Dark Blueprint Theme
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const bgHex = darkTheme ? 0x111720 : 0xf3f5f7;
    (refs.scene.background as THREE.Color).setHex(bgHex);
    if (refs.scene.fog instanceof THREE.FogExp2) {
      refs.scene.fog.color.setHex(bgHex);
    }
    updateFloorTheme(refs.mats, refs.renderer.capabilities.getMaxAnisotropy(), darkTheme);
    refs.requestRender();
  }, [darkTheme]);

  // Export clean PNG snapshot
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || exportTrigger === 0) return;
    refs.renderer.render(refs.scene, refs.camera);
    const dataUrl = refs.renderer.domElement.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `ferrostruct-${params.structureType}-fc${params.fc}.png`;
    link.href = dataUrl;
    link.click();
  }, [exportTrigger, params.structureType, params.fc]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/90 text-slate-100 p-6">
          <div className="max-w-md border border-slate-700 bg-slate-800 p-6">
            <h2 className="font-display text-lg font-semibold">3D Viewport Suspended</h2>
            <p className="mt-2 text-sm text-slate-300">
              WebGL rendering context was interrupted. Restore hardware acceleration or reload the studio to continue inspecting structural reinforcement.
            </p>
          </div>
        </div>
      )}
    </div>
  );
});
