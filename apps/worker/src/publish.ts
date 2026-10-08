import { SiteBuildError, buildSite, type SiteHost } from "@crafter/deploy";
import type { Publication, PublicationRepository } from "@crafter/db";
import type { ProjectLock, Redis } from "@crafter/queue";
import { PUBLISH_QUEUE, publishJobSchema, withLogContext, type PublishJob } from "@crafter/shared";
import { Worker } from "bullmq";
import { holdProjectLock } from "./lock";
import { openSandbox, type OpenSandboxDeps } from "./sandboxes";

export type PublishDeps = OpenSandboxDeps & { publications: PublicationRepository; host: SiteHost | undefined; lock: ProjectLock };

const describe = (error: unknown) => {
  if (error instanceof SiteBuildError && error.log) return `${error.message}\n${error.log.slice(-600)}`;
  return error instanceof Error ? error.message : String(error);
};

async function tidy(before: Publication, slug: string | null, host: SiteHost, deps: PublishDeps): Promise<void> {
  try {
    if (before.liveSlug && before.liveSlug !== slug) await host.takeDown(before.liveSlug);
    if (before.deploymentId) await host.discard(before.deploymentId);
  } catch (error) {
    deps.logger.warn({ err: error, projectId: before.projectId }, "could not remove the previous deployment");
  }
}

async function perform(publication: Publication, host: SiteHost, deps: PublishDeps): Promise<void> {
  const { projectId, operationId, slug, action } = publication;
  if (action === "unpublish") {
    await host.takeDown(publication.liveSlug ?? slug);
    await deps.publications.succeed(operationId, null);
    return tidy({ ...publication, liveSlug: null }, null, host, deps);
  }
  const sandbox = await openSandbox({ projectId, runId: operationId }, deps);
  const live = await host.publish(slug, await buildSite(sandbox));
  await deps.publications.succeed(operationId, live);
  await tidy(publication, slug, host, deps);
}

export async function processPublish({ projectId, operationId }: PublishJob, deps: PublishDeps): Promise<void> {
  const publication = await deps.publications.get(projectId);
  if (publication?.operationId !== operationId || publication.status !== "PENDING") return;
  if (!(await deps.lock.acquire(projectId, operationId))) return deps.publications.fail(operationId, "a build started, publish again when it is done");
  const held = holdProjectLock(deps.lock, projectId, operationId, deps.logger);
  try {
    if (!deps.host) throw new Error("publishing is not configured on this server");
    await perform(publication, deps.host, deps);
    deps.logger.info({ projectId, action: publication.action, slug: publication.slug }, "publication updated");
  } catch (error) {
    deps.logger.warn({ err: error, projectId }, "publication failed");
    await deps.publications.fail(operationId, describe(error));
  } finally {
    await held.release();
  }
}

export function createPublishWorker(options: PublishDeps & { connection: Redis }) {
  const worker = new Worker(PUBLISH_QUEUE, (job) => {
    const data = publishJobSchema.parse(job.data);
    return withLogContext(data, () => processPublish(data, options));
  }, {
    connection: options.connection,
    concurrency: 2,
    lockDuration: 120_000,
  });
  worker.on("failed", (job, error) => {
    options.logger.error({ err: error, jobId: job?.id }, "publish job failed");
    const parsed = publishJobSchema.safeParse(job?.data);
    if (parsed.success) void options.publications.fail(parsed.data.operationId, "the worker stopped, try again").catch(() => undefined);
  });
  return worker;
}
