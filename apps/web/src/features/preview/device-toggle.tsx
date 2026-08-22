import { cn } from "@/lib/cn";
import { DEVICE_ORDER, DEVICES, type Device } from "./devices";

export function DeviceToggle({ value, onChange }: { value: Device; onChange: (device: Device) => void }) {
  return (
    <div role="radiogroup" aria-label="Preview size" className="flex items-center rounded-md border border-border p-0.5">
      {DEVICE_ORDER.map((device) => (
        <button
          key={device}
          type="button"
          role="radio"
          aria-checked={value === device}
          onClick={() => onChange(device)}
          className={cn("rounded px-2 py-0.5 text-xs", value === device ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}
        >
          {DEVICES[device].label}
        </button>
      ))}
    </div>
  );
}
