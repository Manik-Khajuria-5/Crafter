import { Link } from "react-router";

const LINKS = [
  { to: "/docs", label: "Docs" },
  { to: "/privacy", label: "Privacy" },
  { to: "/terms", label: "Terms" },
];

export function Footer() {
  return (
    <footer className="border-t border-border px-4 py-5">
      <nav aria-label="Footer" className="flex justify-center gap-6 text-sm text-muted-foreground">
        {LINKS.map(({ to, label }) => (
          <Link key={to} to={to} className="hover:text-foreground">
            {label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
