import type { Access, Design, GuestLink, GuestLinkInput, Invite, InviteInput, ModelOption, OwnKeyState, PreviewStatus, Project, ProjectInput, ProjectPatch, Publication, PublicationState, Run, RunReply, Settings, SettingsPatch, UsageReport, User, Version, WorkspaceFile } from "./types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type ApiClientOptions = { baseUrl: string; fetch?: typeof fetch };

type Method = "GET" | "POST" | "PATCH" | "DELETE";

async function errorFrom(response: Response): Promise<ApiError> {
  const body = await response.json().catch(() => undefined);
  const error = body?.error;
  return new ApiError(response.status, error?.code ?? "http_error", error?.message ?? response.statusText);
}

export function createApiClient(options: ApiClientOptions) {
  const baseUrl = options.baseUrl.replace(/\/$/, "");
  const send = options.fetch ?? ((input, init) => fetch(input, init));

  async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
    const response = await send(`${baseUrl}${path}`, {
      method,
      credentials: "include",
      ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
    if (!response.ok) throw await errorFrom(response);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  const projectPath = (id: string) => `/projects/${encodeURIComponent(id)}`;
  const runPath = (id: string) => `/runs/${encodeURIComponent(id)}`;

  return {
    baseUrl,
    request,
    me: async () => (await request<{ user: User }>("GET", "/me")).user,
    projects: {
      list: async () => (await request<{ projects: Project[] }>("GET", "/projects")).projects,
      get: async (id: string) => (await request<{ project: Project }>("GET", projectPath(id))).project,
      create: async (input: ProjectInput) => (await request<{ project: Project }>("POST", "/projects", input)).project,
      update: async (id: string, patch: ProjectPatch) =>
        (await request<{ project: Project }>("PATCH", projectPath(id), patch)).project,
      remove: (id: string) => request<void>("DELETE", projectPath(id)),
    },
    files: {
      list: async (projectId: string) => (await request<{ files: WorkspaceFile[] }>("GET", `${projectPath(projectId)}/files`)).files,
      read: async (projectId: string, path: string) =>
        (await request<{ content: string }>("GET", `${projectPath(projectId)}/files/content?path=${encodeURIComponent(path)}`)).content,
      diff: async (projectId: string, commit?: string) =>
        (await request<{ diff: string }>("GET", `${projectPath(projectId)}/files/diff${commit ? `?commit=${commit}` : ""}`)).diff,
    },
    history: {
      versions: async (projectId: string) => (await request<{ versions: Version[] }>("GET", `${projectPath(projectId)}/versions`)).versions,
      rewind: async (projectId: string, versionId: string) =>
        (await request<{ run: Run }>("POST", `${projectPath(projectId)}/rewind`, { versionId })).run,
    },
    admin: {
      isAdmin: async () => (await request<{ isAdmin: boolean }>("GET", "/me")).isAdmin,
      usage: (days: number) => request<UsageReport>("GET", `/admin/usage?days=${days}`),
      invites: async () => (await request<{ invites: Invite[] }>("GET", "/admin/invites")).invites,
      invite: (input: InviteInput) => request<{ invite: Invite }>("POST", "/admin/invites", input),
      uninvite: (email: string) => request<void>("DELETE", `/admin/invites/${encodeURIComponent(email)}`),
      guestLinks: async () => (await request<{ links: GuestLink[] }>("GET", "/admin/guest-links")).links,
      createLink: (input: GuestLinkInput) => request<{ link: GuestLink; url: string }>("POST", "/admin/guest-links", input),
      revokeLink: (id: string) => request<void>("DELETE", `/admin/guest-links/${encodeURIComponent(id)}`),
    },
    access: {
      get: async () => (await request<{ access: Access }>("GET", "/access")).access,
      joinAsGuest: (token: string, email: string) => request<{ accessUntil: string }>("POST", "/access/guest", { token, email }),
    },
    publication: {
      get: (projectId: string) => request<PublicationState>("GET", `${projectPath(projectId)}/publication`),
      publish: async (projectId: string, slug: string) =>
        (await request<{ publication: Publication }>("POST", `${projectPath(projectId)}/publish`, { slug })).publication,
      unpublish: async (projectId: string) =>
        (await request<{ publication: Publication }>("POST", `${projectPath(projectId)}/unpublish`)).publication,
    },
    settings: {
      get: () => request<{ settings: Settings; models: ModelOption[] }>("GET", "/settings"),
      update: async (patch: SettingsPatch) => (await request<{ settings: Settings }>("PATCH", "/settings", patch)).settings,
      key: () => request<OwnKeyState>("GET", "/settings/key"),
      saveKey: (apiKey: string) => request<OwnKeyState>("POST", "/settings/key", { apiKey }),
      removeKey: () => request<OwnKeyState>("DELETE", "/settings/key"),
    },
    preview: {
      status: async (projectId: string) => (await request<{ preview: PreviewStatus }>("GET", `${projectPath(projectId)}/preview`)).preview,
      restart: async (projectId: string) =>
        (await request<{ preview: PreviewStatus }>("POST", `${projectPath(projectId)}/preview/restart`)).preview,
    },
    runs: {
      list: async (projectId: string) => (await request<{ runs: Run[] }>("GET", `${projectPath(projectId)}/runs`)).runs,
      create: async (projectId: string, prompt: string) =>
        (await request<{ run: Run }>("POST", `${projectPath(projectId)}/runs`, { prompt })).run,
      get: async (id: string) => (await request<{ run: Run }>("GET", runPath(id))).run,
      resume: (id: string, reply: RunReply) => request<{ resumed: boolean }>("POST", `${runPath(id)}/continue`, reply),
      design: async (id: string, designId: string) =>
        (await request<{ design: Design }>("GET", `${runPath(id)}/designs/${encodeURIComponent(designId)}`)).design,
      stop: (id: string) => request<{ stopping: boolean }>("POST", `${runPath(id)}/stop`),
      eventsUrl: (id: string, after?: number) => `${baseUrl}${runPath(id)}/events${after ? `?after=${after}` : ""}`,
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

export const api = createApiClient({ baseUrl: import.meta.env.VITE_API_URL ?? "http://localhost:3001" });
