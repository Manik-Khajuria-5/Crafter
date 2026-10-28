import { Outlet, useMatch } from "react-router";
import { Footer } from "./footer";
import { Logo } from "./logo";
import { SiteNav, useHashScroll } from "./site-nav";
import { UserMenu } from "./user-menu";

export function Shell() {
  const inBuilder = useMatch("/projects/:projectId") !== null;
  useHashScroll();
  if (inBuilder) {
    return (
      <main className="glow flex h-dvh flex-col">
        <Outlet />
      </main>
    );
  }
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-3 justify-between px-4">
          <div className="flex flex-1 items-center gap-2">
            <Logo />
            <span className="rounded-full border border-brand/25 bg-brand/8 px-2 py-0.5 text-xs font-medium text-brand max-sm:hidden">Beta</span>
          </div>
          <SiteNav />
          <div className="flex flex-1 justify-end">
            <UserMenu />
          </div>
        </div>
      </header>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
