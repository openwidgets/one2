import { randomUUID } from "node:crypto";
import { evaluateCapabilityRisk, prepareCapabilityInput } from "./runtime-policy.mjs";

const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_TIMEOUT_MS = 30_000;
const MAX_OUTPUT_BYTES = 64 * 1024;

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function reject(code, message) {
  return Object.freeze({ status: "rejected", code, message });
}

function validateContext(context) {
  if (!context || typeof context !== "object" ||
      typeof context.workspace_id !== "string" || !context.workspace_id.trim() ||
      typeof context.actor_user_id !== "string" || !context.actor_user_id.trim() ||
      typeof context.request_id !== "string" || !context.request_id.trim() ||
      !Array.isArray(context.permissions) ||
      !context.permissions.every((permission) => typeof permission === "string")) {
    throw new TypeError("A trusted execution context is required.");
  }
}

function serializeOutput(output) {
  if (!isPlainObject(output)) throw new TypeError("Handler output must be a plain object.");
  let serialized;
  try {
    serialized = JSON.stringify(output);
  } catch {
    throw new TypeError("Handler output must be JSON serializable.");
  }
  if (typeof serialized !== "string" || Buffer.byteLength(serialized, "utf8") > MAX_OUTPUT_BYTES) {
    throw new TypeError("Handler output exceeds the 64 KiB response limit.");
  }
  const normalized = JSON.parse(serialized);
  if (!isPlainObject(normalized)) throw new TypeError("Handler output must serialize to a JSON object.");
  return normalized;
}

/**
 * Dispatch only through a handler explicitly registered for the exact capability slug.
 * The public API currently supplies an empty handler map; no catalog row can dispatch by
 * engine_id or source metadata alone.
 */
export async function dispatchCapabilityInvocation({
  registry,
  invocation,
  context,
  handlers = Object.create(null),
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  try {
    validateContext(context);
  } catch (error) {
    return reject("invalid_execution_context", error.message);
  }
  if (!registry || !registry.bySlug || !isPlainObject(registry.bySlug)) {
    return reject("registry_unavailable", "A verified capability registry is required.");
  }
  if (!isPlainObject(invocation) ||
      Object.keys(invocation).some((key) => !["capability_slug", "input", "dry_run"].includes(key)) ||
      typeof invocation.capability_slug !== "string" ||
      !invocation.capability_slug.trim() || invocation.capability_slug.length > 200 ||
      (invocation.dry_run !== undefined && typeof invocation.dry_run !== "boolean")) {
    return reject("invalid_invocation", "Capability invocation is invalid.");
  }

  const record = Object.hasOwn(registry.bySlug, invocation.capability_slug)
    ? registry.bySlug[invocation.capability_slug]
    : null;
  if (!record) return reject("capability_not_found", "The requested capability is not in the verified catalog.");

  let input;
  let risk;
  try {
    input = prepareCapabilityInput(record, invocation.input, context.workspace_id);
    risk = evaluateCapabilityRisk(record);
  } catch (error) {
    return reject("invalid_input", error.message);
  }

  const dryRun = invocation.dry_run !== false;
  if (dryRun) {
    if (!context.permissions.includes("capabilities:dry_run")) {
      return reject("permission_denied", "You do not have permission to validate capability inputs.");
    }
    return Object.freeze({
      status: "validated",
      request_id: context.request_id,
      capability_slug: record.slug,
      risk_tier: record.risk_tier,
      requires_approval: risk.requiresApproval,
      side_effects: false,
    });
  }

  if (!risk.executionAllowed) {
    return reject("approval_required", "This capability is blocked until the approval workflow is available.");
  }
  const requiredPermission = `capabilities:execute:${record.risk_tier}`;
  if (!context.permissions.includes(requiredPermission)) {
    return reject("permission_denied", "The authenticated workspace role does not grant this execution permission.");
  }
  if (!isPlainObject(handlers) || !Object.hasOwn(handlers, record.slug) ||
      typeof handlers[record.slug] !== "function") {
    return reject("handler_unavailable", "No production handler is registered for this capability.");
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > MAX_TIMEOUT_MS) {
    return reject("invalid_timeout", "Execution timeout must be between 100 and 30000 milliseconds.");
  }

  const executionId = randomUUID();
  const controller = new AbortController();
  let timeout;
  try {
    const handlerPromise = Promise.resolve().then(() => handlers[record.slug](
      input,
      Object.freeze({
        workspace_id: context.workspace_id,
        actor_user_id: context.actor_user_id,
        request_id: context.request_id,
        execution_id: executionId,
      }),
      controller.signal,
    ));
    const timeoutPromise = new Promise((_, rejectTimeout) => {
      timeout = setTimeout(() => {
        rejectTimeout(new Error("Capability execution timed out."));
        controller.abort(new Error("Capability execution timed out."));
      }, timeoutMs);
    });
    const output = await Promise.race([handlerPromise, timeoutPromise]);
    return Object.freeze({
      status: "succeeded",
      execution_id: executionId,
      output: serializeOutput(output),
    });
  } catch (error) {
    const timedOut = controller.signal.aborted;
    return Object.freeze({
      status: "failed",
      execution_id: executionId,
      code: timedOut ? "execution_timeout" : "handler_failed",
      message: timedOut
        ? "Capability execution exceeded its time limit."
        : "Capability handler failed.",
    });
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}
