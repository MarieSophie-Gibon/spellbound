import { useState, type ReactNode } from "react";
import { ArrowLeft, Award, BookOpen, ChevronDown, Compass, Plus, Sparkles, Swords, Users, type LucideIcon } from "lucide-react";

function SectionPanel({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className={`grid transition-all duration-200 ease-in-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}

export type DndCompendiumSection = "classes" | "especes" | "historiques" | "dons" | "sorts" | "equipements";
export type DndSection = DndCompendiumSection | "bestiaire";

interface DndSectionConfig {
  id: DndCompendiumSection;
  label: string;
  emptyLabel: string;
  createLabel: string;
  icon: LucideIcon;
}

const DND_COMPENDIUM_SECTIONS: DndSectionConfig[] = [
  { id: "classes", label: "Classes", emptyLabel: "Aucune classe.", createLabel: "Ajouter une Classe", icon: BookOpen },
  { id: "especes", label: "Espèces", emptyLabel: "Aucune espèce.", createLabel: "Ajouter une Espèce", icon: Users },
  { id: "historiques", label: "Historiques", emptyLabel: "Aucun historique.", createLabel: "Ajouter un Historique", icon: Compass },
  { id: "dons", label: "Dons", emptyLabel: "Aucun don.", createLabel: "Ajouter un Don", icon: Award },
  { id: "sorts", label: "Sorts", emptyLabel: "Aucun sort.", createLabel: "Ajouter un Sort", icon: Sparkles },
  { id: "equipements", label: "Équipements", emptyLabel: "Aucun équipement.", createLabel: "Ajouter un Équipement", icon: Swords },
];

interface DndCompendiumSidebarProps {
  onBack: () => void;
  readOnly?: boolean;
  mode?: "compendium" | "bestiaire";
  /** Section ouverte, si la page la pilote (sinon état interne). */
  activeSection?: DndSection | null;
  onSectionChange?: (section: DndSection | null) => void;
  /** Contenu à afficher sous une section à la place du message « Aucun … ». */
  sectionContent?: Partial<Record<DndSection, ReactNode>>;
  /** Appelé par le menu « Peupler… » : ouvre le wizard de la section (si elle en a un). */
  onCreate?: (section: DndSection) => void;
}

function SectionHeader({ label, isOpen, onToggle }: { label: string; isOpen: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className={`flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg transition-all text-[12px] font-medium ${isOpen ? "text-[#E3CCCD] bg-[#29206A]/40" : "text-white/50 hover:text-white/80 hover:bg-white/5"}`}
    >
      <span>{label}</span>
      <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
    </button>
  );
}

function EmptySection({ open, label, children }: { open: boolean; label: string; children?: ReactNode }) {
  return (
    <SectionPanel open={open}>
      <div className="mt-1 space-y-0.5 ml-2 border-l border-[#E3CCCD]/20 pl-2 mb-1">
        {children ?? <div className="text-[11px] text-white/30 italic py-1.5 px-2">{label}</div>}
      </div>
    </SectionPanel>
  );
}

export function DndCompendiumSidebar({
  onBack,
  readOnly = false,
  mode = "compendium",
  activeSection: controlledSection,
  onSectionChange,
  sectionContent,
  onCreate,
}: DndCompendiumSidebarProps) {
  const [showMenu, setShowMenu] = useState(false);
  const [internalSection, setInternalSection] = useState<DndSection | null>(mode === "bestiaire" ? "bestiaire" : "classes");
  const isControlled = controlledSection !== undefined;
  const activeSection = isControlled ? controlledSection : internalSection;
  const setActiveSection = (section: DndSection | null) => {
    if (!isControlled) setInternalSection(section);
    onSectionChange?.(section);
  };
  const isBestiaireMode = mode === "bestiaire";
  const toggleSection = (section: DndSection) => setActiveSection(activeSection === section ? null : section);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 min-h-0 overflow-y-auto py-2 px-3 scrollbar-thin scrollbar-thumb-white/5">
        <div className="w-full">
          {isBestiaireMode ? (
            <>
              <SectionHeader label="Créatures" isOpen={activeSection === "bestiaire"} onToggle={() => toggleSection("bestiaire")} />
              <EmptySection open={activeSection === "bestiaire"} label="Aucune créature.">
                {sectionContent?.bestiaire}
              </EmptySection>
            </>
          ) : (
            DND_COMPENDIUM_SECTIONS.map((section) => (
              <div key={section.id}>
                <SectionHeader label={section.label} isOpen={activeSection === section.id} onToggle={() => toggleSection(section.id)} />
                <EmptySection open={activeSection === section.id} label={section.emptyLabel}>
                  {sectionContent?.[section.id]}
                </EmptySection>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="p-4 space-y-3 shrink-0 bg-black/10 border-t border-white/5 relative">
        {!readOnly && showMenu && (
          <div className="absolute bottom-27.5 left-4 right-4 bg-[#1E1941]/95 border border-[#E3CCCD]/30 rounded-xl shadow-2xl backdrop-blur-xl overflow-hidden animate-in fade-in slide-in-from-bottom-2 z-50">
            {isBestiaireMode ? (
              <button
                onClick={() => {
                  setShowMenu(false);
                  setActiveSection("bestiaire");
                  onCreate?.("bestiaire");
                }}
                className="w-full flex items-center gap-3 px-4 py-3 text-[13px] text-white hover:bg-white/10 transition-colors"
              >
                <BookOpen className="w-4 h-4 text-[#E3CCCD]" /> Ajouter une Créature
              </button>
            ) : (
              DND_COMPENDIUM_SECTIONS.map(({ id, createLabel, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => {
                    setShowMenu(false);
                    setActiveSection(id);
                    onCreate?.(id);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 text-[13px] text-white hover:bg-white/10 transition-colors"
                >
                  <Icon className="w-4 h-4 text-[#E3CCCD]" /> {createLabel}
                </button>
              ))
            )}
          </div>
        )}

        {!readOnly && (
          <button
            onClick={() => setShowMenu((m) => !m)}
            className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl border ${showMenu ? "border-[#E3CCCD] bg-[#29206A]/60" : "border-[#E3CCCD]/30 bg-[#29206A]/40"} text-white hover:bg-white/10 text-[13px] transition-all shadow-lg`}
          >
            <div className="flex items-center gap-3">
              <Plus className={`w-4 h-4 transition-transform ${showMenu ? "rotate-45 text-[#E3CCCD]" : ""}`} />
              Peupler...
            </div>
            <ChevronDown className={`w-4 h-4 transition-transform ${showMenu ? "rotate-180 text-[#E3CCCD]" : "text-white/50"}`} />
          </button>
        )}

        <button onClick={onBack} className="w-full flex items-center justify-start px-3 gap-3 py-2 text-white/60 hover:text-white text-[13px] transition-colors">
          <ArrowLeft className="w-4 h-4" /> Retour
        </button>
      </div>
    </div>
  );
}
