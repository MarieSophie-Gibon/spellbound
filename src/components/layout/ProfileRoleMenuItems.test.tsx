import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ProfileRoleMenuItems } from "@/components/layout/ProfileRoleMenuItems";
import { useAuthStore } from "@/stores/useAuthStore";
import { useContactAdminStore } from "@/stores/useContactAdminStore";

const hooks = vi.hoisted(() => ({
  request: { isLoading: false, data: null as { created_at: string } | null },
  send: { mutate: vi.fn(), isPending: false, isSuccess: false, error: null as Error | null },
}));

// Le store d'authentification crée le client Supabase au chargement : sans .env (CI), il faut le simuler.
vi.mock("@/lib/supabase", () => ({ supabase: {} }));

vi.mock("@/hooks/core/admin/useRoleRequests", () => ({
  useMyRoleRequest: () => hooks.request,
  useSendRoleRequest: () => hooks.send,
}));

vi.mock("@/hooks/core/admin/useAdminMessages", () => ({
  useUnreadAdminMessagesCount: () => ({ data: 3 }),
}));

function renderMenu() {
  return render(
    <MemoryRouter>
      <DropdownMenu open>
        <DropdownMenuTrigger>Profil</DropdownMenuTrigger>
        <DropdownMenuContent>
          <ProfileRoleMenuItems />
        </DropdownMenuContent>
      </DropdownMenu>
    </MemoryRouter>,
  );
}

describe("ProfileRoleMenuItems", () => {
  beforeEach(() => {
    hooks.request.data = null;
    hooks.send.mutate.mockReset();
  });

  it("affiche le rôle du rédacteur, sans accès à l'administration", () => {
    useAuthStore.setState({ role: "redacteur", isSuperAdmin: false, isGlobalEditor: true });
    renderMenu();
    expect(screen.getByTestId("profile-role").textContent).toContain("Rédacteur");
    expect(screen.queryByText("Administration")).toBeNull();
    expect(screen.queryByText("Participer à l'aventure Spellbound")).toBeNull();
  });

  it("propose l'administration au super admin", () => {
    useAuthStore.setState({ role: "super_admin", isSuperAdmin: true, isGlobalEditor: true });
    renderMenu();
    expect(screen.getByText("Administration")).toBeTruthy();
    expect(screen.getByLabelText("3 message(s) non lu(s)")).toBeTruthy();
    expect(screen.queryByText("Écrire au super admin")).toBeNull();
  });

  it("sans rôle : envoie la demande de participation", async () => {
    useAuthStore.setState({ role: null, isSuperAdmin: false, isGlobalEditor: false });
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByText("Participer à l'aventure Spellbound"));
    expect(hooks.send.mutate).toHaveBeenCalled();
  });

  it("sans rôle, demande déjà envoyée : l'indique", () => {
    useAuthStore.setState({ role: null, isSuperAdmin: false, isGlobalEditor: false });
    hooks.request.data = { created_at: "2026-12-04" };
    renderMenu();
    expect(screen.getByText("Demande envoyée")).toBeTruthy();
    expect(screen.queryByText("Participer à l'aventure Spellbound")).toBeNull();
  });
});

describe("ProfileRoleMenuItems — écrire au super admin", () => {
  it("ouvre la fenêtre de message", async () => {
    useAuthStore.setState({ role: "redacteur", isSuperAdmin: false, isGlobalEditor: true });
    useContactAdminStore.setState({ isOpen: false, context: null });
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByText("Écrire au super admin"));
    expect(useContactAdminStore.getState().isOpen).toBe(true);
  });
});
