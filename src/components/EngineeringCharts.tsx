import { useEffect, useState, type MouseEvent } from 'react';
import { X } from 'lucide-react';
import {
  ConcreteParams,
  evaluatePmCapacityAtPu,
  StructuralAnalysisResult,
} from '../engineering/concreteDesign';

interface EngineeringChartsProps {
  params: ConcreteParams;
  analysis: StructuralAnalysisResult;
  compact?: boolean;
}

export function EngineeringCharts({ params, analysis, compact = false }: EngineeringChartsProps) {
  const [selectedBeamIdx, setSelectedBeamIdx] = useState<number | null>(null);
  const [selectedPmTarget, setSelectedPmTarget] = useState<'design' | number | null>(null);

  useEffect(() => {
    setSelectedBeamIdx(null);
    setSelectedPmTarget(null);
  }, [params.structureType]);

  if (params.structureType === 'beam' && analysis.diagramPoints.length > 1) {
    const pts = analysis.diagramPoints;
    const span = Math.max(0.1, params.spanM);
    const w = 320;
    const h = compact ? 96 : 122;
    const padX = 32;
    const padY = 16;
    const innerW = w - padX * 2;
    const innerH = h - padY * 2;

    const rawMinV = Math.min(0, ...pts.map((p) => p.vKn));
    const rawMaxV = Math.max(0, ...pts.map((p) => p.vKn));
    const vRange = Math.max(10, rawMaxV - rawMinV);
    const vToSvg = (v: number) => padY + ((rawMaxV - v) / vRange) * innerH;
    const vZeroY = vToSvg(0);

    const rawMinM = Math.min(0, ...pts.map((p) => p.mKnm));
    const rawMaxM = Math.max(0, ...pts.map((p) => p.mKnm));
    const mRange = Math.max(10, rawMaxM - rawMinM);
    const mToSvg = (m: number) => padY + ((rawMaxM - m) / mRange) * innerH;
    const mZeroY = mToSvg(0);

    const xToSvg = (xM: number) => padX + (xM / span) * innerW;

    const shearLine = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xToSvg(p.xM).toFixed(1)} ${vToSvg(p.vKn).toFixed(1)}`)
      .join(' ');
    const shearArea = `${shearLine} L ${xToSvg(pts[pts.length - 1].xM).toFixed(1)} ${vZeroY.toFixed(1)} L ${xToSvg(pts[0].xM).toFixed(1)} ${vZeroY.toFixed(1)} Z`;

    const momentLine = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xToSvg(p.xM).toFixed(1)} ${mToSvg(p.mKnm).toFixed(1)}`)
      .join(' ');
    const momentArea = `${momentLine} L ${xToSvg(pts[pts.length - 1].xM).toFixed(1)} ${mZeroY.toFixed(1)} L ${xToSvg(pts[0].xM).toFixed(1)} ${mZeroY.toFixed(1)} Z`;

    const handleBeamDiagramClick = (e: MouseEvent<SVGSVGElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0) return;
      const svgX = ((e.clientX - rect.left) / rect.width) * w;
      const targetX = Math.max(0, Math.min(span, ((svgX - padX) / innerW) * span));
      let nearestIdx = 0;
      let minDist = Infinity;
      for (let i = 0; i < pts.length; i++) {
        const d = Math.abs(pts[i].xM - targetX);
        if (d < minDist) {
          minDist = d;
          nearestIdx = i;
        }
      }
      setSelectedBeamIdx(nearestIdx);
    };

    const selectedPt =
      selectedBeamIdx !== null && selectedBeamIdx >= 0 && selectedBeamIdx < pts.length
        ? pts[selectedBeamIdx]
        : null;
    const selX = selectedPt ? xToSvg(selectedPt.xM) : null;
    const selShearOk = selectedPt ? Math.abs(selectedPt.vKn) <= analysis.phiVn : true;
    const selMomentOk = selectedPt ? Math.abs(selectedPt.mKnm) <= analysis.phiMn : true;
    const selCracked = selectedPt ? Math.abs(selectedPt.mKnm) > analysis.mcr : false;

    return (
      <div className="space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Shear Force Diagram (SFD) */}
          <div className="border border-[#dadde1] dark:border-slate-700 rounded bg-[#f6f7f8] dark:bg-[#19202b] p-2">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-semibold text-[#1c1e21] dark:text-slate-200">
                Shear Force Diagram (SFD)
              </span>
              <span className="font-mono-tabular text-[#525860] dark:text-slate-400">
                Max |V| = {analysis.vu} kN
              </span>
            </div>
            <svg
              viewBox={`0 0 ${w} ${h}`}
              onClick={handleBeamDiagramClick}
              className="w-full h-auto block cursor-crosshair select-none"
              role="img"
              aria-label="Beam Shear Force Diagram — click to inspect station"
            >
              <line x1={padX} y1={vZeroY} x2={w - padX} y2={vZeroY} stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 3" />
              <line x1={padX} y1={padY} x2={padX} y2={h - padY} stroke="#cbd5e1" strokeWidth="1" />
              <path d={shearArea} fill="rgba(46, 133, 85, 0.16)" />
              <path d={shearLine} fill="none" stroke="#2e8555" strokeWidth="1.75" />
              {selectedPt && selX !== null && (
                <>
                  <line
                    x1={selX}
                    y1={padY}
                    x2={selX}
                    y2={h - padY}
                    stroke="#c2410c"
                    strokeWidth="1.1"
                    strokeDasharray="3 2"
                  />
                  <circle
                    cx={selX}
                    cy={vToSvg(selectedPt.vKn)}
                    r="4"
                    fill="#2e8555"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                </>
              )}
              <text x={padX - 4} y={padY + 6} fontSize="8.5" textAnchor="end" fill="#64748b">
                +{rawMaxV.toFixed(0)}
              </text>
              <text x={padX - 4} y={h - padY} fontSize="8.5" textAnchor="end" fill="#64748b">
                {rawMinV < 0 ? rawMinV.toFixed(0) : '0'}
              </text>
              <text x={w - padX} y={h - 3} fontSize="8.5" textAnchor="end" fill="#64748b">
                L = {span.toFixed(1)} m
              </text>
            </svg>
          </div>

          {/* Bending Moment Diagram (BMD) */}
          <div className="border border-[#dadde1] dark:border-slate-700 rounded bg-[#f6f7f8] dark:bg-[#19202b] p-2">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-semibold text-[#1c1e21] dark:text-slate-200">
                Bending Moment (+Sag / −Hog)
              </span>
              <span className="font-mono-tabular text-[#525860] dark:text-slate-400">
                Max |M| = {analysis.mu} kN·m
              </span>
            </div>
            <svg
              viewBox={`0 0 ${w} ${h}`}
              onClick={handleBeamDiagramClick}
              className="w-full h-auto block cursor-crosshair select-none"
              role="img"
              aria-label="Beam Bending Moment Diagram — click to inspect station"
            >
              <line x1={padX} y1={mZeroY} x2={w - padX} y2={mZeroY} stroke="#94a3b8" strokeWidth="1" strokeDasharray="3 3" />
              <line x1={padX} y1={padY} x2={padX} y2={h - padY} stroke="#cbd5e1" strokeWidth="1" />
              <path d={momentArea} fill="rgba(217, 56, 41, 0.15)" />
              <path d={momentLine} fill="none" stroke="#d93829" strokeWidth="1.75" />
              {selectedPt && selX !== null && (
                <>
                  <line
                    x1={selX}
                    y1={padY}
                    x2={selX}
                    y2={h - padY}
                    stroke="#c2410c"
                    strokeWidth="1.1"
                    strokeDasharray="3 2"
                  />
                  <circle
                    cx={selX}
                    cy={mToSvg(selectedPt.mKnm)}
                    r="4"
                    fill="#d93829"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                </>
              )}
              <text x={padX - 4} y={padY + 6} fontSize="8.5" textAnchor="end" fill="#64748b">
                {rawMaxM > 0 ? `+${rawMaxM.toFixed(0)}` : '0'}
              </text>
              <text x={padX - 4} y={h - padY} fontSize="8.5" textAnchor="end" fill="#64748b">
                {rawMinM < 0 ? rawMinM.toFixed(0) : '0'}
              </text>
              <text x={w - padX} y={h - 3} fontSize="8.5" textAnchor="end" fill="#64748b">
                Peak |M| @ {(analysis.peakMomentPosRatio * 100).toFixed(0)}% L
              </text>
            </svg>
          </div>
        </div>

        {selectedPt ? (
          <div className="border border-[#dadde1] dark:border-slate-700 rounded bg-white dark:bg-[#151b24] px-3 py-2 text-xs">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-[#1c1e21] dark:text-slate-100">
                  Station x = {selectedPt.xM.toFixed(2)} m ({((selectedPt.xM / span) * 100).toFixed(0)}% L)
                </span>
                <span className="text-[11px] font-mono-tabular text-[#525860] dark:text-slate-400">
                  {selectedPt.mKnm >= 0
                    ? 'Sagging (+M · Bottom Tension)'
                    : 'Hogging (−M · Top Tension)'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBeamIdx(null)}
                aria-label="Clear selected station"
                className="no-print p-0.5 text-[#606770] hover:text-[#1c1e21] dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono-tabular text-[11px]">
              <div className="bg-[#f6f7f8] dark:bg-[#1b222d] rounded px-2 py-1">
                <div className="text-[#606770] dark:text-slate-400">Shear V(x) vs Cap</div>
                <div className={`font-semibold ${selShearOk ? 'text-[#1b7f37] dark:text-emerald-400' : 'text-[#b31b1b] dark:text-red-400'}`}>
                  {selectedPt.vKn >= 0 ? '+' : ''}
                  {selectedPt.vKn.toFixed(1)} / {analysis.phiVn} kN (
                  {((Math.abs(selectedPt.vKn) / Math.max(1, analysis.phiVn)) * 100).toFixed(0)}%)
                </div>
              </div>
              <div className="bg-[#f6f7f8] dark:bg-[#1b222d] rounded px-2 py-1">
                <div className="text-[#606770] dark:text-slate-400">Moment M(x) vs Cap</div>
                <div className={`font-semibold ${selMomentOk ? 'text-[#1b7f37] dark:text-emerald-400' : 'text-[#b31b1b] dark:text-red-400'}`}>
                  {selectedPt.mKnm >= 0 ? '+' : ''}
                  {selectedPt.mKnm.toFixed(1)} / {analysis.phiMn} kN·m (
                  {((Math.abs(selectedPt.mKnm) / Math.max(1, analysis.phiMn)) * 100).toFixed(0)}%)
                </div>
              </div>
              <div className="bg-[#f6f7f8] dark:bg-[#1b222d] rounded px-2 py-1">
                <div className="text-[#606770] dark:text-slate-400">Section State (Mcr = {analysis.mcr})</div>
                <div className="font-semibold text-[#1c1e21] dark:text-slate-200">
                  {selCracked ? 'Cracked (> Mcr)' : 'Uncracked (≤ Mcr)'}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="no-print text-[11px] text-[#606770] dark:text-slate-400">
            Click anywhere along the SFD or BMD diagram to inspect station V(x), M(x), and capacity checks.
          </div>
        )}
      </div>
    );
  }

  if (params.structureType === 'column' && analysis.pmCurve.length > 2) {
    const pts = analysis.pmCurve;
    const w = 360;
    const h = compact ? 114 : 150;
    const padL = 40;
    const padR = 16;
    const padT = 14;
    const padB = 22;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;

    const maxMu = Math.max(20, analysis.mu * 1.15, ...pts.map((p) => p.muKnm)) * 1.08;
    const maxPu = Math.max(100, params.appliedLoad * 1.1, ...pts.map((p) => p.puKn)) * 1.08;

    const xToSvg = (m: number) => padL + (m / maxMu) * innerW;
    const yToSvg = (p: number) => padT + innerH - (p / maxPu) * innerH;

    const curvePath = pts
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xToSvg(pt.muKnm).toFixed(1)} ${yToSvg(pt.puKn).toFixed(1)}`)
      .join(' ');
    const fillPath = `${curvePath} L ${xToSvg(0).toFixed(1)} ${yToSvg(0).toFixed(1)} Z`;

    const opX = xToSvg(analysis.mu);
    const opY = yToSvg(params.appliedLoad);
    const pmEval = evaluatePmCapacityAtPu(pts, params.appliedLoad);
    const safe = pmEval.insideEnvelope && analysis.mu <= pmEval.muCapAtPu;
    const flipLabelLeft = opX > w - padR - 68;

    let balancedIdx = 0;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].muKnm > pts[balancedIdx].muKnm) balancedIdx = i;
    }
    const balancedPt = pts[balancedIdx];

    const handlePmClick = (e: MouseEvent<SVGSVGElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const svgX = ((e.clientX - rect.left) / rect.width) * w;
      const svgY = ((e.clientY - rect.top) / rect.height) * h;

      const distOp = Math.hypot(svgX - opX, svgY - opY);
      let closestIdx = 0;
      let minDist = Infinity;
      for (let i = 0; i < pts.length; i++) {
        const d = Math.hypot(svgX - xToSvg(pts[i].muKnm), svgY - yToSvg(pts[i].puKn));
        if (d < minDist) {
          minDist = d;
          closestIdx = i;
        }
      }
      if (distOp < 15 && distOp <= minDist) {
        setSelectedPmTarget('design');
      } else {
        setSelectedPmTarget(closestIdx);
      }
    };

    const selectedCurvePt =
      typeof selectedPmTarget === 'number' && selectedPmTarget >= 0 && selectedPmTarget < pts.length
        ? pts[selectedPmTarget]
        : null;

    const curveZoneLabel = selectedCurvePt
      ? selectedCurvePt.puKn <= 0.5
        ? 'Pure Bending (Pu = 0)'
        : selectedPmTarget === balancedIdx || Math.abs(selectedCurvePt.puKn - balancedPt.puKn) <= 1.5
          ? 'Balanced Failure Nose (Max Mu)'
          : selectedCurvePt.puKn > balancedPt.puKn
            ? 'Compression-Controlled Zone'
            : 'Tension-Controlled Zone'
      : '';

    return (
      <div className="space-y-2">
        <div className="border border-[#dadde1] dark:border-slate-700 rounded bg-[#f6f7f8] dark:bg-[#19202b] p-2.5">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="font-semibold text-[#1c1e21] dark:text-slate-200">
              Column Pu–Mu Interaction Envelope ({params.designCode === 'IS456' ? 'IS 456' : 'ACI 318'})
            </span>
            <span className="font-mono-tabular text-[#525860] dark:text-slate-400">
              Demand: ({analysis.mu} kN·m, {params.appliedLoad} kN) · Cap @ Pu: {pmEval.muCapAtPu} kN·m
            </span>
          </div>
          <svg
            viewBox={`0 0 ${w} ${h}`}
            onClick={handlePmClick}
            className="w-full h-auto block cursor-crosshair select-none"
            role="img"
            aria-label="Column Axial-Moment Interaction Curve — click to inspect point"
          >
            <line x1={padL} y1={padT + innerH} x2={w - padR} y2={padT + innerH} stroke="#94a3b8" strokeWidth="1" />
            <line x1={padL} y1={padT} x2={padL} y2={padT + innerH} stroke="#94a3b8" strokeWidth="1" />
            <path d={fillPath} fill="rgba(46, 133, 85, 0.14)" />
            <path d={curvePath} fill="none" stroke="#2e8555" strokeWidth="2" />
            {selectedCurvePt && (
              <>
                <line
                  x1={xToSvg(selectedCurvePt.muKnm)}
                  y1={yToSvg(selectedCurvePt.puKn)}
                  x2={xToSvg(selectedCurvePt.muKnm)}
                  y2={padT + innerH}
                  stroke="#c2410c"
                  strokeWidth="1"
                  strokeDasharray="3 2"
                />
                <line
                  x1={padL}
                  y1={yToSvg(selectedCurvePt.puKn)}
                  x2={xToSvg(selectedCurvePt.muKnm)}
                  y2={yToSvg(selectedCurvePt.puKn)}
                  stroke="#c2410c"
                  strokeWidth="1"
                  strokeDasharray="3 2"
                />
                <circle
                  cx={xToSvg(selectedCurvePt.muKnm)}
                  cy={yToSvg(selectedCurvePt.puKn)}
                  r="4.5"
                  fill="#c2410c"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              </>
            )}
            {selectedPmTarget === 'design' && (
              <circle
                cx={opX}
                cy={opY}
                r="7.5"
                fill="none"
                stroke="#c2410c"
                strokeWidth="1.5"
              />
            )}
            <circle
              cx={opX}
              cy={opY}
              r="4.5"
              fill={safe ? '#1b7f37' : '#d93829'}
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <text
              x={flipLabelLeft ? opX - 7 : opX + 7}
              y={Math.max(padT + 10, opY - 4)}
              fontSize="9"
              fontWeight="600"
              textAnchor={flipLabelLeft ? 'end' : 'start'}
              fill={safe ? '#1b7f37' : '#b31b1b'}
            >
              Design Point
            </text>
            <text x={padL - 5} y={padT + 8} fontSize="8.5" textAnchor="end" fill="#64748b">
              {maxPu.toFixed(0)} kN
            </text>
            <text x={w - padR} y={h - 5} fontSize="8.5" textAnchor="end" fill="#64748b">
              Mu ({maxMu.toFixed(0)} kN·m)
            </text>
          </svg>
        </div>

        {selectedPmTarget === 'design' ? (
          <div className="border border-[#dadde1] dark:border-slate-700 rounded bg-white dark:bg-[#151b24] px-3 py-2 text-xs">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-semibold text-[#1c1e21] dark:text-slate-100">
                Operating Design Point ({safe ? 'Inside Safe Envelope' : 'Outside Capacity Envelope'})
              </span>
              <button
                type="button"
                onClick={() => setSelectedPmTarget(null)}
                aria-label="Clear selected point"
                className="no-print p-0.5 text-[#606770] hover:text-[#1c1e21] dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono-tabular text-[11px]">
              <div className="bg-[#f6f7f8] dark:bg-[#1b222d] rounded px-2 py-1">
                <div className="text-[#606770] dark:text-slate-400">Factored Axial Pu</div>
                <div className="font-semibold text-[#1c1e21] dark:text-slate-200">
                  {params.appliedLoad} / {analysis.secondaryCapacity} kN
                </div>
              </div>
              <div className="bg-[#f6f7f8] dark:bg-[#1b222d] rounded px-2 py-1">
                <div className="text-[#606770] dark:text-slate-400">Moment Mu vs Cap @ Pu</div>
                <div className={`font-semibold ${safe ? 'text-[#1b7f37] dark:text-emerald-400' : 'text-[#b31b1b] dark:text-red-400'}`}>
                  {analysis.mu} / {pmEval.muCapAtPu} kN·m
                </div>
              </div>
              <div className="bg-[#f6f7f8] dark:bg-[#1b222d] rounded px-2 py-1">
                <div className="text-[#606770] dark:text-slate-400">Slenderness (lex/D)</div>
                <div className="font-semibold text-[#1c1e21] dark:text-slate-200">
                  {analysis.slendernessRatio} ({analysis.isSlenderColumn ? 'Slender' : 'Short'})
                </div>
              </div>
            </div>
          </div>
        ) : selectedCurvePt ? (
          <div className="border border-[#dadde1] dark:border-slate-700 rounded bg-white dark:bg-[#151b24] px-3 py-2 text-xs">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-[#1c1e21] dark:text-slate-100">
                  Envelope Capacity Point
                </span>
                <span className="text-[11px] font-medium text-[#2e8555] dark:text-emerald-400">
                  {curveZoneLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPmTarget(null)}
                aria-label="Clear selected point"
                className="no-print p-0.5 text-[#606770] hover:text-[#1c1e21] dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono-tabular text-[11px]">
              <div className="bg-[#f6f7f8] dark:bg-[#1b222d] rounded px-2 py-1">
                <div className="text-[#606770] dark:text-slate-400">Axial Capacity Pu</div>
                <div className="font-semibold text-[#1c1e21] dark:text-slate-200">
                  {selectedCurvePt.puKn.toFixed(1)} kN
                </div>
              </div>
              <div className="bg-[#f6f7f8] dark:bg-[#1b222d] rounded px-2 py-1">
                <div className="text-[#606770] dark:text-slate-400">Moment Capacity Mu</div>
                <div className="font-semibold text-[#1c1e21] dark:text-slate-200">
                  {selectedCurvePt.muKnm.toFixed(1)} kN·m
                </div>
              </div>
              <div className="bg-[#f6f7f8] dark:bg-[#1b222d] rounded px-2 py-1">
                <div className="text-[#606770] dark:text-slate-400">Eccentricity e = M/P</div>
                <div className="font-semibold text-[#1c1e21] dark:text-slate-200">
                  {selectedCurvePt.puKn > 1
                    ? `${((selectedCurvePt.muKnm / selectedCurvePt.puKn) * 1000).toFixed(0)} mm`
                    : 'Pure Bending (∞)'}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="no-print text-[11px] text-[#606770] dark:text-slate-400">
            Click any point on the Pu–Mu envelope curve or the Design Point to inspect axial-moment capacity.
          </div>
        )}
      </div>
    );
  }

  return null;
}
