import { createLogger } from "@crafter/shared";
import { createApp } from "./app";
import { loadApiEnv } from "./env";

const env = loadApiEnv();
const logger = createLogger("api");
const app = createApp({ webOrigin: env.WEB_ORIGIN, logger }).listen(env.PORT);
logger.info({ port: env.PORT }, "api listening");

const shutdown = async () => {
  await app.stop();
  process.exit(0);
};
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
