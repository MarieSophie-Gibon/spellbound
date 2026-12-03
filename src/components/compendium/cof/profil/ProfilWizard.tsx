/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useRef, useCallback } from "react";
import { ModalLayout } from "@/components/ui/ModalLayout";
import { ThemedSelect } from "@/components/ui/ThemedSelect";
import { RangEditorCard } from "@/components/ui/RangEditorCard";
import {
  X,
  ArrowRight,
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  ChevronDown,
  Image as ImageIcon,
  UploadCloud,
  Sword,
  Target,
  Shield,
  Check,
} from "lucide-react";
import { useProfilData } from "@/hooks/systems/cof/compendium/useProfilData";
import type { FamilleArchetype, FamilleVoie, ProfilWizardProps, RangsState, VoieRang } from "@/types/compendium";
import { EMPTY_RANGS } from "@/types/compendium";
import { cleanupRangsForSave, normalizeRangsState } from "@/lib/voieRanks";
import {
  addRangItemState,
  duplicateRangItemState,
  removeRangItemState,
  toggleOpenItem,
  updateRangFieldState,
  updateRangItemState,
  type RangSection,
} from "@/lib/rangEditor";
import { RecapField, RecapGrid, RecapImage, RecapRangs, RecapSection, WizardRecap, RecapVisibility } from "@/components/compendium/cof/WizardRecap";


// --- Helpers ---

function makeEmptyVoie(): FamilleVoie & { _rangs: RangsState } {
  return {
    nom: "",
    type: "profil",
    capacites: EMPTY_RANGS,
    _rangs: structuredClone(EMPTY_RANGS),
  };
}

// --- Composant ---

export function ProfilWizard({
  onClose,
  onSuccess,
  campaignId,
  initialData,
  famillesArchetypes,
}: ProfilWizardProps) {
  const profilData = useProfilData();
  const isEditing = !!initialData;
  const [isPrivate, setIsPrivate] = useState(true);
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Step 1 – Identité + Famille
  const [nom, setNom] = useState(initialData?.nom ?? "");
  const [familleId, setFamilleId] = useState<string | null>(initialData?.famille_id ?? null);
  const [description, setDescription] = useState(initialData?.description ?? "");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(initialData?.image_url ?? null);
  const [lore, setLore] = useState(initialData?.lore ?? "");

  const selectedFamille: FamilleArchetype | undefined = famillesArchetypes.find(f => f.id === familleId);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  // Step 2 – Équipement
  const [equipementBase, setEquipementBase] = useState(initialData?.equipement_base ?? "");
  const [maitriseEquipement, setMaitriseEquipement] = useState(initialData?.maitrise_equipement ?? "");

  // Equipment associé
  const [armesContact, setArmesContact] = useState<{ id: string; nom: string }[]>([]);
  const [armesDistance, setArmesDistance] = useState<{ id: string; nom: string }[]>([]);
  const [armures, setArmures] = useState<{ id: string; nom: string }[]>([]);

  const initEquip = initialData?.data?.equipement_associe as
    | { arme_contact?: string[]; arme_distance?: string[]; armure?: string[] }
    | undefined;
  const [selectedArmesContact, setSelectedArmesContact] = useState<string[]>(initEquip?.arme_contact ?? []);
  const [selectedArmesDistance, setSelectedArmesDistance] = useState<string[]>(initEquip?.arme_distance ?? []);
  const [selectedArmures, setSelectedArmures] = useState<string[]>(initEquip?.armure ?? []);

  const [openEquipMenu, setOpenEquipMenu] = useState<string | null>(null);
  const equipRowRef = useRef<HTMLDivElement>(null);

  const handleClickOutsideEquip = useCallback((e: MouseEvent) => {
    if (equipRowRef.current && !equipRowRef.current.contains(e.target as Node)) {
      setOpenEquipMenu(null);
    }
  }, []);

  useEffect(() => {
    if (openEquipMenu) {
      document.addEventListener("mousedown", handleClickOutsideEquip);
      return () => document.removeEventListener("mousedown", handleClickOutsideEquip);
    }
  }, [openEquipMenu, handleClickOutsideEquip]);

  useEffect(() => {
    const fetchEquip = async () => {
      const options = await profilData.fetchEquipementOptions();
      setArmesContact(options.armesContact);
      setArmesDistance(options.armesDistance);
      setArmures(options.armures);
    };
    fetchEquip();
  }, [profilData]);

  const toggleSelection = (
    id: string,
    selected: string[],
    setSelected: React.Dispatch<React.SetStateAction<string[]>>,
  ) => {
    setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  };

  // Step 3 – Voies
  const [voies, setVoies] = useState<(FamilleVoie & { _rangs: RangsState })[]>(
    initialData?.voies?.length
      ? initialData.voies.map((v) => ({ ...v, type: v.type || "profil", _rangs: normalizeRangsState(v.capacites) }))
      : [makeEmptyVoie()],
  );
  const [expandedVoie, setExpandedVoie] = useState<number>(0);

  const addVoie = () => {
    setVoies((prev) => [...prev, makeEmptyVoie()]);
    setExpandedVoie(voies.length);
  };

  const removeVoie = (idx: number) => {
    setVoies((prev) => prev.filter((_, i) => i !== idx));
    setExpandedVoie(Math.max(0, idx - 1));
  };

  const updateVoie = (idx: number, field: "nom" | "type", value: string) => {
    setVoies((prev) => prev.map((v, i) => (i === idx ? { ...v, [field]: value } : v)));
  };

  const updateRangField = (
    voieIdx: number,
    rangKey: keyof RangsState,
    field: keyof VoieRang,
    value: string,
  ) => {
    setVoies((prev) =>
      prev.map((v, i) => {
        if (i !== voieIdx) return v;
        return { ...v, _rangs: updateRangFieldState(v._rangs, rangKey, field, value) };
      }),
    );
  };

  const updateRangItem = (
    voieIdx: number,
    rangKey: keyof RangsState,
    section: RangSection,
    itemIdx: number,
    field: string,
    value: string | boolean,
  ) => {
    setVoies((prev) =>
      prev.map((v, i) => {
        if (i !== voieIdx) return v;
        return { ...v, _rangs: updateRangItemState(v._rangs, rangKey, section, itemIdx, field, value) };
      }),
    );
  };

  const addRangItem = (
    voieIdx: number,
    rangKey: keyof RangsState,
    section: RangSection,
  ) => {
    setVoies((prev) =>
      prev.map((v, i) => {
        if (i !== voieIdx) return v;
        const { next, newIndex } = addRangItemState(v._rangs, rangKey, section);
        const newIkey = `v${voieIdx}-${rangKey}-${section}-${newIndex}`;
        setNewItemKeys(prev2 => { const n = new Set(prev2); n.add(newIkey); return n; });
        return { ...v, _rangs: next };
      }),
    );
  };

  const removeRangItem = (
    voieIdx: number,
    rangKey: keyof RangsState,
    section: RangSection,
    itemIdx: number,
  ) => {
    setVoies((prev) =>
      prev.map((v, i) => {
        if (i !== voieIdx) return v;
        return { ...v, _rangs: removeRangItemState(v._rangs, rangKey, section, itemIdx) };
      }),
    );
  };

  const [openRangItems, setOpenRangItems] = useState<Set<string>>(new Set());
  const [newItemKeys, setNewItemKeys] = useState<Set<string>>(new Set());
  const toggleRangItem = (ikey: string) =>
    setOpenRangItems((prev) => toggleOpenItem(prev, ikey));

  const duplicateRangItem = (
    voieIdx: number,
    rangKey: keyof RangsState,
    section: RangSection,
    itemIdx: number,
  ) => {
    setVoies((prev) =>
      prev.map((v, i) => {
        if (i !== voieIdx) return v;
        return { ...v, _rangs: duplicateRangItemState(v._rangs, rangKey, section, itemIdx) };
      }),
    );
  };

  // --- Submit ---
  const handleSubmit = async () => {
    if (!nom.trim()) return alert("Le nom du profil est obligatoire.");
    if (!familleId) return alert("Veuillez sélectionner une famille.");
    if (voies.length === 0) return alert("Au moins une voie est requise.");
    if (voies.some((v) => !v.nom.trim())) return alert("Toutes les voies doivent avoir un nom.");

    setIsSubmitting(true);
    try {
      let uploadedImageUrl: string | undefined = initialData?.image_url;
      if (imageFile) {
        uploadedImageUrl = await profilData.uploadProfilImage(imageFile);
      }

      if (isEditing && initialData) {
        await profilData.updateProfil(initialData.id, {
            nom: nom.trim(),
            famille_id: familleId,
            description: description.trim() || null,
            equipement_base: equipementBase.trim() || null,
            maitrise_equipement: maitriseEquipement.trim() || null,
            lore: lore.trim() || null,
            image_url: uploadedImageUrl ?? null,
            data: {
              ...(initialData.data ?? {}),
              equipement_associe: {
                arme_contact: selectedArmesContact,
                arme_distance: selectedArmesDistance,
                armure: selectedArmures,
              },
            },
          });

        // Sync voies
        const existingIds = initialData.voies.map((v) => v.id).filter(Boolean) as string[];
        const currentIds = voies.map((v) => v.id).filter(Boolean) as string[];
        const toDelete = existingIds.filter((id) => !currentIds.includes(id));
        if (toDelete.length) await profilData.deleteVoiesByIds(toDelete);
        // Use the profil's own campaign_id to keep voies consistent with the profil
        const profilCampaignId = initialData.campaign_id !== undefined ? initialData.campaign_id : campaignId || null;
        const profilIsCustom = profilCampaignId !== null;
        for (const v of voies) {
          const capacites = cleanupRangsForSave(v._rangs);
          const voieType = v.type?.trim() || "profil";
          if (v.id) {
            await profilData.updateVoie(v.id, { nom: v.nom.trim(), type: voieType, capacites });
          } else {
            await profilData.insertVoie({
              nom: v.nom.trim(),
              type: voieType,
              profil_id: initialData.id,
              campaign_id: profilCampaignId,
              is_custom: profilIsCustom,
              capacites,
            });
          }
        }
      } else {
        const publicMode = campaignId && !isPrivate;
        const newProfil = await profilData.createProfil({
            nom: nom.trim(),
            famille_id: familleId,
            description: description.trim() || null,
            equipement_base: equipementBase.trim() || null,
            maitrise_equipement: maitriseEquipement.trim() || null,
            lore: lore.trim() || null,
            image_url: uploadedImageUrl ?? null,
            data: {
              equipement_associe: {
                arme_contact: selectedArmesContact,
                arme_distance: selectedArmesDistance,
                armure: selectedArmures,
              },
            },
            campaign_id: publicMode ? null : campaignId || null,
            is_custom: !!(campaignId && isPrivate),
          });

        for (const v of voies) {
          const voieType = v.type?.trim() || "profil";
          await profilData.insertVoie({
            nom: v.nom.trim(),
            type: voieType,
            profil_id: newProfil.id,
            campaign_id: publicMode ? null : campaignId || null,
            is_custom: !!(campaignId && isPrivate),
            capacites: cleanupRangsForSave(v._rangs),
          });
        }
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      alert("Erreur lors de la sauvegarde : " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const STEPS = [
    { num: 1, label: "Identité" },
    { num: 2, label: "Équipement" },
    { num: 3, label: "Voies" },
    { num: 4, label: "Récapitulatif" },
  ];

  /** Message d'erreur bloquant le passage à l'étape suivante, ou null. */
  const stepError = (s: number): string | null => {
    if (s === 1 && !nom.trim()) return "Le nom du profil est requis.";
    if (s === 1 && !familleId) return "Veuillez sélectionner une famille.";
    if (s === 3 && voies.length === 0) return "Au moins une voie est requise.";
    if (s === 3 && voies.some((v) => !v.nom.trim())) return "Toutes les voies doivent avoir un nom.";
    return null;
  };

  const equipNames = (ids: string[], options: { id: string; nom: string }[]) =>
    ids.map((id) => options.find((o) => o.id === id)?.nom || id).join(", ");

  return (
    <ModalLayout>
      {/* HEADER */}
      <div className="relative z-10 shrink-0 px-8 pt-5 pb-5 border-b border-white/8 bg-black/10">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#E3CCCD]/50">
            {isEditing ? "Modifier le Profil" : "Nouveau Profil"}
          </p>
          <button onClick={onClose} className="p-2 text-white/30 hover:text-white/70 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>



        {/* Steps */}
        <div className="flex items-center gap-0">
          {STEPS.map((s, i) => (
            <div key={s.num} className="flex items-center">
              <button
                onClick={() => { if (s.num < step || (s.num === step + 1 && !stepError(step))) setStep(s.num); }}
                className={`flex items-center gap-2.5 transition-colors ${step === s.num ? "text-[#E3CCCD]" : step > s.num ? "text-white/60 hover:text-white/80" : "text-white/20 cursor-default"}`}
              >
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold border transition-all ${step === s.num ? "border-[#E3CCCD] bg-[#E3CCCD]/15 text-[#E3CCCD]" : step > s.num ? "border-white/30 bg-white/10 text-white/50" : "border-white/15 text-white/20"}`}>
                  {s.num}
                </span>
                <span className="text-[11px] uppercase tracking-widest font-medium hidden sm:block">{s.label}</span>
              </button>
              {i < STEPS.length - 1 && <div className={`w-12 h-px mx-3 transition-colors ${step > s.num ? "bg-white/30" : "bg-white/10"}`} />}
            </div>
          ))}
        </div>
      </div>

      {/* CONTENT */}
      <div className="relative z-10 flex-1 overflow-y-auto px-8 py-7 scrollbar-thin scrollbar-thumb-white/8">
        {/* STEP 1 – Identité + Famille */}
        {step === 1 && (
          <div className="space-y-6 animate-in slide-in-from-right-4 fade-in">
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-[0.15em] text-white/60">Nom du Profil *</label>
              <input
                type="text"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                autoFocus
                placeholder="ex: Guerrier, Voleur, Mage..."
                className="w-full bg-transparent border-b border-white/30 focus:border-[#E3CCCD]/80 py-2.5 text-white text-lg outline-none transition-colors placeholder:text-white/35"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-[0.15em] text-white/60">Famille *</label>
              <ThemedSelect
                value={familleId}
                onValueChange={setFamilleId}
                options={famillesArchetypes.map(f => f.id)}
                placeholder="-- Choisir une famille --"
                labels={Object.fromEntries(famillesArchetypes.map(f => [f.id, f.nom]))}
              />
              {selectedFamille && (
                <div className="mt-2 px-4 py-3 rounded-xl border border-[#E3CCCD]/20 bg-[#E3CCCD]/5">
                  <p className="text-[10px] uppercase tracking-[0.15em] text-[#E3CCCD]/60 mb-1">Stats héritées</p>
                  <p className="text-[13px] text-white/80 font-light">
                    <span className="font-medium text-white">{selectedFamille.pv_niveau}</span> PV/niv · Dé de récup <span className="font-medium text-white">{selectedFamille.de_recuperation}</span>
                    {selectedFamille.bonus_chance !== 0 && (
                      <> · Chance <span className="font-medium text-white">{selectedFamille.bonus_chance > 0 ? `+${selectedFamille.bonus_chance}` : selectedFamille.bonus_chance}</span></>
                    )}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-[0.15em] text-white/40">Illustration</label>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-xl overflow-hidden border border-white/10 bg-white/5 flex items-center justify-center shrink-0">
                  {imagePreview ? <img src={imagePreview} alt="Aperçu" className="w-full h-full object-cover" /> : <ImageIcon className="w-5 h-5 text-white/20" />}
                </div>
                <label className="cursor-pointer flex items-center gap-2 px-3.5 py-2 border border-white/25 hover:border-white/50 rounded-lg text-white/70 hover:text-white text-[12px] transition-colors">
                  <UploadCloud className="w-3.5 h-3.5" /> Parcourir
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
                </label>
                {imageFile && <button onClick={() => { setImageFile(null); setImagePreview(null); }} className="text-[11px] text-white/50 hover:text-red-400 transition-colors">Retirer</button>}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-[0.15em] text-white/60">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Présentation du profil, fantaisie, rôle dans le groupe..."
                className="w-full h-28 bg-white/5 border border-white/20 focus:border-white/35 rounded-xl p-4 text-white text-sm outline-none transition-colors resize-none leading-relaxed placeholder:text-white/35"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-[0.15em] text-white/60">Lore approfondi</label>
              <textarea
                value={lore}
                onChange={(e) => setLore(e.target.value)}
                placeholder="Mythes, culture, histoire, place dans le monde..."
                className="w-full h-32 bg-white/5 border border-white/20 focus:border-white/35 rounded-xl p-4 text-white text-sm outline-none transition-colors resize-none leading-relaxed placeholder:text-white/35"
              />
            </div>
          </div>
        )}

        {/* STEP 2 – Équipement */}
        {step === 2 && (
          <div className="space-y-7 animate-in slide-in-from-right-4 fade-in">
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-[0.15em] text-white/60">Équipement de base</label>
              <textarea
                value={equipementBase}
                onChange={(e) => setEquipementBase(e.target.value)}
                placeholder="ex: Armure de cuir, épée courte, bouclier, 10 po..."
                className="w-full h-28 bg-white/5 border border-white/20 focus:border-white/35 rounded-xl p-4 text-white text-sm outline-none transition-colors resize-none leading-relaxed placeholder:text-white/35"
              />
              {/* Boutons multi-select équipement */}
              <div ref={equipRowRef} className="flex items-center gap-2 mt-3">
                {/* Arme Contact */}
                <div className="relative flex-1">
                  <button type="button" onClick={() => setOpenEquipMenu(openEquipMenu === "arme_contact" ? null : "arme_contact")} className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-[12px] transition-all ${selectedArmesContact.length > 0 ? "border-[#E3CCCD]/50 bg-[#E3CCCD]/10 text-[#E3CCCD]" : "border-white/20 text-white/50 hover:text-white/80 hover:border-white/40"}`}>
                    <Sword className="w-3.5 h-3.5" /> Contact {selectedArmesContact.length > 0 && <span className="text-[10px] bg-white/10 rounded-full px-1.5">{selectedArmesContact.length}</span>}
                  </button>
                  {openEquipMenu === "arme_contact" && (
                    <div className="absolute z-50 top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-lg border border-white/15 bg-[#1E1941]/95 backdrop-blur-xl shadow-xl scrollbar-thin scrollbar-thumb-white/8">
                      {armesContact.length === 0 ? <p className="text-[11px] text-white/30 italic text-center py-3">Aucune arme</p> : armesContact.map((a) => (
                        <button key={a.id} type="button" onClick={() => toggleSelection(a.id, selectedArmesContact, setSelectedArmesContact)} className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-white/5 transition-colors">
                          <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${selectedArmesContact.includes(a.id) ? "border-[#E3CCCD] bg-[#E3CCCD]/20" : "border-white/20"}`}>
                            {selectedArmesContact.includes(a.id) && <Check className="w-3 h-3 text-[#E3CCCD]" />}
                          </span>
                          <span className="text-[12px] text-white/80 truncate">{a.nom}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {/* Arme Distance */}
                <div className="relative flex-1">
                  <button type="button" onClick={() => setOpenEquipMenu(openEquipMenu === "arme_distance" ? null : "arme_distance")} className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-[12px] transition-all ${selectedArmesDistance.length > 0 ? "border-[#E3CCCD]/50 bg-[#E3CCCD]/10 text-[#E3CCCD]" : "border-white/20 text-white/50 hover:text-white/80 hover:border-white/40"}`}>
                    <Target className="w-3.5 h-3.5" /> Distance {selectedArmesDistance.length > 0 && <span className="text-[10px] bg-white/10 rounded-full px-1.5">{selectedArmesDistance.length}</span>}
                  </button>
                  {openEquipMenu === "arme_distance" && (
                    <div className="absolute z-50 top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-lg border border-white/15 bg-[#1E1941]/95 backdrop-blur-xl shadow-xl scrollbar-thin scrollbar-thumb-white/8">
                      {armesDistance.length === 0 ? <p className="text-[11px] text-white/30 italic text-center py-3">Aucune arme</p> : armesDistance.map((a) => (
                        <button key={a.id} type="button" onClick={() => toggleSelection(a.id, selectedArmesDistance, setSelectedArmesDistance)} className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-white/5 transition-colors">
                          <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${selectedArmesDistance.includes(a.id) ? "border-[#E3CCCD] bg-[#E3CCCD]/20" : "border-white/20"}`}>
                            {selectedArmesDistance.includes(a.id) && <Check className="w-3 h-3 text-[#E3CCCD]" />}
                          </span>
                          <span className="text-[12px] text-white/80 truncate">{a.nom}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {/* Armure */}
                <div className="relative flex-1">
                  <button type="button" onClick={() => setOpenEquipMenu(openEquipMenu === "armure" ? null : "armure")} className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-[12px] transition-all ${selectedArmures.length > 0 ? "border-[#E3CCCD]/50 bg-[#E3CCCD]/10 text-[#E3CCCD]" : "border-white/20 text-white/50 hover:text-white/80 hover:border-white/40"}`}>
                    <Shield className="w-3.5 h-3.5" /> Armure {selectedArmures.length > 0 && <span className="text-[10px] bg-white/10 rounded-full px-1.5">{selectedArmures.length}</span>}
                  </button>
                  {openEquipMenu === "armure" && (
                    <div className="absolute z-50 top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-lg border border-white/15 bg-[#1E1941]/95 backdrop-blur-xl shadow-xl scrollbar-thin scrollbar-thumb-white/8">
                      {armures.length === 0 ? <p className="text-[11px] text-white/30 italic text-center py-3">Aucune armure</p> : armures.map((a) => (
                        <button key={a.id} type="button" onClick={() => toggleSelection(a.id, selectedArmures, setSelectedArmures)} className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-white/5 transition-colors">
                          <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${selectedArmures.includes(a.id) ? "border-[#E3CCCD] bg-[#E3CCCD]/20" : "border-white/20"}`}>
                            {selectedArmures.includes(a.id) && <Check className="w-3 h-3 text-[#E3CCCD]" />}
                          </span>
                          <span className="text-[12px] text-white/80 truncate">{a.nom}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              {/* Affichage des équipements sélectionnés */}
              {(selectedArmesContact.length > 0 || selectedArmesDistance.length > 0 || selectedArmures.length > 0) && (
                <div className="flex flex-wrap gap-2 mt-3">
                  {selectedArmesContact.map((id) => {
                    const n = armesContact.find((a) => a.id === id)?.nom || id;
                    return <span key={id} className="inline-flex items-center gap-1.5 text-[11px] text-white/70 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1"><Sword className="w-3 h-3 text-[#E3CCCD]/50" />{n}</span>;
                  })}
                  {selectedArmesDistance.map((id) => {
                    const n = armesDistance.find((a) => a.id === id)?.nom || id;
                    return <span key={id} className="inline-flex items-center gap-1.5 text-[11px] text-white/70 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1"><Target className="w-3 h-3 text-[#E3CCCD]/50" />{n}</span>;
                  })}
                  {selectedArmures.map((id) => {
                    const n = armures.find((a) => a.id === id)?.nom || id;
                    return <span key={id} className="inline-flex items-center gap-1.5 text-[11px] text-white/70 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1"><Shield className="w-3 h-3 text-[#E3CCCD]/50" />{n}</span>;
                  })}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-[0.15em] text-white/60">Maîtrise d'équipement</label>
              <textarea
                value={maitriseEquipement}
                onChange={(e) => setMaitriseEquipement(e.target.value)}
                placeholder="ex: Armures légères, armes simples, arcs..."
                className="w-full h-20 bg-white/5 border border-white/20 focus:border-white/35 rounded-xl p-4 text-white text-sm outline-none transition-colors resize-none leading-relaxed placeholder:text-white/35"
              />
            </div>
          </div>
        )}

        {/* STEP 3 – Voies */}
        {step === 3 && (
          <div className="space-y-3 animate-in slide-in-from-right-4 fade-in">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[11px] text-white/50 italic">{voies.length} voie{voies.length > 1 ? "s" : ""} — un profil a généralement 5 voies.</p>
              <button onClick={addVoie} className="flex items-center gap-1.5 px-3 py-1.5 border border-white/20 hover:border-[#E3CCCD]/40 text-white/60 hover:text-white text-[12px] rounded-lg transition-all">
                <Plus className="w-3.5 h-3.5" /> Ajouter une voie
              </button>
            </div>

            {voies.map((voie, voieIdx) => (
              <div key={voieIdx} className="border border-white/10 rounded-xl overflow-hidden bg-white/3">
                <div className="flex items-center gap-3 px-4 py-3 bg-black/10">
                  <button onClick={() => setExpandedVoie(expandedVoie === voieIdx ? -1 : voieIdx)} className="flex-1 flex items-center gap-3 text-left">
                    <ChevronDown className={`w-4 h-4 text-white/40 shrink-0 transition-transform ${expandedVoie === voieIdx ? "rotate-180" : ""}`} />
                    <input
                      type="text"
                      value={voie.nom}
                      onChange={(e) => { e.stopPropagation(); updateVoie(voieIdx, "nom", e.target.value); }}
                      onClick={(e) => e.stopPropagation()}
                      placeholder={`Voie ${voieIdx + 1}...`}
                      className="flex-1 bg-transparent outline-none text-white text-[14px] font-medium placeholder:text-white/30"
                    />
                  </button>
                  {voies.length > 1 && (
                    <button onClick={() => removeVoie(voieIdx)} className="p-1 text-white/30 hover:text-red-400 transition-colors shrink-0">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {expandedVoie === voieIdx && (
                  <div className="px-4 pb-4 space-y-2 pt-2">
                    {([1, 2, 3, 4, 5] as const).map((rangNum) => {
                      const key = `rang${rangNum}` as keyof RangsState;
                      return (
                        <RangEditorCard
                          key={key}
                          rangKey={key}
                          rangNum={rangNum}
                          rangData={voie._rangs[key]}
                          isEditing={isEditing}
                          newItemKeys={newItemKeys}
                          openRangItems={openRangItems}
                          onToggleRangItem={toggleRangItem}
                          onUpdateRangTitle={(value) => updateRangField(voieIdx, key, "titre", value)}
                          onUpdateRangItem={(section, idx, field, value) => updateRangItem(voieIdx, key, section, idx, field, value)}
                          onDuplicateRangItem={(section, idx) => duplicateRangItem(voieIdx, key, section, idx)}
                          onRemoveRangItem={(section, idx) => removeRangItem(voieIdx, key, section, idx)}
                          onAddRangItem={(section) => addRangItem(voieIdx, key, section)}
                          makeItemKey={(section, idx) => `v${voieIdx}-${key}-${section}-${idx}`}
                          bonusValuePlaceholder="Valeur (ex: +2)"
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* STEP 4 – Récapitulatif */}
        {step === 4 && (
          <WizardRecap isEditing={isEditing}>
            <RecapSection title="Identité" onEdit={() => setStep(1)}>
              <RecapGrid>
                <RecapField label="Nom" value={nom.trim()} />
                <RecapField
                  label="Famille"
                  value={selectedFamille && (
                    <>
                      {selectedFamille.nom}
                      <span className="text-white/50 font-light"> — {selectedFamille.pv_niveau} PV/niv · récup {selectedFamille.de_recuperation}</span>
                    </>
                  )}
                />
                {!isEditing && <RecapVisibility campaignId={campaignId} isPrivate={isPrivate} />}
                <RecapImage src={imagePreview} />
                <RecapField label="Description" value={description.trim()} multiline wide />
                <RecapField label="Lore approfondi" value={lore.trim()} multiline wide />
              </RecapGrid>
            </RecapSection>

            <RecapSection title="Équipement" onEdit={() => setStep(2)}>
              <RecapGrid>
                <RecapField label="Équipement de base" value={equipementBase.trim()} multiline wide />
                <RecapField label="Armes de contact" value={equipNames(selectedArmesContact, armesContact)} />
                <RecapField label="Armes à distance" value={equipNames(selectedArmesDistance, armesDistance)} />
                <RecapField label="Armures" value={equipNames(selectedArmures, armures)} />
                <RecapField label="Maîtrise d'équipement" value={maitriseEquipement.trim()} multiline wide />
              </RecapGrid>
            </RecapSection>

            <RecapSection title={`Voies (${voies.length})`} onEdit={() => setStep(3)}>
              {voies.map((voie, idx) => (
                <div key={voie.id ?? idx} className="space-y-1.5">
                  <p className="text-[14px] text-white font-medium">{voie.nom.trim() || `Voie ${idx + 1}`}</p>
                  <RecapRangs rangs={voie._rangs} />
                </div>
              ))}
            </RecapSection>
          </WizardRecap>
        )}
      </div>

      {/* FOOTER */}
      <div className="relative z-10 shrink-0 px-8 py-5 border-t border-white/8 bg-black/10 flex justify-between items-center">
        <div className="flex items-center gap-4">
          {step > 1 && (
            <button onClick={() => setStep(step - 1)} className="flex items-center gap-2 text-white/55 hover:text-white transition-colors text-[13px]">
              <ArrowLeft className="w-3.5 h-3.5" /> Précédent
            </button>
          )}
          {campaignId && (
            <div className="flex items-center gap-2">
              <input id="profil-private" type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} className="accent-indigo-500 w-4 h-4 rounded" />
              <label htmlFor="profil-private" className="text-xs text-white/70 select-none cursor-pointer">Privé à cette campagne</label>
            </div>
          )}
        </div>

        {step < STEPS.length ? (
          <button
            onClick={() => {
              const error = stepError(step);
              if (error) return alert(error);
              setStep(step + 1);
            }}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#1a4a2a]/60 hover:bg-[#1a4a2a]/80 border border-[#E3CCCD]/25 hover:border-[#E3CCCD]/50 rounded-xl text-white text-[13px] transition-all active:scale-95"
          >
            Suivant <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="flex items-center gap-2 px-6 py-2.5 bg-[#E3CCCD]/10 hover:bg-[#E3CCCD]/20 border border-[#E3CCCD]/40 hover:border-[#E3CCCD]/70 rounded-xl text-[#E3CCCD] text-[13px] transition-all active:scale-95 disabled:opacity-40"
          >
            <Save className="w-3.5 h-3.5" />
            {isSubmitting ? "Sauvegarde..." : isEditing ? "Confirmer les modifications" : "Confirmer et créer le Profil"}
          </button>
        )}
      </div>
    </ModalLayout>
  );
}
