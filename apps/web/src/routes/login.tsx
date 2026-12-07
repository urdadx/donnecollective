import { ArrowLeft } from "lucide-react";
import { Button } from "@robert-collection/ui/components/button";
import { Input } from "@robert-collection/ui/components/input";
import { Label } from "@robert-collection/ui/components/label";
import { useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { useAdminTheme } from "@/components/admin/use-admin-theme";
import { adminLogin } from "@/lib/admin-auth";
import { HERO_IMAGE } from "@/lib/shop";

export const Route = createFileRoute("/login")({
  component: LoginPage,
  // Already signed in: go straight to the admin.
  beforeLoad: async ({ context }) => {
    const signedIn = await context.queryClient
      .fetchQuery({ ...context.trpc.admin.me.queryOptions(), retry: false, staleTime: 0 })
      .then(() => true)
      .catch(() => false);
    if (signedIn) throw redirect({ to: "/admin" });
  },
});

function LoginPage() {
  useAdminTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { trpc } = Route.useRouteContext();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!password) {
      setError("Enter the admin password.");
      return;
    }
    setPending(true);
    setError("");
    try {
      await adminLogin(password);
      await queryClient.invalidateQueries({ queryKey: trpc.admin.pathKey() });
      navigate({ to: "/admin" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed. Please try again.");
      setPassword("");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="donne-login">
      <aside className="donne-login__media">
        <img src={HERO_IMAGE} alt="" />
        <div className="donne-login__wash" />
        <Link to="/" className="donne-login__wordmark" aria-label="Back to the DONNÉ COLLECTIVE shop">
          DONNÉ
        </Link>
        <p className="donne-login__caption">THE STUDIO</p>
      </aside>
      <main className="donne-login__panel">
        <div className="donne-login__top">
          <Link to="/" className="donne-login__mobile-wordmark">
            DONNÉ
          </Link>
          <Link to="/" className="donne-login__back">
            <ArrowLeft className="donne-icon" aria-hidden="true" /> BACK TO SHOP
          </Link>
        </div>
        <div className="donne-login__form">
          <p className="donne-auth__eyebrow">ADMIN ACCESS</p>
          <h1 className="donne-admin__title donne-auth__title">Sign in</h1>
          <form className="donne-auth__fields" onSubmit={onSubmit} noValidate>
            <div className="flex flex-col gap-2">
              <Label htmlFor="admin-password">Admin password</Label>
              <Input
                id="admin-password"
                name="password"
                type="password"
                autoComplete="current-password"
                autoFocus
                value={password}
                aria-invalid={!!error}
                aria-describedby={error ? "admin-password-error" : undefined}
                onChange={(event) => setPassword(event.target.value)}
              />
              {error ? (
                <p id="admin-password-error" className="donne-auth__error" role="alert">
                  {error}
                </p>
              ) : null}
            </div>
            <Button type="submit" className="donne-auth__submit" disabled={pending}>
              {pending ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
