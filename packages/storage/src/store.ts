export type StoredObject = { key: string; size: number; modifiedAt: Date };

export interface ObjectStore {
  put(key: string, bytes: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array>;
  exists(key: string): Promise<boolean>;
  remove(key: string): Promise<void>;
  list(prefix: string): Promise<StoredObject[]>;
  upload(key: string, path: string): Promise<void>;
  download(key: string, path: string): Promise<void>;
}

export class ObjectMissingError extends Error {
  constructor(readonly key: string) {
    super(`object not found: ${key}`);
    this.name = "ObjectMissingError";
  }
}

export class MemoryObjectStore implements ObjectStore {
  readonly objects = new Map<string, Uint8Array>();
  readonly times = new Map<string, Date>();
  failWith: Error | undefined;

  private guard(): void {
    if (this.failWith) throw this.failWith;
  }

  async put(key: string, bytes: Uint8Array): Promise<void> {
    this.guard();
    this.objects.set(key, bytes.slice());
    this.times.set(key, new Date());
  }

  async get(key: string): Promise<Uint8Array> {
    this.guard();
    const bytes = this.objects.get(key);
    if (!bytes) throw new ObjectMissingError(key);
    return bytes.slice();
  }

  async exists(key: string): Promise<boolean> {
    this.guard();
    return this.objects.has(key);
  }

  async remove(key: string): Promise<void> {
    this.guard();
    this.objects.delete(key);
  }

  async list(prefix: string): Promise<StoredObject[]> {
    this.guard();
    return [...this.objects]
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, bytes]) => ({ key, size: bytes.length, modifiedAt: this.times.get(key) ?? new Date() }))
      .sort((a, b) => (a.key < b.key ? -1 : 1));
  }

  async upload(key: string, path: string): Promise<void> {
    await this.put(key, await Bun.file(path).bytes());
  }

  async download(key: string, path: string): Promise<void> {
    await Bun.write(path, await this.get(key));
  }
}
