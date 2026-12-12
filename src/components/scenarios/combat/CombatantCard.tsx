import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { ChevronDown, CopyPlus, Crosshair, Maximize2, Minimize2, Minus, Pencil, Plus, Shield, Swords, Wand2, Zap, Heart, X } from "lucide-react";
import { MagicCard } from "@/components/ui/MagicCard";
import { RangCard } from "@/components/ui/RangCard";
import type { VoieSection } from "@/components/ui/RangCard";
import { CONDITION_OPTIONS, STAT_ORDER, toNumber } from "./types";
import { hasStatOverrides } from "./types";
import type { Combatant, CombatantStatOverrides, CombatFamilier, ConditionKey, MonsterStatsMap, VoieEntry } from "./types";
import { CombatantStatsEditor } from "./CombatantStatsEditor";
import { hasRangContent, normalizeVoieRang } from "@/lib/voieRanks";
import type { DndImageFrame } from "@/types/dnd/imageFrame";

const VOIE_FILTER_OPTIONS: { key: VoieSection; label: string; activeClass: string }[] = [
    { key: 'action',   label: 'Actions',   activeClass: 'text-[#f4a261] border-[#f4a261]/50 bg-[#f4a261]/10' },
    { key: 'bonus',    label: 'Bonus',     activeClass: 'text-[#e9c46a] border-[#e9c46a]/50 bg-[#e9c46a]/10' },
    { key: 'capacite', label: 'Capacités', activeClass: 'text-[#90e0ef] border-[#90e0ef]/50 bg-[#90e0ef]/10' },
    { key: 'familier', label: 'Familiers', activeClass: 'text-[#6ee7b7] border-[#6ee7b7]/50 bg-[#6ee7b7]/10' },
];

interface CombatantCardProps {
    combatant: Combatant;
    onUpdatePv: (newPv: number) => void;
    onToggleCondition: (cond: ConditionKey) => void;
    onClose?: () => void;
    onSummonFamilier?: (familier: CombatFamilier) => void;
    /** Retouche des stats (PNJ, monstres, familiers) : absent = pas d'édition. */
    onUpdateStatOverrides?: (overrides: CombatantStatOverrides | undefined) => void;
    /** Carte en grand format. */
    isExpanded?: boolean;
    onToggleExpanded?: () => void;
    /** Invoque un double du combattant (PJ : doppelgänger). */
    onDuplicate?: () => void;
}

function signedNum(n: number) {
    return n >= 0 ? `+${n}` : String(n);
}

function FlatVoieList({ voies, sections, wide = false }: { voies: VoieEntry[]; sections: Set<VoieSection>; wide?: boolean }) {
    const groups = voies
        .map(voie => ({
            voie,
            rangs: [...voie.rangsAcquis]
                .sort((a, b) => a - b)
                .map(rang => ({ rang, cap: normalizeVoieRang(voie.capacites[`rang${rang}`]) }))
                .filter(({ cap }) => hasRangContent(cap)),
        }))
        .filter(g => g.rangs.length > 0);

    if (groups.length === 0) {
        return <p className="text-[10px] text-white/30 italic">Aucune voie disponible.</p>;
    }

    return (
        <div className={wide ? "grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-x-4 gap-y-4 items-start content-start" : "space-y-3"}>
            {groups.map(({ voie, rangs }) => (
                <div key={voie.id}>
                    <div className="flex items-center gap-1.5 mb-1.5">
                        <span className="text-[8px] uppercase tracking-widest text-white/30 shrink-0">{voie.nom}</span>
                        <div className="flex-1 h-px bg-white/8" />
                    </div>
                    <div className="space-y-1.5">
                        {rangs.map(({ rang, cap }) => (
                            <RangCard key={rang} rang={cap} rangNum={rang} hideLegacy sections={sections} />
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}

/**
 * Vrai si l'un des textes est coupé (ellipse ou nombre de lignes limité) : il y a
 * alors quelque chose à déplier. Mesuré tant que l'élément est replié ; une fois
 * déplié, on garde la dernière mesure pour pouvoir le replier.
 */
function useIsTruncated(refs: RefObject<HTMLElement | null>[], isOpen: boolean, content: string): boolean {
    const [truncated, setTruncated] = useState(false);
    useLayoutEffect(() => {
        if (isOpen) return;
        const els = refs.map((r) => r.current).filter((el): el is HTMLElement => !!el);
        const check = () => setTruncated(els.some((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1));
        check();
        if (typeof ResizeObserver === "undefined") return;
        const ro = new ResizeObserver(check);
        els.forEach((el) => ro.observe(el));
        return () => ro.disconnect();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- les refs sont stables
    }, [isOpen, content]);
    return truncated;
}

interface AttackLike {
    attaque_base?: string;
    dm?: string;
}

export function AttackItem({ attack, variant, isOpen, onToggle }: { attack: AttackLike; variant: "monster" | "default"; isOpen: boolean; onToggle: () => void }) {
    const nameRef = useRef<HTMLDivElement>(null);
    const dmRef = useRef<HTMLDivElement>(null);
    const canExpand = useIsTruncated([nameRef, dmRef], isOpen, `${attack.attaque_base}|${attack.dm}`);
    const isMonsterStyle = variant === "monster";
    return (
        <div
            onClick={canExpand ? (e) => { e.stopPropagation(); onToggle(); } : undefined}
            className={`rounded-lg px-2.5 py-2 border transition-colors ${isMonsterStyle ? "bg-red-950/30 border-red-500/20" : "bg-white/6 border-white/10"} ${
                canExpand ? `cursor-pointer ${isMonsterStyle ? "hover:border-red-500/40" : "hover:border-white/20"}` : ""
            }`}
        >
            <div className="flex items-center justify-between gap-2">
                <div className="text-white flex-1 min-w-0 pr-1">
                    <div ref={nameRef} className={`text-xs font-semibold ${isOpen ? "" : "truncate"}`}>{attack.attaque_base || "Attaque"}</div>
                    {attack.dm && <div ref={dmRef} className={`text-[10px] text-white/45 ${isOpen ? "" : "truncate"}`}>{attack.dm}</div>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                    <div className={`px-1.5 py-0.5 rounded border text-[8px] tracking-wider uppercase ${isMonsterStyle ? "border-red-400/20 text-red-300/60" : "border-white/15 text-white/55"}`}>action</div>
                    {canExpand && <ChevronDown className={`w-3 h-3 text-white/30 transition-transform ${isOpen ? "rotate-180" : ""}`} />}
                </div>
            </div>
        </div>
    );
}

interface CapacityLike {
    nom?: string;
    type?: string;
    description?: string;
}

export function CapacityItem({ capacity, isOpen, onToggle }: { capacity: CapacityLike; isOpen: boolean; onToggle: () => void }) {
    const nameRef = useRef<HTMLSpanElement>(null);
    const descriptionRef = useRef<HTMLParagraphElement>(null);
    const canExpand = useIsTruncated([nameRef, descriptionRef], isOpen, `${capacity.nom}|${capacity.description}`);
    return (
        <div
            onClick={canExpand ? (e) => { e.stopPropagation(); onToggle(); } : undefined}
            className={`bg-white/5 rounded-lg px-2.5 py-2 border border-white/10 transition-colors ${canExpand ? "cursor-pointer hover:border-white/20" : ""}`}
        >
            <div className="flex items-center justify-between gap-2 mb-0.5">
                <span ref={nameRef} className={`text-xs font-semibold text-white min-w-0 ${isOpen ? "" : "truncate"}`}>{capacity.nom}</span>
                <div className="flex items-center gap-1 shrink-0">
                    {capacity.type && <span className="text-[8px] uppercase tracking-wider text-white/45 border border-white/15 rounded px-1 py-0.5">{capacity.type}</span>}
                    {canExpand && <ChevronDown className={`w-3 h-3 text-white/30 transition-transform ${isOpen ? "rotate-180" : ""}`} />}
                </div>
            </div>
            {capacity.description && <p ref={descriptionRef} className={`text-[10px] text-white/50 leading-relaxed ${isOpen ? "" : "line-clamp-2"}`}>{capacity.description}</p>}
        </div>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function isNpcMonsterModeForCombatant(combatant: Combatant): boolean {
    if (combatant.type !== "npc") return false;
    const pj = combatant.pjStats;
    if (pj?.is_combatant !== true) return false;

    const hasMonsterAttackData = (pj?.attaques?.length ?? 0) > 0 || (pj?.capacites_speciales?.length ?? 0) > 0;
    const hasLegacyMonsterDetails = (combatant.details?.attaques?.length ?? 0) > 0 || (combatant.details?.capacites?.length ?? 0) > 0;

    return hasMonsterAttackData || hasLegacyMonsterDetails;
}

/**
 * Colonne portrait d'une carte de combattant (COF comme D&D) : carte illustrée avec le ruban
 * des PV, tiroir PV + états au clic, et en grand format les stats passées en `expandedStats`.
 */
export function CombatantPortrait({
    combatant,
    onUpdatePv,
    onToggleCondition,
    editOpen,
    setEditOpen,
    expandedStats,
    imageFrame,
}: {
    combatant: Combatant;
    onUpdatePv: (newPv: number) => void;
    onToggleCondition: (cond: ConditionKey) => void;
    editOpen: boolean;
    setEditOpen: (open: boolean | ((v: boolean) => boolean)) => void;
    expandedStats?: ReactNode;
    /** Cadrage de l'illustration (fiches D&D). */
    imageFrame?: DndImageFrame | null;
}) {
    const [pvDelta, setPvDelta] = useState<string>("1");
    const ribbonShape = "polygon(0 0, 100% 0, 100% 75%, 50% 100%, 0 75%)";
    const instanceMatch = combatant.name.match(/^(.*?) #(\d+)$/);
    const displayName = instanceMatch ? instanceMatch[1] : combatant.name;
    const instanceNum = instanceMatch ? instanceMatch[2] : null;
    return (
        <div className="relative z-10 p-3 shrink-0" onClick={() => setEditOpen((v) => !v)}>
            <MagicCard
                size="compact"
                title={displayName}
                imageUrl={combatant.imageUrl || "/default-avatar.png"}
                imageFrame={combatant.imageUrl ? imageFrame : null}
                badge={
                    <div className="inline-flex flex-col drop-shadow-md">
                        <div className="bg-white/80 px-px pb-px pt-0" style={{ clipPath: ribbonShape }}>
                            <div className="flex flex-col items-center bg-linear-to-b from-[#151B45] to-[#4456AA] w-6 pt-3 pb-1" style={{ clipPath: ribbonShape }}>
                                <span className="text-[#E8D4D4] text-xs font-bold leading-none mt-1">{combatant.pv}</span>
                                {combatant.pvMax && (
                                    <span className="text-[#E8D4D4]/45 text-[7px] leading-none mt-0.5">{combatant.pvMax}</span>
                                )}
                                <Heart className="w-4 h-4 text-[#E8D4D4] fill-[#E8D4D4] mt-1.5" strokeWidth={1.5} />
                            </div>
                        </div>
                    </div>
                }
            />
            {/* Badge numéro d'instance */}
            {instanceNum && (
                <div className="absolute top-2 left-2 w-5 h-5 rounded-full bg-black/70 border border-white/25 flex items-center justify-center z-40 pointer-events-none">
                    <span className="text-[9px] font-bold text-white/75 leading-none">{instanceNum}</span>
                </div>
            )}

            {/* Tiroir PV + États */}
            {editOpen && (
                <div
                    className="absolute inset-x-0 bottom-0 rounded-b-xl z-50 flex flex-col animate-in slide-in-from-bottom-2 duration-200 overflow-hidden"
                    style={{ background: "linear-gradient(135deg, rgba(55,72,175,0.97), rgba(40,52,140,0.98))" }}
                    onClick={(e) => e.stopPropagation()}
                >
                    {/* Délimiteur haut */}
                    <div className="h-px bg-[#E3CCCD]/30" />

                    <div className="px-3 py-2.5 flex flex-col gap-2">
                        {/* Bouton fermer */}
                        <button
                            onClick={() => setEditOpen(false)}
                            className="absolute top-2 right-2 text-white/60 hover:text-white transition-colors"
                        ><X className="w-3 h-3" /></button>

                        {/* PV */}
                        <div className="space-y-1 pr-4">
                            <div className="flex items-baseline gap-1">
                                <span className="text-base font-bold text-white">{combatant.pv}</span>
                                <span className="text-[9px] text-white/70">/ {combatant.pvMax} PV</span>
                            </div>
                            <div className="h-0.5 rounded-full overflow-hidden bg-white/20">
                                <div className="h-full rounded-full transition-all duration-500" style={{
                                    width: `${combatant.pvMax > 0 ? Math.max(0, Math.min(100, (combatant.pv / combatant.pvMax) * 100)) : 0}%`,
                                    background: combatant.pv / combatant.pvMax > 0.5
                                        ? "#34d399"
                                        : combatant.pv / combatant.pvMax > 0.25
                                        ? "#f59e0b"
                                        : "#f87171",
                                }} />
                            </div>
                            <div className="flex items-center gap-1">
                                <button
                                    onClick={() => onUpdatePv(Math.max(0, combatant.pv - Math.max(1, toNumber(pvDelta, 1))))}
                                    className="flex-1 flex items-center justify-center gap-0.5 py-0.5 rounded text-[9px] text-rose-200 border border-rose-200/40 hover:bg-rose-200/15 transition-colors"
                                ><Minus className="w-2 h-2" /> Blessure</button>
                                <input
                                    type="number" min={1} value={pvDelta}
                                    onChange={(e) => setPvDelta(e.target.value)}
                                    onClick={(e) => e.stopPropagation()}
                                    className="w-7 bg-white/15 border border-white/30 rounded text-center text-[10px] text-white font-bold outline-none py-0.5"
                                />
                                <button
                                    onClick={() => onUpdatePv(Math.min(combatant.pvMax, combatant.pv + Math.max(1, toNumber(pvDelta, 1))))}
                                    className="flex-1 flex items-center justify-center gap-0.5 py-0.5 rounded text-[9px] text-emerald-200 border border-emerald-200/40 hover:bg-emerald-200/15 transition-colors"
                                ><Plus className="w-2 h-2" /> Soin</button>
                            </div>
                        </div>

                        {/* Délimiteur */}
                        <div className="h-px bg-white/20" />

                        {/* États */}
                        <div className="grid grid-cols-2 gap-0.5">
                            {CONDITION_OPTIONS.map((opt) => {
                                const active = combatant.conditions.includes(opt.key);
                                return (
                                    <button
                                        key={opt.key}
                                        onClick={() => onToggleCondition(opt.key)}
                                        className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium transition-all ${
                                            active
                                                ? `${opt.bg} text-white`
                                                : "text-white/65 hover:text-white"
                                        }`}
                                    >
                                        <span>{opt.icon}</span><span>{opt.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {expandedStats}
        </div>
    );
}

export function CombatantCard({ combatant, onUpdatePv, onToggleCondition, onClose, onSummonFamilier, onUpdateStatOverrides, isExpanded = false, onToggleExpanded, onDuplicate }: CombatantCardProps) {
    const [editOpen, setEditOpen] = useState(false);
    const [statsEditorOpen, setStatsEditorOpen] = useState(false);
    const canEditStats = !!onUpdateStatOverrides && combatant.type !== "pj";
    const hasOverrides = hasStatOverrides(combatant.statOverrides);
    const [expandedAttacks, setExpandedAttacks] = useState<Set<number>>(new Set());
    const [voieFilters, setVoieFilters] = useState<Set<VoieSection>>(new Set(['bonus', 'capacite', 'action', 'familier']));
    const toggleVoieFilter = (key: VoieSection) => setVoieFilters(prev => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key); else next.add(key);
        return next;
    });
    const toggleAttack = (idx: number) => setExpandedAttacks((prev) => {
        const next = new Set(prev);
        if (next.has(idx)) next.delete(idx); else next.add(idx);
        return next;
    });

    const instanceMatch = combatant.name.match(/^(.*?) #(\d+)$/);
    const displayName = instanceMatch ? instanceMatch[1] : combatant.name;
    const isPJ = combatant.type === "pj";
    const isNPC = combatant.type === "npc";
    const isMonster = combatant.type === "monster";
    const pj = combatant.pjStats;
    const caract = pj?.caracteristiques ?? {};

    // 3 modes PNJ:
    // - non combattant: is_combatant !== true
    // - combattant: is_combatant === true && combat_stats_mode !== "extended"
    // - combattant/monstre: is_combatant === true && combat_stats_mode === "extended"
    // Fallback legacy: si mode absent mais attaques/capacites_speciales présentes, on traite comme combattant/monstre.
    const isNpcNonCombatant = isNPC && pj?.is_combatant !== true;
    const isNpcMonsterMode = isNpcMonsterModeForCombatant(combatant);
    const isNpcCombatant = isNPC && pj?.is_combatant === true && !isNpcMonsterMode;
    const isPJLike = isPJ || isNpcCombatant;

    const quickStats = isPJLike
        ? [
            { icon: <Zap className="w-3 h-3" />, value: String(combatant.initiative ?? pj?.initiative ?? 0), label: "Initiative" },
            { icon: <Shield className="w-3 h-3" />, value: String(combatant.defense ?? 0), label: "Défense" },
            { icon: <Swords className="w-3 h-3" />, value: signedNum(pj?.att_contact ?? 0), label: "Corps" },
            { icon: <Crosshair className="w-3 h-3" />, value: signedNum(pj?.att_distance ?? 0), label: "Distance" },
            { icon: <Wand2 className="w-3 h-3" />, value: signedNum(pj?.att_magie ?? 0), label: "Magie" },
        ]
        : isNpcNonCombatant
        ? [
            { icon: <Zap className="w-3 h-3" />, value: String(combatant.initiative ?? pj?.initiative ?? 0), label: "Initiative" },
            { icon: <Shield className="w-3 h-3" />, value: String(combatant.defense ?? 0), label: "Défense" },
          ]
        : [
            { icon: <Zap className="w-3 h-3" />, value: String(combatant.details?.combat?.initiative ?? combatant.initiative ?? 0), label: "Initiative" },
            { icon: <Shield className="w-3 h-3" />, value: String(combatant.defense ?? 0), label: "Défense" },
        ];

    const npcAttacksAsMonster = (pj?.attaques ?? []).map((atk) => ({
        attaque_base: atk?.nom ?? "Attaque",
        dm: [atk?.bonus, atk?.degats].filter(Boolean).join(" - ") || atk?.description,
    }));

    const npcCapacitesAsMonster = (pj?.capacites_speciales ?? []).map((cap) => ({
        nom: cap?.nom ?? "Capacité",
        type: "spéciale",
        description: cap?.description,
    }));

    const usesMonsterStyle = isMonster || isNpcMonsterMode;

    const caracValues = STAT_ORDER.map((key) => {
        // Tout PNJ (y compris combattant/monstre) stocke ses caractéristiques
        // dans stats.caracteristiques, pas au format bestiaire de details.stats.
        if (isPJLike || (isNPC && Object.keys(caract).length > 0)) {
            const raw = caract[key];
            return { key, value: raw !== undefined ? String(raw) : "-" };
        }
        const statsMap = combatant.details?.stats as MonsterStatsMap | undefined;
        const statVal = statsMap?.[key] ?? statsMap?.[key.toLowerCase()];
        return { key, value: statVal ? signedNum(toNumber(statVal.mod, 0)) : "-" };
    });

    const attacks = usesMonsterStyle
        ? (combatant.details?.attaques?.length
            ? combatant.details.attaques
            : npcAttacksAsMonster.length > 0
                ? npcAttacksAsMonster
                : [{ attaque_base: "Attaque standard", dm: undefined }])
        : [{ attaque_base: "Attaque standard", dm: undefined }];

    const capacities = usesMonsterStyle
        ? (combatant.details?.capacites?.length
            ? combatant.details.capacites
            : npcCapacitesAsMonster)
        : [];

    return (
        <div className="animate-in fade-in duration-200 relative">
            {/* Actions de la carte : grand format, édition des stats, double */}
            <div className="absolute -top-2 right-5 z-20 flex items-center gap-1">
                {onDuplicate && (
                    <button
                        onClick={(e) => { e.stopPropagation(); onDuplicate(); }}
                        className="w-6 h-6 rounded-full bg-black/70 border border-white/20 flex items-center justify-center text-white/60 hover:text-white hover:bg-black/90 transition-all"
                        title="Invoquer un double (doppelgänger)"
                    >
                        <CopyPlus className="w-3 h-3" />
                    </button>
                )}
                {canEditStats && (
                    <button
                        onClick={(e) => { e.stopPropagation(); setStatsEditorOpen((v) => !v); }}
                        className={`relative w-6 h-6 rounded-full border flex items-center justify-center transition-all ${statsEditorOpen ? "bg-amber-400/25 border-amber-300/50 text-amber-200" : "bg-black/70 border-white/20 text-white/60 hover:text-white hover:bg-black/90"}`}
                        title={hasOverrides ? "Modifier les stats (retouchées pour ce combat)" : "Modifier les stats"}
                    >
                        <Pencil className="w-3 h-3" />
                        {hasOverrides && <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-300 border border-black" />}
                    </button>
                )}
                {onToggleExpanded && (
                    <button
                        onClick={(e) => { e.stopPropagation(); onToggleExpanded(); }}
                        className="w-6 h-6 rounded-full bg-black/70 border border-white/20 flex items-center justify-center text-white/60 hover:text-white hover:bg-black/90 transition-all"
                        title={isExpanded ? "Réduire la carte" : "Afficher la carte en grand"}
                    >
                        {isExpanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                    </button>
                )}
            </div>
            {statsEditorOpen && canEditStats && (
                <CombatantStatsEditor
                    key={combatant.id}
                    combatant={combatant}
                    onSave={(overrides) => onUpdateStatOverrides?.(overrides)}
                    onClose={() => setStatsEditorOpen(false)}
                />
            )}
            {/* Bouton fermer la carte */}
            {onClose && (
                <button
                    onClick={(e) => { e.stopPropagation(); onClose(); }}
                    className="absolute -top-2 -right-2 z-20 w-6 h-6 rounded-full bg-black/70 border border-white/20 flex items-center justify-center text-white/60 hover:text-white hover:bg-black/90 transition-all"
                    title="Fermer"
                >
                    <X className="w-3 h-3" />
                </button>
            )}
            {/* Aura colorée */}
            {isMonster && (
                <div className="absolute -inset-2 rounded-3xl pointer-events-none z-0" style={{ background: "radial-gradient(ellipse at center, rgba(220,38,38,0.18) 0%, transparent 70%)" }} />
            )}
            {isNPC && (
                <div className="absolute -inset-2 rounded-3xl pointer-events-none z-0" style={{ background: "radial-gradient(ellipse at center, rgba(130,60,200,0.18) 0%, transparent 70%)" }} />
            )}
            <div
                onClick={() => setEditOpen(true)}
                className={`relative flex rounded-2xl backdrop-blur-2xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.5)] cursor-pointer ${isExpanded ? "w-[94vw] max-w-[1600px] h-[88vh]" : ""} ${
                    isMonster ? "border border-red-500/30" : isNPC ? "border border-purple-500/30" : "border border-white/15"
                }`}
                style={{ background: isMonster
                    ? "linear-gradient(135deg, rgba(220,38,38,0.10) 0%, rgba(255,255,255,0.03) 100%)"
                    : isNPC
                    ? "linear-gradient(135deg, rgba(120,40,180,0.10) 0%, rgba(255,255,255,0.03) 100%)"
                    : "linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.03) 100%)"
                }}
            >
                <div className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-white/30 to-transparent pointer-events-none z-0" />
                <div className="absolute inset-1.5 border border-white/8 pointer-events-none z-0" style={{ borderRadius: "calc(1rem - 4px)" }} />

                {/* COL 1 : MagicCard */}
                <CombatantPortrait
                    combatant={combatant}
                    onUpdatePv={onUpdatePv}
                    onToggleCondition={onToggleCondition}
                    editOpen={editOpen}
                    setEditOpen={setEditOpen}
                    expandedStats={isExpanded ? (
                        <div className="mt-3 w-48 rounded-xl border border-white/10 bg-black/20 px-2.5 py-2 space-y-2" onClick={(e) => e.stopPropagation()}>
                            <div className="grid grid-cols-5 gap-1">
                                {quickStats.map((stat, i) => (
                                    <div key={i} className="flex flex-col items-center gap-0.5" title={stat.label}>
                                        <span className="text-white/35">{stat.icon}</span>
                                        <span className="text-[10px] text-[#E3CCCD] font-bold">{stat.value}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="h-px bg-white/10" />
                            <div className="grid grid-cols-3 gap-x-3 gap-y-1">
                                {caracValues.map(({ key, value }) => (
                                    <div key={key} className="flex items-center justify-between gap-1">
                                        <span className="text-[8px] text-white/35 font-medium tracking-wider">{key}</span>
                                        <span className="text-[10px] text-[#E3CCCD] font-bold">{value}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : null}
                />

                {!isExpanded && (
                    <>
                        <div className="w-px self-stretch bg-[#E3CCCD]/12 relative z-10" />

                        {/* COL 2 : Stats combat */}
                        <div className="relative z-10 flex flex-col justify-between py-3 px-2 shrink-0 w-15 self-stretch">
                            <div className="flex flex-col justify-around flex-1">
                                {quickStats.map((stat, i) => (
                                    <div key={i} className="flex items-center justify-between gap-1 px-0.5" title={stat.label}>
                                        <span className="text-white/35">{stat.icon}</span>
                                        <span className="text-[10px] text-[#E3CCCD] font-bold">{stat.value}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="h-px bg-white/10 my-1" />
                            <div className="flex flex-col justify-around flex-1">
                                {caracValues.map(({ key, value }) => (
                                    <div key={key} className="flex items-center justify-between gap-1 px-0.5">
                                        <span className="text-[8px] text-white/35 font-medium tracking-wider">{key}</span>
                                        <span className="text-[10px] text-[#E3CCCD] font-bold">{value}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </>
                )}

                <div className="w-px self-stretch bg-[#E3CCCD]/12 relative z-10" />

                {/* COL 3 : Nom + onglets + contenu */}
                <div className={`relative z-10 flex flex-col p-3 gap-2 ${isExpanded ? "flex-1 min-w-0 min-h-0 self-stretch" : "w-64 self-start"}`}>
                    {isNPC && (
                        <div className="flex items-start justify-between gap-2">
                            <span className="font-serif text-sm text-[#E3CCCD] font-semibold leading-tight truncate flex-1">{displayName}</span>
                            <span className="text-[9px] uppercase tracking-[0.15em] text-purple-300/60 border border-purple-400/25 rounded px-1.5 py-0.5 shrink-0">
                                {isNpcNonCombatant ? "PNJ non combattant" : isNpcMonsterMode ? "PNJ combattant/monstre" : "PNJ combattant"}
                            </span>
                        </div>
                    )}

                    {isNpcNonCombatant ? (
                        <div className="space-y-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-2">
                            <p className="text-[10px] uppercase tracking-widest text-white/40">Interaction</p>
                            <p className="text-[11px] text-white/75 leading-relaxed">Ce PNJ est non combattant. Utilisez surtout ses notes/contexte et états narratifs.</p>
                            {combatant.tactics ? <p className="text-[10px] text-white/55 whitespace-pre-wrap wrap-break-word">{combatant.tactics}</p> : null}
                            {combatant.notes ? <p className="text-[10px] text-white/45 whitespace-pre-wrap wrap-break-word">{combatant.notes}</p> : null}
                        </div>
                    ) : isPJLike ? (
                        <div className={isExpanded ? "flex flex-col gap-1.5 flex-1 min-h-0" : "space-y-1.5"}>
                            {/* Chips de filtre */}
                            <div className="flex gap-1 flex-wrap">
                                {VOIE_FILTER_OPTIONS.map(opt => {
                                    const active = voieFilters.has(opt.key);
                                    return (
                                        <button
                                            key={opt.key}
                                            onClick={(e) => { e.stopPropagation(); toggleVoieFilter(opt.key); }}
                                            className={`text-[8px] uppercase tracking-wider border rounded px-1.5 py-0.5 transition-colors ${active ? opt.activeClass : 'text-white/35 border-white/15 hover:text-white/60'}`}
                                        >
                                            {opt.label}
                                        </button>
                                    );
                                })}
                            </div>
                            <div className={`overflow-y-auto space-y-2 ${isExpanded ? "flex-1 min-h-0 pr-1" : "scrollbar-none max-h-64"}`}>
                                <FlatVoieList voies={combatant.voies ?? []} sections={voieFilters} wide={isExpanded} />
                                {combatant.familiers?.length ? (
                                    <div className="border-t border-white/8 pt-2">
                                        <p className="text-[8px] uppercase tracking-widest text-white/25 mb-1.5">Familiers</p>
                                        <div className={isExpanded ? "grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-1.5 items-start content-start" : "space-y-1"}>
                                            {combatant.familiers.map((f) => (
                                                <div key={f.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-[#6ee7b7]/5 border border-[#6ee7b7]/15">
                                                    <img src={f.image_url || "/default-avatar.png"} alt={f.name} className="w-6 h-6 rounded-full object-cover border border-white/20 shrink-0" />
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-[10px] text-white/80 truncate font-medium">{f.name}</p>
                                                        <p className="text-[8px] text-[#6ee7b7]/50">{f.pv}/{f.pv_max} PV</p>
                                                    </div>
                                                    {onSummonFamilier && (
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); onSummonFamilier(f); }}
                                                            className="text-[8px] text-[#6ee7b7]/70 border border-[#6ee7b7]/30 rounded px-1.5 py-0.5 hover:bg-[#6ee7b7]/10 transition-colors shrink-0"
                                                        >
                                                            Convoquer
                                                        </button>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    ) : usesMonsterStyle ? (
                        <div className={`overflow-y-auto ${isExpanded ? "flex-1 min-h-0 pr-1 grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-1.5 items-start content-start" : "space-y-1.5 scrollbar-none max-h-72"}`}>
                            {attacks.map((atk, idx) => {
                                return (
                                    <AttackItem key={idx} attack={atk} variant="monster" isOpen={expandedAttacks.has(idx)} onToggle={() => toggleAttack(idx)} />
                                );
                            })}
                            {capacities.length ? (
                                <>
                                    <div className="h-px bg-red-500/15 my-1 col-span-full" />
                                    {capacities.map((cap, idx) => {
                                        const capIdx = attacks.length + idx;
                                        return (
                                            <CapacityItem key={idx} capacity={cap} isOpen={expandedAttacks.has(capIdx)} onToggle={() => toggleAttack(capIdx)} />
                                        );
                                    })}
                                </>
                            ) : null}
                        </div>
                    ) : (
                        <div className={`overflow-y-auto ${isExpanded ? "flex-1 min-h-0 pr-1 grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-1.5 items-start content-start" : "space-y-1.5 scrollbar-none max-h-72"}`}>
                            {attacks.map((atk, idx) => {
                                return (
                                    <AttackItem key={idx} attack={atk} variant="default" isOpen={expandedAttacks.has(idx)} onToggle={() => toggleAttack(idx)} />
                                );
                            })}
                            {combatant.voies?.length ? (
                                <>
                                    <div className="h-px bg-white/10 my-1 col-span-full" />
                                    {/* Chips de filtre */}
                                    <div className="flex gap-1 flex-wrap mb-1.5 col-span-full">
                                        {VOIE_FILTER_OPTIONS.map(opt => {
                                            const active = voieFilters.has(opt.key);
                                            return (
                                                <button
                                                    key={opt.key}
                                                    onClick={(e) => { e.stopPropagation(); toggleVoieFilter(opt.key); }}
                                                    className={`text-[8px] uppercase tracking-wider border rounded px-1.5 py-0.5 transition-colors ${active ? opt.activeClass : 'text-white/35 border-white/15 hover:text-white/60'}`}
                                                >
                                                    {opt.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <div className="col-span-full">
                                        <FlatVoieList voies={combatant.voies} sections={voieFilters} wide={isExpanded} />
                                    </div>
                                </>
                            ) : null}
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
}
