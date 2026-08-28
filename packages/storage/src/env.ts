import { z } from "zod";
import { S3ObjectStore } from "./s3";

export const storageEnvShape = {
  S3_ENDPOINT: z.url(),
  S3_REGION: z.string().min(1).default("auto"),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
};

export type StorageEnv = z.infer<z.ZodObject<typeof storageEnvShape>>;

export function storageFromEnv(env: StorageEnv): S3ObjectStore {
  return new S3ObjectStore({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    bucket: env.S3_BUCKET,
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
  });
}
