import { Link } from "react-router";
import { buttonVariants } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4">
      <h1 className="text-4xl tracking-tight font-semibold">Page not found</h1>
      <Link to="/" className={buttonVariants({ variant: "outline" })}>
        Go home
      </Link>
    </section>
  );
}
