import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DndClassDetail } from "@/components/compendium/dnd/classes/DndClassDetail";
import { rowToClass, rowToSubclass } from "@/types/dnd/classes";

vi.mock("@/components/ui/MagicCard", () => ({ MagicCard: () => null }));

const cls = rowToClass({
  id: "c1",
  name: "Barbare",
  description: null,
  image_url: null,
  source_book: "Manuel des Joueurs",
  primary_abilities: ["FOR"],
  primary_ability: null,
  hit_die: "d12",
  saving_throw_proficiencies: ["FOR", "CON"],
  skill_choices_count: 2,
  skill_options: ["athletisme", "survie"],
  weapon_proficiencies: ["courante"],
  weapon_proficiency_note: null,
  armor_training: [],
  starting_equipment_options: [],
  features: [],
  resource_name: null,
  resource_recovery: null,
  resource_short_rest_regain: null,
  is_spellcaster: false,
  spellcasting_ability: null,
  spell_slots_recovery: "repos_long",
  progression_columns: [],
  progression: [],
  campaign_id: null,
  is_custom: false,
  updated_at: "2026-12-04",
});

const subclass = (id: string, name: string) =>
  rowToSubclass({ id, class_id: "c1", name, description: `Description de ${name}`, entry_level: 3, source_book: null, features: [], campaign_id: null, is_custom: false, updated_at: "2026-12-04" });

describe("DndClassDetail", () => {
  it("le raccourci ouvre la sous-classe et la fait défiler à l'écran", async () => {
    const scrollTo = vi.fn();
    Element.prototype.scrollTo = scrollTo as unknown as typeof Element.prototype.scrollTo;
    const user = userEvent.setup();
    render(<DndClassDetail cls={cls} equipmentNames={new Map()} subclasses={[subclass("s1", "Voie du Berserker"), subclass("s2", "Voie du Totem")]} />);

    expect(screen.queryByText("Description de Voie du Totem")).toBeNull();
    const shortcuts = screen.getByRole("navigation", { name: "Sous-classes" });
    await user.click(within(shortcuts).getByRole("button", { name: "Voie du Totem" }));

    expect(screen.getByText("Description de Voie du Totem")).toBeTruthy();
    expect(screen.queryByText("Description de Voie du Berserker")).toBeNull();
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: "smooth" }));
    expect(document.querySelector("[data-subclass-id=\"s2\"]")?.className).toContain("border-[#E3CCCD]/70");
  });

  it("le raccourci rouvre le bloc Sous-classes s'il était replié", async () => {
    Element.prototype.scrollTo = vi.fn() as unknown as typeof Element.prototype.scrollTo;
    const user = userEvent.setup();
    render(<DndClassDetail cls={cls} equipmentNames={new Map()} subclasses={[subclass("s1", "Voie du Berserker")]} />);

    await user.click(screen.getByRole("button", { name: /^Sous-classes/ }));
    expect(screen.queryByRole("button", { name: /Voie du Berserker.*Niveau/ })).toBeNull();

    await user.click(within(screen.getByRole("navigation", { name: "Sous-classes" })).getByRole("button", { name: "Voie du Berserker" }));
    expect(screen.getByText("Description de Voie du Berserker")).toBeTruthy();
  });
});
