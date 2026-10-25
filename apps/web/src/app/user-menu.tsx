import { ArrowRight, LogOut } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router";
import { Button, buttonVariants } from "@/components/ui/button";
import { useIsAdmin } from "@/features/admin/queries";
import { cn } from "@/lib/cn";
import { useSession } from "./session";
import { ThemeToggle } from "./theme-toggle";

const navLink = ({ isActive }: { isActive: boolean }) => cn(buttonVariants({ variant: "ghost", size: "sm" }), isActive && "text-foreground");

function Account() {
  const { user, pending, offline, signOut } = useSession();
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();
  if (pending) return null;
  if (!user) {
    return (
      <>
        <Link to="/sign-in" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          Sign in
        </Link>
        <span className="flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium whitespace-nowrap max-xl:hidden">
          <span aria-hidden className={cn("size-1.5 rounded-full", offline ? "bg-amber-500" : "bg-emerald-500")} />
          {offline ? "Building paused" : "Platform live"}
        </span>
        <Link to="/sign-up" className={cn(buttonVariants({ variant: "brand", size: "sm" }), "ml-1")}>
          <span>
            Get started<span className="max-sm:hidden"> free</span>
          </span>
          <ArrowRight aria-hidden className="max-sm:hidden" />
        </Link>
      </>
    );
  }
  const leave = async () => {
    await signOut();
    navigate("/", { replace: true });
  };
  return (
    <>
      <NavLink to="/projects" end className={navLink}>
        Projects
      </NavLink>
      {isAdmin ? <NavLink to="/admin" className={navLink}>Admin</NavLink> : null}
      <NavLink to="/settings" title="Settings" className={navLink}>
        <span aria-hidden className="flex size-5 items-center justify-center rounded-full bg-brand text-[0.6875rem] font-semibold text-brand-foreground uppercase">
          {user.name.slice(0, 1)}
        </span>
        <span className="max-w-32 truncate max-sm:sr-only">{user.name}</span>
      </NavLink>
      <Button variant="ghost" size="icon" aria-label="Sign out" title="Sign out" onClick={() => void leave()}>
        <LogOut aria-hidden />
      </Button>
    </>
  );
}

export function UserMenu() {
  return (
    <div className="flex items-center gap-1">
      <ThemeToggle />
      <Account />
    </div>
  );
}
