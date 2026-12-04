import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ContactAdminDialog } from "@/components/layout/ContactAdminDialog";
import { useContactAdminStore } from "@/stores/useContactAdminStore";

const send = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false, isSuccess: false, error: null as Error | null }));

vi.mock("@/hooks/core/admin/useAdminMessages", () => ({
  ADMIN_MESSAGE_MAX_LENGTH: 2000,
  useSendAdminMessage: () => send,
}));

describe("ContactAdminDialog", () => {
  beforeEach(() => {
    send.mutate.mockReset();
    send.isSuccess = false;
  });

  it("envoie le message avec son contexte", async () => {
    useContactAdminStore.setState({ isOpen: true, context: "Suppression de « Guerrier » refusée" });
    const user = userEvent.setup();
    render(<ContactAdminDialog />);

    expect(screen.getByTestId("contact-admin-context").textContent).toContain("Guerrier");
    const sendButton = screen.getByRole("button", { name: "Envoyer" });
    expect((sendButton as HTMLButtonElement).disabled).toBe(true);

    await user.type(screen.getByLabelText("Message"), "Peux-tu supprimer ce profil ?");
    await user.click(sendButton);
    expect(send.mutate).toHaveBeenCalledWith({ body: "Peux-tu supprimer ce profil ?", context: "Suppression de « Guerrier » refusée" });
  });

  it("confirme l'envoi", () => {
    send.isSuccess = true;
    useContactAdminStore.setState({ isOpen: true, context: null });
    render(<ContactAdminDialog />);
    expect(screen.getByText(/Message envoyé/)).toBeTruthy();
  });
});
