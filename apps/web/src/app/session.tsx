import { Navigate, Outlet, useLocation } from "react-router";
import { authClient } from "@/lib/auth";
import type { User } from "@/lib/api/types";

export type SessionState = { user: User | null; pending: boolean; offline: boolean; signOut: () => Promise<void> };

export function useSession(): SessionState {
  const { data, isPending, error } = authClient.useSession();
  const user = data?.user ? { id: data.user.id, email: data.user.email, name: data.user.name } : null;
  return { user, pending: isPending, offline: error !== null, signOut: async () => void (await authClient.signOut()) };
}

function SessionLoading() {
  return (
    <div role="status" className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
      Loading…
    </div>
  );
}

export function RequireAuth() {
  const { user, pending } = useSession();
  const location = useLocation();
  if (pending) return <SessionLoading />;
  if (!user) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/sign-in?next=${next}`} replace />;
  }
  return <Outlet />;
}

export function GuestOnly() {
  const { user, pending } = useSession();
  if (pending) return <SessionLoading />;
  return user ? <Navigate to="/projects" replace /> : <Outlet />;
}
