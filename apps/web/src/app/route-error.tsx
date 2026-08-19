import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { buttonVariants } from "@/components/ui/button";

export function RouteError() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : error instanceof Error ? error.message : "Unknown error";
  return (
    <section role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-semibold">Crafter hit a problem</h1>
      <p className="max-w-md text-sm text-muted-foreground">{message}</p>
      <Link to="/" reloadDocument className={buttonVariants({ variant: "outline" })}>
        Back to home
      </Link>
    </section>
  );
}
