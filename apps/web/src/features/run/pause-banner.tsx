import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

type PauseBannerProps = { text: string; action: string; label: string; className?: string; children: ReactNode };

export function PauseBanner({ text, action, label, className, children }: PauseBannerProps) {
  const [open, setOpen] = useState(true);
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border bg-amber-500/10 px-4 py-2 text-sm">
      <span>{text}</span>
      <Button size="sm" onClick={() => setOpen(true)}>
        {action}
      </Button>
      <Dialog open={open} label={label} onClose={() => setOpen(false)} {...(className ? { className } : {})}>
        {children}
      </Dialog>
    </div>
  );
}
