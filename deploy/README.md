# Deploying Crafter

The API and worker run on GKE, the web app runs on Vercel, and the images come from GHCR. Postgres and Redis are managed services, reached by the URLs in the secrets below.

Put the web app and the API on the same site, for example `app.example.com` and `api.example.com`. The sign-in cookie is not sent between unrelated domains.

## Cluster setup, once

1. Create a GKE Autopilot cluster, with managed Prometheus and Workload Identity on.
2. Install the [External Secrets operator](https://external-secrets.io) and the [custom metrics adapter](https://cloud.google.com/kubernetes-engine/docs/tutorials/autoscaling-metrics). The worker scales on `crafter_active_runs`.
3. Reserve a global static IP address and point the API host at it.
4. Create a Google service account that can read the secrets below, and let `crafter/secret-reader` in the cluster act as it.
5. Make the GHCR packages public, or add an image pull secret to the `crafter` service account.

## Secrets

Create three secrets in Secret Manager. Each one is a JSON object.

| Secret | Required keys | Optional keys |
| --- | --- | --- |
| `crafter-api` | `DATABASE_URL`, `REDIS_URL`, `BETTER_AUTH_SECRET`, `KEY_ENCRYPTION_KEY`, `E2B_API_KEY` | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| `crafter-worker` | `DATABASE_URL`, `REDIS_URL`, `KEY_ENCRYPTION_KEY`, `ANTHROPIC_API_KEY`, `E2B_API_KEY`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | `VERCEL_TOKEN`, `VERCEL_TEAM_ID`, `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY` |
| `crafter-backup` | `DATABASE_URL`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | |

`KEY_ENCRYPTION_KEY` must be the same in both. Make one with `openssl rand -base64 32` and keep a copy somewhere safe, because saved user keys cannot be read without it.

Keep backups in their own bucket, with keys that only `crafter-backup` holds. A leaked worker key then cannot delete them.

## Backups

Every night at 02:15 UTC the `backup` job writes a full `pg_dump` and a list of row counts to the backup bucket. It removes backups older than 30 days but never the newest one.

At 04:45 UTC the `verify-backup` job restores the newest backup into an empty database and compares every row count. It fails when they differ or when the backup is more than 30 hours old. Set an alert on failed jobs in the `crafter` namespace, because a failed check is only visible there.

To restore by hand, download a `.dump` file and run `pg_restore --no-owner --no-privileges --dbname <empty database> <file>`.

## Web app

Create a Vercel project with `apps/web` as its root directory. Set `VITE_API_URL`, `VITE_SITE_URL` and `VITE_CONTACT_EMAIL`.

Published user apps go to the Vercel team behind `VERCEL_TOKEN`. Turn off Deployment Protection there, or visitors will be asked to log in.

## Releasing

Push a tag such as `v1.0.0`. The `release` workflow builds the images, deploys them to `staging`, runs the browser tests there, and then deploys the same images to `production`.

Create both environments in the GitHub repository settings. Add a required reviewer to `production`, so that a person approves each release. Each environment needs these variables:

| Variable | Example |
| --- | --- |
| `API_HOST`, `WEB_ORIGIN` | `api.example.com`, `https://app.example.com` |
| `ACCESS_MODE`, `PUBLISH_DOMAIN` | `invite`, `vercel.app` (these are the defaults) |
| `S3_ENDPOINT`, `S3_BUCKET`, `BACKUP_BUCKET` | `https://<account>.r2.cloudflarestorage.com`, `crafter-snapshots`, `crafter-backups` |
| `GCP_PROJECT`, `GKE_CLUSTER`, `GKE_LOCATION`, `STATIC_IP_NAME` | names from the cluster setup |
| `SECRETS_SERVICE_ACCOUNT` | the account that reads the secrets |
| `GCP_IDENTITY_PROVIDER`, `DEPLOY_SERVICE_ACCOUNT` | [workload identity federation](https://github.com/google-github-actions/auth) for GitHub |

The browser tests sign in with the `STAGING_EMAIL` and `STAGING_PASSWORD` secrets of the `staging` environment. Create that account once and invite it. One test builds a small app, so each release uses a few model calls and one sandbox.

Migrations run before the new version starts, while the old one still serves requests. Write them so that both versions can use the schema. If a rollout fails, the workflow goes back to the previous version, but it does not undo migrations.

The namespace is the same in each environment, so give staging its own cluster.

## By hand

Set the variables above together with `IMAGE_PREFIX` and `IMAGE_TAG`, then run `deploy/apply.sh`. `deploy/render.sh` only prints the manifests, and stops if a variable is missing.
