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

## By hand

`deploy/render.sh` prints the manifests with the variables filled in from the environment, and stops if one is missing.

```sh
deploy/render.sh deploy/k8s | kubectl apply -f -
deploy/render.sh deploy/k8s/migrate | kubectl apply -f -
```
