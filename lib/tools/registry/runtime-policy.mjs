function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function matchesType(value, type) {
  if (Array.isArray(type)) return type.some((candidate) => matchesType(value, candidate));
  if (type === "null") return value === null;
  if (type === "object") return isPlainObject(value);
  if (type === "array") return Array.isArray(value);
  if (type === "integer") return Number.isSafeInteger(value);
  if (type === "number") return typeof value === "number" && Number.isFinite(value);
  if (type === "string") return typeof value === "string";
  if (type === "boolean") return typeof value === "boolean";
  return false;
}

function validateProperty(value, schema, key) {
  if (schema.type && !matchesType(value, schema.type)) {
    throw new TypeError(`Capability input '${key}' has an invalid type.`);
  }
  if (schema.enum && (!Array.isArray(schema.enum) || !schema.enum.some((candidate) => Object.is(candidate, value)))) {
    throw new TypeError(`Capability input '${key}' is not an allowed value.`);
  }
  if (typeof value === "string") {
    if (Number.isInteger(schema.minLength) && value.length < schema.minLength) {
      throw new TypeError(`Capability input '${key}' is too short.`);
    }
    if (Number.isInteger(schema.maxLength) && value.length > schema.maxLength) {
      throw new TypeError(`Capability input '${key}' is too long.`);
    }
  }
  if (typeof value === "number") {
    if (typeof schema.minimum === "number" && value < schema.minimum) {
      throw new TypeError(`Capability input '${key}' is below its minimum.`);
    }
    if (typeof schema.maximum === "number" && value > schema.maximum) {
      throw new TypeError(`Capability input '${key}' exceeds its maximum.`);
    }
  }
}

/**
 * Build a tenant-bound input object from an authenticated server context.
 * The catalog schema is descriptive input validation, never an authorization grant.
 */
export function prepareCapabilityInput(record, input, trustedTenantId) {
  if (!record || !record.input_schema || record.input_schema.type !== "object") {
    throw new TypeError("A verified capability record with an object input schema is required.");
  }
  if (typeof trustedTenantId !== "string" || !trustedTenantId.trim() || trustedTenantId.length > 128) {
    throw new TypeError("A trusted tenant ID is required.");
  }
  if (!isPlainObject(input)) {
    throw new TypeError("Capability input must be a plain object.");
  }

  const schema = record.input_schema;
  const properties = schema.properties;
  const required = schema.required;
  if (!isPlainObject(properties) || !Array.isArray(required) ||
      !required.includes("tenant_id") || properties.tenant_id?.type !== "string") {
    throw new TypeError("Capability schema does not declare the required tenant boundary.");
  }

  if (Object.hasOwn(input, "tenant_id") && input.tenant_id !== trustedTenantId) {
    throw new TypeError("Capability tenant_id does not match the authenticated workspace.");
  }

  for (const key of Object.keys(input)) {
    if (key === "tenant_id") continue;
    if (schema.additionalProperties === false && !Object.hasOwn(properties, key)) {
      throw new TypeError(`Capability input contains an unknown field '${key}'.`);
    }
  }

  const prepared = { ...input, tenant_id: trustedTenantId };
  for (const key of required) {
    if (!Object.hasOwn(prepared, key)) {
      throw new TypeError(`Capability input is missing required field '${key}'.`);
    }
  }
  for (const [key, value] of Object.entries(prepared)) {
    const propertySchema = properties[key];
    if (propertySchema) validateProperty(value, propertySchema, key);
  }
  return Object.freeze(prepared);
}

/**
 * Conservative policy descriptor for future execution handlers.
 * No risk tier is executable until the dispatcher and approval/audit layers exist.
 */
export function evaluateCapabilityRisk(record) {
  if (!record || typeof record.risk_tier !== "string") {
    throw new TypeError("A verified capability record is required.");
  }
  const elevatedRisk = record.risk_tier !== "read";
  const requiresApproval = elevatedRisk || record.requires_approval === true;
  return Object.freeze({
    riskTier: record.risk_tier,
    requiresApproval,
    executionAllowed: false,
    reason: "execution_runtime_not_available",
  });
}
