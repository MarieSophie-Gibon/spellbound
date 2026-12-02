import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CombatantCard } from "./CombatantCard";
import type { Combatant } from "./types";

const monster: Combatant = {
  id: "m1",
  type: "monster",
  name: "Ogre",
  initiative: 8,
  pv: 30,
  pvMax: 30,
  defense: 12,
  conditions: [],
  details: { stats: { FOR: { mod: 3 } }, combat: { pv_max: 30, defense: 12, initiative: 8 } },
};

describe("CombatantCard — actions de la battlemap", () => {
  it("retouche les stats d'un monstre sans toucher aux valeurs inchangées", () => {
    const onUpdateStatOverrides = vi.fn();
    render(<CombatantCard combatant={monster} onUpdatePv={() => {}} onToggleCondition={() => {}} onUpdateStatOverrides={onUpdateStatOverrides} />);
    fireEvent.click(screen.getByTitle("Modifier les stats"));
    const defense = screen.getByText("Défense").parentElement!.querySelector("input")!;
    fireEvent.change(defense, { target: { value: "16" } });
    fireEvent.click(screen.getByText("Enregistrer"));
    expect(onUpdateStatOverrides).toHaveBeenCalledWith({ defense: 16, stats: undefined });
  });

  it("propose le double et le grand format, mais pas l'édition des stats pour un PJ", () => {
    const onDuplicate = vi.fn();
    const onToggleExpanded = vi.fn();
    render(
      <CombatantCard
        combatant={{ ...monster, type: "pj", details: undefined, pjStats: {} }}
        onUpdatePv={() => {}}
        onToggleCondition={() => {}}
        onUpdateStatOverrides={() => {}}
        onDuplicate={onDuplicate}
        onToggleExpanded={onToggleExpanded}
      />,
    );
    expect(screen.queryByTitle("Modifier les stats")).toBeNull();
    fireEvent.click(screen.getByTitle("Invoquer un double (doppelgänger)"));
    fireEvent.click(screen.getByTitle("Afficher la carte en grand"));
    expect(onDuplicate).toHaveBeenCalledOnce();
    expect(onToggleExpanded).toHaveBeenCalledOnce();
  });
});
