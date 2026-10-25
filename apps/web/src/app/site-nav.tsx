import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import { cn } from "@/lib/cn";

const LINKS = [
  { to: "/", label: "Build" },
  { to: "/#showcase", label: "Showcase" },
  { to: "/#templates", label: "Templates" },
  { to: "/#agents", label: "Agents" },
  { to: "/docs", label: "Docs" },
  { to: "/#pricing", label: "Pricing" },
];

export function useHashScroll() {
  const { pathname, hash, key } = useLocation();
  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash, key]);
}

export function SiteNav() {
  const { pathname, hash } = useLocation();
  return (
    <nav aria-label="Main" className="flex items-center rounded-full bg-muted p-1 text-sm max-lg:hidden">
      {LINKS.map(({ to, label }) => {
        const current = `${pathname}${hash}` === to;
        return (
          <Link
            key={to}
            to={to}
            aria-current={current ? "page" : undefined}
            className={cn(
              "rounded-full px-3 py-1 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              current ? "bg-card font-medium shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
