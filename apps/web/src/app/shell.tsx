import { Link, Outlet } from "react-router";
import { ThemeToggle } from "./theme-toggle";

export function Shell() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-14 items-center justify-between border-b border-border px-4">
        <Link to="/" className="font-semibold tracking-tight">
          Crafter
        </Link>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
    </div>
  );
}
