import { S3Client } from "bun";
import { ObjectMissingError, type ObjectStore } from "./store";

export type S3Options = { endpoint: string; region: string; bucket: string; accessKeyId: string; secretAccessKey: string };

const isMissing = (error: unknown) => error instanceof Error && "code" in error && error.code === "NoSuchKey";

export class S3ObjectStore implements ObjectStore {
  private readonly client: S3Client;

  constructor(options: S3Options) {
    this.client = new S3Client(options);
  }

  async put(key: string, bytes: Uint8Array): Promise<void> {
    await this.client.write(key, bytes, { type: "application/octet-stream" });
  }

  async get(key: string): Promise<Uint8Array> {
    try {
      return await this.client.file(key).bytes();
    } catch (error) {
      if (isMissing(error)) throw new ObjectMissingError(key);
      throw error;
    }
  }

  exists(key: string): Promise<boolean> {
    return this.client.exists(key);
  }

  async remove(key: string): Promise<void> {
    await this.client.delete(key);
  }
}
