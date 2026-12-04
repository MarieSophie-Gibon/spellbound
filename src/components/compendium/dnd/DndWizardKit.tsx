import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Save, X } from "lucide-react";
import { ModalLayout } from "@/components/ui/ModalLayout";

// Briques communes des wizards du compendium D&D (mêmes styles que les wizards COF).

export function Field({ label, hint, className = "", children }: { label: string; hint?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label className="text-[10px] uppercase tracking-[0.15em] text-white/60">{label}</label>
      {children}
      {hint && <p className="text-[11px] text-white/40 italic">{hint}</p>}
    </div>
  );
}

export function Pill({ active, onClick, children, label }: { active: boolean; onClick: () => void; children: ReactNode; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      className={`px-2.5 py-1 rounded-full text-[11px] border transition-all ${
        active ? "border-[#E3CCCD]/60 bg-[#E3CCCD]/15 text-[#E3CCCD]" : "border-white/15 text-white/50 hover:border-white/30 hover:text-white/70"
      }`}
    >
      {children}
    </button>
  );
}

/** Case à cocher avec libellé, pour activer une partie du formulaire. */
export function Toggle({ checked, onChange, children }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode }) {
  return (
    <label className="inline-flex items-center gap-2 cursor-pointer text-[12px] text-white/75 select-none">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-[#E3CCCD] w-3.5 h-3.5" />
      {children}
    </label>
  );
}

export const lineInput =
  "w-full bg-transparent border-b border-white/20 focus:border-[#E3CCCD]/60 py-1.5 text-white text-sm outline-none transition-colors placeholder:text-white/25";

export const titleInput =
  "w-full bg-transparent border-b border-white/30 focus:border-[#E3CCCD]/80 py-2.5 text-white text-lg outline-none transition-colors placeholder:text-white/35";

export const textArea =
  "w-full h-40 bg-white/5 border border-white/20 focus:border-white/35 rounded-xl p-4 text-white text-sm outline-none transition-colors resize-none leading-relaxed placeholder:text-white/35";

interface DndWizardShellProps {
  title: string;
  steps: { label: string }[];
  stepIndex: number;
  onStepClick: (index: number) => void;
  onClose: () => void;
  onSubmit: () => void;
  isPending: boolean;
  submitLabel: string;
  children: ReactNode;
}

/** Modale du wizard : en-tête avec les étapes, contenu défilant, pied avec Précédent / Suivant / Enregistrer. */
export function DndWizardShell({ title, steps, stepIndex, onStepClick, onClose, onSubmit, isPending, submitLabel, children }: DndWizardShellProps) {
  const isLast = stepIndex === steps.length - 1;
  return (
    <ModalLayout>
      {/* HEADER */}
      <div className="relative z-10 shrink-0 px-8 pt-5 pb-5 border-b border-white/8 bg-black/10">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#E3CCCD]/50">{title}</p>
          <button onClick={onClose} aria-label="Fermer" className="p-2 text-white/30 hover:text-white/70 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-0">
          {steps.map((s, i) => (
            <div key={s.label} className="flex items-center">
              <button
                onClick={() => onStepClick(i)}
                className={`flex items-center gap-2.5 transition-colors ${stepIndex === i ? "text-[#E3CCCD]" : stepIndex > i ? "text-white/60 hover:text-white/80" : "text-white/20 hover:text-white/40"}`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold border transition-all ${stepIndex === i ? "border-[#E3CCCD] bg-[#E3CCCD]/15 text-[#E3CCCD]" : stepIndex > i ? "border-white/30 bg-white/10 text-white/50" : "border-white/15 text-white/20"}`}
                >
                  {i + 1}
                </span>
                <span className="text-[11px] uppercase tracking-widest font-medium hidden lg:block">{s.label}</span>
              </button>
              {i < steps.length - 1 && <div className={`w-8 h-px mx-3 transition-colors ${stepIndex > i ? "bg-white/30" : "bg-white/10"}`} />}
            </div>
          ))}
        </div>
      </div>

      {/* CONTENT */}
      <div className="relative z-10 flex-1 overflow-y-auto px-8 py-7 scrollbar-thin scrollbar-thumb-white/8">{children}</div>

      {/* FOOTER */}
      <div className="relative z-10 shrink-0 px-8 py-5 border-t border-white/8 bg-black/10 flex justify-between items-center">
        <div>
          {stepIndex > 0 && (
            <button onClick={() => onStepClick(stepIndex - 1)} className="flex items-center gap-2 text-white/55 hover:text-white transition-colors text-[13px]">
              <ArrowLeft className="w-3.5 h-3.5" /> Précédent
            </button>
          )}
        </div>

        {!isLast ? (
          <button
            onClick={() => onStepClick(stepIndex + 1)}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#29206A]/60 hover:bg-[#29206A]/80 border border-[#E3CCCD]/25 hover:border-[#E3CCCD]/50 rounded-xl text-white text-[13px] transition-all active:scale-95"
          >
            Suivant <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            onClick={onSubmit}
            disabled={isPending}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#E3CCCD]/10 hover:bg-[#E3CCCD]/20 border border-[#E3CCCD]/40 hover:border-[#E3CCCD]/70 rounded-xl text-[#E3CCCD] text-[13px] transition-all active:scale-95 disabled:opacity-40"
          >
            <Save className="w-3.5 h-3.5" />
            {isPending ? "Sauvegarde..." : submitLabel}
          </button>
        )}
      </div>
    </ModalLayout>
  );
}
