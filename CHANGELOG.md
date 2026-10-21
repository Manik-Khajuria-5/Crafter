# Changelog

## 1.0.0, 2026-10-21

The first release.

### Building

- Prompts become React apps in an isolated sandbox, with a live preview and a full event log.
- Vague requests get questions, and bigger apps get a choice of mockups and a planned build by several agents.
- Every round is a version. Projects survive a lost sandbox and can go back to any version.
- Finished apps can be published to a public address.

### Accounts

- Sign-in with email or Google, invite-only mode, guest links, and a step budget for each account.
- Users can add their own Anthropic key, which is stored encrypted.
- Administrators get a page with usage, cost, invites and guest links.

### Running it

- Container images, Kubernetes manifests, and a release workflow with a staging step.
- Nightly database backups, and a daily job that restores the newest one and compares its rows.
- Prometheus metrics, readiness checks, structured logs and optional Langfuse traces.
- Rate limits, sandbox limits, and checks for instructions hidden in files and web pages.

### Known gaps

- Email addresses are not verified, and there is no password reset.
- Users cannot delete their own account.
- Generated apps have no server or shared database.
