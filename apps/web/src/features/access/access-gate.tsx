import type { ReactNode } from "react";
import { Link } from "react-router";
import { buttonVariants } from "@/components/ui/button";
import type { Access, AccessEnd } from "@/lib/api/types";
import { ENDED_COPY, accessNotice } from "./describe";

export function AccessEnded({ reason }: { reason: AccessEnd }) {
  const { title, body } = ENDED_COPY[reason];
  return (
    <section role="alert" className="m-4 flex flex-col items-start gap-3 rounded-lg border border-border bg-muted p-4 text-left">
      <h2 className="font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground">{body}</p>
      {reason === "used_up" ? (
        <Link to="/settings#own-key-card" className={buttonVariants({ size: "sm" })}>
          Add your API key
        </Link>
      ) : null}
    </section>
  );
}

type AccessGateProps = { access: Access | undefined; busy?: boolean; children: ReactNode };

export function AccessGate({ access, busy = false, children }: AccessGateProps) {
  if (access?.ended && !busy) return <AccessEnded reason={access.ended} />;
  const notice = access ? accessNotice(access) : null;
  return (
    <>
      {notice ? (
        <p className="px-4 pt-2 text-xs text-muted-foreground">
          {notice}.{" "}
          <Link to="/settings#own-key-card" className="underline">
            Use your own key
          </Link>
        </p>
      ) : null}
      {children}
    </>
  );
}
