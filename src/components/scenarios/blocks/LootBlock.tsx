/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useRef } from "react";
import { useScenarioBlocksData } from "@/hooks/scenarios/useScenarioBlocksData";
import { Package, Search, Plus, Minus, Trash2, Loader2, Sword, Shield, Crosshair, Coins, Backpack, Check } from "lucide-react";
import EquipementWizard from "@/components/compendium/cof/equipement/MagicalItemWizard";
import { usePJs } from "@/hooks/campaign/usePJs";
import { resizeTextareaPreserveScroll } from "./textareaScroll";
import type { RpgSystem } from "@/lib/types/rpgSystem";
import { useDndEquipment } from "@/hooks/systems/dnd5e/compendium/useDndEquipment";
import { useUpdateDndCharacterTracking } from "@/hooks/systems/dnd5e/personnage/useDndCharacters";
import { useDndCombatSources } from "../combat/dnd/dndCombat";
import { addInventoryItem, startingInventory } from "@/types/dnd/characters";
import { equipmentKindLabel, formatArmorClass, formatDamage, formatPrice, type DndEquipment } from "@/types/dnd/equipment";

interface LootItem {
    id: string;
    table: string;
    nom: string;
    quantite: number;
    image_url?: string | null;
    prix?: string | null;
    stat?: string | null;
    description?: string | null;
}

export type EquipementType = "arme_contact" | "arme_distance" | "armure" | "equipement";

interface LootBlockProps {
    campaignId: string;
    /** D&D 5e : recherche dans les équipements D&D, envoi dans l'inventaire des PJ D&D. */
    campaignSystem?: RpgSystem;
    data: {
        text?: string;
        items?: LootItem[];
    };
    // En lecture, seul l'envoi d'un objet à un PJ reste disponible.
    isEditing?: boolean;
    onChange: (newData: Partial<LootBlockProps["data"]>) => void;
}

const TABLE_TO_ITEM_TYPE: Record<string, EquipementType> = {
    equipements: "equipement",
    armes_contact: "arme_contact",
    armes_distance: "arme_distance",
    armures: "armure",
};

const TABLE_LABEL: Record<string, string> = {
    equipements: "Objet",
    armes_contact: "Contact",
    armes_distance: "Distance",
    armures: "Armure",
    dnd_equipment: "Équipement",
};

/** Table des objets D&D dans les données du bloc. */
const DND_TABLE = "dnd_equipment";

/** Ligne de butin d'un équipement D&D : dégâts pour une arme, CA pour une armure. */
function dndLootItem(e: DndEquipment): LootItem {
    const stat = e.kind === "arme" ? formatDamage(e) : e.kind === "armure" ? `CA ${formatArmorClass(e)}` : equipmentKindLabel(e.kind);
    return {
        id: e.id,
        table: DND_TABLE,
        nom: e.name,
        quantite: 1,
        image_url: e.image_url,
        prix: e.price_cp === null ? null : formatPrice(e.price_cp),
        stat: stat || equipmentKindLabel(e.kind),
        description: e.description,
    };
}

export function LootBlock({ campaignId, campaignSystem, data, isEditing = true, onChange }: LootBlockProps) {
    const scenarioBlocksData = useScenarioBlocksData();
    const isDnd = campaignSystem === "DND5E";
    const dndEquipment = useDndEquipment(campaignId, isDnd).data;
    const dndSources = useDndCombatSources(campaignId, isDnd);
    const updateDndCharacter = useUpdateDndCharacterTracking();
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<LootItem[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [wizardType, setWizardType] = useState<EquipementType | null>(null);
    const [assigningItemKey, setAssigningItemKey] = useState<string | null>(null);
    const [assignedKeys, setAssignedKeys] = useState<Set<string>>(new Set());
    const [assigningPjId, setAssigningPjId] = useState<string | null>(null);
    const [assignError, setAssignError] = useState<string | null>(null);
    const assignRef = useRef<HTMLDivElement>(null);

    const { data: cofPjs } = usePJs(campaignId);
    const pjs = isDnd ? dndSources.characters.map((c) => ({ id: c.id, name: c.name, image_url: c.image_url })) : cofPjs;

    const items = data.items || [];

    // Hydrate descriptions manquantes pour les items déjà sauvegardés
    useEffect(() => {
        if (isDnd) return; // les objets D&D gardent la description copiée à l'ajout
        const hydrate = async () => {
            const descMap = await scenarioBlocksData.fetchLootDescriptions(items);

            const updated = items.map(i => {
                const key = `${i.table}:${i.id}`;
                return key in descMap ? { ...i, description: descMap[key] } : i;
            });
            onChange({ items: updated });
        };

        hydrate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (isDnd || !searchQuery.trim()) {
            setSearchResults([]);
            return;
        }

        const search = async () => {
            setIsSearching(true);
            const combined = await scenarioBlocksData.searchLootItems(campaignId, searchQuery);
            setSearchResults(combined as LootItem[]);
            setIsSearching(false);
        };

        const debounce = setTimeout(search, 300);
        return () => clearTimeout(debounce);
    }, [isDnd, searchQuery, campaignId, scenarioBlocksData]);

    // D&D : filtre en mémoire les équipements D&D (globaux + campagne).
    const dndTerm = searchQuery.trim().toLowerCase();
    const visibleResults: LootItem[] = !isDnd
        ? searchResults
        : dndTerm
            ? (dndEquipment ?? []).filter((e) => e.name.toLowerCase().includes(dndTerm)).slice(0, 30).map(dndLootItem)
            : [];

    /** Ajoute l'objet à l'inventaire du PJ D&D (inventaire de départ s'il n'a jamais été modifié). */
    const assignToDndCharacter = async (item: LootItem, characterId: string) => {
        const source = dndSources.sourceById("pj", characterId);
        if (source?.kind !== "pj") throw new Error("Fiche du PJ introuvable.");
        const { character, ctx } = source;
        const current = character.inventory ?? startingInventory(character, ctx).items;
        const equipment = dndEquipment?.find((e) => e.id === item.id) ?? null;
        const result = addInventoryItem(current, { equipment, name: item.nom, quantity: String(item.quantite) }, () => crypto.randomUUID());
        if ("error" in result) throw new Error(result.error);
        await updateDndCharacter.mutateAsync({ id: characterId, patch: { inventory: result.items } });
    };

    // Close PJ picker on outside click
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (assignRef.current && !assignRef.current.contains(e.target as Node)) {
                setAssigningItemKey(null);
            }
        };
        if (assigningItemKey) document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, [assigningItemKey]);

    const assignToPJ = async (item: LootItem, pjId: string) => {
        const itemType = TABLE_TO_ITEM_TYPE[item.table] ?? "equipement";
        setAssigningPjId(pjId);
        setAssignError(null);
        try {
            if (isDnd) {
                await assignToDndCharacter(item, pjId);
            } else {
                await scenarioBlocksData.assignLootItemToPj({
                    pjId,
                    itemType,
                    itemId: item.id,
                    nom: item.nom,
                    description: item.description ?? item.stat ?? "",
                    qte: item.quantite,
                });
            }
        } catch (error: any) {
            setAssignError(error?.message ?? "Erreur inconnue");
            return;
        } finally {
            setAssigningPjId(null);
        }
        const key = `${item.id}:${item.table}`;
        setAssignedKeys(prev => new Set(prev).add(key));
        setAssigningItemKey(null);
        setTimeout(() => setAssignedKeys(prev => { const s = new Set(prev); s.delete(key); return s; }), 2000);
    };

    const addItem = (item: LootItem) => {
        const existing = items.find(i => i.id === item.id && i.table === item.table);
        if (existing) {
            updateQuantity(existing.id, existing.table, 1);
        } else {
            onChange({
                items: [...items, {
                    id: item.id,
                    table: item.table,
                    nom: item.nom,
                    quantite: 1,
                    image_url: item.image_url,
                    prix: item.prix,
                    stat: item.stat,
                    description: item.description ?? null
                }]
            });
        }
        setSearchQuery("");
        setSearchResults([]);
    };

    const updateQuantity = (id: string, table: string, delta: number) => {
        const newItems = items.map(i => {
            if (i.id === id && i.table === table) {
                return { ...i, quantite: Math.max(1, i.quantite + delta) };
            }
            return i;
        });
        onChange({ items: newItems });
    };

    const removeItem = (id: string, table: string) => {
        onChange({ items: items.filter(i => !(i.id === id && i.table === table)) });
    };

    return (
        <div className="flex flex-col border border-amber-500/20 bg-amber-500/5 rounded-2xl overflow-visible relative pb-3">
            <div className="p-4 md:p-5 flex flex-col gap-4">

                {/* HEADER & CHAMP TEXTE LIBRE */}
                <div className="flex gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0">
                        <Package className="w-5 h-5 text-amber-400" />
                    </div>
                    <div className="flex-1">
                        <h3 className="font-serif text-lg text-amber-100/90 mb-1">Trésor & Butin</h3>
                        {isEditing ? (
                            <textarea
                                value={data.text || ""}
                                onChange={(e) => onChange({ text: e.target.value })}
                                placeholder="Or, gemmes, objets de quête (ex: 50 PO, 1 rubis...)"
                                className="w-full bg-transparent text-white/80 text-[13px] leading-relaxed outline-none resize-none overflow-hidden min-h-10 placeholder:text-white/20 border-b border-white/10 focus:border-amber-400/40 transition-colors"
                                onInput={(e) => resizeTextareaPreserveScroll(e.target as HTMLTextAreaElement)}
                            />
                        ) : data.text ? (
                            <p className="text-white/80 text-[13px] leading-relaxed whitespace-pre-wrap wrap-break-word">{data.text}</p>
                        ) : null}
                    </div>
                </div>

                {/* LISTE DES OBJETS AJOUTÉS */}
                {items.length > 0 && (
                    <div className="flex flex-col gap-1.5 mt-2">
                        {items.map((item, idx) => {
                            const itemKey = `${item.id}:${item.table}`;
                            const isAssigned = assignedKeys.has(itemKey);
                            const isPickerOpen = assigningItemKey === itemKey;
                            return (
                                <div key={idx} className="flex items-center gap-3 bg-white/5 border border-white/5 rounded-xl px-3 py-2 transition-all hover:bg-white/8 hover:border-amber-500/20 group/item">

                                    {/* Miniature */}
                                    <div className="w-9 h-9 rounded-lg bg-black/20 border border-white/10 flex items-center justify-center shrink-0 overflow-hidden">
                                        {item.image_url
                                            ? <img src={item.image_url} alt={item.nom} className="w-full h-full object-cover" />
                                            : <Package className="w-4 h-4 text-white/20" />
                                        }
                                    </div>

                                    {/* Nom + badges */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-[13px] text-white/90 font-medium whitespace-pre-wrap wrap-break-word">{item.nom}</span>
                                            <span className="text-[9px] uppercase tracking-widest text-amber-300/50 bg-amber-500/10 px-1.5 py-0.5 rounded shrink-0">
                                                {TABLE_LABEL[item.table] ?? item.table}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                                            {item.stat && (
                                                <span className="text-[11px] text-white/45">{item.stat}</span>
                                            )}
                                            {item.prix && (
                                                <span className="flex items-center gap-1 text-[11px] text-amber-200/55">
                                                    <Coins className="w-3 h-3" />{item.prix}
                                                </span>
                                            )}
                                        </div>
                                        {item.description && (
                                            <p className="text-[11px] text-white/35 mt-0.5 leading-relaxed whitespace-pre-wrap wrap-break-word">{item.description}</p>
                                        )}
                                    </div>

                                    {/* Quantité */}
                                    {isEditing ? (
                                        <div className="flex items-center gap-1 bg-white/5 border border-white/8 rounded-lg px-1.5 py-1 shrink-0">
                                            <button onClick={() => updateQuantity(item.id, item.table, -1)} className="p-0.5 text-white/30 hover:text-white rounded hover:bg-white/15 transition-colors">
                                                <Minus className="w-3 h-3" />
                                            </button>
                                            <span className="text-[12px] text-amber-200 font-mono w-5 text-center">{item.quantite}</span>
                                            <button onClick={() => updateQuantity(item.id, item.table, 1)} className="p-0.5 text-white/30 hover:text-white rounded hover:bg-white/15 transition-colors">
                                                <Plus className="w-3 h-3" />
                                            </button>
                                        </div>
                                    ) : (
                                        <span className="text-[12px] text-amber-200 font-mono shrink-0">×{item.quantite}</span>
                                    )}

                                    {/* Attribuer à un PJ */}
                                    <div className="relative shrink-0" ref={isPickerOpen ? assignRef : undefined}>
                                        <button
                                            onClick={() => setAssigningItemKey(isPickerOpen ? null : itemKey)}
                                            title="Attribuer à un PJ"
                                            className={`p-1.5 rounded-lg border transition-all ${isAssigned ? "bg-green-500/20 border-green-500/30 text-green-400" : "bg-white/5 border-white/10 text-white/40 hover:bg-amber-500/15 hover:border-amber-500/30 hover:text-amber-300"}`}
                                        >
                                            {isAssigned ? <Check className="w-3.5 h-3.5" /> : <Backpack className="w-3.5 h-3.5" />}
                                        </button>

                                        {/* PJ picker dropdown */}
                                        {isPickerOpen && pjs && pjs.length > 0 && (
                                            <div className="absolute right-0 top-full mt-1 z-50 bg-[#1b1738] border border-white/15 rounded-xl shadow-2xl overflow-hidden min-w-40">
                                                <div className="px-3 py-1.5 text-[9px] uppercase tracking-widest text-white/30 border-b border-white/5">
                                                    Attribuer à…
                                                </div>
                                                {assignError && (
                                                    <div className="px-3 py-2 text-[10px] text-red-400 bg-red-500/10 border-b border-red-500/20">{assignError}</div>
                                                )}
                                                {pjs.map(pj => (
                                                    <button
                                                        key={pj.id}
                                                        onClick={() => assignToPJ(item, pj.id)}
                                                        disabled={assigningPjId === pj.id}
                                                        className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-amber-500/10 transition-colors border-b border-white/5 last:border-0 disabled:opacity-50"
                                                    >
                                                        {pj.image_url
                                                            ? <img src={pj.image_url} className="w-6 h-6 rounded-full object-cover border border-white/10 shrink-0" />
                                                            : <div className="w-6 h-6 rounded-full bg-white/10 border border-white/10 shrink-0" />
                                                        }
                                                        <span className="text-[12px] text-white/80 whitespace-pre-wrap wrap-break-word">{pj.name}</span>
                                                        {assigningPjId === pj.id && <Loader2 className="w-3 h-3 animate-spin text-amber-400 ml-auto shrink-0" />}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* Supprimer */}
                                    {isEditing && (
                                        <button
                                            onClick={() => removeItem(item.id, item.table)}
                                            className="p-1.5 bg-red-500/5 hover:bg-red-500/20 text-red-400/50 hover:text-red-400 rounded-lg border border-transparent hover:border-red-500/20 transition-all shrink-0 opacity-0 group-hover/item:opacity-100"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* RECHERCHE ET CRÉATION */}
                {isEditing && (
                <div className="flex flex-col gap-2 mt-2 relative">
                    <div className="relative z-20">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder={isDnd ? "Chercher une arme, armure, équipement D&D..." : "Chercher une arme, armure, objet..."}
                            className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-4 py-2.5 text-[13px] text-white outline-none focus:border-amber-400/50 focus:bg-white/10 transition-all placeholder:text-white/30"
                        />
                        {isSearching && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-amber-400/50" />}
                    </div>

                    {/* RÉSULTATS */}
                    {searchQuery && visibleResults.length > 0 && (
                        <div className="absolute top-full mt-1 left-0 w-full bg-[#1b1738] border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden max-h-60 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10">
                            {visibleResults.map((res, i) => (
                                <button
                                    key={i}
                                    onClick={() => addItem(res)}
                                    className="w-full text-left px-3 py-2 hover:bg-white/5 transition-colors flex items-center gap-3 border-b border-white/5 last:border-0"
                                >
                                    <div className="w-7 h-7 rounded bg-black/30 flex items-center justify-center shrink-0 border border-white/5 overflow-hidden">
                                        {res.image_url ? <img src={res.image_url} className="w-full h-full object-cover" /> : <Package className="w-3 h-3 text-white/20" />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-[12px] text-white/90 font-medium whitespace-pre-wrap wrap-break-word">{res.nom}</div>
                                        <div className="text-[9px] flex items-center gap-2 mt-0.5 whitespace-pre-wrap wrap-break-word">
                                            <span className="uppercase tracking-widest text-amber-200/50">{isDnd ? TABLE_LABEL[res.table] : res.table.replace('_', ' ')}</span>
                                            {res.stat && <span className="text-white/40">{res.stat}</span>}
                                        </div>
                                    </div>
                                    {res.prix && (
                                        <div className="shrink-0 text-[10px] text-amber-200/60 font-mono">
                                            {res.prix}
                                        </div>
                                    )}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* BOUTONS CRÉATION (COF ; en D&D, on crée l'objet dans le compendium) */}
                    {!isDnd && <div className="flex flex-wrap gap-1.5 pt-2">
                        <span className="text-[9px] uppercase tracking-widest text-white/30 w-full flex items-center gap-2 before:h-px before:flex-1 before:bg-white/5 after:h-px after:flex-1 after:bg-white/5">Créer un objet inédit</span>
                        <button onClick={() => setWizardType("equipement")} className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg bg-white/5 hover:bg-amber-500/15 text-[11px] text-white/60 hover:text-amber-100 transition-all border border-white/5 hover:border-amber-500/30"><Package className="w-3 h-3" /> Objet</button>
                        <button onClick={() => setWizardType("arme_contact")} className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg bg-white/5 hover:bg-amber-500/15 text-[11px] text-white/60 hover:text-amber-100 transition-all border border-white/5 hover:border-amber-500/30"><Sword className="w-3 h-3" /> Contact</button>
                        <button onClick={() => setWizardType("arme_distance")} className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg bg-white/5 hover:bg-amber-500/15 text-[11px] text-white/60 hover:text-amber-100 transition-all border border-white/5 hover:border-amber-500/30"><Crosshair className="w-3 h-3" /> Distance</button>
                        <button onClick={() => setWizardType("armure")} className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg bg-white/5 hover:bg-amber-500/15 text-[11px] text-white/60 hover:text-amber-100 transition-all border border-white/5 hover:border-amber-500/30"><Shield className="w-3 h-3" /> Armure</button>
                    </div>}
                </div>
                )}
            </div>

            {/* MODALE DE CRÉATION */}
            {wizardType && (
                <div className="fixed inset-0 z-200">
                    <EquipementWizard
                        selectedType={wizardType}
                        campaignId={campaignId}
                        onClose={() => setWizardType(null)}
                        onSuccess={(newItem) => {
                            if (newItem) {
                                const tableMap: Record<string, string> = {
                                    'equipement': 'equipements',
                                    'arme_contact': 'armes_contact',
                                    'arme_distance': 'armes_distance',
                                    'armure': 'armures'
                                };
                                let stat = "Objet";
                                if (wizardType === 'equipement') stat = newItem.data?.rarete || 'Objet';
                                if (wizardType === 'armure') stat = newItem.bonus_def ? `${newItem.bonus_def} DEF` : 'Armure';
                                if (wizardType === 'arme_contact' || wizardType === 'arme_distance') {
                                    stat = `${newItem.dm || ''} ${newItem.type_de_dm || ''}`.trim();
                                }
                                addItem({
                                    id: newItem.id,
                                    table: tableMap[wizardType],
                                    nom: newItem.nom,
                                    image_url: newItem.image_url,
                                    prix: newItem.prix,
                                    stat: stat || undefined,
                                    quantite: 1
                                });
                            }
                            setWizardType(null);
                        }}
                    />
                </div>
            )}
        </div>
    );
}