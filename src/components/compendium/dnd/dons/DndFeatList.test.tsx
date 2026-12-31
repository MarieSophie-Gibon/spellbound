import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DndFeatList } from "@/components/compendium/dnd/dons/DndFeatList";
import type { DndFeat } from "@/types/dnd/feats";

function feat(id: string, name: string, category: DndFeat["category"]): DndFeat {
  return {
    id,
    name,
    category,
    prerequisites: null,
    benefits: [],
    repeatable: false,
    source_book: null,
    campaign_id: null,
    is_custom: false,
    updated_at: "2026-12-04T00:00:00Z",
  };
}

const feats = [feat("f1", "Alerte", "origine"), feat("f2", "Archerie", "style_combat")];
const card = (name: RegExp) => screen.getByRole("button", { name, expanded: true });

describe("DndFeatList : don choisi dans la barre latérale", () => {
  const original = Element.prototype.scrollIntoView;
  const scrollIntoView = vi.fn();
  beforeEach(() => {
    scrollIntoView.mockClear();
    Element.prototype.scrollIntoView = scrollIntoView;
  });
  afterEach(() => {
    Element.prototype.scrollIntoView = original;
  });

  it("déplie le don et le ramène à l'écran à chaque clic", async () => {
    const { rerender } = render(<DndFeatList feats={feats} selection={{ id: "f2" }} />);
    expect(card(/^Archerie/)).toBeTruthy();
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));

    rerender(<DndFeatList feats={feats} selection={{ id: "f2" }} />);
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(2));
  });

  it("retire les filtres qui masquent le don choisi", () => {
    const { rerender } = render(<DndFeatList feats={feats} />);
    fireEvent.change(screen.getByPlaceholderText("Rechercher un don…"), { target: { value: "alerte" } });
    expect(screen.queryByText("Archerie")).toBeNull();

    rerender(<DndFeatList feats={feats} selection={{ id: "f2" }} />);
    expect(card(/^Archerie/)).toBeTruthy();
  });
});
