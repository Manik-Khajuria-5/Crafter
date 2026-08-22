export type Device = "desktop" | "tablet" | "mobile";

export type DeviceFrame = { label: string; width: number | null; height: number | null };

export const DEVICES: Record<Device, DeviceFrame> = {
  desktop: { label: "Desktop", width: null, height: null },
  tablet: { label: "Tablet", width: 768, height: 1024 },
  mobile: { label: "Mobile", width: 390, height: 844 },
};

export const DEVICE_ORDER: Device[] = ["desktop", "tablet", "mobile"];

const STORAGE_KEY = "crafter-preview-device";

export function storedDevice(storage: Pick<Storage, "getItem"> = localStorage): Device {
  const value = storage.getItem(STORAGE_KEY);
  return DEVICE_ORDER.includes(value as Device) ? (value as Device) : "desktop";
}

export const storeDevice = (device: Device, storage: Pick<Storage, "setItem"> = localStorage) => storage.setItem(STORAGE_KEY, device);

export function frameStyle(device: Device): { width: string; height: string } {
  const { width, height } = DEVICES[device];
  return { width: width ? `${width}px` : "100%", height: height ? `min(${height}px, 100%)` : "100%" };
}
