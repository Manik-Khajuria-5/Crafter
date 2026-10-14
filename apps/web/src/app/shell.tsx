import { Link, Outlet, useMatch } from "react-router";
import { Footer } from "./footer";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";

export function Shell() {
  const inBuilder = useMatch("/projects/:projectId") !== null;
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-14 items-center justify-between border-b border-border px-4">
        <Link to="/" className="font-semibold tracking-tight">
          Crafter
        </Link>
        <div className="flex items-center gap-1">
          <UserMenu />
          <ThemeToggle />
        </div>
      </header>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
      {inBuilder ? null : <Footer />}
    </div>
  );
}
