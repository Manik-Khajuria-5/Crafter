import type { Run } from "@crafter/db";
import type { Answer, Question } from "@crafter/shared";
import type { Announce } from "../events/announce";
import type { EventRepository } from "../events/repository";
import { HttpError, badRequest, conflict } from "../http/errors";
import type { LaunchDeps } from "./launch";

export type ContinueDeps = Omit<LaunchDeps, "runs"> & { events: EventRepository; announce: Announce };

export type SubmittedAnswer = { questionId: string; answer: string };

export function matchAnswers(questions: Question[], submitted: SubmittedAnswer[]): Answer[] {
  const given = new Map(submitted.map(({ questionId, answer }) => [questionId, answer.trim()]));
  for (const id of given.keys()) {
    if (!questions.some((question) => question.id === id)) throw badRequest(`unknown question: ${id}`);
  }
  return questions.flatMap(({ id, question }) => {
    const answer = given.get(id);
    return answer ? [{ questionId: id, question, answer }] : [];
  });
}

export function createRunContinuer({ events, announce, queue, lock, logger }: ContinueDeps) {
  return async (run: Run, submitted: SubmittedAnswer[]): Promise<void> => {
    const { id: runId, projectId, prompt } = run;
    const asked = await events.latest(runId, "clarification_needed");
    if (run.status !== "CLARIFICATION_NEEDED" || !asked) throw conflict("this run is not waiting for answers");
    const answers = matchAnswers(asked.questions, submitted);
    if (!(await lock.acquire(projectId, runId))) throw conflict("a run is already in progress for this project");
    const resumed = await announce(runId, { type: "run_resumed", answers });
    if (!resumed.accepted) {
      await lock.release(projectId, runId);
      throw conflict("this run is not waiting for answers");
    }
    try {
      await queue.enqueue({ runId, projectId, prompt, kind: "continue", answers, turn: resumed.id });
    } catch (error) {
      logger.error({ err: error, runId }, "failed to enqueue the continued run");
      await announce(runId, asked);
      await lock.release(projectId, runId);
      throw new HttpError(503, "queue_unavailable", "could not continue the run, try again shortly");
    }
  };
}
