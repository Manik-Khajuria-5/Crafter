import type { Run } from "@crafter/db";
import { cleanPrompt, type AgentEventOf, type Answer, type Question, type RunStatus } from "@crafter/shared";
import type { Announce } from "../events/announce";
import type { EventRepository } from "../events/repository";
import { HttpError, badRequest, conflict } from "../http/errors";
import type { LaunchDeps } from "./launch";

export type ContinueDeps = Omit<LaunchDeps, "runs"> & { events: EventRepository; announce: Announce };

export type SubmittedAnswer = { questionId: string; answer: string };

export type RunReply = { answers?: SubmittedAnswer[] | undefined; designId?: string | undefined };

type PauseType = "clarification_needed" | "ui_preference_needed" | "select_design";
type PauseEvent = AgentEventOf<PauseType>;

const PAUSE_EVENTS: Partial<Record<RunStatus, PauseType>> = {
  CLARIFICATION_NEEDED: "clarification_needed",
  AWAITING_UI_PREFERENCE: "ui_preference_needed",
  AWAITING_DESIGN_SELECTION: "select_design",
};

export function matchAnswers(questions: Question[], submitted: SubmittedAnswer[]): Answer[] {
  const given = new Map(submitted.map(({ questionId, answer }) => [questionId, cleanPrompt(answer)]));
  for (const id of given.keys()) {
    if (!questions.some((question) => question.id === id)) throw badRequest(`unknown question: ${id}`);
  }
  return questions.flatMap(({ id, question }) => {
    const answer = given.get(id);
    return answer ? [{ questionId: id, question, answer }] : [];
  });
}

export function resumeEvent(asked: PauseEvent, { answers = [], designId }: RunReply): AgentEventOf<"run_resumed"> {
  if (asked.type !== "select_design") {
    if (designId) throw badRequest("this run is waiting for answers, not for a design");
    return { type: "run_resumed", answers: matchAnswers(asked.questions, answers) };
  }
  if (answers.length > 0) throw badRequest("this run is waiting for a design, not for answers");
  if (designId && !asked.variants.some((variant) => variant.id === designId)) throw badRequest(`unknown design: ${designId}`);
  return { type: "run_resumed", ...(designId ? { designId } : {}) };
}

export function createRunContinuer({ events, announce, queue, lock, logger }: ContinueDeps) {
  return async (run: Run, reply: RunReply): Promise<void> => {
    const { id: runId, projectId, prompt } = run;
    const type = PAUSE_EVENTS[run.status];
    const asked = type && (await events.latest(runId, type));
    if (!asked) throw conflict("this run is not waiting for you");
    const event = resumeEvent(asked, reply);
    if (!(await lock.acquire(projectId, runId))) throw conflict("a run is already in progress for this project");
    const resumed = await announce(runId, event);
    if (!resumed.accepted) {
      await lock.release(projectId, runId);
      throw conflict("this run is not waiting for you");
    }
    try {
      await queue.enqueue({ runId, projectId, prompt, kind: "continue", turn: resumed.id });
    } catch (error) {
      logger.error({ err: error, runId }, "failed to enqueue the continued run");
      await announce(runId, asked);
      await lock.release(projectId, runId);
      throw new HttpError(503, "queue_unavailable", "could not continue the run, try again shortly");
    }
  };
}
