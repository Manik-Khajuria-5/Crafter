# ADR-002: Durable execution

Status: accepted

## Context

A run can take many minutes and can wait on the user for days. In that time a worker may be deployed or crash, and a sandbox may expire. None of this may lose the user's work, and a waiting run must not hold a worker.

## Decision

We use BullMQ jobs with checkpoints that we own, not a workflow engine such as Inngest or Temporal. Redis and Postgres are already required, and a workflow engine would add a service to run and a second place that holds run state.

### Checkpoints

| What | When | Where |
|---|---|---|
| Events and run status | Every event | `events`, `runs` |
| Model conversation | Every message | `context_messages` |
| Project files | Every round | Git commit in the sandbox, then a bundle in object storage |

A round is one pass of the agent loop: the first build, or one repair.

### Files

1. `RoundRecorder` commits the project after every round and emits `round_completed` with the commit.
2. The run worker writes a `PENDING` snapshot row and queues a `snapshot` job. The upload happens off the hot path, so slow storage never slows a build.
3. The bundle always holds the full history up to `HEAD`. One bundle is enough to restore every earlier version.
4. Rewinding adds a new commit with the old files. History only moves forward, so a rewind can be undone.
5. Retention keeps the newest bundles of each project. Version rows stay, because the kept bundles still contain those commits.

### Sandboxes

`openSandbox` reconnects to the project's sandbox. Brief connection errors are retried. Only a sandbox that is confirmed gone is replaced, and the replacement is restored from the newest bundle that works. If bundles exist but none can be restored, the run fails. It never continues on an empty project.

A scheduled sweep closes idle sandboxes, and only after the newest round has been uploaded.

### Run state

`RUN_TRANSITIONS` in `@crafter/shared` lists every allowed status change. `appendRunEvent` in `@crafter/db` locks the run row, checks the transition, numbers the event and updates the status in one transaction. The API and the worker both write through it, so a late event cannot reopen a finished run and two answers cannot both resume one.

### Pauses

A pause ends the job. The worker emits `clarification_needed`, releases the project lock and takes other work. When the user answers, the API emits `run_resumed` and queues a `continue` job for the same run. Each continued turn has its own job id, so BullMQ does not drop it as a duplicate. A paused run blocks new prompts on its project until it is answered or stopped.

### Crashes

BullMQ retries a stalled job once. The retried job reads the run first:

- If the run is paused or finished, the job does nothing.
- If a conversation was saved, the build continues from it. Tool calls without a saved result are reported to the model as interrupted.
- Otherwise the run starts from the beginning.

## Consequences

- A command that was running during a crash may run twice. The model is told to check the current state first.
- Work since the last round is lost if the worker and the sandbox both die in the same round.
- If an upload fails for good, its version cannot be restored until a later round uploads.
- The gates fail open. If triage or the questions return nothing usable, the build goes ahead.
- New pause types need an event, a transition and a way to continue. The queue and the worker stay the same.
