import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DndBackgroundCard } from "@/components/compendium/dnd/historiques/DndBackgroundCard";
import type { DndBackground, DndBackgroundFeat } from "@/types/dnd/backgrounds";

function renderCard(feat: DndBackgroundFeat | null) {
  const background: DndBackground = {
    id: "b1",
    name: "Soldat",
    description: null,
    ability_scores: ["FOR", "DEX", "CON"],
    feat,
    skill_proficiencies: ["athletisme", "intimidation"],
    tool_proficiency: null,
    equipment: null,
    source_book: null,
    campaign_id: null,
    is_custom: false,
    updated_at: "2026-12-30T00:00:00Z",
  };
  render(<DndBackgroundCard background={background} isOpen onToggle={() => {}} />);
}

describe("DndBackgroundCard", () => {
  it("affiche les bénéfices du don lié", () => {
    renderCard({ id: "f1", name: "Don test", benefits: [{ title: "Bénéfice A", description: "Description A" }] });
    expect(screen.getByText("Bénéfices du don : Don test")).toBeInTheDocument();
    expect(screen.getByText(/Bénéfice A/)).toBeInTheDocument();
    expect(screen.getByText("Description A")).toBeInTheDocument();
  });

  it("n'affiche pas le bloc sans don ou si le don est introuvable", () => {
    renderCard(null);
    renderCard({ id: "f1", name: "", benefits: [] });
    expect(screen.queryByText(/Bénéfices du don/)).not.toBeInTheDocument();
  });
});
