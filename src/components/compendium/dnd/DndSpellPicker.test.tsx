import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DndSpellMultiPicker, DndSpellPicker, type DndSpellOption } from "@/components/compendium/dnd/DndSpellPicker";

const SPELLS: DndSpellOption[] = [
  { id: "lumiere", name: "Lumière", level: 0 },
  { id: "levitation", name: "Lévitation", level: 2 },
  { id: "flou", name: "Flou", level: 2 },
  { id: "projectile", name: "Projectile magique", level: 1 },
];

function Harness({ initial = null }: { initial?: string | null }) {
  const [value, setValue] = useState<string | null>(initial);
  return (
    <>
      <DndSpellPicker spells={SPELLS} value={value} onChange={setValue} label="Sort lié" />
      <output data-testid="value">{value ?? "aucun"}</output>
    </>
  );
}

const options = () => screen.queryAllByRole("option").map((o) => o.textContent);

describe("DndSpellPicker", () => {
  it("liste les sorts par niveau puis par nom à l'ouverture", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("combobox", { name: "Sort lié" }));
    expect(options()).toEqual(["Lumière", "Projectile magique", "Flou", "Lévitation"]);
  });

  it("filtre en ignorant les accents et la casse", async () => {
    render(<Harness />);
    await userEvent.type(screen.getByRole("combobox"), "LEVI");
    expect(options()).toEqual(["Lévitation"]);
    await userEvent.clear(screen.getByRole("combobox"));
    await userEvent.type(screen.getByRole("combobox"), "zzz");
    expect(options()).toEqual([]);
    expect(screen.getByText("Aucun sort ne correspond.")).toBeTruthy();
  });

  it("sélectionne au clavier et au clic, puis permet de retirer le sort", async () => {
    render(<Harness />);
    const input = screen.getByRole("combobox");
    await userEvent.type(input, "o{ArrowDown}{Enter}");
    // « o » : Projectile magique, Flou, Lévitation ; flèche bas → Flou.
    expect(screen.getByTestId("value").textContent).toBe("flou");
    expect(screen.queryByRole("listbox")).toBeNull();

    await userEvent.click(input);
    await userEvent.click(screen.getByRole("option", { name: "Projectile magique" }));
    expect(screen.getByTestId("value").textContent).toBe("projectile");

    await userEvent.click(screen.getByRole("button", { name: "Retirer : Sort lié" }));
    expect(screen.getByTestId("value").textContent).toBe("aucun");
  });
});

function MultiHarness() {
  const [value, setValue] = useState<string[]>([]);
  return (
    <>
      <DndSpellMultiPicker spells={SPELLS} value={value} onChange={setValue} label="Sorts liés" />
      <output>{value.join(",")}</output>
    </>
  );
}

describe("DndSpellMultiPicker", () => {
  it("ajoute plusieurs sorts, ne repropose pas ceux déjà choisis, et en retire un", async () => {
    const user = userEvent.setup();
    render(<MultiHarness />);
    const field = screen.getByRole("combobox", { name: "Sorts liés" });
    const status = screen.getByRole("status");

    await user.click(field);
    const total = screen.getAllByRole("option").length;
    await user.click(screen.getAllByRole("option")[0]);
    await user.click(field);
    expect(screen.getAllByRole("option")).toHaveLength(total - 1);
    await user.click(screen.getAllByRole("option")[0]);
    expect(status.textContent?.split(",")).toHaveLength(2);

    const second = status.textContent?.split(",")[1];
    await user.click(screen.getAllByRole("button", { name: /^Retirer/ })[0]);
    expect(status.textContent).toBe(second);
  });
});
