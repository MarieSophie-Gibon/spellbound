import { useState } from "react";
import { Pencil, RotateCcw, X } from "lucide-react";
import {
  STAT_ORDER,
  hasStatOverrides,
  statEditMode,
  toNumber,
  type Combatant,
  type CombatantStatOverrides,
  type MonsterStatsMap,
  type StatKey,
} from "./types";

interface CombatantStatsEditorProps {
  /** Combattant tel qu'affiché (retouches déjà appliquées). */
  combatant: Combatant;
  onSave: (overrides: CombatantStatOverrides | undefined) => void;
  onClose: () => void;
}

type FieldKey = "pvMax" | "defense" | "initiative" | "att_contact" | "att_distance" | "att_magie";

const COMBAT_FIELDS: Array<{ key: FieldKey; label: string }> = [
  { key: "pvMax", label: "PV max" },
  { key: "defense", label: "Défense" },
  { key: "initiative", label: "Initiative" },
];

const ATTACK_FIELDS: Array<{ key: FieldKey; label: string }> = [
  { key: "att_contact", label: "Att. contact" },
  { key: "att_distance", label: "Att. distance" },
  { key: "att_magie", label: "Att. magie" },
];

function readStat(combatant: Combatant, key: StatKey): number | null {
  if (statEditMode(combatant) === "value") {
    const raw = combatant.pjStats?.caracteristiques?.[key];
    return raw === undefined ? null : toNumber(raw, 0);
  }
  const stats = combatant.details?.stats as MonsterStatsMap | undefined;
  const entry = stats?.[key] ?? stats?.[key.toLowerCase()];
  return entry?.mod === undefined ? null : toNumber(entry.mod, 0);
}

function readField(combatant: Combatant, key: FieldKey): number {
  switch (key) {
    case "pvMax":
      return toNumber(combatant.pvMax, 0);
    case "defense":
      return toNumber(combatant.defense, 0);
    case "initiative":
      return toNumber(combatant.details?.combat?.initiative ?? combatant.initiative, 0);
    default:
      return toNumber(combatant.pjStats?.[key], 0);
  }
}

/**
 * Retouche des stats d'un PNJ / monstre pendant le combat. Les valeurs saisies
 * s'appliquent par-dessus la fiche, sans la modifier ; « Valeurs de la fiche »
 * retire toutes les retouches.
 */
export function CombatantStatsEditor({ combatant, onSave, onClose }: CombatantStatsEditorProps) {
  const mode = statEditMode(combatant);
  const showAttacks = combatant.type === "npc";
  const [fields, setFields] = useState<Record<FieldKey, string>>(() => {
    const initial = {} as Record<FieldKey, string>;
    for (const { key } of [...COMBAT_FIELDS, ...ATTACK_FIELDS]) initial[key] = String(readField(combatant, key));
    return initial;
  });
  const [stats, setStats] = useState<Record<StatKey, string>>(() => {
    const initial = {} as Record<StatKey, string>;
    for (const key of STAT_ORDER) {
      const value = readStat(combatant, key);
      initial[key] = value === null ? "" : String(value);
    }
    return initial;
  });

  const save = () => {
    const previous = combatant.statOverrides ?? {};
    const next: CombatantStatOverrides = { ...previous };
    const fieldList = showAttacks ? [...COMBAT_FIELDS, ...ATTACK_FIELDS] : COMBAT_FIELDS;
    for (const { key } of fieldList) {
      const raw = fields[key].trim();
      if (raw === "") continue;
      const value = Number(raw.replace(",", "."));
      // Seules les valeurs réellement changées deviennent des retouches.
      if (Number.isFinite(value) && (previous[key] !== undefined || value !== readField(combatant, key))) {
        next[key] = key === "pvMax" ? Math.max(1, Math.round(value)) : value;
      }
    }
    const nextStats: Partial<Record<StatKey, number>> = { ...(previous.stats ?? {}) };
    for (const key of STAT_ORDER) {
      const raw = stats[key].trim();
      if (raw === "") continue;
      const value = Number(raw.replace(",", "."));
      if (Number.isFinite(value) && (previous.stats?.[key] !== undefined || value !== readStat(combatant, key))) {
        nextStats[key] = value;
      }
    }
    next.stats = Object.keys(nextStats).length ? nextStats : undefined;
    onSave(hasStatOverrides(next) ? next : undefined);
    onClose();
  };

  const inputClass =
    "w-full bg-white/8 border border-white/15 rounded-md px-1.5 py-1 text-center text-[12px] text-white font-semibold outline-none focus:border-amber-300/50";

  return (
    <div
      className="absolute inset-0 z-40 rounded-2xl bg-[#1b1738]/97 backdrop-blur-xl border border-amber-300/25 overflow-y-auto p-3 flex flex-col gap-3"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Enter") save();
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="flex items-center gap-2">
        <Pencil className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        <span className="flex-1 text-[11px] uppercase tracking-widest text-white/60 font-semibold truncate">
          Stats · {combatant.name}
        </span>
        <button onClick={onClose} className="text-white/50 hover:text-white transition-colors" title="Annuler">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {(showAttacks ? [...COMBAT_FIELDS, ...ATTACK_FIELDS] : COMBAT_FIELDS).map(({ key, label }) => (
          <label key={key} className="space-y-1">
            <span className="block text-[9px] uppercase tracking-wider text-white/40 truncate">{label}</span>
            <input
              type="number"
              value={fields[key]}
              onChange={(e) => setFields((prev) => ({ ...prev, [key]: e.target.value }))}
              className={inputClass}
            />
          </label>
        ))}
      </div>

      <div className="space-y-1.5">
        <span className="block text-[9px] uppercase tracking-wider text-white/40">
          {mode === "mod" ? "Caractéristiques (modificateurs)" : "Caractéristiques"}
        </span>
        <div className="grid grid-cols-7 gap-1">
          {STAT_ORDER.map((key) => (
            <label key={key} className="space-y-0.5">
              <span className="block text-center text-[8px] text-white/40 font-medium tracking-wider">{key}</span>
              <input
                type="number"
                value={stats[key]}
                placeholder="-"
                onChange={(e) => setStats((prev) => ({ ...prev, [key]: e.target.value }))}
                className={`${inputClass} px-0.5 text-[11px]`}
              />
            </label>
          ))}
        </div>
      </div>

      <p className="text-[10px] text-white/35 leading-snug">
        Valable pour ce combat uniquement : la fiche {combatant.type === "npc" ? "du PNJ" : "du bestiaire"} n'est pas modifiée.
      </p>

      <div className="flex items-center justify-between gap-2 mt-auto">
        <button
          onClick={() => {
            onSave(undefined);
            onClose();
          }}
          disabled={!hasStatOverrides(combatant.statOverrides)}
          className="flex items-center gap-1 text-[11px] text-amber-200/70 hover:text-amber-200 disabled:opacity-30 disabled:cursor-not-allowed"
          title="Retirer toutes les retouches"
        >
          <RotateCcw className="w-3 h-3" /> Valeurs de la fiche
        </button>
        <div className="flex gap-1.5">
          <button onClick={onClose} className="px-2.5 py-1 rounded-lg text-[11px] text-white/60 hover:text-white hover:bg-white/5">
            Annuler
          </button>
          <button
            onClick={save}
            className="px-3 py-1 rounded-lg text-[11px] font-bold bg-amber-400/15 text-amber-200 border border-amber-300/30 hover:bg-amber-400/25"
          >
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  );
}
