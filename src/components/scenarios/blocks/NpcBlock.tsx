import { useState, useEffect, useRef } from "react";
import { Users, Search, MessageSquare, Info, X, UserPlus } from "lucide-react";
import { useScenarioBlocksData } from "@/hooks/scenarios/useScenarioBlocksData";
import { MagicCard } from "@/components/ui/MagicCard";
import { PNJWizard } from "@/components/personnage/cof/wizard/PNJWizard";
import { preserveScroll, resizeTextareaPreserveScroll } from "./textareaScroll";
import type { RpgSystem } from "@/lib/types/rpgSystem";
import { useDndNpcs } from "@/hooks/systems/dnd5e/personnage/useDndNpcs";

interface NpcBlockProps {
  campaignId: string;
  /** D&D 5e : recherche dans les PNJ D&D de la campagne. */
  campaignSystem?: RpgSystem;
  data: {
    npcId?: string;
    nom?: string;
    imageUrl?: string;
    contexte?: string;
    informations?: string;
  };
  onChange: (newData: Partial<NpcBlockProps["data"]>) => void;
}

interface PnjResult {
  id: string;
  name: string;
  image_url: string | null;
}

function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function NpcBlock({ campaignId, campaignSystem, data, onChange }: NpcBlockProps) {
  const scenarioBlocksData = useScenarioBlocksData();
  const isDnd = campaignSystem === "DND5E";
  const dndNpcs = useDndNpcs(campaignId, isDnd).data;
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<PnjResult[]>([]);
  const [showWizard, setShowWizard] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const hasValidCampaignId = isValidUuid(campaignId);
  const contexteRef = useRef<HTMLTextAreaElement>(null);
  const informationsRef = useRef<HTMLTextAreaElement>(null);

  const preserveScrollAndChange = (patch: Partial<NpcBlockProps["data"]>) => {
    preserveScroll(() => onChange(patch));
  };

  // Initialise les hauteurs des textareas au montage/changement de PNJ.
  useEffect(() => {
    [contexteRef, informationsRef].forEach(ref => {
      if (ref.current) resizeTextareaPreserveScroll(ref.current);
    });
  }, [data.npcId]);

  // Recherche des PNJs dans la base de données
  useEffect(() => {
    if (isDnd || data.nom || showWizard || !hasValidCampaignId) {
      return;
    }

    const searchPnjs = async () => {
      try {
        const results = await scenarioBlocksData.searchPnjs(campaignId, searchTerm, { limit: 5 });
        setSearchResults(results as PnjResult[]);
      } catch {
        setSearchResults([]);
      }
    };

    const debounce = setTimeout(searchPnjs, 300);
    return () => clearTimeout(debounce);
  }, [isDnd, searchTerm, data.nom, showWizard, campaignId, hasValidCampaignId, scenarioBlocksData]);

  // D&D : filtre en mémoire les PNJ D&D de la campagne.
  const dndTerm = searchTerm.trim().toLowerCase();
  const dndResults: PnjResult[] = isDnd
    ? (dndNpcs ?? [])
        .filter((n) => !dndTerm || n.name.toLowerCase().includes(dndTerm))
        .slice(0, 5)
        .map((n) => ({ id: n.id, name: n.name, image_url: n.image_url }))
    : [];

  // D&D : fiche du PNJ choisi, pour reprendre le cadrage de son illustration.
  const dndNpc = isDnd && data.npcId ? dndNpcs?.find((n) => n.id === data.npcId) ?? null : null;

  const visibleResults = (data.nom || showWizard || !hasValidCampaignId) ? [] : isDnd ? dndResults : searchResults;

  // Si aucun PNJ n'est défini, on affiche l'interface de recherche/création
  if (!data.nom) {
    return (
      <>
        <div className="flex flex-col border border-violet-500/20 bg-violet-500/5 rounded-2xl overflow-visible shadow-lg p-4 md:p-5">
          <div className="flex items-center gap-2 text-violet-400 mb-4">
            <Users className="w-5 h-5" />
            <span className="text-[13px] uppercase tracking-widest font-bold">Rencontre PNJ</span>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-violet-400/50" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onFocus={() => setShowDropdown(true)}
              onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
              placeholder="Rechercher un PNJ existant..."
              className="w-full bg-black/20 border border-violet-500/20 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white outline-none focus:border-violet-400/50 transition-colors"
            />
            
            {/* Résultats de recherche */}
            {showDropdown && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-[#1E1941] border border-violet-500/20 rounded-xl shadow-xl overflow-hidden z-20">
                {visibleResults.map(npc => (
                  <button
                    key={npc.id}
                    onClick={() => onChange({ npcId: npc.id, nom: npc.name, imageUrl: npc.image_url ?? undefined })}
                    className="w-full flex items-center gap-3 p-3 hover:bg-violet-500/10 transition-colors text-left border-b border-white/5 last:border-0"
                  >
                    <img src={npc.image_url || '/default-avatar.png'} alt={npc.name} className="w-8 h-8 rounded-full object-cover border border-violet-500/30 bg-black/50" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-white whitespace-pre-wrap wrap-break-word">{npc.name}</div>
                    </div>
                  </button>
                ))}
                
                {/* Option Création à la volée via le Wizard (COF ; en D&D, on crée depuis les personnages) */}
                {isDnd && visibleResults.length === 0 && (
                  <div className="p-3 text-[12px] text-white/40 italic">Aucun PNJ trouvé.</div>
                )}
                {!isDnd && <button
                  onClick={() => setShowWizard(true)}
                  disabled={!hasValidCampaignId}
                  className="w-full flex items-center gap-2 p-3 text-sm text-violet-300 hover:bg-violet-500/10 hover:text-violet-200 transition-colors bg-black/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <UserPlus className="w-4 h-4" />
                  {hasValidCampaignId ? "Créer un nouveau PNJ" : "Campagne invalide (création désactivée)"}
                </button>}
              </div>
            )}
          </div>
        </div>

        {/* PNJWizard en modale */}
        {showWizard && (
          <PNJWizard
            campaignId={campaignId}
            onClose={() => setShowWizard(false)}
            onSuccess={(pnj) => {
              if (pnj) {
                onChange({ npcId: pnj.id, nom: pnj.name, imageUrl: pnj.image_url ?? undefined });
              }
              setShowWizard(false);
            }}
          />
        )}
      </>
    );
  }

  // Si le PNJ est sélectionné, on affiche l'interface du bloc
  return (
    <div className="flex items-start border border-violet-500/20 bg-violet-500/5 rounded-2xl overflow-visible shadow-lg relative group/block">
      
      {/* Bouton pour changer de PNJ */}
      <button 
        onClick={() => onChange({ npcId: undefined, nom: undefined, imageUrl: undefined, contexte: undefined, informations: undefined })}
        className="absolute top-3 right-3 p-1.5 bg-black/40 hover:bg-red-500/80 text-white rounded-lg opacity-0 group-hover/block:opacity-100 transition-all z-10"
        title="Changer de PNJ (réinitialise le bloc)"
      >
        <X className="w-4 h-4" />
      </button>

      {/* GAUCHE : MagicCard avatar */}
      <div className="shrink-0 p-4">
        <MagicCard
          imageUrl={dndNpc?.image_url ?? data.imageUrl}
          imageFrame={dndNpc?.card_frame}
          title={data.nom}
        />
      </div>

      {/* DROITE : Header + zones de texte */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="p-4 md:p-5 border-b border-violet-500/10">
          <span className="text-[10px] uppercase tracking-widest text-violet-400/80 font-medium">Personnage non-joueur</span>
          <h3 className="text-lg font-serif text-white tracking-wide mt-1">{data.nom}</h3>
        </div>

        {/* Zones de texte */}
        <div className="p-4 md:p-5 flex flex-col gap-4">
          
          {/* Contexte de la rencontre */}
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4 text-violet-300/80" />
            </div>
            <div className="flex-1">
              <h4 className="text-[11px] uppercase tracking-widest text-white/50 mb-1.5">Contexte / Attitude</h4>
              <textarea
                ref={contexteRef}
                value={data.contexte || ""}
                onChange={(e) => preserveScrollAndChange({ contexte: e.target.value })}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="Que fait-il quand les joueurs arrivent ? Quelle est son humeur ?"
                className="w-full bg-transparent text-white/80 text-[13px] leading-relaxed outline-none resize-none overflow-hidden min-h-10 placeholder:text-white/20 focus:bg-white/5 p-2 -ml-2 rounded-lg transition-colors"
                onInput={(e) => resizeTextareaPreserveScroll(e.target as HTMLTextAreaElement)}
              />
            </div>
          </div>

          <div className="w-full h-px bg-violet-500/10" />

          {/* Informations détenues */}
          <div className="flex gap-3">
            <div className="w-8 h-8 rounded-lg bg-violet-500/10 border border-violet-500/20 flex items-center justify-center shrink-0">
              <Info className="w-4 h-4 text-violet-400" />
            </div>
            <div className="flex-1">
              <h4 className="text-[11px] uppercase tracking-widest text-violet-300 mb-1.5 font-medium">Informations clés</h4>
              <textarea
                ref={informationsRef}
                value={data.informations || ""}
                onChange={(e) => preserveScrollAndChange({ informations: e.target.value })}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="Quels secrets détient-il ? Que peut-il révéler aux joueurs ?"
                className="w-full bg-transparent text-violet-100/90 text-[13px] leading-relaxed outline-none resize-none overflow-hidden min-h-15 placeholder:text-violet-200/30 focus:bg-violet-500/10 p-2 -ml-2 rounded-lg transition-colors"
                onInput={(e) => resizeTextareaPreserveScroll(e.target as HTMLTextAreaElement)}
              />
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}