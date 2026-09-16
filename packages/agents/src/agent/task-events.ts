import type { EventSink } from "./loop";

export const forTask = (sink: EventSink, task: string): EventSink => (event) => sink({ ...event, task });
