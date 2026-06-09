import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CascadeSeed } from "../src/types";
import { validateSeed } from "../src/validation";

const validSeed: CascadeSeed = {
  generatedAt: "2026-01-15T09:00:00.000Z",
  organization: {
    name: "Synthetic Org",
    description: "Synthetic-only test organization"
  },
  stages: [
    {
      id: "one",
      label: "One",
      order: 1,
      exitCriteria: ["Ready"]
    }
  ],
  resources: [
    {
      id: "owner-one",
      name: "Owner One",
      capacityPoints: 8
    }
  ],
  workItems: [
    {
      id: "item-one",
      title: "Validated work",
      ownerId: "owner-one",
      stageId: "one",
      priority: 3,
      effortPoints: 2,
      risk: 0.2,
      blockedBy: [],
      tags: ["test"]
    }
  ]
};

describe("validateSeed", () => {
  it("accepts a valid seed", () => {
    assert.deepEqual(validateSeed(validSeed), { ok: true, errors: [] });
  });

  it("rejects unknown stage and owner references", () => {
    const invalid: CascadeSeed = {
      ...validSeed,
      workItems: [
        {
          ...validSeed.workItems[0],
          ownerId: "missing-owner",
          stageId: "missing-stage"
        }
      ]
    };

    const result = validateSeed(invalid);
    assert.equal(result.ok, false);
    assert.match(result.errors.join("\n"), /unknown resource 'missing-owner'/);
    assert.match(result.errors.join("\n"), /unknown stage 'missing-stage'/);
  });

  it("rejects self-blocking work items", () => {
    const invalid: CascadeSeed = {
      ...validSeed,
      workItems: [
        {
          ...validSeed.workItems[0],
          blockedBy: ["item-one"]
        }
      ]
    };

    const result = validateSeed(invalid);
    assert.equal(result.ok, false);
    assert.match(result.errors.join("\n"), /cannot reference itself/);
  });
});
