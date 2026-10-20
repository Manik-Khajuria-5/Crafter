import { check } from "k6";
import { vu } from "k6/execution";
import http from "k6/http";
import { Rate, Trend } from "k6/metrics";

const { API_URL, COOKIE, RUNS, VIEWERS } = globalThis.__ENV;
const runIds = RUNS.split(",");

const complete = new Rate("complete_streams");
const lag = new Trend("end_lag_ms");

export const options = {
  scenarios: { viewers: { executor: "per-vu-iterations", vus: Number(VIEWERS), iterations: 1, maxDuration: "5m" } },
  thresholds: { complete_streams: ["rate==1"], end_lag_ms: ["p(95)<1000"] },
};

const address = (id) => `10.${(id >> 16) & 255}.${(id >> 8) & 255}.${id & 255}`;

export default function watch() {
  const runId = runIds[vu.idInTest % runIds.length];
  const response = http.get(`${API_URL}/runs/${runId}/events`, { headers: { cookie: COOKIE, "x-forwarded-for": address(vu.idInTest) }, timeout: "5m" });
  const endedAt = Date.now();
  const ids = [...(response.body || "").matchAll(/^id: (\d+)$/gm)].map((match) => Number(match[1]));
  const last = /"ts":"([^"]+)","event":\{"type":"run_completed"/.exec(response.body || "");
  const inOrder = last !== null && ids.every((id, index) => id === index + 1);
  complete.add(inOrder);
  check(response, { "stream opened": ({ status }) => status === 200, "every event arrived once and in order": () => inOrder });
  if (last) lag.add(endedAt - Date.parse(last[1]));
}
