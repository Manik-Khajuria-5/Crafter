import type { Logger } from "@crafter/shared";
import { Elysia } from "elysia";
import { requestId } from "./request-log";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const notFound = (what: string) => new HttpError(404, "not_found", `${what} not found`);
export const unauthorized = () => new HttpError(401, "unauthorized", "sign in to continue");
export const conflict = (message: string) => new HttpError(409, "conflict", message);
export const badRequest = (message: string) => new HttpError(400, "bad_request", message);

export type ErrorBody = { error: { code: string; message: string } };

const body = (code: string, message: string): ErrorBody => ({ error: { code, message } });

export const errorHandler = (logger: Logger) =>
  new Elysia({ name: "error-handler" })
    .onError({ as: "global" }, ({ code, error, set, request }) => {
      if (error instanceof HttpError) {
        set.status = error.status;
        return body(error.code, error.message);
      }
      if (code === "VALIDATION") {
        set.status = 400;
        return body("invalid_input", error.all.map((issue) => ("summary" in issue ? issue.summary : issue.message)).join("; "));
      }
      if (code === "NOT_FOUND") {
        set.status = 404;
        return body("not_found", "route not found");
      }
      if (code === "PARSE") {
        set.status = 400;
        return body("invalid_body", "request body could not be parsed");
      }
      logger.error({ err: error, requestId: requestId(request), method: request.method, url: request.url }, "unhandled request error");
      set.status = 500;
      return body("internal", "something went wrong");
    });
