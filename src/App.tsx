import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  HelpCircle,
  Moon,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { ConcreteViewport, ConcreteViewportHandle } from './components/ConcreteViewport';
import { ControlDock } from './components/ControlDock';
import { DesignReportModal } from './components/DesignReportModal';
import { HowToUseModal } from './components/HowToUseModal';
import {
  analyzeConcreteStructure,
  CameraPreset,
  ConcreteParams,
  DEFAULT_PARAMS_BY_TYPE,
  InspectedPartInfo,
  OptimizationOutcome,
  optimizeConcreteDesign,
  ViewMode,
} from './engineering/concreteDesign';

export default function App() {
  const viewportRef = useRef<ConcreteViewportHandle | null>(null);

  const [params, setParams] = useState<ConcreteParams>(DEFAULT_PARAMS_BY_TYPE.beam);
  const [viewMode, setViewMode] = useState<ViewMode>('xray');
  const [explodeFactor, setExplodeFactor] = useState<number>(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');
  const [cameraTrigger, setCameraTrigger] = useState<number>(0);
  const [exportTrigger, setExportTrigger] = useState<number>(0);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [darkTheme, setDarkTheme] = useState<boolean>(false);
  const [animateDeflection, setAnimateDeflection] = useState<boolean>(true);
  const [show3dSfd, setShow3dSfd] = useState<boolean>(true);
  const [show3dBmd, setShow3dBmd] = useState<boolean>(true);
  const [show3dStress, setShow3dStress] = useState<boolean>(true);
  const [selectedPart, setSelectedPart] = useState<InspectedPartInfo | null>(null);
  const [reportOpen, setReportOpen] = useState<boolean>(false);
  const [howToUseOpen, setHowToUseOpen] = useState<boolean>(false);
  const [reportSnapshot, setReportSnapshot] = useState<string | null>(null);
  const [optimizationBanner, setOptimizationBanner] = useState<OptimizationOutcome | null>(null);

  const analysis = useMemo(() => analyzeConcreteStructure(params), [params]);
  const isIS = params.designCode === 'IS456';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkTheme);
  }, [darkTheme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.key === 'h' || e.key === 'H') && !reportOpen && !howToUseOpen) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reportOpen, howToUseOpen]);

  const handleReset = () => {
    setParams({
      ...DEFAULT_PARAMS_BY_TYPE[params.structureType],
      designCode: params.designCode,
      fy: params.designCode === 'IS456' ? 500 : 420,
    });
    setExplodeFactor(0);
    setViewMode('xray');
    setAnimateDeflection(true);
    setShow3dSfd(true);
    setShow3dBmd(true);
    setShow3dStress(true);
    setCameraPreset('iso');
    setCameraTrigger((t) => t + 1);
    setSelectedPart(null);
    setOptimizationBanner(null);
  };

  const handleOptimize = () => {
    const outcome = optimizeConcreteDesign(params);
    setParams(outcome.params);
    setOptimizationBanner(outcome);
    setSelectedPart(null);
  };

  const handleSelectCamera = (preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraTrigger((t) => t + 1);
  };

  const handleOpenReport = () => {
    const snap = viewportRef.current?.captureSnapshot() ?? null;
    setReportSnapshot(snap);
    setReportOpen(true);
  };

  const isFail =
    analysis.designStatus === 'Over-Stressed' || analysis.designStatus === 'Under-Reinforced';
  const isWarn =
    analysis.designStatus === 'High Utilization' || analysis.designStatus === 'Durability Warning';

  return (
    <main className="relative w-screen h-screen overflow-hidden select-none bg-[#f3f5f7] dark:bg-[#111720] text-[#1c1e21] dark:text-slate-100">
      {/* Full-bleed WebGL Canvas Container */}
      <div className="no-print w-full h-full">
        <ConcreteViewport
          ref={viewportRef}
          params={params}
          analysis={analysis}
          viewMode={viewMode}
          explodeFactor={explodeFactor}
          cameraPreset={cameraPreset}
          cameraTrigger={cameraTrigger}
          darkTheme={darkTheme}
          animateDeflection={animateDeflection}
          show3dSfd={show3dSfd}
          show3dBmd={show3dBmd}
          show3dStress={show3dStress}
          onSelectPart={setSelectedPart}
          exportTrigger={exportTrigger}
        />
      </div>

      {/* Top Engineering Spec Header (Docusaurus light palette, unboxed typography) */}
      <header className="no-print fixed top-4 left-5 right-5 z-10 flex items-start justify-between gap-6 pointer-events-none">
        <div className="pointer-events-auto max-w-3xl">
          <div className="flex items-baseline gap-3">
            <h1 className="font-display text-lg font-bold tracking-tight text-[#1c1e21] dark:text-slate-50 whitespace-nowrap">
              FerroStruct
            </h1>
            <span className="text-xs text-[#525860] dark:text-slate-400 whitespace-nowrap">
              {isIS ? 'IS 456:2000 Concrete Design Studio' : 'ACI 318-19 Concrete Design Studio'}
            </span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#525860] dark:text-slate-300 font-mono-tabular">
            <span>{isIS ? `M${params.fc}` : `f'c ${params.fc} MPa`}</span>
            <span aria-hidden="true" className="text-[#dadde1] dark:text-slate-600">·</span>
            <span>{isIS ? `Fe ${params.fy}` : `fy ${params.fy} MPa`}</span>
            {isIS && (
              <>
                <span aria-hidden="true" className="text-[#dadde1] dark:text-slate-600">·</span>
                <span>{params.exposure} ({params.coverMm}mm)</span>
              </>
            )}
            {params.structureType === 'beam' && params.beamSupport !== 'simply_supported' && (
              <>
                <span aria-hidden="true" className="text-[#dadde1] dark:text-slate-600">·</span>
                <span className="capitalize">{params.beamSupport}</span>
              </>
            )}
            {params.pointLoadKn > 0 && (
              <>
                <span aria-hidden="true" className="text-[#dadde1] dark:text-slate-600">·</span>
                <span>
                  Pu1 {params.pointLoadKn} kN{params.pointLoad2Kn > 0 ? ` + Pu2 ${params.pointLoad2Kn} kN` : ''}
                </span>
              </>
            )}
            {params.torsionKnm > 0 && params.structureType === 'beam' && (
              <>
                <span aria-hidden="true" className="text-[#dadde1] dark:text-slate-600">·</span>
                <span>Tu {params.torsionKnm} kN·m</span>
              </>
            )}
            {analysis.isDoublyActive && (
              <>
                <span aria-hidden="true" className="text-[#dadde1] dark:text-slate-600">·</span>
                <span className="text-[#2e8555] dark:text-emerald-400 font-semibold">Doubly</span>
              </>
            )}
            <span aria-hidden="true" className="text-[#dadde1] dark:text-slate-600">·</span>
            <span>{isIS ? `Mu,cap ${analysis.phiMn} kN·m` : `φMn ${analysis.phiMn} kN·m`}</span>
            <span aria-hidden="true" className="text-[#dadde1] dark:text-slate-600">·</span>
            <span>Util {(analysis.utilization * 100).toFixed(0)}%</span>
            <span aria-hidden="true" className="text-[#dadde1] dark:text-slate-600">·</span>
            <span>₹{analysis.estimate.estimatedCostInr.toLocaleString('en-IN')}</span>
            <span aria-hidden="true" className="text-[#dadde1] dark:text-slate-600">·</span>
            <span
              className={`inline-flex items-center gap-1 font-sans font-semibold ${
                isFail
                  ? 'text-[#b31b1b] dark:text-red-400'
                  : isWarn
                    ? 'text-[#945400] dark:text-amber-400'
                    : 'text-[#1b7f37] dark:text-emerald-400'
              }`}
            >
              {isFail || isWarn ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{analysis.designStatus}</span>
            </span>
          </div>

          {/* Cost Optimization Feedback Banner */}
          {optimizationBanner && (
            <div className="mt-2.5 max-w-lg bg-[#e6f6e6] dark:bg-[#132a1d] border border-[#a3d9a5] dark:border-emerald-700 rounded-md px-3.5 py-2 shadow-sm flex items-start justify-between gap-3">
              <div className="flex items-start gap-2 text-xs text-[#1b7f37] dark:text-emerald-300">
                <Sparkles className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold">
                    {optimizationBanner.savingsPercent > 0
                      ? `Optimized for Lowest Cost — Saved ${optimizationBanner.savingsPercent}% (₹${optimizationBanner.previousCostInr.toLocaleString('en-IN')} → ₹${optimizationBanner.optimizedCostInr.toLocaleString('en-IN')})`
                      : `Design Checked & Optimized (₹${optimizationBanner.optimizedCostInr.toLocaleString('en-IN')})`}
                  </div>
                  <div className="text-[11px] font-mono-tabular mt-0.5 opacity-90">
                    {optimizationBanner.summary}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOptimizationBanner(null)}
                aria-label="Dismiss optimization summary"
                className="p-0.5 text-[#1b7f37] dark:text-emerald-300 hover:opacity-75 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Click-to-Inspect Component Readout */}
          {selectedPart && (
            <div className="mt-3 max-w-sm bg-white/95 dark:bg-[#151b24]/95 border border-[#dadde1] dark:border-slate-700 rounded-md px-3.5 py-2.5 shadow-md">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-medium text-[#2e8555] dark:text-emerald-400">
                      {selectedPart.category}
                    </span>
                    {selectedPart.status && (
                      <span
                        className={`text-[10px] font-mono-tabular font-semibold uppercase px-1.5 py-0.5 rounded ${
                          selectedPart.status === 'pass'
                            ? 'bg-[#e6f6ec] text-[#1b7f37] dark:bg-emerald-950/60 dark:text-emerald-300'
                            : selectedPart.status === 'warning'
                              ? 'bg-[#fff8e6] text-[#945400] dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-[#ffebec] text-[#b31b1b] dark:bg-red-950/60 dark:text-red-300'
                        }`}
                      >
                        {selectedPart.status === 'pass'
                          ? 'PASS'
                          : selectedPart.status === 'warning'
                            ? 'CHECK'
                            : 'FAIL'}
                      </span>
                    )}
                  </div>
                  <div className="font-display text-sm font-semibold text-[#1c1e21] dark:text-slate-50 mt-0.5">
                    {selectedPart.name}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPart(null)}
                  aria-label="Close component inspection"
                  className="p-1 text-[#606770] hover:text-[#1c1e21] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="mt-1 text-xs font-mono-tabular text-[#1c1e21] dark:text-slate-300">
                {selectedPart.materialSpec}
              </div>
              {(selectedPart.clause || selectedPart.checkSummary) && (
                <div className="mt-1.5 px-2 py-1 rounded bg-[#f6f7f8] dark:bg-[#1c2430] border border-[#dadde1]/70 dark:border-slate-700/70 text-[11px] font-mono-tabular text-[#1c1e21] dark:text-slate-200 space-y-0.5">
                  {selectedPart.clause && (
                    <div className="text-[#2e8555] dark:text-emerald-400 font-semibold">
                      {selectedPart.clause}
                    </div>
                  )}
                  {selectedPart.checkSummary && <div>{selectedPart.checkSummary}</div>}
                </div>
              )}
              <p className="mt-1.5 text-xs text-[#525860] dark:text-slate-400 leading-relaxed">
                {selectedPart.role}
              </p>
            </div>
          )}
        </div>

        {/* Top-Right Utility Actions */}
        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setHowToUseOpen(true)}
            title="How to Use FerroStruct Studio"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white/95 dark:bg-[#151b24]/95 text-[#1c1e21] dark:text-slate-200 border border-[#dadde1] dark:border-slate-700 rounded-md hover:border-[#2e8555] hover:text-[#2e8555] dark:hover:border-emerald-500 whitespace-nowrap cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#2e8555]" />
            <span>How to Use</span>
          </button>
          <button
            type="button"
            onClick={handleOpenReport}
            title="Generate Printable Engineering Design Report"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#2e8555] text-white rounded-md hover:bg-[#256f46] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Design Report</span>
          </button>
          <button
            type="button"
            onClick={() => setDarkTheme((d) => !d)}
            title={darkTheme ? 'Switch to Docusaurus Light' : 'Switch to Blueprint Dark'}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white/95 dark:bg-[#151b24]/95 text-[#1c1e21] dark:text-slate-200 border border-[#dadde1] dark:border-slate-700 rounded-md hover:border-[#bcc0c4] dark:hover:border-slate-500 whitespace-nowrap cursor-pointer"
          >
            {darkTheme ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{darkTheme ? 'Light' : 'Dark'}</span>
          </button>
          <button
            type="button"
            onClick={() => setExportTrigger((n) => n + 1)}
            title="Export 3D Viewport PNG"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white/95 dark:bg-[#151b24]/95 text-[#1c1e21] dark:text-slate-200 border border-[#dadde1] dark:border-slate-700 rounded-md hover:border-[#bcc0c4] dark:hover:border-slate-500 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export PNG</span>
          </button>
        </div>
      </header>

      {/* Collapsible Bottom Control Dock */}
      <ControlDock
        params={params}
        analysis={analysis}
        viewMode={viewMode}
        explodeFactor={explodeFactor}
        cameraPreset={cameraPreset}
        collapsed={dockCollapsed}
        animateDeflection={animateDeflection}
        show3dSfd={show3dSfd}
        show3dBmd={show3dBmd}
        show3dStress={show3dStress}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        onToggleAnimateDeflection={() => setAnimateDeflection((v) => !v)}
        onToggle3dSfd={() => setShow3dSfd((v) => !v)}
        onToggle3dBmd={() => setShow3dBmd((v) => !v)}
        onToggle3dStress={() => setShow3dStress((v) => !v)}
        onChangeParams={(next) => {
          setParams(next);
          setSelectedPart(null);
          setOptimizationBanner(null);
        }}
        onChangeViewMode={setViewMode}
        onChangeExplode={setExplodeFactor}
        onSelectCamera={handleSelectCamera}
        onOptimize={handleOptimize}
        onReset={handleReset}
      />

      {/* In-Page How to Use Dialog */}
      <HowToUseModal open={howToUseOpen} onClose={() => setHowToUseOpen(false)} />

      {/* Docusaurus-Styled Printable PDF Design Report Modal */}
      <DesignReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        params={params}
        analysis={analysis}
        snapshotUrl={reportSnapshot}
        viewMode={viewMode}
      />
    </main>
  );
}
