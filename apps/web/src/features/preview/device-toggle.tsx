import { Monitor, Smartphone, Tablet, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { DEVICE_ORDER, DEVICES, type Device } from "./devices";

const ICONS: Record<Device, LucideIcon> = { desktop: Monitor, tablet: Tablet, mobile: Smartphone };

export function DeviceToggle({ value, onChange }: { value: Device; onChange: (device: Device) => void }) {
  return (
    <div role="radiogroup" aria-label="Preview size" className="flex items-center rounded-md bg-muted p-0.5">
      {DEVICE_ORDER.map((device) => {
        const Icon = ICONS[device];
        return (
          <button
            key={device}
            type="button"
            role="radio"
            aria-checked={value === device}
            aria-label={DEVICES[device].label}
            title={DEVICES[device].label}
            onClick={() => onChange(device)}
            className={cn("rounded px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring", value === device ? "bg-card shadow-xs" : "text-muted-foreground hover:text-foreground")}
          >
            <Icon aria-hidden className="size-4" />
          </button>
        );
      })}
    </div>
  );
}
