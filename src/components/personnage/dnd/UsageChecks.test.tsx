import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UsageChecks } from "@/components/personnage/dnd/DndCharacterSheetPanels";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

describe("UsageChecks", () => {
  it("affiche une case par utilisation, cochée = dépensée", () => {
    render(<UsageChecks max={3} used={1} label="Rages" onChange={() => {}} />);
    const boxes = screen.getAllByRole("checkbox");
    expect(boxes).toHaveLength(3);
    expect(boxes.map((b) => b.getAttribute("aria-checked"))).toEqual(["true", "false", "false"]);
  });

  it("cocher dépense une utilisation, décocher en rend une", async () => {
    const onChange = vi.fn();
    render(<UsageChecks max={3} used={1} label="Rages" onChange={onChange} />);
    const boxes = screen.getAllByRole("checkbox");
    await userEvent.click(boxes[2]);
    expect(onChange).toHaveBeenLastCalledWith(2);
    await userEvent.click(boxes[0]);
    expect(onChange).toHaveBeenLastCalledWith(0);
  });

  it("reste en lecture seule sans droit de modification", () => {
    render(<UsageChecks max={2} used={0} label="Rages" disabled onChange={() => {}} />);
    for (const box of screen.getAllByRole("checkbox")) expect(box).toBeDisabled();
  });
});
