import { Compass } from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <section className="relative isolate flex flex-1 flex-col items-center justify-center gap-5 px-4 py-24 text-center">
      <div aria-hidden className="sky absolute inset-0 -z-10" />
      <Compass aria-hidden className="size-12 stroke-[1.25] text-brand" />
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Page not found</h1>
      <p className="text-muted-foreground">The address may be wrong, or the page may have moved.</p>
      <Link to="/" className={buttonVariants({ variant: "brand" })}>
        Go home
      </Link>
    </section>
  );
}
