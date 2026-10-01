import type { SiteFile } from "./site";

export type LiveSite = { url: string; deploymentId: string };

export interface SiteHost {
  urlFor(slug: string): string;
  publish(slug: string, files: SiteFile[]): Promise<LiveSite>;
  takeDown(slug: string): Promise<void>;
  discard(deploymentId: string): Promise<void>;
}

export class MemorySiteHost implements SiteHost {
  readonly sites = new Map<string, { deploymentId: string; files: SiteFile[] }>();
  readonly discarded: string[] = [];
  failWith: Error | undefined;
  private published = 0;

  private guard(): void {
    if (this.failWith) throw this.failWith;
  }

  urlFor(slug: string): string {
    return `https://${slug}.sites.test`;
  }

  async publish(slug: string, files: SiteFile[]): Promise<LiveSite> {
    this.guard();
    this.published += 1;
    const deploymentId = `dpl_${this.published}`;
    this.sites.set(slug, { deploymentId, files });
    return { url: this.urlFor(slug), deploymentId };
  }

  async takeDown(slug: string): Promise<void> {
    this.guard();
    this.sites.delete(slug);
  }

  async discard(deploymentId: string): Promise<void> {
    this.guard();
    this.discarded.push(deploymentId);
  }
}
