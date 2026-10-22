import { LogOut } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router";
import { Button, buttonVariants } from "@/components/ui/button";
import { useIsAdmin } from "@/features/admin/queries";
import { cn } from "@/lib/cn";
import { useSession } from "./session";
import { ThemeToggle } from "./theme-toggle";

const navLink = ({ isActive }: { isActive: boolean }) => cn(buttonVariants({ variant: "ghost", size: "sm" }), isActive && "text-foreground");

function Account() {
  const { user, pending, signOut } = useSession();
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();
  if (pending) return null;
  if (!user) {
    return (
      <>
        <Link to="/sign-in" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          Sign in
        </Link>
        <Link to="/sign-up" className={buttonVariants({ size: "sm" })}>
          Get started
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
