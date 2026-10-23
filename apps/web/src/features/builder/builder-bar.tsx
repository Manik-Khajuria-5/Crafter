import type { ReactNode } from "react";
import { Logo } from "@/app/logo";
import { UserMenu } from "@/app/user-menu";

export function BuilderBar({ children }: { children?: ReactNode }) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 px-4">
      <Logo />
      {children ? <span aria-hidden className="h-5 w-px bg-border" /> : null}
      <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div>
      <UserMenu />
    </header>
  );
}
