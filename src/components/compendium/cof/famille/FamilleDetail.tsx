import { ChevronRight, Maximize2, Minimize2, Pencil, Trash2, User } from "lucide-react";
import type { Famille, FamilleArchetype } from "@/types/compendium";
import { useIsMobile } from "@/hooks/shared/useIsMobile";

interface FamilleDetailProps {
    famille: FamilleArchetype;
    /** Profils rattachés à cette famille. */
    profils: Famille[];
    isLoadingProfils?: boolean;
    isFullscreen: boolean;
    readOnly?: boolean;
    onToggleFullscreen: () => void;
    onEdit: () => void;
    onDelete: () => void;
    onSelectProfil?: (profilId: string) => void;
}

export function FamilleDetail({ famille, profils, isLoadingProfils, isFullscreen, readOnly, onToggleFullscreen, onEdit, onDelete, onSelectProfil }: FamilleDetailProps) {
    const isMobile = useIsMobile();
    const hasActions = !isMobile || !readOnly;
    const notes = famille.notes?.trim() ?? "";

    return (
        <div className="flex-1 flex flex-col h-full min-h-0 p-3 md:p-5 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10">

            {/* HEADER */}
            <div className="flex items-center justify-between border-b border-[#E3CCCD]/20 pb-3 mb-3 shrink-0">
                <div className="flex items-baseline gap-3">
                    <h1 className="font-serif text-3xl text-white tracking-wider">{famille.nom}</h1>
                </div>
                {hasActions && (
                    <div className="flex items-center gap-1 bg-[#1E1941]/80 border border-[#E3CCCD]/20 rounded-full px-2 py-1.5 backdrop-blur-md shadow-xl">
                        {!isMobile && (
                            <button onClick={onToggleFullscreen} className="p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-full transition-colors">
                                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                            </button>
                        )}
                        {!readOnly && <button onClick={onEdit} className="p-1.5 text-white/60 hover:text-white hover:bg-white/10 rounded-full transition-colors"><Pencil className="w-4 h-4" /></button>}
                        {!readOnly && <button onClick={onDelete} className="p-1.5 text-white/60 hover:text-[#ff6b6b] hover:bg-[#ff6b6b]/10 rounded-full transition-colors"><Trash2 className="w-4 h-4" /></button>}
                    </div>
                )}
            </div>

            <div className="space-y-5 flex-1">
                {/* STATISTIQUES */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="px-5 py-4 rounded-2xl border border-dashed border-[#E3CCCD]/25 bg-[#29206A]/20 text-center">
                        <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2">PV / niveau</p>
                        <p className="text-2xl text-white font-semibold">{famille.pv_niveau}</p>
                    </div>
                    <div className="px-5 py-4 rounded-2xl border border-dashed border-[#E3CCCD]/25 bg-[#29206A]/20 text-center">
                        <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2">Dé de récupération</p>
                        <p className="text-2xl text-white font-semibold font-mono">{famille.de_recuperation}</p>
                    </div>
                    <div className="px-5 py-4 rounded-2xl border border-dashed border-[#E3CCCD]/25 bg-[#29206A]/20 text-center">
                        <p className="text-[10px] uppercase tracking-widest text-white/40 mb-2">Bonus Chance</p>
                        <p className={`text-2xl font-semibold ${famille.bonus_chance > 0 ? "text-emerald-400" : famille.bonus_chance < 0 ? "text-red-400" : "text-white/50"}`}>
                            {famille.bonus_chance > 0 ? `+${famille.bonus_chance}` : famille.bonus_chance}
                        </p>
                    </div>
                </div>

                {famille.description && (
                    <div className="bg-[#1E1941]/40 border border-[#E3CCCD]/20 rounded-2xl p-4 flex gap-4 text-[13px] font-light text-white/90 leading-relaxed shadow-inner">
                        <div className="shrink-0 mt-0.5"><span className="text-[#E3CCCD]">✧</span></div>
                        <div className="whitespace-pre-wrap">{famille.description}</div>
                    </div>
                )}

                {!!notes && (
                    <div className="border border-dashed border-[#E3CCCD]/25 rounded-2xl p-4 text-[13px] text-white/90">
                        <p className="text-[10px] uppercase tracking-widest text-[#E3CCCD]/60 mb-2">Notes</p>
                        <p className="font-light text-white/85 leading-relaxed whitespace-pre-wrap">{notes}</p>
                    </div>
                )}

                {/* PROFILS RATTACHÉS */}
                <div>
                    <p className="text-[10px] uppercase tracking-widest text-[#E3CCCD]/60 mb-2">
                        Profils rattachés{profils.length > 0 && ` (${profils.length})`}
                    </p>
                    {profils.length === 0 ? (
                        <p className="text-[12px] text-white/35 italic px-1">
                            {isLoadingProfils ? "Chargement des profils…" : "Aucun profil n'est rattaché à cette famille."}
                        </p>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {profils.map((profil) => (
                                <button
                                    key={profil.id}
                                    type="button"
                                    onClick={() => onSelectProfil?.(profil.id)}
                                    disabled={!onSelectProfil}
                                    className="group flex items-center gap-3 text-left px-3 py-2.5 rounded-xl border border-[#E3CCCD]/15 bg-[#1E1941]/40 hover:border-[#E3CCCD]/40 hover:bg-[#29206A]/40 transition-colors disabled:cursor-default"
                                >
                                    <div className="w-10 h-10 rounded-lg overflow-hidden border border-white/10 bg-white/5 flex items-center justify-center shrink-0">
                                        {profil.image_url
                                            ? <img src={profil.image_url} alt="" className="w-full h-full object-cover" />
                                            : <User className="w-4 h-4 text-white/25" />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[14px] text-white truncate">{profil.nom}</p>
                                        {profil.description && (
                                            <p className="text-[11px] text-white/45 font-light truncate">{profil.description}</p>
                                        )}
                                    </div>
                                    {onSelectProfil && <ChevronRight className="w-4 h-4 text-white/25 group-hover:text-white/60 shrink-0 transition-colors" />}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
