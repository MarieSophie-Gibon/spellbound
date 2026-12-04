import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Admin } from "@/pages/Admin";
import { useAuthStore } from "@/stores/useAuthStore";

const idle = { mutate: vi.fn(), isPending: false, error: null };
const user = (id: string, pseudo: string, email: string) => ({
  id, pseudo, email, role: null, imageUrl: null, createdAt: "2026-12-01", requestedAt: null, requestMessage: null,
});

// Le store d'authentification crée le client Supabase au chargement : sans .env (CI), il faut le simuler.
vi.mock("@/lib/supabase", () => ({ supabase: {} }));

vi.mock("@/hooks/shared/useIsMobile", () => ({ useIsMobile: () => false }));

vi.mock("@/hooks/core/admin/useRoleRequests", () => ({
  useAdminUsers: () => ({
    isLoading: false,
    error: null,
    data: [user("u1", "Aldric", "aldric@exemple.fr"), user("u2", "Brune", "brune@exemple.fr"), user("u3", "Cassia", "cassia@autre.fr")],
  }),
  useSetUserRole: () => idle,
  useDismissRoleRequest: () => idle,
}));

vi.mock("@/hooks/core/admin/useAdminMessages", () => ({
  useAdminMessages: () => ({ isLoading: false, error: null, data: [] }),
  useMarkAdminMessageRead: () => idle,
  useDeleteAdminMessage: () => idle,
}));

describe("Admin — recherche dans la liste des utilisateurs", () => {
  it("le bouton en tête de liste ouvre un filtre par pseudo ou e-mail", async () => {
    useAuthStore.setState({ role: "super_admin", isSuperAdmin: true, isGlobalEditor: true });
    const u = userEvent.setup();
    render(<Admin onBack={() => {}} />);

    expect(screen.getByText("3 utilisateurs")).toBeTruthy();
    await u.click(screen.getByRole("button", { name: "Rechercher un utilisateur" }));
    const input = screen.getByLabelText("Filtrer les utilisateurs par pseudo ou e-mail");

    await u.type(input, "exemple.fr");
    expect(screen.getByTestId("admin-user-u1")).toBeTruthy();
    expect(screen.getByTestId("admin-user-u2")).toBeTruthy();
    expect(screen.queryByTestId("admin-user-u3")).toBeNull();
    expect(screen.getByText("2 résultats")).toBeTruthy();

    await u.clear(input);
    await u.type(input, "cass");
    expect(screen.getByTestId("admin-user-u3")).toBeTruthy();
    expect(screen.queryByTestId("admin-user-u1")).toBeNull();

    await u.click(screen.getByRole("button", { name: "Fermer la recherche" }));
    expect(screen.getByTestId("admin-user-u1")).toBeTruthy();
    expect(screen.getByTestId("admin-user-u3")).toBeTruthy();
  });

  it("indique l'absence de résultat", async () => {
    useAuthStore.setState({ role: "super_admin", isSuperAdmin: true, isGlobalEditor: true });
    const u = userEvent.setup();
    render(<Admin onBack={() => {}} />);
    await u.click(screen.getByRole("button", { name: "Rechercher un utilisateur" }));
    await u.type(screen.getByLabelText("Filtrer les utilisateurs par pseudo ou e-mail"), "zorg");
    expect(screen.getByText("Aucun utilisateur ne correspond à « zorg ».")).toBeTruthy();
  });
});
