export const projectPrefix = (projectId: string) => `projects/${projectId}/`;

export const bundleKey = (projectId: string, commitSha: string) => `${projectPrefix(projectId)}${commitSha}.bundle`;
