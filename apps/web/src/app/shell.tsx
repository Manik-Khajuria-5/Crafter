import { Outlet, useMatch } from "react-router";
import { cn } from "@/lib/cn";
import { Footer } from "./footer";
import { Logo } from "./logo";
import { UserMenu } from "./user-menu";

export function Shell() {
  const inBuilder = useMatch("/projects/:projectId") !== null;
  const atHome = useMatch("/") !== null;
  if (inBuilder) {
    return (
      <main className="flex h-dvh flex-col">
        <Outlet />
      </main>
    );
  }
  return (
    <div className="flex min-h-dvh flex-col">
      <header className={cn("sticky top-0 z-20 border-b bg-background/85 backdrop-blur-md", atHome ? "border-transparent" : "border-border")}>
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4">
          <Logo />
          <UserMenu />
        </div>
      </header>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
