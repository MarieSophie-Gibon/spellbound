import { SPELL_SLOT_LEVELS, highestSlotLevel, type DndSpellRow, type DndSpellRowDraft } from "@/types/dnd/classes";

// Colonnes de magie (sorts mineurs, sorts préparés, emplacements) des tableaux de classe et de sous-classe.

export const spellTableHead = "px-1.5 py-1.5 text-[9px] uppercase tracking-wider text-[#E3CCCD]/60 font-medium text-center whitespace-nowrap";

export const cellInput =
  "w-full min-w-8 bg-transparent border-b border-white/10 focus:border-[#E3CCCD]/60 py-0.5 text-center text-[12px] text-white outline-none placeholder:text-white/20";

/** En-têtes des colonnes de magie, jusqu'au niveau de sort `maxSlotLevel`. */
export function SpellHeadCells({ maxSlotLevel = 9 }: { maxSlotLevel?: number }) {
  return (
    <>
      <th className={spellTableHead}>Sorts mineurs</th>
      <th className={spellTableHead}>Sorts préparés</th>
      {SPELL_SLOT_LEVELS.slice(0, maxSlotLevel).map((l) => (
        <th key={l} className={spellTableHead} title={`Emplacements de niveau ${l}`}>
          {l}
        </th>
      ))}
    </>
  );
}

/** Champs des colonnes de magie pour un niveau de personnage. */
export function SpellRowCells({ row, onChange, maxSlotLevel = 9 }: { row: DndSpellRowDraft; onChange: (patch: Partial<DndSpellRowDraft>) => void; maxSlotLevel?: number }) {
  const input = (value: string, onValue: (value: string) => void, label: string) => (
    <input value={value} onChange={(e) => onValue(e.target.value)} inputMode="numeric" placeholder="—" aria-label={`${label}, niveau ${row.level}`} className={cellInput} />
  );
  return (
    <>
      <td className="px-1.5 py-1">{input(row.cantrips, (cantrips) => onChange({ cantrips }), "Sorts mineurs")}</td>
      <td className="px-1.5 py-1">{input(row.prepared, (prepared) => onChange({ prepared }), "Sorts préparés")}</td>
      {SPELL_SLOT_LEVELS.slice(0, maxSlotLevel).map((l, i) => (
        <td key={l} className="px-1 py-1">
          {input(row.slots[i] ?? "", (value) => onChange({ slots: row.slots.map((s, j) => (j === i ? value : s)) }), `Emplacements de niveau ${l}`)}
        </td>
      ))}
    </>
  );
}

/** Tableau de magie d'une sous-classe, en lecture : à partir de son niveau d'accès, sans colonne de sort inutile. */
export function SubclassSpellTable({ rows, entryLevel }: { rows: DndSpellRow[]; entryLevel: number }) {
  const slotLevels = highestSlotLevel(rows);
  const showCantrips = rows.some((r) => r.cantrips !== null);
  const showPrepared = rows.some((r) => r.prepared !== null);
  const head = "px-2 py-2 text-[9px] uppercase tracking-wider text-[#E3CCCD]/70 font-medium whitespace-nowrap text-center";
  const cell = "px-2 py-1.5 text-center whitespace-nowrap";
  return (
    <div className="overflow-x-auto rounded-xl border border-white/10">
      <table className="w-full border-collapse text-[12px] text-white/85">
        <thead className="bg-[#29206A]/50">
          {slotLevels > 0 && (
            <tr>
              <th colSpan={1 + (showCantrips ? 1 : 0) + (showPrepared ? 1 : 0)} />
              <th colSpan={slotLevels} className={`${head} border-b border-white/10`}>
                Emplacements de sorts par niveau de sort
              </th>
            </tr>
          )}
          <tr>
            <th className={head}>Niveau</th>
            {showCantrips && <th className={head}>Sorts mineurs</th>}
            {showPrepared && <th className={head}>Sorts préparés</th>}
            {SPELL_SLOT_LEVELS.slice(0, slotLevels).map((l) => (
              <th key={l} className={head}>
                {l}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows
            .filter((r) => r.level >= entryLevel)
            .map((row) => (
              <tr key={row.level} className="border-t border-white/5 odd:bg-white/3">
                <td className={cell}>{row.level}</td>
                {showCantrips && <td className={cell}>{row.cantrips || "—"}</td>}
                {showPrepared && <td className={cell}>{row.prepared || "—"}</td>}
                {row.slots.slice(0, slotLevels).map((count, i) => (
                  <td key={i} className={cell}>
                    {count || "—"}
                  </td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
