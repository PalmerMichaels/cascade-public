import { CascadeSeed, ValidationResult } from "./types";

const connectorKinds = new Set(["drive", "chat", "wiki", "ticketing"]);
const connectorStatuses = new Set(["connected", "needs_attention", "disabled"]);
const documentStatuses = new Set(["indexed", "queued", "failed"]);
const taskStatuses = new Set(["todo", "in_progress", "done"]);
const workspaceRoles = new Set(["analyst", "reviewer", "approver"]);
const approvalStatuses = new Set(["pending_review", "approved", "changes_requested"]);

export function validateSeed(input: unknown): ValidationResult {
  const errors: string[] = [];

  if (!isRecord(input)) {
    return { ok: false, errors: ["seed must be a JSON object"] };
  }

  requireString(input.generatedAt, "generatedAt", errors);
  if (typeof input.generatedAt === "string" && Number.isNaN(Date.parse(input.generatedAt))) {
    errors.push("generatedAt must be an ISO-compatible date string");
  }

  validateWorkspace(input.workspace, errors);
  requireArray(input.connectors, "connectors", errors);
  requireArray(input.users, "users", errors);
  requireArray(input.documents, "documents", errors);
  requireArray(input.queries, "queries", errors);
  requireArray(input.tasks, "tasks", errors);
  requireArray(input.approvals, "approvals", errors);
  requireArray(input.auditEvents, "auditEvents", errors);

  if (
    !Array.isArray(input.connectors) ||
    !Array.isArray(input.users) ||
    !Array.isArray(input.documents) ||
    !Array.isArray(input.queries) ||
    !Array.isArray(input.tasks) ||
    !Array.isArray(input.approvals) ||
    !Array.isArray(input.auditEvents)
  ) {
    return { ok: false, errors };
  }

  const connectorIds = validateConnectors(input.connectors, errors);
  const userIds = validateUsers(input.users, errors);
  const documentIds = validateDocuments(input.documents, connectorIds, errors);
  const citationIds = collectCitationIds(input.documents);
  const queryIds = validateQueries(input.queries, citationIds, errors);
  validateTasks(input.tasks, documentIds, userIds, errors);
  const approvalIds = validateApprovals(input.approvals, queryIds, userIds, input.users, errors);
  validateAuditEvents(input.auditEvents, userIds, new Set([...connectorIds, ...documentIds, ...queryIds, ...approvalIds]), errors);

  return { ok: errors.length === 0, errors };
}

function validateUsers(users: unknown[], errors: string[]): Set<string> {
  const ids = new Set<string>();
  if (users.length === 0) {
    errors.push("users must contain at least one synthetic workspace user");
  }

  users.forEach((user, index) => {
    const path = `users[${index}]`;
    if (!isRecord(user)) {
      errors.push(`${path} must be an object`);
      return;
    }
    requireUniqueStringId(user.id, `${path}.id`, ids, errors);
    requireString(user.name, `${path}.name`, errors);
    requireEnum(user.role, `${path}.role`, workspaceRoles, errors);
  });

  return ids;
}

export function assertValidSeed(input: unknown): asserts input is CascadeSeed {
  const result = validateSeed(input);
  if (!result.ok) {
    throw new Error(`Invalid Cascade seed data:\n${result.errors.map((error) => `- ${error}`).join("\n")}`);
  }
}

function validateWorkspace(value: unknown, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push("workspace must be an object");
    return;
  }

  requireString(value.id, "workspace.id", errors);
  requireString(value.name, "workspace.name", errors);
  requireString(value.description, "workspace.description", errors);
}

function validateConnectors(connectors: unknown[], errors: string[]): Set<string> {
  const ids = new Set<string>();
  if (connectors.length === 0) {
    errors.push("connectors must contain at least one mocked connector");
  }

  connectors.forEach((connector, index) => {
    const path = `connectors[${index}]`;
    if (!isRecord(connector)) {
      errors.push(`${path} must be an object`);
      return;
    }

    requireUniqueStringId(connector.id, `${path}.id`, ids, errors);
    requireEnum(connector.kind, `${path}.kind`, connectorKinds, errors);
    requireString(connector.displayName, `${path}.displayName`, errors);
    requireEnum(connector.status, `${path}.status`, connectorStatuses, errors);
    if (connector.mocked !== true) {
      errors.push(`${path}.mocked must be true; real connectors and credentials are out of scope`);
    }
  });

  return ids;
}

function validateDocuments(documents: unknown[], connectorIds: Set<string>, errors: string[]): Set<string> {
  const ids = new Set<string>();
  const citationIds = new Set<string>();
  if (documents.length === 0) {
    errors.push("documents must contain at least one synthetic document");
  }

  documents.forEach((document, index) => {
    const path = `documents[${index}]`;
    if (!isRecord(document)) {
      errors.push(`${path} must be an object`);
      return;
    }

    requireUniqueStringId(document.id, `${path}.id`, ids, errors);
    requireString(document.connectorId, `${path}.connectorId`, errors);
    if (typeof document.connectorId === "string" && !connectorIds.has(document.connectorId)) {
      errors.push(`${path}.connectorId references unknown connector '${document.connectorId}'`);
    }
    requireString(document.title, `${path}.title`, errors);
    requireString(document.source, `${path}.source`, errors);
    if (typeof document.source === "string" && !document.source.startsWith("mock-")) {
      errors.push(`${path}.source must use a mock-* source URI`);
    }
    if (document.classification !== "synthetic") {
      errors.push(`${path}.classification must be 'synthetic'`);
    }
    requireEnum(document.status, `${path}.status`, documentStatuses, errors);
    requireString(document.body, `${path}.body`, errors);
    validateCitations(document.citations, `${path}.citations`, citationIds, errors);
  });

  return ids;
}

function validateCitations(value: unknown, path: string, citationIds: Set<string>, errors: string[]): void {
  if (!Array.isArray(value)) {
    errors.push(`${path} must be an array`);
    return;
  }
  if (value.length === 0) {
    errors.push(`${path} must contain at least one citation`);
  }

  value.forEach((citation, index) => {
    const citationPath = `${path}[${index}]`;
    if (!isRecord(citation)) {
      errors.push(`${citationPath} must be an object`);
      return;
    }
    requireUniqueStringId(citation.id, `${citationPath}.id`, citationIds, errors);
    requireString(citation.label, `${citationPath}.label`, errors);
  });
}

function validateQueries(queries: unknown[], citationIds: Set<string>, errors: string[]): Set<string> {
  const ids = new Set<string>();
  if (queries.length === 0) {
    errors.push("queries must contain at least one synthetic query");
  }

  queries.forEach((query, index) => {
    const path = `queries[${index}]`;
    if (!isRecord(query)) {
      errors.push(`${path} must be an object`);
      return;
    }

    requireUniqueStringId(query.id, `${path}.id`, ids, errors);
    requireString(query.question, `${path}.question`, errors);
    requireStringArray(query.requiredCitationIds, `${path}.requiredCitationIds`, errors, { minLength: 1 });
    requireStringArray(query.expectedTerms, `${path}.expectedTerms`, errors, { minLength: 1 });
    requireNumber(query.confidenceThreshold, `${path}.confidenceThreshold`, errors, { min: 0, max: 1 });
    requireStringArray(query.reviewFlags, `${path}.reviewFlags`, errors);

    if (Array.isArray(query.requiredCitationIds)) {
      query.requiredCitationIds.forEach((citationId, citationIndex) => {
        if (typeof citationId === "string" && !citationIds.has(citationId)) {
          errors.push(`${path}.requiredCitationIds[${citationIndex}] references unknown citation '${citationId}'`);
        }
      });
    }
  });

  return ids;
}

function validateTasks(tasks: unknown[], documentIds: Set<string>, userIds: Set<string>, errors: string[]): void {
  const ids = new Set<string>();
  tasks.forEach((task, index) => {
    const path = `tasks[${index}]`;
    if (!isRecord(task)) {
      errors.push(`${path} must be an object`);
      return;
    }

    requireUniqueStringId(task.id, `${path}.id`, ids, errors);
    requireString(task.title, `${path}.title`, errors);
    requireEnum(task.status, `${path}.status`, taskStatuses, errors);
    requireString(task.ownerUserId, `${path}.ownerUserId`, errors);
    if (typeof task.ownerUserId === "string" && !userIds.has(task.ownerUserId)) {
      errors.push(`${path}.ownerUserId references unknown user '${task.ownerUserId}'`);
    }
    requireStringArray(task.relatedDocumentIds, `${path}.relatedDocumentIds`, errors);

    if (Array.isArray(task.relatedDocumentIds)) {
      task.relatedDocumentIds.forEach((documentId, documentIndex) => {
        if (typeof documentId === "string" && !documentIds.has(documentId)) {
          errors.push(`${path}.relatedDocumentIds[${documentIndex}] references unknown document '${documentId}'`);
        }
      });
    }
  });
}

function validateApprovals(
  approvals: unknown[],
  queryIds: Set<string>,
  userIds: Set<string>,
  users: unknown[],
  errors: string[]
): Set<string> {
  const ids = new Set<string>();
  const rolesByUserId = new Map(
    users.filter(isRecord).map((user) => [user.id, user.role]).filter((entry): entry is [string, string] => typeof entry[0] === "string" && typeof entry[1] === "string")
  );

  approvals.forEach((approval, index) => {
    const path = `approvals[${index}]`;
    if (!isRecord(approval)) {
      errors.push(`${path} must be an object`);
      return;
    }
    requireUniqueStringId(approval.id, `${path}.id`, ids, errors);
    requireString(approval.queryId, `${path}.queryId`, errors);
    if (typeof approval.queryId === "string" && !queryIds.has(approval.queryId)) {
      errors.push(`${path}.queryId references unknown query '${approval.queryId}'`);
    }
    requireString(approval.requestedByUserId, `${path}.requestedByUserId`, errors);
    if (typeof approval.requestedByUserId === "string" && !userIds.has(approval.requestedByUserId)) {
      errors.push(`${path}.requestedByUserId references unknown user '${approval.requestedByUserId}'`);
    }
    requireString(approval.reviewerUserId, `${path}.reviewerUserId`, errors);
    if (typeof approval.reviewerUserId === "string" && !userIds.has(approval.reviewerUserId)) {
      errors.push(`${path}.reviewerUserId references unknown user '${approval.reviewerUserId}'`);
    }
    if (typeof approval.reviewerUserId === "string") {
      const role = rolesByUserId.get(approval.reviewerUserId);
      if (role !== "reviewer" && role !== "approver") {
        errors.push(`${path}.reviewerUserId must reference a reviewer or approver role`);
      }
    }
    requireEnum(approval.status, `${path}.status`, approvalStatuses, errors);
    requireString(approval.notes, `${path}.notes`, errors);
  });

  return ids;
}

function validateAuditEvents(auditEvents: unknown[], userIds: Set<string>, targetIds: Set<string>, errors: string[]): void {
  const ids = new Set<string>();
  auditEvents.forEach((event, index) => {
    const path = `auditEvents[${index}]`;
    if (!isRecord(event)) {
      errors.push(`${path} must be an object`);
      return;
    }
    requireUniqueStringId(event.id, `${path}.id`, ids, errors);
    requireString(event.actorUserId, `${path}.actorUserId`, errors);
    if (typeof event.actorUserId === "string" && !userIds.has(event.actorUserId)) {
      errors.push(`${path}.actorUserId references unknown user '${event.actorUserId}'`);
    }
    requireString(event.action, `${path}.action`, errors);
    requireString(event.targetId, `${path}.targetId`, errors);
    if (typeof event.targetId === "string" && !targetIds.has(event.targetId)) {
      errors.push(`${path}.targetId references unknown audit target '${event.targetId}'`);
    }
    requireString(event.timestamp, `${path}.timestamp`, errors);
    if (typeof event.timestamp === "string" && Number.isNaN(Date.parse(event.timestamp))) {
      errors.push(`${path}.timestamp must be an ISO-compatible date string`);
    }
  });
}

function collectCitationIds(documents: unknown[]): Set<string> {
  const ids = new Set<string>();
  documents.filter(isRecord).forEach((document) => {
    if (!Array.isArray(document.citations)) {
      return;
    }
    document.citations.filter(isRecord).forEach((citation) => {
      if (typeof citation.id === "string") {
        ids.add(citation.id);
      }
    });
  });
  return ids;
}

function requireUniqueStringId(value: unknown, path: string, ids: Set<string>, errors: string[]): void {
  requireString(value, path, errors);
  if (typeof value !== "string") {
    return;
  }
  if (ids.has(value)) {
    errors.push(`${path} duplicates id '${value}'`);
  }
  ids.add(value);
}

function requireString(value: unknown, path: string, errors: string[]): void {
  if (typeof value !== "string" || value.trim().length === 0) {
    errors.push(`${path} must be a non-empty string`);
  }
}

function requireArray(value: unknown, path: string, errors: string[]): void {
  if (!Array.isArray(value)) {
    errors.push(`${path} must be an array`);
  }
}

function requireStringArray(
  value: unknown,
  path: string,
  errors: string[],
  options: { minLength?: number } = {}
): void {
  if (!Array.isArray(value)) {
    errors.push(`${path} must be an array of strings`);
    return;
  }

  if (options.minLength !== undefined && value.length < options.minLength) {
    errors.push(`${path} must contain at least ${options.minLength} value(s)`);
  }

  value.forEach((entry, index) => {
    if (typeof entry !== "string" || entry.trim().length === 0) {
      errors.push(`${path}[${index}] must be a non-empty string`);
    }
  });
}

function requireNumber(
  value: unknown,
  path: string,
  errors: string[],
  options: { min?: number; max?: number } = {}
): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    errors.push(`${path} must be a finite number`);
    return;
  }
  if (options.min !== undefined && value < options.min) {
    errors.push(`${path} must be greater than or equal to ${options.min}`);
  }
  if (options.max !== undefined && value > options.max) {
    errors.push(`${path} must be less than or equal to ${options.max}`);
  }
}

function requireEnum(value: unknown, path: string, allowed: Set<string>, errors: string[]): void {
  if (typeof value !== "string" || !allowed.has(value)) {
    errors.push(`${path} must be one of: ${[...allowed].join(", ")}`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
