import { CascadeSeed, ValidationResult } from "./types";

const connectorKinds = new Set(["drive", "chat", "wiki", "ticketing"]);
const connectorStatuses = new Set(["connected", "needs_attention", "disabled"]);
const documentStatuses = new Set(["indexed", "queued", "failed"]);
const taskStatuses = new Set(["todo", "in_progress", "done"]);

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
  requireArray(input.documents, "documents", errors);
  requireArray(input.queries, "queries", errors);
  requireArray(input.tasks, "tasks", errors);

  if (
    !Array.isArray(input.connectors) ||
    !Array.isArray(input.documents) ||
    !Array.isArray(input.queries) ||
    !Array.isArray(input.tasks)
  ) {
    return { ok: false, errors };
  }

  const connectorIds = validateConnectors(input.connectors, errors);
  const documentIds = validateDocuments(input.documents, connectorIds, errors);
  const citationIds = collectCitationIds(input.documents);
  validateQueries(input.queries, citationIds, errors);
  validateTasks(input.tasks, documentIds, errors);

  return { ok: errors.length === 0, errors };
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

function validateQueries(queries: unknown[], citationIds: Set<string>, errors: string[]): void {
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

    if (Array.isArray(query.requiredCitationIds)) {
      query.requiredCitationIds.forEach((citationId, citationIndex) => {
        if (typeof citationId === "string" && !citationIds.has(citationId)) {
          errors.push(`${path}.requiredCitationIds[${citationIndex}] references unknown citation '${citationId}'`);
        }
      });
    }
  });
}

function validateTasks(tasks: unknown[], documentIds: Set<string>, errors: string[]): void {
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
    requireString(task.owner, `${path}.owner`, errors);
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

function requireEnum(value: unknown, path: string, allowed: Set<string>, errors: string[]): void {
  if (typeof value !== "string" || !allowed.has(value)) {
    errors.push(`${path} must be one of: ${[...allowed].join(", ")}`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
