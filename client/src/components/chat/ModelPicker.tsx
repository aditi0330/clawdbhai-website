import { useState, useRef, useEffect } from "react";
import { ChevronDown, Lock, Check, Zap, Brain, Cpu } from "lucide-react";
import type { ModelInfo } from "@/hooks/useSubscription";

const SPEED_ICONS: Record<string, React.ReactNode> = {
  fast:     <Zap className="w-3 h-3 text-emerald-500" />,
  medium:   <Cpu className="w-3 h-3 text-blue-500" />,
  powerful: <Brain className="w-3 h-3 text-purple-500" />,
};

const PLAN_LABELS: Record<string, string> = {
  plus: "Plus",
  pro:  "Pro",
};

interface ModelPickerProps {
  models: ModelInfo[];
  selectedModel: string;
  onSelect: (modelId: string) => void;
  onLockedClick: (model: ModelInfo) => void;
  disabled?: boolean;
}

export function ModelPicker({ models, selectedModel, onSelect, onLockedClick, disabled }: ModelPickerProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const current = models.find((m) => m.id === selectedModel) ?? models[0];

  return (
    <div ref={ref} className="relative">
      {/* Trigger pill */}
      <button
        onClick={() => !disabled && setOpen((v) => !v)}
        disabled={disabled}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-all font-mono text-xs text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
      >
        {current && SPEED_ICONS[current.speed]}
        <span className="text-slate-700">{current?.displayName ?? "Select model"}</span>
        <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 top-full mt-1 w-64 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
          <div className="px-3 py-2 border-b border-slate-100">
            <span className="font-mono text-[10px] text-slate-400 uppercase tracking-widest">Model</span>
          </div>
          {models.map((model) => {
            const isSelected = model.id === selectedModel;
            const isLocked = model.locked;
            return (
              <button
                key={model.id}
                onClick={() => {
                  if (isLocked) {
                    onLockedClick(model);
                    setOpen(false);
                  } else {
                    onSelect(model.id);
                    setOpen(false);
                  }
                }}
                className={`w-full flex items-start gap-3 px-3 py-2.5 transition-all text-left ${
                  isLocked
                    ? "opacity-50 hover:opacity-80 hover:bg-slate-50 cursor-pointer"
                    : isSelected
                    ? "bg-indigo-50 hover:bg-indigo-50"
                    : "hover:bg-slate-50 cursor-pointer"
                }`}
              >
                <span className="mt-0.5 shrink-0">{SPEED_ICONS[model.speed]}</span>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`font-mono text-xs ${isSelected ? "text-indigo-600" : "text-slate-700"}`}>
                      {model.displayName}
                    </span>
                    <span className="font-mono text-[9px] text-slate-400">{model.provider}</span>
                    {isLocked && PLAN_LABELS[model.minPlan] && (
                      <span className="font-mono text-[9px] bg-amber-50 text-amber-600 border border-amber-200 px-1.5 py-0.5 rounded">
                        {PLAN_LABELS[model.minPlan]}
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-[10px] text-slate-400 mt-0.5 leading-snug">{model.description}</p>
                </div>

                <span className="shrink-0 mt-0.5">
                  {isLocked ? (
                    <Lock className="w-3 h-3 text-slate-300" />
                  ) : isSelected ? (
                    <Check className="w-3.5 h-3.5 text-indigo-500" />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
