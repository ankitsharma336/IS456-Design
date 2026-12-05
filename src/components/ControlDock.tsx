import { useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  FolderOpen,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  ACI_STEEL_GRADES,
  BeamSupportType,
  CameraPreset,
  ColumnRestraint,
  ColumnTieType,
  ConcreteParams,
  DEFAULT_PARAMS_BY_TYPE,
  DesignCode,
  DoublyReinforcedMode,
  ExposureCondition,
  IS456_CONCRETE_GRADES,
  IS456_EXPOSURE_TABLE,
  IS456_STEEL_GRADES,
  StructuralAnalysisResult,
  StructureType,
  ViewMode,
} from '../engineering/concreteDesign';
import { EngineeringCharts } from './EngineeringCharts';

type DockTab = 'structure' | 'reinforcement' | 'analysis' | 'display';

interface ControlDockProps {
  params: ConcreteParams;
  analysis: StructuralAnalysisResult;
  viewMode: ViewMode;
  explodeFactor: number;
  cameraPreset: CameraPreset;
  collapsed: boolean;
  animateDeflection: boolean;
  show3dSfd: boolean;
  show3dBmd: boolean;
  show3dStress: boolean;
  onToggleCollapse: () => void;
  onToggleAnimateDeflection: () => void;
  onToggle3dSfd: () => void;
  onToggle3dBmd: () => void;
  onToggle3dStress: () => void;
  onChangeParams: (next: ConcreteParams) => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onChangeExplode: (val: number) => void;
  onSelectCamera: (preset: CameraPreset) => void;
  onOptimize: () => void;
  onReset: () => void;
}

const STRUCTURE_OPTIONS: Array<{ id: StructureType; label: string }> = [
  { id: 'beam', label: 'RC Beam' },
  { id: 'column', label: 'Column & Footing' },
  { id: 'slab', label: 'Flat Slab' },
  { id: 'wall', label: 'Retaining Wall' },
];

const BEAM_SUPPORTS: Array<{ id: BeamSupportType; label: string }> = [
  { id: 'simply_supported', label: 'Simply Supp.' },
  { id: 'cantilever', label: 'Cantilever' },
  { id: 'continuous', label: 'Continuous (End)' },
];

const BAR_SIZES = [12, 16, 20, 25, 32];
const STIRRUP_SIZES = [8, 10, 12];
const EXPOSURES: ExposureCondition[] = ['Mild', 'Moderate', 'Severe', 'Very Severe', 'Extreme'];

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'iso', label: 'Isometric' },
  { id: 'section', label: 'Cross-Section' },
  { id: 'elevation', label: 'Elevation' },
  { id: 'plan', label: 'Plan' },
  { id: 'detail', label: 'Rebar Detail' },
];

export function ControlDock({
  params,
  analysis,
  viewMode,
  explodeFactor,
  cameraPreset,
  collapsed,
  animateDeflection,
  show3dSfd,
  show3dBmd,
  show3dStress,
  onToggleCollapse,
  onToggleAnimateDeflection,
  onToggle3dSfd,
  onToggle3dBmd,
  onToggle3dStress,
  onChangeParams,
  onChangeViewMode,
  onChangeExplode,
  onSelectCamera,
  onOptimize,
  onReset,
}: ControlDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('structure');
  const [showDiagrams, setShowDiagrams] = useState<boolean>(false);
  const [presetMsg, setPresetMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isIS = params.designCode === 'IS456';

  const update = <K extends keyof ConcreteParams>(key: K, value: ConcreteParams[K]) => {
    onChangeParams({ ...params, [key]: value });
  };

  const selectStructure = (type: StructureType) => {
    const base = DEFAULT_PARAMS_BY_TYPE[type];
    onChangeParams({
      ...base,
      designCode: params.designCode,
      fy: params.designCode === 'IS456' ? 500 : 420,
    });
  };

  const switchCode = (code: DesignCode) => {
    if (code === params.designCode) return;
    const validFy = code === 'IS456' ? (IS456_STEEL_GRADES.includes(params.fy) ? params.fy : 500) : 420;
    onChangeParams({
      ...params,
      designCode: code,
      fy: validFy,
    });
  };

  const selectExposure = (exposure: ExposureCondition) => {
    const spec = IS456_EXPOSURE_TABLE[exposure];
    const adjCover =
      (exposure === 'Severe' || exposure === 'Very Severe') && params.fc >= 35
        ? spec.minCoverMm - 5
        : spec.minCoverMm;
    onChangeParams({
      ...params,
      exposure,
      coverMm: adjCover,
      fc: Math.max(params.fc, spec.minConcreteGradeMpa),
    });
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(params, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ferrostruct-${params.structureType}-M${params.fc}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setPresetMsg('Preset exported as JSON.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<ConcreteParams>;
        const st: StructureType =
          parsed.structureType && ['beam', 'column', 'slab', 'wall'].includes(parsed.structureType)
            ? parsed.structureType
            : params.structureType;
        onChangeParams({
          ...DEFAULT_PARAMS_BY_TYPE[st],
          ...parsed,
          structureType: st,
        });
        setPresetMsg(`Loaded ${file.name}`);
      } catch {
        setPresetMsg('Invalid JSON preset file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const loadMeta = (() => {
    switch (params.structureType) {
      case 'beam':
        return {
          udlLabel: 'UDL wu',
          udlUnit: 'kN/m',
          udlMin: 0,
          udlMax: 120,
          udlStep: 2,
          ptLabel: 'Point Load Pu1',
          ptMax: 220,
        };
      case 'column':
        return {
          udlLabel: 'Axial Load Pu',
          udlUnit: 'kN',
          udlMin: 400,
          udlMax: 6500,
          udlStep: 50,
          ptLabel: 'Lateral Pt Load',
          ptMax: 120,
        };
      case 'slab':
        return {
          udlLabel: 'Area Load wu',
          udlUnit: 'kN/m²',
          udlMin: 4,
          udlMax: 36,
          udlStep: 1,
          ptLabel: 'Wheel Pt Load 1',
          ptMax: 120,
        };
      case 'wall':
        return {
          udlLabel: 'Soil γ',
          udlUnit: 'kN/m³',
          udlMin: 14,
          udlMax: 24,
          udlStep: 0.5,
          ptLabel: 'Surcharge q',
          ptMax: 40,
        };
    }
  })();

  const spanMeta = (() => {
    switch (params.structureType) {
      case 'beam':
        return { label: 'Clear Span L', min: 3.2, max: 9.0, step: 0.2 };
      case 'column':
        return { label: 'Clear Height H', min: 2.6, max: 6.0, step: 0.2 };
      case 'slab':
        return { label: 'Bay Span L', min: 3.2, max: 6.4, step: 0.2 };
      case 'wall':
        return { label: 'Stem Height H', min: 2.6, max: 6.0, step: 0.2 };
    }
  })();

  const steelGrades = isIS ? IS456_STEEL_GRADES : ACI_STEEL_GRADES;
  const hasDiagrams = params.structureType === 'beam' || params.structureType === 'column';

  return (
    <div
      className={`no-print fixed bottom-4 left-1/2 z-20 w-[min(1280px,96vw)] -translate-x-1/2 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none ${
        collapsed ? 'translate-y-[calc(100%-30px)]' : 'translate-y-0'
      }`}
    >
      {/* Collapse / Expand Drawer Handle */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          title="Toggle Engineering Controls (H)"
          className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-1 text-xs font-medium bg-[#ffffff] dark:bg-[#19202b] text-[#1c1e21] dark:text-slate-200 border border-b-0 border-[#dadde1] dark:border-slate-700 rounded-t-md shadow-sm hover:text-[#2e8555] dark:hover:text-white focus-visible:outline-2 focus-visible:outline-[#2e8555] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{collapsed ? 'Show Controls' : 'Hide Controls'}</span>
        </button>
      </div>

      {/* Main Unified Bottom Control Dock */}
      <div className="pointer-events-auto bg-[#ffffff]/97 dark:bg-[#151b24]/96 text-[#1c1e21] dark:text-slate-100 border border-[#dadde1] dark:border-slate-700/90 rounded-lg shadow-lg overflow-hidden">
        {/* Top Tab Navigation + Quick Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2 bg-[#f6f7f8] dark:bg-[#1a222d] border-b border-[#dadde1] dark:border-slate-800">
          <div className="flex items-center gap-1 bg-[#ebedf0] dark:bg-slate-800/80 p-0.5 rounded-md">
            {(
              [
                { id: 'structure', label: 'Code & Mix', icon: Box },
                { id: 'reinforcement', label: 'Section & Rebar', icon: Sliders },
                { id: 'analysis', label: 'Loads & Checks', icon: Activity },
                { id: 'display', label: 'Cutaway & View', icon: Camera },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#222b38] text-[#2e8555] dark:text-emerald-400 shadow-xs'
                      : 'text-[#525860] dark:text-slate-400 hover:text-[#1c1e21] dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {/* Code Switcher */}
            <div className="flex items-center gap-0.5 bg-[#ebedf0] dark:bg-slate-800/80 p-0.5 rounded-md">
              {(
                [
                  { id: 'IS456', label: 'IS 456', full: 'IS 456:2000' },
                  { id: 'ACI318', label: 'ACI 318', full: 'ACI 318-19' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.full}
                  onClick={() => switchCode(c.id)}
                  className={`px-2 py-1 text-[11px] font-mono-tabular font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    params.designCode === c.id
                      ? 'bg-[#1c1e21] dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'text-[#525860] dark:text-slate-300 hover:text-[#1c1e21] dark:hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="hidden xl:flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#606770] dark:text-slate-400 shrink-0" />
              <label htmlFor="quick-explode" className="text-xs text-[#525860] dark:text-slate-300 whitespace-nowrap">
                Explode
              </label>
              <input
                id="quick-explode"
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(explodeFactor * 100)}
                onChange={(e) => onChangeExplode(Number(e.target.value) / 100)}
                className="studio-slider w-14 bg-[#dadde1] dark:bg-slate-700"
              />
              <span className="font-mono-tabular text-xs text-[#1c1e21] dark:text-slate-300 w-8 text-right">
                {Math.round(explodeFactor * 100)}%
              </span>
            </div>

            <div className="hidden sm:flex items-center gap-0.5 bg-[#ebedf0] dark:bg-slate-800/80 p-0.5 rounded-md">
              {(
                [
                  { id: 'solid', label: 'Solid' },
                  { id: 'xray', label: 'X-Ray' },
                  { id: 'stress', label: 'Stress' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeViewMode(m.id)}
                  className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === m.id
                      ? 'bg-[#2e8555] text-white'
                      : 'text-[#525860] dark:text-slate-300 hover:text-[#1c1e21] dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleAnimateDeflection}
              title={animateDeflection ? 'Pause continuous 3D deflection motion' : 'Play continuous 3D deflection motion'}
              className={`hidden lg:flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                animateDeflection
                  ? 'bg-[#eef9fd] text-[#0c5460] border-[#b6e3f4] dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-700'
                  : 'bg-[#f6f7f8] text-[#525860] border-[#dadde1] dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
              }`}
            >
              {animateDeflection ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>Motion</span>
            </button>

            <div className="hidden md:flex items-center gap-0.5 bg-[#ebedf0] dark:bg-slate-800/80 p-0.5 rounded-md">
              <button
                type="button"
                aria-pressed={show3dSfd}
                onClick={onToggle3dSfd}
                title="Toggle 3D Shear Force Diagram (SFD)"
                className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  show3dSfd
                    ? 'bg-[#2e8555] text-white'
                    : 'text-[#525860] dark:text-slate-300 hover:text-[#1c1e21] dark:hover:text-white'
                }`}
              >
                SFD
              </button>
              <button
                type="button"
                aria-pressed={show3dBmd}
                onClick={onToggle3dBmd}
                title="Toggle 3D Bending Moment Diagram (BMD)"
                className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  show3dBmd
                    ? 'bg-[#d93829] text-white'
                    : 'text-[#525860] dark:text-slate-300 hover:text-[#1c1e21] dark:hover:text-white'
                }`}
              >
                BMD
              </button>
              <button
                type="button"
                aria-pressed={show3dStress}
                onClick={onToggle3dStress}
                title="Toggle 3D Stress Block / Bearing Diagram"
                className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  show3dStress
                    ? 'bg-[#246bb8] text-white'
                    : 'text-[#525860] dark:text-slate-300 hover:text-[#1c1e21] dark:hover:text-white'
                }`}
              >
                3D Stress
              </button>
            </div>

            <button
              type="button"
              onClick={onOptimize}
              title={
                isIS
                  ? 'Find lowest concrete + steel cost configuration passing all IS 456:2000 checks'
                  : 'Switches to IS 456:2000 and sizes lowest concrete + steel cost section'
              }
              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[#e6f6e6] hover:bg-[#d1efd1] text-[#1b7f37] border border-[#a3d9a5] dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-700 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isIS ? 'Optimize' : 'Optimize (→ IS 456)'}</span>
            </button>
          </div>
        </div>

        {/* Active Tab Body */}
        <div className="px-4 py-3">
          {activeTab === 'structure' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
              <div className="md:col-span-4 space-y-2">
                <div>
                  <div className="text-xs font-medium text-[#525860] dark:text-slate-400 mb-1">
                    Structural Element
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {STRUCTURE_OPTIONS.map((opt) => {
                      const active = params.structureType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => selectStructure(opt.id)}
                          className={`px-2 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-[#2e8555] text-white border-[#2e8555]'
                              : 'bg-[#f6f7f8] dark:bg-[#1d2430] text-[#1c1e21] dark:text-slate-200 border-[#dadde1] dark:border-slate-700 hover:border-[#2e8555]/60'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {params.structureType === 'beam' && (
                  <div>
                    <div className="text-[11px] font-medium text-[#525860] dark:text-slate-400 mb-1">
                      Beam Support Condition
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {BEAM_SUPPORTS.map((sup) => (
                        <button
                          key={sup.id}
                          type="button"
                          onClick={() => update('beamSupport', sup.id)}
                          className={`px-1.5 py-1 text-[11px] font-medium rounded border whitespace-nowrap cursor-pointer ${
                            params.beamSupport === sup.id
                              ? 'bg-[#1c1e21] dark:bg-slate-100 text-white dark:text-slate-900 border-[#1c1e21]'
                              : 'bg-[#f6f7f8] dark:bg-[#1d2430] text-[#1c1e21] dark:text-slate-300 border-[#dadde1] dark:border-slate-700'
                          }`}
                        >
                          {sup.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="md:col-span-3">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-[#525860] dark:text-slate-300">
                    {isIS ? 'Concrete Grade' : "Concrete f'c"}
                  </span>
                  <span className="font-mono-tabular font-semibold">
                    {isIS ? `M${params.fc} (${params.fc} MPa)` : `${params.fc} MPa`}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {IS456_CONCRETE_GRADES.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => update('fc', g)}
                      className={`py-1 text-[11px] font-mono-tabular rounded border cursor-pointer ${
                        params.fc === g
                          ? 'bg-[#1c1e21] dark:bg-slate-100 text-white dark:text-slate-900 border-[#1c1e21] dark:border-slate-100'
                          : 'bg-[#f6f7f8] dark:bg-[#1d2430] text-[#1c1e21] dark:text-slate-300 border-[#dadde1] dark:border-slate-700'
                      }`}
                    >
                      {isIS ? `M${g}` : g}
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-2">
                <div className="text-xs text-[#525860] dark:text-slate-300 mb-1.5">
                  {isIS ? 'Steel Grade (IS 1786)' : 'Rebar Yield fy'}
                </div>
                <div className="flex flex-wrap gap-1">
                  {steelGrades.map((grade) => (
                    <button
                      key={grade}
                      type="button"
                      onClick={() => update('fy', grade)}
                      className={`flex-1 min-w-[54px] px-1.5 py-1 text-[11px] font-mono-tabular font-medium rounded border whitespace-nowrap cursor-pointer ${
                        params.fy === grade
                          ? 'bg-[#2e8555] text-white border-[#2e8555]'
                          : 'bg-[#f6f7f8] dark:bg-[#1d2430] text-[#1c1e21] dark:text-slate-300 border-[#dadde1] dark:border-slate-700'
                      }`}
                    >
                      {isIS ? `Fe ${grade}` : `${grade}`}
                    </button>
                  ))}
                </div>
                {params.structureType === 'column' && (
                  <div className="grid grid-cols-2 gap-1 mt-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        update('columnTieType', (params.columnTieType === 'tied' ? 'spiral' : 'tied') as ColumnTieType)
                      }
                      className="px-1.5 py-1 text-[10px] font-medium rounded border bg-[#eef9fd] dark:bg-[#1d2430] text-[#0c5460] dark:text-sky-300 border-[#b6e3f4] dark:border-sky-800 whitespace-nowrap cursor-pointer"
                    >
                      {params.columnTieType === 'spiral' ? 'Spiral' : 'Tied'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        update('columnRestraint', (params.columnRestraint === 'braced' ? 'unbraced' : 'braced') as ColumnRestraint)
                      }
                      className="px-1.5 py-1 text-[10px] font-medium rounded border bg-[#f6f7f8] dark:bg-[#1d2430] text-[#1c1e21] dark:text-slate-300 border-[#dadde1] dark:border-slate-700 whitespace-nowrap cursor-pointer"
                    >
                      {params.columnRestraint === 'braced' ? 'Braced (0.8)' : 'Unbraced (1.2)'}
                    </button>
                  </div>
                )}
              </div>

              <div className="md:col-span-3">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-[#525860] dark:text-slate-300">Exposure (Table 16)</span>
                  <span className="font-mono-tabular text-[11px] text-[#606770] dark:text-slate-400">
                    Min {analysis.minRequiredCoverMm}mm · M{analysis.minRequiredGradeMpa}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {EXPOSURES.map((exp) => (
                    <button
                      key={exp}
                      type="button"
                      onClick={() => selectExposure(exp)}
                      className={`px-1.5 py-1 text-[11px] font-medium rounded border whitespace-nowrap truncate cursor-pointer ${
                        params.exposure === exp
                          ? 'bg-[#1c1e21] dark:bg-slate-100 text-white dark:text-slate-900 border-[#1c1e21] dark:border-slate-100'
                          : 'bg-[#f6f7f8] dark:bg-[#1d2430] text-[#1c1e21] dark:text-slate-300 border-[#dadde1] dark:border-slate-700'
                      }`}
                    >
                      {exp}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'reinforcement' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3 items-end">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#525860] dark:text-slate-300">
                      {params.structureType === 'slab' ? 'Column' : 'Width b'}
                    </span>
                    <span className="font-mono-tabular font-medium">{params.widthMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={250}
                    max={750}
                    step={25}
                    value={params.widthMm}
                    onChange={(e) => update('widthMm', Number(e.target.value))}
                    className="studio-slider w-full bg-[#dadde1] dark:bg-slate-700"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#525860] dark:text-slate-300">
                      {params.structureType === 'slab' ? 'Thick D' : 'Depth D'}
                    </span>
                    <span className="font-mono-tabular font-medium">{params.depthMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={params.structureType === 'slab' ? 180 : 320}
                    max={params.structureType === 'slab' ? 400 : 1000}
                    step={20}
                    value={params.depthMm}
                    onChange={(e) => update('depthMm', Number(e.target.value))}
                    className="studio-slider w-full bg-[#dadde1] dark:bg-slate-700"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#525860] dark:text-slate-300">{spanMeta.label}</span>
                    <span className="font-mono-tabular font-medium">{params.spanM.toFixed(1)} m</span>
                  </div>
                  <input
                    type="range"
                    min={spanMeta.min}
                    max={spanMeta.max}
                    step={spanMeta.step}
                    value={params.spanM}
                    onChange={(e) => update('spanM', Number(e.target.value))}
                    className="studio-slider w-full bg-[#dadde1] dark:bg-slate-700"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#525860] dark:text-slate-300">Cover c</span>
                    <span className="font-mono-tabular font-medium">{params.coverMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={80}
                    step={5}
                    value={params.coverMm}
                    onChange={(e) => update('coverMm', Number(e.target.value))}
                    className="studio-slider w-full bg-[#dadde1] dark:bg-slate-700"
                  />
                </div>

                <div>
                  <div className="text-xs text-[#525860] dark:text-slate-300 mb-1">Tension Bar Ø</div>
                  <div className="flex items-center gap-1">
                    {BAR_SIZES.map((dia) => (
                      <button
                        key={dia}
                        type="button"
                        onClick={() => update('barDiaMm', dia)}
                        className={`flex-1 py-1 text-[11px] font-mono-tabular rounded border cursor-pointer ${
                          params.barDiaMm === dia
                            ? 'bg-[#2e8555] text-white border-[#2e8555]'
                            : 'bg-[#f6f7f8] dark:bg-[#1d2430] text-[#1c1e21] dark:text-slate-300 border-[#dadde1] dark:border-slate-700'
                        }`}
                      >
                        {dia}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#525860] dark:text-slate-300">
                      {params.structureType === 'slab' || params.structureType === 'wall'
                        ? 'Bars / m'
                        : 'Tension Bars'}
                    </span>
                    <span className="font-mono-tabular font-medium">{params.barCount}</span>
                  </div>
                  <input
                    type="range"
                    min={params.structureType === 'column' ? 4 : 2}
                    max={params.structureType === 'column' ? 16 : 10}
                    step={params.structureType === 'column' ? 2 : 1}
                    value={params.barCount}
                    onChange={(e) => update('barCount', Number(e.target.value))}
                    className="studio-slider w-full bg-[#dadde1] dark:bg-slate-700"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#525860] dark:text-slate-300">Link Ø / sv</span>
                    <span className="font-mono-tabular font-medium">
                      Ø{params.stirrupDiaMm}@{params.stirrupSpacingMm}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="Stirrup bar diameter"
                      value={params.stirrupDiaMm}
                      onChange={(e) => update('stirrupDiaMm', Number(e.target.value))}
                      className="px-1 py-0.5 text-[11px] font-mono-tabular bg-[#f6f7f8] dark:bg-[#1d2430] border border-[#dadde1] dark:border-slate-700 rounded cursor-pointer"
                    >
                      {STIRRUP_SIZES.map((s) => (
                        <option key={s} value={s}>
                          Ø{s}
                        </option>
                      ))}
                    </select>
                    <input
                      type="range"
                      min={75}
                      max={300}
                      step={25}
                      value={params.stirrupSpacingMm}
                      onChange={(e) => update('stirrupSpacingMm', Number(e.target.value))}
                      className="studio-slider w-full bg-[#dadde1] dark:bg-slate-700"
                    />
                  </div>
                </div>
              </div>

              {params.structureType === 'beam' && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#ebedf0] dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[#525860] dark:text-slate-300">
                      Section Mode:
                    </span>
                    <div className="flex items-center gap-1 bg-[#ebedf0] dark:bg-slate-800 p-0.5 rounded">
                      {(
                        [
                          { id: 'auto', label: 'Auto Doubly' },
                          { id: 'singly', label: 'Singly' },
                          { id: 'doubly', label: 'Doubly Reinforced' },
                        ] as Array<{ id: DoublyReinforcedMode; label: string }>
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => update('doublyMode', m.id)}
                          className={`px-2 py-0.5 text-[11px] font-medium rounded cursor-pointer ${
                            params.doublyMode === m.id
                              ? 'bg-[#264b73] text-white'
                              : 'text-[#525860] dark:text-slate-300'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {analysis.isDoublyActive ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[#525860] dark:text-slate-300">Comp. Bar Ø&apos;:</span>
                        {[12, 16, 20, 25].map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => update('compBarDiaMm', d)}
                            className={`px-1.5 py-0.5 text-[11px] font-mono-tabular rounded border cursor-pointer ${
                              params.compBarDiaMm === d
                                ? 'bg-[#264b73] text-white border-[#264b73]'
                                : 'bg-[#f6f7f8] dark:bg-[#1d2430] border-[#dadde1] dark:border-slate-700'
                            }`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[#525860] dark:text-slate-300">
                          Comp. n&apos;: <span className="font-mono-tabular font-semibold">{params.compBarCount}</span>
                        </span>
                        <input
                          type="range"
                          min={2}
                          max={6}
                          step={1}
                          value={params.compBarCount}
                          onChange={(e) => update('compBarCount', Number(e.target.value))}
                          className="studio-slider w-16 bg-[#dadde1] dark:bg-slate-700"
                        />
                      </div>
                      <span className="font-mono-tabular text-[11px] text-[#264b73] dark:text-sky-300">
                        Asc = {analysis.ascMm2} mm² · fsc = {analysis.fscMpa} MPa
                      </span>
                    </div>
                  ) : (
                    <span className="text-[11px] font-mono-tabular text-[#606770] dark:text-slate-400">
                      Mu,lim = {analysis.muLimKnm} kN·m · Gap {analysis.barClearSpacingMm}mm
                      {analysis.sideFaceRequired ? ` · +Side-Face (${analysis.sideFaceAreaMm2}mm²)` : ''}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'analysis' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-6 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#525860] dark:text-slate-300 font-medium">{loadMeta.udlLabel}</span>
                      <span className="font-mono-tabular font-semibold text-[#2e8555] dark:text-emerald-400">
                        {params.appliedLoad} {loadMeta.udlUnit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={loadMeta.udlMin}
                      max={loadMeta.udlMax}
                      step={loadMeta.udlStep}
                      value={params.appliedLoad}
                      onChange={(e) => update('appliedLoad', Number(e.target.value))}
                      className="studio-slider w-full bg-[#dadde1] dark:bg-slate-700"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#525860] dark:text-slate-300 font-medium">{loadMeta.ptLabel}</span>
                      <span className="font-mono-tabular font-semibold text-[#d93829] dark:text-rose-400">
                        {params.pointLoadKn} {params.structureType === 'wall' ? 'kPa' : 'kN'}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={loadMeta.ptMax}
                      step={5}
                      value={params.pointLoadKn}
                      onChange={(e) => update('pointLoadKn', Number(e.target.value))}
                      className="studio-slider w-full bg-[#dadde1] dark:bg-slate-700"
                    />
                  </div>

                  {params.structureType !== 'wall' ? (
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#525860] dark:text-slate-300">Pos a1/L</span>
                        <span className="font-mono-tabular font-medium">{params.pointLoadPosRatio.toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={0.9}
                        step={0.05}
                        value={params.pointLoadPosRatio}
                        onChange={(e) => update('pointLoadPosRatio', Number(e.target.value))}
                        className="studio-slider w-full bg-[#dadde1] dark:bg-slate-700"
                      />
                    </div>
                  ) : (
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#525860] dark:text-slate-300">Soil SBC</span>
                        <span className="font-mono-tabular font-medium">{params.soilSbcKpa} kPa</span>
                      </div>
                      <input
                        type="range"
                        min={100}
                        max={400}
                        step={10}
                        value={params.soilSbcKpa}
                        onChange={(e) => update('soilSbcKpa', Number(e.target.value))}
                        className="studio-slider w-full bg-[#dadde1] dark:bg-slate-700"
                      />
                    </div>
                  )}

                  {(params.structureType === 'beam' || params.structureType === 'slab') && (
                    <>
                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-[#525860] dark:text-slate-300">Point Load Pu2</span>
                          <span className="font-mono-tabular font-semibold text-[#d93829] dark:text-rose-400">
                            {params.pointLoad2Kn} kN
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={loadMeta.ptMax}
                          step={5}
                          value={params.pointLoad2Kn}
                          onChange={(e) => update('pointLoad2Kn', Number(e.target.value))}
                          className="studio-slider w-full bg-[#dadde1] dark:bg-slate-700"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-[#525860] dark:text-slate-300">Pos a2/L</span>
                          <span className="font-mono-tabular font-medium">{params.pointLoad2PosRatio.toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={0.9}
                          step={0.05}
                          value={params.pointLoad2PosRatio}
                          onChange={(e) => update('pointLoad2PosRatio', Number(e.target.value))}
                          className="studio-slider w-full bg-[#dadde1] dark:bg-slate-700"
                        />
                      </div>
                    </>
                  )}

                  {params.structureType === 'beam' && (
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#525860] dark:text-slate-300">Torsion Tu</span>
                        <span className="font-mono-tabular font-medium">{params.torsionKnm} kN·m</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={45}
                        step={2.5}
                        value={params.torsionKnm}
                        onChange={(e) => update('torsionKnm', Number(e.target.value))}
                        className="studio-slider w-full bg-[#dadde1] dark:bg-slate-700"
                      />
                    </div>
                  )}

                  {params.structureType === 'column' && (
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#525860] dark:text-slate-300">Soil SBC</span>
                        <span className="font-mono-tabular font-medium">{params.soilSbcKpa} kPa</span>
                      </div>
                      <input
                        type="range"
                        min={100}
                        max={450}
                        step={10}
                        value={params.soilSbcKpa}
                        onChange={(e) => update('soilSbcKpa', Number(e.target.value))}
                        className="studio-slider w-full bg-[#dadde1] dark:bg-slate-700"
                      />
                    </div>
                  )}
                </div>

                <div className="md:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-3 border-t md:border-t-0 md:border-l border-[#dadde1] dark:border-slate-800 pt-2 md:pt-0 md:pl-4">
                  <div>
                    <div className="text-[11px] text-[#606770] dark:text-slate-400">
                      {isIS ? 'Moment Mu,cap / Mu' : 'Flexural φMn / Mu'}
                    </div>
                    <div className="font-mono-tabular text-sm font-semibold mt-0.5">
                      {analysis.phiMn} <span className="text-[#606770] font-normal">/ {analysis.mu}</span>
                    </div>
                    <div className="text-[11px] text-[#606770] dark:text-slate-400 font-mono-tabular">
                      {params.structureType === 'column'
                        ? `${isIS ? 'Pu,cap' : 'φPn'} ${analysis.secondaryCapacity} kN`
                        : isIS
                          ? `Mu,lim ${analysis.muLimKnm} kN·m`
                          : `εt ${analysis.tensileStrain} · φ=${analysis.phiFlexure}`}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] text-[#606770] dark:text-slate-400">
                      {params.structureType === 'wall'
                        ? 'Stability & Bearing'
                        : isIS
                          ? 'Shear Vu,cap / Vu'
                          : 'Shear φVn / Vu'}
                    </div>
                    <div className="font-mono-tabular text-sm font-semibold mt-0.5">
                      {params.structureType === 'wall'
                        ? `SF ${analysis.slidingSf}`
                        : `${analysis.phiVn} / ${analysis.vu}`}
                    </div>
                    <div className="text-[11px] text-[#606770] dark:text-slate-400 font-mono-tabular">
                      {params.structureType === 'wall'
                        ? `q ${analysis.bearingMaxKpa}/${params.soilSbcKpa}kPa`
                        : isIS
                          ? `τv ${analysis.tauVMpa} / τc ${analysis.tauCMpa}`
                          : `vu ${analysis.tauVMpa} / vc ${analysis.tauCMpa}`}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] text-[#606770] dark:text-slate-400">
                      {params.structureType === 'column' ? 'Slenderness & q' : 'Steel % & Ld'}
                    </div>
                    <div className="font-mono-tabular text-sm font-semibold mt-0.5">
                      {params.structureType === 'column'
                        ? `${isIS ? 'lex/D' : 'lu/r'} ${analysis.slendernessRatio}`
                        : `${analysis.rhoPercent}%`}
                    </div>
                    <div className="text-[11px] text-[#606770] dark:text-slate-400 font-mono-tabular">
                      {params.structureType === 'column'
                        ? `q ${analysis.bearingMaxKpa} kPa`
                        : `Ld = ${analysis.ldMm} mm`}
                    </div>
                  </div>

                  <div className="flex flex-col justify-between">
                    <div>
                      <div className="text-[11px] text-[#606770] dark:text-slate-400">
                        {params.structureType === 'column' ? 'Sway Δ & Est. Cost' : 'L/d & Est. Cost'}
                      </div>
                      <div className="font-mono-tabular text-xs font-semibold mt-0.5">
                        {params.structureType === 'column'
                          ? `${analysis.deflectionMm} mm`
                          : `${analysis.spanDepthActual}/${analysis.spanDepthLimit}`}{' '}
                        ·{' '}
                        <span className="text-[#2e8555] dark:text-emerald-400">
                          ₹{analysis.estimate.estimatedCostInr.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                    {hasDiagrams && (
                      <button
                        type="button"
                        onClick={() => setShowDiagrams((v) => !v)}
                        className="mt-1 flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-[#dadde1] dark:border-slate-700 bg-[#f6f7f8] dark:bg-[#1d2430] hover:border-[#2e8555] text-[#1c1e21] dark:text-slate-200 cursor-pointer"
                      >
                        <BarChart3 className="w-3 h-3 text-[#2e8555]" />
                        <span>{showDiagrams ? 'Hide Charts' : params.structureType === 'beam' ? 'SFD / BMD' : 'Pu–Mu Curve'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {showDiagrams && hasDiagrams && (
                <div className="pt-2 border-t border-[#ebedf0] dark:border-slate-800">
                  <EngineeringCharts params={params} analysis={analysis} compact />
                </div>
              )}
            </div>
          )}

          {activeTab === 'display' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[#525860] dark:text-slate-400 mr-1">Camera:</span>
                {CAMERA_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectCamera(preset.id)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      cameraPreset === preset.id
                        ? 'bg-[#1c1e21] dark:bg-slate-100 text-white dark:text-slate-900 border-[#1c1e21] dark:border-slate-100'
                        : 'bg-[#f6f7f8] dark:bg-[#1d2430] text-[#1c1e21] dark:text-slate-300 border-[#dadde1] dark:border-slate-700 hover:border-[#2e8555]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleAnimateDeflection}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    animateDeflection
                      ? 'bg-[#eef9fd] text-[#0c5460] border-[#b6e3f4] dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-700'
                      : 'bg-[#f6f7f8] text-[#525860] border-[#dadde1] dark:bg-[#1d2430] dark:text-slate-300 dark:border-slate-700'
                  }`}
                >
                  {animateDeflection ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>Deflect Motion: {animateDeflection ? 'On' : 'Off'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggle3dSfd}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    show3dSfd
                      ? 'bg-[#2e8555] text-white border-[#2e8555]'
                      : 'bg-[#f6f7f8] text-[#525860] border-[#dadde1] dark:bg-[#1d2430] dark:text-slate-300 dark:border-slate-700'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>3D SFD: {show3dSfd ? 'On' : 'Off'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggle3dBmd}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    show3dBmd
                      ? 'bg-[#d93829] text-white border-[#d93829]'
                      : 'bg-[#f6f7f8] text-[#525860] border-[#dadde1] dark:bg-[#1d2430] dark:text-slate-300 dark:border-slate-700'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>3D BMD: {show3dBmd ? 'On' : 'Off'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggle3dStress}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    show3dStress
                      ? 'bg-[#246bb8] text-white border-[#246bb8]'
                      : 'bg-[#f6f7f8] text-[#525860] border-[#dadde1] dark:bg-[#1d2430] dark:text-slate-300 dark:border-slate-700'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>3D Stress: {show3dStress ? 'On' : 'Off'}</span>
                </button>

                {(viewMode === 'stress' || show3dStress || show3dBmd) && (
                  <div className="flex items-center gap-2 text-[11px] text-[#525860] dark:text-slate-300 mr-1">
                    <span className="inline-block w-2.5 h-2.5 bg-[#246bb8] rounded-xs" />
                    <span>Compression</span>
                    <span className="inline-block w-2.5 h-2.5 bg-[#dc541f] rounded-xs ml-1" />
                    <span>Tension / Moment</span>
                  </div>
                )}

                {presetMsg && (
                  <span className="text-[11px] font-mono-tabular text-[#2e8555] dark:text-emerald-400">
                    {presetMsg}
                  </span>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJson}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={handleExportJson}
                  title="Save current structural parameters as JSON preset"
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border border-[#dadde1] dark:border-slate-700 hover:border-[#2e8555] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-[#2e8555]" />
                  <span>Save JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Load structural parameters from a JSON file"
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border border-[#dadde1] dark:border-slate-700 hover:border-[#2e8555] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Load JSON</span>
                </button>

                <button
                  type="button"
                  onClick={onReset}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-[#dadde1] dark:border-slate-700 hover:bg-[#ebedf0] dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
