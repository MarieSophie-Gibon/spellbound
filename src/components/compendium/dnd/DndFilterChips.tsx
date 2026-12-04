import type { ReactNode } from "react";

// Briques communes aux panneaux de filtres du compendium D&D (sorts, dons, historiques…).

export function FilterChip({ active, onClick, title, children }: { active: boolean; onClick: () => void; title?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={title}
      className={`px-2 py-0.5 rounded-full border text-[11px] transition-colors ${
        active ? "border-[#E3CCCD]/60 bg-[#29206A]/70 text-[#E3CCCD]" : "border-white/12 text-white/50 hover:text-white/80 hover:border-white/25"
      }`}
    >
      {children}
    </button>
  );
}

export function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-[9px] uppercase tracking-widest text-[#E3CCCD]/55">{label}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}
