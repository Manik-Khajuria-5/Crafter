import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type DialogProps = { open: boolean; label: string; onClose: () => void; className?: string; children: ReactNode };

export function Dialog({ open, label, onClose, className, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open === open) return;
    if (open) dialog.showModal();
    else dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      className={cn(
        "z-50 m-auto w-full max-w-lg rounded-xl border border-border bg-card p-6 text-foreground shadow-float backdrop:bg-black/50 backdrop:backdrop-blur-xs",
        className,
      )}
    >
      {open ? children : null}
    </dialog>
  );
}
