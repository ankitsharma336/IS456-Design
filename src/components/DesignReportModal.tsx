import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FileText,
  Info,
  Printer,
  X,
} from 'lucide-react';
import {
  ConcreteParams,
  IS456_EXPOSURE_TABLE,
  StructuralAnalysisResult,
  ViewMode,
} from '../engineering/concreteDesign';
import { EngineeringCharts } from './EngineeringCharts';

interface DesignReportModalProps {
  open: boolean;
  onClose: () => void;
  params: ConcreteParams;
  analysis: StructuralAnalysisResult;
  snapshotUrl: string | null;
  viewMode: ViewMode;
}

function getMemberTitle(params: ConcreteParams, analysis: StructuralAnalysisResult): string {
  switch (params.structureType) {
    case 'beam': {
      const sup =
        params.beamSupport === 'cantilever'
          ? 'Cantilever'
          : params.beamSupport === 'continuous'
            ? 'Continuous (End-Span)'
            : 'Simply Supported';
      const mode = analysis.isDoublyActive ? 'Doubly Reinforced' : 'Singly Reinforced';
      return `${sup} ${mode} Concrete Beam`;
    }
    case 'column':
      return `Axially Loaded ${params.columnTieType === 'spiral' ? 'Spiral' : 'Tied'} RC Column & Pad Footing`;
    case 'slab':
      return 'Two-Way Flat Slab & Punching Shear Drop Panel';
    case 'wall':
      return 'Cantilever Reinforced Concrete Retaining Wall';
  }
}

export function DesignReportModal({
  open,
  onClose,
  params,
  analysis,
  snapshotUrl,
  viewMode,
}: DesignReportModalProps) {
  const [projectTitle, setProjectTitle] = useState('Structural Member Calculation Sheet');
  const [engineerRef, setEngineerRef] = useState('Calc Ref: RC-01');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isIS = params.designCode === 'IS456';
  const codeTitle = isIS ? 'IS 456:2000 (Limit State Method)' : 'ACI 318-19 (Strength Design)';
  const dateStr = new Date().toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });

  const isFail =
    analysis.designStatus === 'Over-Stressed' || analysis.designStatus === 'Under-Reinforced';
  const isWarn =
    analysis.designStatus === 'High Utilization' || analysis.designStatus === 'Durability Warning';

  const statusTone = isFail
    ? {
        bg: 'bg-[#ffebec]',
        border: 'border-[#f5b8bc]',
        text: 'text-[#b31b1b]',
        label: 'FAIL / REVISION REQUIRED',
      }
    : isWarn
      ? {
          bg: 'bg-[#fff8e6]',
          border: 'border-[#f6d88c]',
          text: 'text-[#945400]',
          label: analysis.designStatus.toUpperCase(),
        }
      : {
          bg: 'bg-[#e6f6e6]',
          border: 'border-[#a3d9a5]',
          text: 'text-[#1b7f37]',
          label: 'DESIGN ADEQUATE — PASS',
        };

  const exposureSpec = IS456_EXPOSURE_TABLE[params.exposure];
  const memberTitle = getMemberTitle(params, analysis);
  const sideFaceRow = analysis.bbs.find((r) => r.mark === 'SF1');

  const loadScheduleText = (() => {
    switch (params.structureType) {
      case 'beam':
        return `wu = ${params.appliedLoad} kN/m · Pu1 = ${params.pointLoadKn} kN${params.pointLoad2Kn > 0 ? ` · Pu2 = ${params.pointLoad2Kn} kN` : ''}${params.torsionKnm > 0 ? ` · Tu = ${params.torsionKnm} kN·m` : ''}`;
      case 'column':
        return `Pu = ${params.appliedLoad} kN · Lat. Pt = ${params.pointLoadKn} kN · SBC = ${params.soilSbcKpa} kPa`;
      case 'slab':
        return `wu = ${params.appliedLoad} kN/m² · Wheel1 = ${params.pointLoadKn} kN${params.pointLoad2Kn > 0 ? ` · Wheel2 = ${params.pointLoad2Kn} kN` : ''}`;
      case 'wall':
        return `Soil γ = ${params.appliedLoad} kN/m³ · Surcharge q = ${params.pointLoadKn} kPa · SBC = ${params.soilSbcKpa} kPa`;
    }
  })();

  return (
    <div
      className="print-report-backdrop fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#1c1e21]/75 p-4 sm:p-6 md:p-8"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="print-report-sheet w-full max-w-[880px] bg-white text-[#1c1e21] border border-[#dadde1] rounded-lg shadow-2xl overflow-hidden">
        {/* Interactive Modal Toolbar (hidden during print / PDF save) */}
        <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-[#f6f7f8] border-b border-[#dadde1]">
          <div className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-[#2e8555]" />
            <span id="report-modal-title" className="font-display text-sm font-semibold text-[#1c1e21]">
              Engineering Design Report Preview
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              aria-label="Project title"
              className="px-2.5 py-1 text-xs bg-white text-[#1c1e21] border border-[#dadde1] rounded focus:outline-none focus:border-[#2e8555] w-48"
            />
            <input
              type="text"
              value={engineerRef}
              onChange={(e) => setEngineerRef(e.target.value)}
              aria-label="Calculation reference"
              className="px-2.5 py-1 text-xs font-mono-tabular bg-white text-[#1c1e21] border border-[#dadde1] rounded focus:outline-none focus:border-[#2e8555] w-32"
            />
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#2e8555] hover:bg-[#256f46] rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close report modal"
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#525860] bg-white hover:bg-[#ebedf0] border border-[#dadde1] rounded transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Printable A4 Docusaurus-Styled Learning & Calculation Sheet */}
        <article className="p-6 sm:p-8 space-y-6 bg-white text-[#1c1e21]">
          {/* Report Title Block */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#dadde1]">
            <div>
              <div className="text-xs font-medium text-[#2e8555]">
                FerroStruct Structural Calculation Sheet · {codeTitle}
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#1c1e21] mt-1">
                {projectTitle}
              </h2>
              <p className="text-sm text-[#525860] mt-1">
                {memberTitle}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-[#606770] font-mono-tabular">
                <span>{engineerRef}</span>
                <span aria-hidden="true">·</span>
                <span>Date: {dateStr}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {isIS
                    ? `Grade M${params.fc} / Fe ${params.fy}`
                    : `f'c ${params.fc} MPa / fy ${params.fy} MPa`}
                </span>
              </div>
            </div>

            <div
              className={`shrink-0 px-3.5 py-2.5 rounded-md border ${statusTone.bg} ${statusTone.border} ${statusTone.text}`}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold">
                {isFail || isWarn ? (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{statusTone.label}</span>
              </div>
              <div className="font-mono-tabular text-xs mt-1">
                Governing Utilization: {(analysis.utilization * 100).toFixed(0)}%
              </div>
            </div>
          </div>

          {/* Section 1: 3D Viewport Snapshot + Design Input Schedule */}
          <section className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch print-break-inside-avoid">
            <div className="md:col-span-6 flex flex-col border border-[#dadde1] rounded-md overflow-hidden bg-[#f6f7f8]">
              <div className="px-3 py-2 border-b border-[#dadde1] bg-[#f6f7f8] flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1c1e21]">3D Structural Model Snapshot</span>
                <span className="text-[#606770] font-mono-tabular capitalize">
                  Mode: {viewMode}
                </span>
              </div>
              <div className="flex-1 min-h-[220px] flex items-center justify-center bg-[#eef1f4] overflow-hidden">
                {snapshotUrl ? (
                  <img
                    src={snapshotUrl}
                    alt={`3D structural rendering of ${memberTitle}`}
                    className="w-full h-full max-h-[260px] object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="p-6 text-center text-xs text-[#606770]">
                    3D viewport snapshot unavailable.
                  </div>
                )}
              </div>
              <div className="px-3 py-2 border-t border-[#dadde1] text-[11px] text-[#525860] bg-white">
                {isIS
                  ? `Exposure: ${params.exposure} (Table 16 min cover ${analysis.minRequiredCoverMm} mm) · Provided cover: ${params.coverMm} mm`
                  : `Clear concrete cover: ${params.coverMm} mm · Effective depth d: ${analysis.dMm} mm`}
              </div>
            </div>

            <div className="md:col-span-6 border border-[#dadde1] rounded-md overflow-hidden">
              <div className="px-3 py-2 border-b border-[#dadde1] bg-[#f6f7f8] text-xs font-semibold text-[#1c1e21]">
                01. Input Parameters & Material Schedule
              </div>
              <table className="w-full text-xs border-collapse">
                <tbody className="divide-y divide-[#ebedf0]">
                  <tr>
                    <td className="px-3 py-2 text-[#525860]">Design Standard</td>
                    <td className="px-3 py-2 font-mono-tabular font-medium text-right">{codeTitle}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 text-[#525860]">Concrete Strength</td>
                    <td className="px-3 py-2 font-mono-tabular font-medium text-right">
                      {isIS ? `M${params.fc} (fck = ${params.fc} MPa)` : `f'c = ${params.fc} MPa`} · Ec = {analysis.ecGpa} GPa
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 text-[#525860]">Reinforcement Steel</td>
                    <td className="px-3 py-2 font-mono-tabular font-medium text-right">
                      {isIS ? `Fe ${params.fy} (fy = ${params.fy} MPa)` : `fy = ${params.fy} MPa`}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 text-[#525860]">Section Geometry</td>
                    <td className="px-3 py-2 font-mono-tabular font-medium text-right">
                      b = {params.widthMm} mm × D = {params.depthMm} mm × L = {params.spanM.toFixed(1)} m
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 text-[#525860]">Clear Cover & Effective Depth</td>
                    <td className="px-3 py-2 font-mono-tabular font-medium text-right">
                      c = {params.coverMm} mm · d = {analysis.dMm} mm
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 text-[#525860]">Main Longitudinal Bars</td>
                    <td className="px-3 py-2 font-mono-tabular font-medium text-right">
                      {params.barCount} Nos. Ø{params.barDiaMm} mm (As = {analysis.asMm2} mm²)
                    </td>
                  </tr>
                  {params.structureType === 'beam' && (
                    <tr>
                      <td className="px-3 py-2 text-[#525860]">
                        {params.beamSupport === 'cantilever' ? 'Compression Steel (Bottom)' : 'Compression Steel (Top)'}
                      </td>
                      <td className="px-3 py-2 font-mono-tabular font-medium text-right">
                        {analysis.isDoublyActive
                          ? `${params.compBarCount} Nos. Ø${params.compBarDiaMm} mm (Asc = ${analysis.ascMm2} mm², fsc = ${analysis.fscMpa} MPa)`
                          : `Singly Reinforced (Mu ≤ Mu,lim = ${analysis.muLimKnm} kN·m)`}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="px-3 py-2 text-[#525860]">Transverse Links / Ties</td>
                    <td className="px-3 py-2 font-mono-tabular font-medium text-right">
                      Ø{params.stirrupDiaMm} mm @ {params.stirrupSpacingMm} mm c/c
                      {params.structureType === 'column' ? ` (${params.columnTieType})` : ''}
                    </td>
                  </tr>
                  {params.structureType === 'beam' && (
                    <tr>
                      <td className="px-3 py-2 text-[#525860]">Support &amp; Side-Face</td>
                      <td className="px-3 py-2 font-mono-tabular font-medium text-right capitalize">
                        {params.beamSupport.replace('_', ' ')}
                        {analysis.sideFaceRequired && sideFaceRow
                          ? ` · +${sideFaceRow.count}-Ø${sideFaceRow.barDiaMm} Skin (${analysis.sideFaceAreaMm2} mm²)`
                          : ''}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="px-3 py-2 text-[#525860]">Applied Loads &amp; Constraints</td>
                    <td className="px-3 py-2 font-mono-tabular font-medium text-right">
                      {loadScheduleText}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 text-[#525860]">Quantities &amp; Est. Cost</td>
                    <td className="px-3 py-2 font-mono-tabular font-medium text-right">
                      {analysis.estimate.concreteVolumeM3} m³ conc · {analysis.estimate.steelMassKg} kg steel · ₹
                      {analysis.estimate.estimatedCostInr.toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Docusaurus-style Durability & Exposure Learning Callout */}
          {isIS && (
            <div
              className={`print-break-inside-avoid rounded-md border p-3.5 flex items-start gap-3 ${
                analysis.durabilityOk
                  ? 'bg-[#eef9fd] border-[#b6e3f4] text-[#0c5460]'
                  : 'bg-[#fff8e6] border-[#f6d88c] text-[#945400]'
              }`}
            >
              <Info className="w-4 h-4 mt-0.5 shrink-0" />
              <div className="text-xs leading-relaxed">
                <div className="font-semibold">
                  IS 456:2000 Durability Audit — {params.exposure} Exposure ({analysis.durabilityOk ? 'Compliant' : 'Review Cover / Grade'})
                </div>
                <p className="mt-0.5">
                  {exposureSpec.description} Minimum required grade: <span className="font-mono-tabular font-semibold">M{analysis.minRequiredGradeMpa}</span> (provided <span className="font-mono-tabular font-semibold">M{params.fc}</span>); minimum nominal cover: <span className="font-mono-tabular font-semibold">{analysis.minRequiredCoverMm} mm</span> (provided <span className="font-mono-tabular font-semibold">{params.coverMm} mm</span>).
                </p>
              </div>
            </div>
          )}

          {/* Section 2: Capacity & Utilization Summary Matrix */}
          <section className="border border-[#dadde1] rounded-md overflow-hidden print-break-inside-avoid">
            <div className="px-3.5 py-2 border-b border-[#dadde1] bg-[#f6f7f8] text-xs font-semibold text-[#1c1e21]">
              02. Limit State Capacity & Utilization Summary
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#f6f7f8] border-b border-[#dadde1] text-[#525860] text-left">
                    <th className="px-3.5 py-2 font-semibold">Design Check</th>
                    <th className="px-3.5 py-2 font-semibold text-right">Factored Demand</th>
                    <th className="px-3.5 py-2 font-semibold text-right">Design Capacity</th>
                    <th className="px-3.5 py-2 font-semibold text-right">Utilization / Note</th>
                    <th className="px-3.5 py-2 font-semibold text-right">Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebedf0] font-mono-tabular">
                  <tr>
                    <td className="px-3.5 py-2 font-sans font-medium text-[#1c1e21]">
                      Flexural Bending ({isIS ? (analysis.isDoublyActive ? 'Doubly Mu vs Mu,cap' : 'Singly Mu vs Mu,cap') : 'Mu vs φMn'})
                    </td>
                    <td className="px-3.5 py-2 text-right">{analysis.mu} kN·m</td>
                    <td className="px-3.5 py-2 text-right">{analysis.phiMn} kN·m</td>
                    <td className="px-3.5 py-2 text-right">
                      {((analysis.mu / Math.max(1, analysis.phiMn)) * 100).toFixed(0)}%
                    </td>
                    <td className="px-3.5 py-2 text-right font-sans font-semibold">
                      {analysis.mu <= analysis.phiMn ? (
                        <span className="text-[#1b7f37]">PASS</span>
                      ) : (
                        <span className="text-[#b31b1b]">EXCEEDS</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 font-sans font-medium text-[#1c1e21]">
                      Shear Resistance ({isIS ? `τv ${analysis.tauVMpa} / τc ${analysis.tauCMpa} MPa` : 'Vu vs φVn'})
                    </td>
                    <td className="px-3.5 py-2 text-right">{analysis.vu} kN</td>
                    <td className="px-3.5 py-2 text-right">{analysis.phiVn} kN</td>
                    <td className="px-3.5 py-2 text-right">
                      {((analysis.vu / Math.max(1, analysis.phiVn)) * 100).toFixed(0)}%
                    </td>
                    <td className="px-3.5 py-2 text-right font-sans font-semibold">
                      {analysis.vu <= analysis.phiVn && analysis.tauVMpa <= analysis.tauCMaxMpa ? (
                        <span className="text-[#1b7f37]">PASS</span>
                      ) : (
                        <span className="text-[#b31b1b]">EXCEEDS</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 font-sans font-medium text-[#1c1e21]">
                      Reinforcement &amp; Spacing ({isIS ? 'Cl. 26.5 & 26.3.2' : 'ρ & Spacing'})
                    </td>
                    <td className="px-3.5 py-2 text-right">
                      {analysis.rhoPercent}% (min {analysis.rhoMinPercent}%)
                    </td>
                    <td className="px-3.5 py-2 text-right">
                      Clear gap {analysis.barClearSpacingMm} mm
                    </td>
                    <td className="px-3.5 py-2 text-right">Ld {analysis.ldMm} mm</td>
                    <td className="px-3.5 py-2 text-right font-sans font-semibold">
                      {analysis.rhoPercent >= analysis.rhoMinPercent &&
                      analysis.rhoPercent <= analysis.rhoMaxPercent &&
                      analysis.barSpacingOk ? (
                        <span className="text-[#1b7f37]">PASS</span>
                      ) : (
                        <span className="text-[#945400]">CHECK</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 font-sans font-medium text-[#1c1e21]">
                      {params.structureType === 'column'
                        ? `Column Slenderness (${isIS ? 'Cl. 25.1.2' : '§6.2.5'})`
                        : `Span / Depth Deflection (${isIS ? 'Cl. 23.2.1' : 'Serviceability'})`}
                    </td>
                    <td className="px-3.5 py-2 text-right">
                      {params.structureType === 'column'
                        ? `${isIS ? 'lex/D' : 'k·lu/r'} = ${analysis.spanDepthActual}`
                        : `${params.structureType === 'wall' ? 'H/d' : 'L/d'} = ${analysis.spanDepthActual}`}
                    </td>
                    <td className="px-3.5 py-2 text-right">
                      {params.structureType === 'column' ? `Short ≤ ${analysis.spanDepthLimit}` : `Limit = ${analysis.spanDepthLimit}`}
                    </td>
                    <td className="px-3.5 py-2 text-right">
                      {params.structureType === 'column' ? `Sway ${analysis.deflectionMm} mm` : `Δ ${analysis.deflectionMm} mm`}
                    </td>
                    <td className="px-3.5 py-2 text-right font-sans font-semibold">
                      {analysis.spanDepthActual <= analysis.spanDepthLimit ? (
                        <span className="text-[#1b7f37]">PASS</span>
                      ) : (
                        <span className="text-[#945400]">{params.structureType === 'column' ? 'SLENDER' : 'CHECK'}</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 font-sans font-medium text-[#1c1e21]">
                      {analysis.secondaryLabel}
                    </td>
                    <td className="px-3.5 py-2 text-right">
                      {analysis.secondaryDemand} {analysis.secondaryUnit}
                    </td>
                    <td className="px-3.5 py-2 text-right">
                      {analysis.secondaryCapacity} {analysis.secondaryUnit}
                    </td>
                    <td className="px-3.5 py-2 text-right">
                      {((analysis.secondaryDemand / Math.max(1, analysis.secondaryCapacity)) * 100).toFixed(0)}%
                    </td>
                    <td className="px-3.5 py-2 text-right font-sans font-semibold">
                      {analysis.secondaryDemand <= analysis.secondaryCapacity ? (
                        <span className="text-[#1b7f37]">PASS</span>
                      ) : (
                        <span className="text-[#b31b1b]">REVIEW</span>
                      )}
                    </td>
                  </tr>
                  {params.structureType === 'column' && (
                    <tr>
                      <td className="px-3.5 py-2 font-sans font-medium text-[#1c1e21]">
                        Slenderness &amp; Footing Bearing
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        lex/D = {analysis.slendernessRatio} · q = {analysis.bearingMaxKpa} kPa
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        Short ≤ 12 · SBC {params.soilSbcKpa} kPa
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        {analysis.isSlenderColumn ? 'Slender Max' : 'Short Col'}
                      </td>
                      <td className="px-3.5 py-2 text-right font-sans font-semibold">
                        {analysis.bearingOk ? (
                          <span className="text-[#1b7f37]">PASS</span>
                        ) : (
                          <span className="text-[#b31b1b]">EXCEEDS</span>
                        )}
                      </td>
                    </tr>
                  )}
                  {params.structureType === 'wall' && (
                    <tr>
                      <td className="px-3.5 py-2 font-sans font-medium text-[#1c1e21]">
                        Sliding Stability &amp; Soil Bearing (SBC)
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        Min SF 1.50 · qmax {analysis.bearingMaxKpa} kPa
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        SF {analysis.slidingSf} · SBC {params.soilSbcKpa} kPa
                      </td>
                      <td className="px-3.5 py-2 text-right">qmin {analysis.bearingMinKpa} kPa</td>
                      <td className="px-3.5 py-2 text-right font-sans font-semibold">
                        {analysis.slidingSf >= 1.5 && analysis.bearingOk ? (
                          <span className="text-[#1b7f37]">PASS</span>
                        ) : (
                          <span className="text-[#b31b1b]">FAIL</span>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 3: Force Diagrams / Pu-Mu Interaction Curve */}
          {(params.structureType === 'beam' || params.structureType === 'column') && (
            <section className="space-y-2.5 print-break-inside-avoid">
              <div className="text-sm font-display font-bold text-[#1c1e21]">
                03. {params.structureType === 'beam' ? 'Shear Force & Bending Moment Diagrams' : 'Column Pu–Mu Interaction Envelope'}
              </div>
              <EngineeringCharts params={params} analysis={analysis} />
            </section>
          )}

          {/* Section 4: Bar Bending Schedule (BBS) */}
          <section className="border border-[#dadde1] rounded-md overflow-hidden print-break-inside-avoid">
            <div className="px-3.5 py-2 border-b border-[#dadde1] bg-[#f6f7f8] text-xs font-semibold text-[#1c1e21]">
              04. Bar Bending Schedule (BBS) &amp; Steel Quantities
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#f6f7f8] border-b border-[#dadde1] text-[#525860] text-left">
                    <th className="px-3 py-2 font-semibold">Mark</th>
                    <th className="px-3 py-2 font-semibold">Bar Member &amp; Shape</th>
                    <th className="px-3 py-2 font-semibold text-right">Dia (mm)</th>
                    <th className="px-3 py-2 font-semibold text-right">Nos.</th>
                    <th className="px-3 py-2 font-semibold text-right">Cut Len (m)</th>
                    <th className="px-3 py-2 font-semibold text-right">Total Len (m)</th>
                    <th className="px-3 py-2 font-semibold text-right">Weight (kg)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebedf0] font-mono-tabular">
                  {analysis.bbs.map((row) => (
                    <tr key={row.mark}>
                      <td className="px-3 py-2 font-semibold text-[#2e8555]">{row.mark}</td>
                      <td className="px-3 py-2 font-sans text-[#1c1e21]">{row.description}</td>
                      <td className="px-3 py-2 text-right">Ø{row.barDiaMm}</td>
                      <td className="px-3 py-2 text-right">{row.count}</td>
                      <td className="px-3 py-2 text-right">{row.cutLengthM.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right">{row.totalLengthM.toFixed(1)}</td>
                      <td className="px-3 py-2 text-right font-semibold">{row.massKg.toFixed(1)}</td>
                    </tr>
                  ))}
                  <tr className="bg-[#f6f7f8] font-semibold">
                    <td colSpan={5} className="px-3 py-2 font-sans text-right text-[#525860]">
                      Total Reinforcement Steel Mass
                    </td>
                    <td className="px-3 py-2 text-right">
                      {analysis.bbs.reduce((a, r) => a + r.totalLengthM, 0).toFixed(1)} m
                    </td>
                    <td className="px-3 py-2 text-right text-[#1c1e21]">
                      {analysis.estimate.steelMassKg} kg
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 5: Step-by-Step Code Derivations (Docusaurus Doc Learning Style) */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-[#1c1e21]">
              <BookOpen className="w-4 h-4 text-[#2e8555]" />
              <span>05. Step-by-Step Engineering Calculations</span>
            </div>

            <div className="space-y-3">
              {analysis.derivationSteps.map((step) => (
                  <div
                    key={step.stepNumber}
                    className="print-break-inside-avoid border border-[#dadde1] rounded-md overflow-hidden bg-white"
                  >
                    <div className="px-3.5 py-2 bg-[#f6f7f8] border-b border-[#dadde1] flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-[#1c1e21]">
                        Step {step.stepNumber}: {step.title}
                      </div>
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="font-mono-tabular text-[#525860]">
                          {step.clause}
                        </span>
                        <span aria-hidden="true" className="text-[#dadde1]">·</span>
                        <span
                          className={`font-semibold capitalize ${
                            step.status === 'fail'
                              ? 'text-[#b31b1b]'
                              : step.status === 'warning'
                                ? 'text-[#945400]'
                                : step.status === 'pass'
                                  ? 'text-[#1b7f37]'
                                  : 'text-[#0c5460]'
                          }`}
                        >
                          {step.status}
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 space-y-2">
                      <div className="bg-[#f6f7f8] border border-[#ebedf0] rounded px-3 py-2 font-mono-tabular text-xs text-[#1c1e21] space-y-1">
                        <div>
                          <span className="text-[#606770]">Equation: </span>
                          <span className="font-semibold">{step.formula}</span>
                        </div>
                        <div>
                          <span className="text-[#606770]">Values:   </span>
                          <span>{step.substitution}</span>
                        </div>
                        <div className="pt-0.5 text-[#2e8555] font-semibold">
                          <span className="text-[#606770] font-normal">Result:   </span>
                          {step.result}
                        </div>
                      </div>

                      <p className="text-xs text-[#525860] leading-relaxed">
                        {step.explanation}
                      </p>
                    </div>
                  </div>
              ))}
            </div>
          </section>

          {/* Footer Sign-off */}
          <footer className="pt-4 border-t border-[#dadde1] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#606770]">
            <span>FerroStruct Concrete Design Studio · {codeTitle}</span>
            <span>Verify final reinforcement schedules against site drawings and seismic detailing codes.</span>
          </footer>
        </article>
      </div>
    </div>
  );
}
