import { useState } from "react";
import { BookOpen, Coffee, Minus, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { ModalLayout } from "@/components/ui/ModalLayout";
import { Field, Pill, Toggle, lineInput } from "@/components/compendium/dnd/DndWizardKit";
import { CharacterSpellPicker } from "@/components/personnage/dnd/characterParts";
import type { DndCharacterSheetPatch } from "@/hooks/systems/dnd5e/personnage/useDndCharacters";
import { DND_ABILITIES } from "@/types/dnd/backgrounds";
import type { DndCharacter, DndResourceDraft, DndResourceLine, DndSpellLimits } from "@/types/dnd/characters";
import {
  CLASS_RESOURCE_KEY,
  DND_RESOURCE_RECOVERIES,
  createEmptyResourceDraft,
  resourceToDraft,
  setSpellSlotsUsed,
  shortRestPatch,
  upsertResource,
  validateResourceDraft,
} from "@/types/dnd/characters";
import type { DndClass } from "@/types/dnd/classes";
import type { DndSpell } from "@/types/dnd/spells";
import { DND_ABILITY_LABELS } from "@/types/dnd/spells";

type Patch = (patch: DndCharacterSheetPatch) => void;

// ── Cases d'utilisation ────────────────────────────────────────────────

/** Au-delà, une ligne de cases devient illisible : on garde le compteur − / +. */
export const USAGE_CHECKS_MAX = 20;

/**
 * Une case par utilisation (ressource, emplacement de sort) : cochée = dépensée.
 * Cocher une case libre dépense une utilisation, décocher une case cochée en rend une.
 * Losange magique (DA des bannières) : lumineux tant qu'il est disponible, éteint une fois utilisé.
 */
export function UsageChecks({
  max,
  used,
  label,
  disabled,
  onChange,
}: {
  max: number;
  used: number;
  /** « Rages », « Emplacements de niveau 1 » : nom accessible des cases. */
  label: string;
  disabled?: boolean;
  onChange: (used: number) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-0.5">
      {Array.from({ length: max }, (_, i) => {
        const spent = i < used;
        return (
          // Zone de clic carrée de 28 px (confortable au doigt), losange dessiné à l'intérieur.
          <button
            key={i}
            type="button"
            role="checkbox"
            aria-checked={spent}
            aria-label={`${label} : ${i + 1} sur ${max}`}
            title={disabled ? undefined : spent ? "Récupérer" : "Utiliser"}
            disabled={disabled}
            onClick={() => onChange(spent ? used - 1 : used + 1)}
            className="group/check w-7 h-7 flex items-center justify-center rounded-md outline-none focus-visible:ring-1 focus-visible:ring-[#E3CCCD]/60 disabled:cursor-default"
          >
            <span
              aria-hidden
              className={`relative w-4 h-4 rotate-45 border flex items-center justify-center transition-all duration-300 ${
                spent
                  ? "border-[#E3CCCD]/25 bg-[#E3CCCD]/10"
                  : "border-[#E3CCCD]/85 bg-linear-to-br from-[#3a2d8a] to-[#1E1941] shadow-[0_0_8px_rgba(227,204,205,0.45),0_0_14px_rgba(167,139,250,0.25)] group-enabled/check:group-hover/check:scale-110 group-enabled/check:group-hover/check:shadow-[0_0_12px_rgba(227,204,205,0.7),0_0_20px_rgba(167,139,250,0.4)]"
              }`}
            >
              {spent ? (
                // Magie dépensée : éclat éteint.
                <span className="w-1 h-1 bg-[#E3CCCD]/25" />
              ) : (
                // Magie disponible : éclat lumineux.
                <span className="w-1.5 h-1.5 bg-[#E3CCCD] shadow-[0_0_6px_2px_rgba(227,204,205,0.7)] group-enabled/check:group-hover/check:bg-white transition-colors" />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ── Ressources ─────────────────────────────────────────────────────────

/**
 * Ressources de la fiche : celle de la classe (tableau d'évolution) et celles ajoutées par le joueur,
 * dont le maximum se calcule à partir d'une caractéristique, du bonus de maîtrise et/ou d'une valeur fixe.
 */
export function ResourcesPanel({
  character,
  cls,
  lines,
  canEdit,
  onPatch,
  isPending,
}: {
  character: DndCharacter;
  cls: DndClass | null;
  lines: DndResourceLine[];
  canEdit: boolean;
  onPatch: Patch;
  isPending: boolean;
}) {
  const [editing, setEditing] = useState<DndResourceDraft | null>(null);

  const setUsed = (line: DndResourceLine, next: number) => {
    const used = Math.min(line.max, Math.max(0, next));
    if (line.key === CLASS_RESOURCE_KEY) return onPatch({ class_resource_used: used });
    onPatch({ resources: character.resources.map((r) => (r.id === line.key ? { ...r, used } : r)) });
  };

  const saveDraft = () => {
    if (!editing) return;
    const error = validateResourceDraft(editing);
    if (error) return alert(error);
    onPatch({ resources: upsertResource(character.resources, editing) });
    setEditing(null);
  };

  const remove = (line: DndResourceLine) => {
    if (!confirm(`Supprimer la ressource « ${line.name} » ?`)) return;
    onPatch({ resources: character.resources.filter((r) => r.id !== line.key) });
  };

  return (
    <div className="bg-[#29206A]/20 border border-[#E3CCCD]/20 rounded-2xl px-4 py-3 shadow-inner space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-serif text-xl text-white">Ressources</h3>
        {canEdit && (
          <div className="flex items-center gap-2">
            {lines.length > 0 && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => onPatch(shortRestPatch(character, cls))}
                className="flex items-center gap-1.5 text-[11px] text-white/55 hover:text-white transition-colors disabled:opacity-40"
                title="Récupère les ressources « repos court » (et la ressource de classe selon sa règle)"
              >
                <Coffee className="w-3.5 h-3.5" /> Repos court
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditing(createEmptyResourceDraft())}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#E3CCCD]/30 text-[11px] text-white/80 hover:bg-white/10 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Ajouter
            </button>
          </div>
        )}
      </div>

      {lines.length === 0 && !editing && <p className="text-[12px] text-white/40 italic">Aucune ressource.</p>}

      <div className="space-y-2">
        {lines.map((line) => (
          <div key={line.key} className="rounded-xl border border-white/8 bg-black/10 px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <div className="min-w-40 flex-1">
              <p className="text-[13px] font-semibold text-white">{line.name}</p>
              <p className="text-[10px] text-white/40">
                Max {line.max} ({line.formula}) · {line.recoveryLabel}
              </p>
            </div>
            {/* Cases : cochée = utilisée */}
            {line.max > 0 && line.max <= USAGE_CHECKS_MAX && (
              <UsageChecks max={line.max} used={line.used} label={line.name} disabled={!canEdit} onChange={(used) => setUsed(line, used)} />
            )}
            <div className="flex items-center gap-1.5">
              {canEdit && line.max > USAGE_CHECKS_MAX && (
                <button
                  type="button"
                  aria-label={`Dépenser 1 ${line.name}`}
                  disabled={line.remaining <= 0}
                  onClick={() => setUsed(line, line.used + 1)}
                  className="p-1 rounded-full text-white/55 hover:text-white hover:bg-white/10 disabled:opacity-25"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
              )}
              <span className="font-serif text-lg text-white tabular-nums min-w-12 text-center">
                {line.remaining}
                <span className="text-[12px] text-white/40"> / {line.max}</span>
              </span>
              {canEdit && line.max > USAGE_CHECKS_MAX && (
                <button
                  type="button"
                  aria-label={`Récupérer 1 ${line.name}`}
                  disabled={line.used <= 0}
                  onClick={() => setUsed(line, line.used - 1)}
                  className="p-1 rounded-full text-white/55 hover:text-white hover:bg-white/10 disabled:opacity-25"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
              {canEdit && line.custom && (
                <>
                  <button
                    type="button"
                    aria-label={`Modifier ${line.name}`}
                    onClick={() => line.custom && setEditing(resourceToDraft(line.custom))}
                    className="p-1 rounded-full text-white/40 hover:text-white hover:bg-white/10"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Supprimer ${line.name}`}
                    onClick={() => remove(line)}
                    className="p-1 rounded-full text-white/40 hover:text-[#ff6b6b] hover:bg-[#ff6b6b]/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="rounded-xl border border-[#E3CCCD]/30 bg-white/3 px-4 py-3 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_8rem] gap-x-6 gap-y-4">
            <Field label="Nom *">
              <input
                type="text"
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                autoFocus
                placeholder="ex: Inspiration bardique, Canalisation divine…"
                className={lineInput}
              />
            </Field>
            <Field label="Valeur fixe">
              <input
                type="text"
                inputMode="numeric"
                value={editing.fixed}
                onChange={(e) => setEditing({ ...editing, fixed: e.target.value })}
                placeholder="0"
                className={lineInput}
              />
            </Field>
          </div>
          <Field label="Liée à une caractéristique" hint="Son modificateur s'ajoute au maximum.">
            <div className="flex flex-wrap gap-1.5">
              <Pill active={editing.ability === null} onClick={() => setEditing({ ...editing, ability: null })}>
                Aucune
              </Pill>
              {DND_ABILITIES.map((a) => (
                <Pill key={a} active={editing.ability === a} onClick={() => setEditing({ ...editing, ability: a })}>
                  {DND_ABILITY_LABELS[a]}
                </Pill>
              ))}
            </div>
          </Field>
          <Toggle checked={editing.proficiency} onChange={(proficiency) => setEditing({ ...editing, proficiency })}>
            Ajouter le bonus de maîtrise
          </Toggle>
          <Field label="Récupération">
            <div className="flex flex-wrap gap-1.5">
              {DND_RESOURCE_RECOVERIES.map((r) => (
                <Pill key={r.value} active={editing.recovery === r.value} onClick={() => setEditing({ ...editing, recovery: r.value })}>
                  {r.label}
                </Pill>
              ))}
            </div>
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 rounded-lg text-[12px] text-white/60 hover:text-white hover:bg-white/5">
              Annuler
            </button>
            <button
              type="button"
              onClick={saveDraft}
              disabled={isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3CCCD]/40 bg-[#E3CCCD]/10 text-[12px] text-[#E3CCCD] hover:bg-[#E3CCCD]/20 disabled:opacity-40"
            >
              <Save className="w-3.5 h-3.5" /> {editing.id ? "Enregistrer" : "Ajouter la ressource"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Emplacements de sorts ──────────────────────────────────────────────

/**
 * Emplacements de sorts du PJ, une ligne de cases par niveau : cochée = emplacement dépensé.
 * Récupération au repos long, ou au repos court pour la magie de pacte.
 */
export function SpellSlotsTracker({
  character,
  cls,
  slots,
  canEdit,
  onPatch,
  isPending,
}: {
  character: DndCharacter;
  cls: DndClass | null;
  /** Emplacements des niveaux 1 à 9 au niveau du PJ. */
  slots: number[];
  canEdit: boolean;
  onPatch: Patch;
  isPending: boolean;
}) {
  const levels = slots.map((max, i) => ({ level: i + 1, max, used: Math.min(character.spell_slots_used[i] ?? 0, max) })).filter((l) => l.max > 0);
  if (!levels.length) return null;
  const shortRest = cls?.spell_slots_recovery === "repos_court";

  return (
    <div className="rounded-xl border border-violet-300/15 bg-black/10 px-3 py-2.5 mb-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] uppercase tracking-[0.15em] text-violet-200/70 font-semibold">Emplacements de sorts</p>
        <div className="flex items-center gap-3">
          <span className="text-[10px] text-white/40">{shortRest ? "Récupérés au repos court ou long" : "Récupérés au repos long"}</span>
          {canEdit && shortRest && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => onPatch(shortRestPatch(character, cls))}
              className="flex items-center gap-1.5 text-[11px] text-white/55 hover:text-white transition-colors disabled:opacity-40"
              title="Récupère les emplacements de sorts et les ressources « repos court »"
            >
              <Coffee className="w-3.5 h-3.5" /> Repos court
            </button>
          )}
        </div>
      </div>
      {levels.map(({ level, max, used }) => (
        <div key={level} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="w-12 shrink-0 text-[12px] font-semibold text-white/80">Niv. {level}</span>
          <div className="flex-1 min-w-0">
            <UsageChecks
              max={max}
              used={used}
              label={`Emplacements de niveau ${level}`}
              disabled={!canEdit}
              onChange={(next) => onPatch({ spell_slots_used: setSpellSlotsUsed(character.spell_slots_used, level, next, max) })}
            />
          </div>
          <span className="font-serif text-base text-white tabular-nums shrink-0">
            {max - used}
            <span className="text-[11px] text-white/40"> / {max}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Sorts préparés ─────────────────────────────────────────────────────

/** Gestion des sorts mineurs et préparés depuis la fiche, avec création d'un sort absent du livre de sorts. */
export function ManageSpellsModal({
  character,
  classId,
  classSpells,
  limits,
  onSave,
  isPending,
  onClose,
}: {
  character: DndCharacter;
  /** Sorts de la liste de la classe du PJ. */
  /** Classe dont la liste de sorts est utilisée. */
  classId: string | null;
  classSpells: DndSpell[];
  limits: DndSpellLimits;
  onSave: (next: { cantrip_ids: string[]; spell_ids: string[] }) => Promise<void>;
  isPending: boolean;
  onClose: () => void;
}) {
  const [selection, setSelection] = useState({ cantrip_ids: character.cantrip_ids, spell_ids: character.spell_ids });

  const save = async () => {
    if (selection.cantrip_ids.length > limits.cantrips) return alert(`Vous ne pouvez connaître que ${limits.cantrips} sorts mineurs.`);
    if (selection.spell_ids.length > limits.prepared) return alert(`Vous ne pouvez préparer que ${limits.prepared} sorts.`);
    try {
      await onSave(selection);
      onClose();
    } catch (err) {
      alert("Erreur lors de la sauvegarde : " + (err instanceof Error ? err.message : String(err)));
    }
  };

  return (
    <ModalLayout>
      <div className="relative z-10 shrink-0 px-8 pt-5 pb-4 border-b border-white/8 bg-black/10 flex items-center justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#E3CCCD]/50">{character.name}</p>
          <h2 className="font-serif text-2xl text-white tracking-wider flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#E3CCCD]" /> Sorts préparés
          </h2>
        </div>
        <button onClick={onClose} aria-label="Fermer" className="p-2 text-white/30 hover:text-white/70 transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="relative z-10 flex-1 overflow-y-auto px-8 py-6 scrollbar-thin scrollbar-thumb-white/8">
        <CharacterSpellPicker
          campaignId={character.campaign_id}
          classId={classId}
          spells={classSpells}
          limits={limits}
          cantripIds={selection.cantrip_ids}
          spellIds={selection.spell_ids}
          onChange={setSelection}
        />
      </div>
      <div className="relative z-10 shrink-0 px-8 py-4 border-t border-white/8 bg-black/10 flex justify-end gap-3">
        <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-[13px] text-white/60 hover:text-white hover:bg-white/5 transition-colors">
          Annuler
        </button>
        <button
          onClick={save}
          disabled={isPending}
          className="flex items-center gap-2 px-6 py-2.5 bg-[#E3CCCD]/10 hover:bg-[#E3CCCD]/20 border border-[#E3CCCD]/40 hover:border-[#E3CCCD]/70 rounded-xl text-[#E3CCCD] text-[13px] transition-all active:scale-95 disabled:opacity-40"
        >
          <Save className="w-3.5 h-3.5" /> {isPending ? "Sauvegarde..." : "Enregistrer"}
        </button>
      </div>
    </ModalLayout>
  );
}
