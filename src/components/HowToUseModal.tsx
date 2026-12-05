import { useEffect } from 'react';
import {
  BookOpen,
  Eye,
  FileText,
  HelpCircle,
  Info,
  Layers,
  Sparkles,
  X,
} from 'lucide-react';

interface HowToUseModalProps {
  open: boolean;
  onClose: () => void;
}

export function HowToUseModal({ open, onClose }: HowToUseModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#1c1e21]/65 p-4 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-use-title"
    >
      <div className="w-full max-w-2xl max-h-[86vh] flex flex-col bg-white text-[#1c1e21] border border-[#dadde1] rounded-lg shadow-2xl overflow-hidden">
        {/* Dialog Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#f6f7f8] border-b border-[#dadde1] shrink-0">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#2e8555]" />
            <h2
              id="how-to-use-title"
              className="font-display text-sm sm:text-base font-bold text-[#1c1e21]"
            >
              How to Use FerroStruct Studio
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close How to Use dialog"
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#525860] bg-white hover:bg-[#ebedf0] border border-[#dadde1] rounded transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>

        {/* Scrollable Docusaurus-Light Guide Content */}
        <div className="overflow-y-auto p-5 space-y-4 text-xs sm:text-[13px] leading-relaxed">
          {/* Quick Intro Callout */}
          <div className="rounded-md border border-[#b6e3f4] bg-[#eef9fd] text-[#0c5460] p-3.5 flex items-start gap-2.5">
            <Info className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <span className="font-semibold">IS 456:2000 Limit State Workspace: </span>
              All structural checks — flexure, shear, development length (<span className="font-mono-tabular font-semibold">Ld</span>),
              deflection (<span className="font-mono-tabular font-semibold">L/d</span>), bar spacing, and Table 16 exposure cover — update live in 3D as you adjust parameters in the bottom dock.
            </div>
          </div>

          {/* 1. Code, Material & Exposure */}
          <section className="border border-[#dadde1] rounded-md overflow-hidden">
            <div className="px-3.5 py-2 bg-[#f6f7f8] border-b border-[#dadde1] flex items-center gap-2 font-semibold text-[#1c1e21]">
              <BookOpen className="w-3.5 h-3.5 text-[#2e8555]" />
              <span>1. Select Structural Member &amp; IS 456 Grades</span>
            </div>
            <div className="p-3.5 space-y-2 text-[#525860]">
              <p>
                Choose a member in <strong className="text-[#1c1e21]">Code &amp; Mix</strong> (<strong className="text-[#1c1e21]">RC Beam</strong>, <strong className="text-[#1c1e21]">Column &amp; Footing</strong>, <strong className="text-[#1c1e21]">Flat Slab</strong>, or <strong className="text-[#1c1e21]">Retaining Wall</strong>), set beam support boundaries (<strong className="text-[#1c1e21]">Simply Supp. / Cantilever / Continuous (End)</strong>) or column frame restraint (<strong className="text-[#1c1e21]">Braced / Unbraced</strong>), and configure IS 456 grades and Table 16 exposure.
              </p>
              <div className="bg-[#f6f7f8] border border-[#ebedf0] rounded px-3 py-2 font-mono-tabular text-[11px] text-[#1c1e21]">
                Concrete: M20–M60 · Steel: Fe 415 / Fe 500 / Fe 550 · Exposure: Mild to Extreme (Table 5 &amp; 16)
              </div>
            </div>
          </section>

          {/* 2. Combined Point Loads, Torsion & Doubly Reinforced Beams */}
          <section className="border border-[#dadde1] rounded-md overflow-hidden">
            <div className="px-3.5 py-2 bg-[#f6f7f8] border-b border-[#dadde1] flex items-center gap-2 font-semibold text-[#1c1e21]">
              <Layers className="w-3.5 h-3.5 text-[#2e8555]" />
              <span>2. Dual Point Loads, Torsion &amp; Doubly Reinforced Steel</span>
            </div>
            <div className="p-3.5 space-y-2 text-[#525860]">
              <p>
                In <strong className="text-[#1c1e21]">Loads &amp; Checks</strong>, combine UDL (<span className="font-mono-tabular text-[#1c1e21]">w_u</span>) with up to two movable point loads (<span className="font-mono-tabular text-[#1c1e21]">Pu1, Pu2</span>) and optional torsion (<span className="font-mono-tabular text-[#1c1e21]">Tu</span>). Toggle <strong className="text-[#1c1e21]">SFD / BMD</strong> or <strong className="text-[#1c1e21]">Pu–Mu Curve</strong> to view live force diagrams, and adjust Soil <span className="font-mono-tabular text-[#1c1e21]">SBC</span> on columns and walls.
              </p>
              <p>
                In <strong className="text-[#1c1e21]">Section &amp; Rebar</strong>, choose <strong className="text-[#1c1e21]">Auto Doubly</strong>, <strong className="text-[#1c1e21]">Singly</strong>, or <strong className="text-[#1c1e21]">Doubly Reinforced</strong>. Deep beams (<span className="font-mono-tabular text-[#1c1e21]">D &gt; 750 mm</span>) or torsional webs automatically add 3D Cl. 26.5.1.3 side-face skin bars.
              </p>
            </div>
          </section>

          {/* 3. One-Click Cost Optimizer */}
          <section className="border border-[#dadde1] rounded-md overflow-hidden">
            <div className="px-3.5 py-2 bg-[#f6f7f8] border-b border-[#dadde1] flex items-center gap-2 font-semibold text-[#1c1e21]">
              <Sparkles className="w-3.5 h-3.5 text-[#2e8555]" />
              <span>3. Lowest-Cost Design Optimizer &amp; JSON Presets</span>
            </div>
            <div className="p-3.5 space-y-2 text-[#525860]">
              <p>
                Click <strong className="text-[#1c1e21]">Optimize</strong> in the dock toolbar to size the lowest-cost concrete + steel section passing flexure, shear, <span className="font-mono-tabular text-[#1c1e21]">Ld</span> anchorage, service <span className="font-mono-tabular text-[#1c1e21]">L/d</span> deflection, bar spacing, and Soil SBC checks. Use <strong className="text-[#1c1e21]">Save JSON / Load JSON</strong> in <strong className="text-[#1c1e21]">Cutaway &amp; View</strong> to store presets.
              </p>
              <div className="rounded border border-[#a3d9a5] bg-[#e6f6e6] text-[#1b7f37] px-3 py-2 text-xs">
                <strong>Tip:</strong> Set your applied loads, support condition, and exposure first, then run <strong>Optimize</strong> to size the most economical safe section automatically.
              </div>
            </div>
          </section>

          {/* 4. 3D Viewport & Printable Engineering Report */}
          <section className="border border-[#dadde1] rounded-md overflow-hidden">
            <div className="px-3.5 py-2 bg-[#f6f7f8] border-b border-[#dadde1] flex items-center gap-2 font-semibold text-[#1c1e21]">
              <Eye className="w-3.5 h-3.5 text-[#2e8555]" />
              <span>4. 3D Inspection, BBS &amp; PDF Calculation Report</span>
            </div>
            <div className="p-3.5 space-y-2 text-[#525860]">
              <ul className="list-disc pl-4 space-y-1">
                <li>
                  <strong className="text-[#1c1e21]">Orbit &amp; Inspect:</strong> Drag to rotate, scroll to zoom, right-drag to pan, and click any rebar cage, compression bar, side-face bar, stirrup, or point load to inspect its spec.
                </li>
                <li>
                  <strong className="text-[#1c1e21]">X-Ray / Stress / Explode:</strong> Switch view modes or drag <span className="font-mono-tabular text-[#1c1e21]">Explode (0–100%)</span> to separate concrete cover from internal reinforcement. Press <kbd className="px-1.5 py-0.5 text-[11px] font-mono-tabular bg-[#f6f7f8] border border-[#dadde1] rounded text-[#1c1e21]">H</kbd> to collapse the dock.
                </li>
                <li>
                  <strong className="text-[#1c1e21]">Design Report &amp; BBS:</strong> Click <span className="inline-flex items-center gap-1 font-semibold text-[#2e8555]"><FileText className="w-3 h-3" />Design Report</span> in the top bar for a printable A4 calculation sheet with SFD/BMD or Pu–Mu charts and a full Bar Bending Schedule.
                </li>
              </ul>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
