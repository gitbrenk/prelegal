// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ADA, jsonResponse, routeFetch, router } from "@/test/http";
import { AuthForm } from "./AuthForm";
import { AuthProvider } from "./AuthProvider";
import { RequireAuth } from "./RequireAuth";

vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});


describe("AuthForm", () => {
  it("signs in and goes to the user's documents", async () => {
    const user = userEvent.setup();
    const { requests } = routeFetch(({ path }) =>
      path === "/api/auth/me" ? jsonResponse({}, 401) : jsonResponse(ADA),
    );
    render(
      <AuthProvider>
        <AuthForm />
      </AuthProvider>,
    );

    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "correct-horse");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
    expect(requests.at(-1)).toEqual({
      method: "POST",
      path: "/api/auth/signin",
      body: { email: "ada@example.com", password: "correct-horse" },
    });
  });

  it("creates an account and shows why it failed", async () => {
    const user = userEvent.setup();
    const { requests } = routeFetch(({ path }) =>
      path === "/api/auth/me" ? jsonResponse({}, 401) : jsonResponse({}, 409),
    );
    render(
      <AuthProvider>
        <AuthForm />
      </AuthProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Create an account" }));
    expect(screen.getByText("At least 8 characters.")).toBeTruthy();
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "correct-horse");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/already exists/);
    expect(requests.at(-1)?.path).toBe("/api/auth/signup");
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("sends a signed-in user straight on", async () => {
    routeFetch(() => jsonResponse(ADA));
    render(
      <AuthProvider>
        <AuthForm />
      </AuthProvider>,
    );
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
  });
});

describe("RequireAuth", () => {
  it("shows the page to a signed-in user", async () => {
    routeFetch(() => jsonResponse(ADA));
    render(
      <AuthProvider>
        <RequireAuth>
          <p>Secret</p>
        </RequireAuth>
      </AuthProvider>,
    );
    expect(await screen.findByText("Secret")).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("sends everyone else to the sign-in screen", async () => {
    routeFetch(() => jsonResponse({}, 401));
    render(
      <AuthProvider>
        <RequireAuth>
          <p>Secret</p>
        </RequireAuth>
      </AuthProvider>,
    );
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login/"));
    expect(screen.queryByText("Secret")).toBeNull();
  });
});
