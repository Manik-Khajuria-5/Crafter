import { Link } from "react-router";

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 rounded-md font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <img src="/icon.svg" alt="" className="size-6" />
      Crafter
    </Link>
  );
}
