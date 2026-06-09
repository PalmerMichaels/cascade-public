import { CascadeSeed, ValidationResult } from "./types";

export function validateSeed(input: unknown): ValidationResult {
  const errors: string[] = [];

  if (!isRecord(input)) {
    return { ok: false, errors: ["seed must be a JSON object"] };
  }

  requireString(input.generatedAt, "generatedAt", errors);
  if (typeof input.generatedAt === "string" && Number.isNaN(Date.parse(input.generatedAt))) {
    errors.push("generatedAt must be an ISO-compatible date string");
  }

  if (!isRecord(input.organization)) {
    errors.push("organization must be an object");
  } else {
    requireString(input.organization.name, "organization.name", errors);
    requireString(input.organization.description, "organization.description", errors);
  }

  requireArray(input.stages, "stages", errors);
  requireArray(input.resources, "resources", errors);
  requireArray(input.workItems, "workItems", errors);

  if (!Array.isArray(input.stages) || !Array.isArray(input.resources) || !Array.isArray(input.workItems)) {
    return { ok: false, errors };
  }

  validateStages(input.stages, errors);
  validateResources(input.resources, errors);
  validateWorkItems(input.workItems, input.stages, input.resources, errors);

  return { ok: errors.length === 0, errors };
}

export function assertValidSeed(input: unknown): asserts input is CascadeSeed {
  const result = validateSeed(input);
  if (!result.ok) {
    throw new Error(`Invalid Cascade seed data:\n${result.errors.map((error) => `- ${error}`).join("\n")}`);
  }
}

function validateStages(stages: unknown[], errors: string[]): void {
  const ids = new Set<string>();
  const orders = new Set<number>();

  if (stages.length === 0) {
    errors.push("stages must contain at least one stage");
  }

  stages.forEach((stage, index) => {
    const path = `stages[${index}]`;
    if (!isRecord(stage)) {
      errors.push(`${path} must be an object`);
      return;
    }

    requireString(stage.id, `${path}.id`, errors);
    requireString(stage.label, `${path}.label`, errors);
    requireInteger(stage.order, `${path}.order`, errors, { min: 1 });
    requireStringArray(stage.exitCriteria, `${path}.exitCriteria`, errors, { minLength: 1 });

    if (typeof stage.id === "string") {
      if (ids.has(stage.id)) {
        errors.push(`${path}.id duplicates stage id '${stage.id}'`);
      }
      ids.add(stage.id);
    }

    if (typeof stage.order === "number" && Number.isInteger(stage.order)) {
      if (orders.has(stage.order)) {
        errors.push(`${path}.order duplicates order ${stage.order}`);
      }
      orders.add(stage.order);
    }
  });
}

function validateResources(resources: unknown[], errors: string[]): void {
  const ids = new Set<string>();

  if (resources.length === 0) {
    errors.push("resources must contain at least one resource");
  }

  resources.forEach((resource, index) => {
    const path = `resources[${index}]`;
    if (!isRecord(resource)) {
      errors.push(`${path} must be an object`);
      return;
    }

    requireString(resource.id, `${path}.id`, errors);
    requireString(resource.name, `${path}.name`, errors);
    requireInteger(resource.capacityPoints, `${path}.capacityPoints`, errors, { min: 1 });

    if (typeof resource.id === "string") {
      if (ids.has(resource.id)) {
        errors.push(`${path}.id duplicates resource id '${resource.id}'`);
      }
      ids.add(resource.id);
    }
  });
}

function validateWorkItems(workItems: unknown[], stages: unknown[], resources: unknown[], errors: string[]): void {
  const stageIds = new Set(
    stages.filter(isRecord).map((stage) => stage.id).filter((id): id is string => typeof id === "string")
  );
  const resourceIds = new Set(
    resources.filter(isRecord).map((resource) => resource.id).filter((id): id is string => typeof id === "string")
  );
  const workItemIds = new Set<string>();

  if (workItems.length === 0) {
    errors.push("workItems must contain at least one work item");
  }

  workItems.forEach((item, index) => {
    const path = `workItems[${index}]`;
    if (!isRecord(item)) {
      errors.push(`${path} must be an object`);
      return;
    }

    requireString(item.id, `${path}.id`, errors);
    requireString(item.title, `${path}.title`, errors);
    requireString(item.ownerId, `${path}.ownerId`, errors);
    requireString(item.stageId, `${path}.stageId`, errors);
    requireInteger(item.priority, `${path}.priority`, errors, { min: 1, max: 5 });
    requireInteger(item.effortPoints, `${path}.effortPoints`, errors, { min: 1 });
    requireNumber(item.risk, `${path}.risk`, errors, { min: 0, max: 1 });
    requireStringArray(item.blockedBy, `${path}.blockedBy`, errors);
    requireStringArray(item.tags, `${path}.tags`, errors);

    if (typeof item.id === "string") {
      if (workItemIds.has(item.id)) {
        errors.push(`${path}.id duplicates work item id '${item.id}'`);
      }
      workItemIds.add(item.id);
    }

    if (typeof item.ownerId === "string" && !resourceIds.has(item.ownerId)) {
      errors.push(`${path}.ownerId references unknown resource '${item.ownerId}'`);
    }

    if (typeof item.stageId === "string" && !stageIds.has(item.stageId)) {
      errors.push(`${path}.stageId references unknown stage '${item.stageId}'`);
    }
  });

  workItems.forEach((item, index) => {
    const path = `workItems[${index}]`;
    if (!isRecord(item) || !Array.isArray(item.blockedBy)) {
      return;
    }

    item.blockedBy.forEach((blockerId, blockerIndex) => {
      if (typeof blockerId !== "string") {
        return;
      }
      if (!workItemIds.has(blockerId)) {
        errors.push(`${path}.blockedBy[${blockerIndex}] references unknown work item '${blockerId}'`);
      }
      if (typeof item.id === "string" && blockerId === item.id) {
        errors.push(`${path}.blockedBy[${blockerIndex}] cannot reference itself`);
      }
    });
  });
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

function requireInteger(
  value: unknown,
  path: string,
  errors: string[],
  options: { min?: number; max?: number } = {}
): void {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    errors.push(`${path} must be an integer`);
    return;
  }

  enforceRange(value, path, errors, options);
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

  enforceRange(value, path, errors, options);
}

function enforceRange(value: number, path: string, errors: string[], options: { min?: number; max?: number }): void {
  if (options.min !== undefined && value < options.min) {
    errors.push(`${path} must be greater than or equal to ${options.min}`);
  }
  if (options.max !== undefined && value > options.max) {
    errors.push(`${path} must be less than or equal to ${options.max}`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
