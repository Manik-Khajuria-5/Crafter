import { Link, useNavigate } from "react-router";
import { Button, buttonVariants } from "@/components/ui/button";
import { useIsAdmin } from "@/features/admin/queries";
import { useSession } from "./session";

export function UserMenu() {
  const { user, pending, signOut } = useSession();
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();
  if (pending) return null;
  if (!user) {
    return (
      <Link to="/sign-in" className={buttonVariants({ variant: "outline", size: "sm" })}>
        Sign in
      </Link>
    );
  }
  const leave = async () => {
    await signOut();
    navigate("/", { replace: true });
  };
  return (
    <div className="flex items-center gap-2">
      <Link to="/projects" className={buttonVariants({ variant: "ghost", size: "sm" })}>
        Projects
      </Link>
      {isAdmin ? <Link to="/admin" className={buttonVariants({ variant: "ghost", size: "sm" })}>Admin</Link> : null}
      <Link to="/settings" className={buttonVariants({ variant: "ghost", size: "sm" })}>
        {user.name}
      </Link>
      <Button variant="ghost" size="sm" onClick={() => void leave()}>
        Sign out
      </Button>
    </div>
  );
}
