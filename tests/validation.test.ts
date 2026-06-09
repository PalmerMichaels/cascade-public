import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CascadeSeed } from "../src/types";
import { validateSeed } from "../src/validation";

const validSeed: CascadeSeed = {
  generatedAt: "2026-01-15T09:00:00.000Z",
  workspace: {
    id: "ws-test",
    name: "Synthetic Workspace",
    description: "Synthetic-only workspace"
  },
  connectors: [
    {
      id: "conn-test",
      kind: "drive",
      displayName: "Mock Drive",
      status: "connected",
      mocked: true
    }
  ],
  users: [
    {
      id: "user-analyst",
      name: "Ava Synthetic",
      role: "analyst"
    },
    {
      id: "user-reviewer",
      name: "Ben Synthetic",
      role: "reviewer"
    }
  ],
  documents: [
    {
      id: "doc-test",
      connectorId: "conn-test",
      title: "Synthetic Brief",
      source: "mock-drive://brief",
      classification: "synthetic",
      status: "indexed",
      body: "Synthetic evidence for a cited brief.",
      citations: [
        {
          id: "cite-test",
          label: "Synthetic Brief, paragraph 1"
        }
      ]
    }
  ],
  queries: [
    {
      id: "qry-test",
      question: "What evidence supports the brief?",
      requiredCitationIds: ["cite-test"],
      expectedTerms: ["cited brief"],
      confidenceThreshold: 0.75,
      reviewFlags: ["synthetic-review"]
    }
  ],
  tasks: [
    {
      id: "task-test",
      title: "Review synthetic brief",
      status: "todo",
      ownerUserId: "user-analyst",
      relatedDocumentIds: ["doc-test"]
    }
  ],
  approvals: [
    {
      id: "approval-test",
      queryId: "qry-test",
      requestedByUserId: "user-analyst",
      reviewerUserId: "user-reviewer",
      status: "pending_review",
      notes: "Synthetic reviewer approval required."
    }
  ],
  auditEvents: [
    {
      id: "audit-test",
      actorUserId: "user-analyst",
      action: "cited_answer_generated",
      targetId: "qry-test",
      timestamp: "2026-01-15T09:00:00.000Z"
    }
  ]
};

describe("validateSeed", () => {
  it("accepts a valid synthetic enterprise knowledge seed", () => {
    assert.deepEqual(validateSeed(validSeed), { ok: true, errors: [] });
  });

  it("rejects real connector configuration", () => {
    const invalid: CascadeSeed = {
      ...validSeed,
      connectors: [
        {
          ...validSeed.connectors[0],
          mocked: false
        }
      ]
    };

    const result = validateSeed(invalid);
    assert.equal(result.ok, false);
    assert.match(result.errors.join("\n"), /real connectors and credentials are out of scope/);
  });

  it("rejects unknown citations and documents", () => {
    const invalid: CascadeSeed = {
      ...validSeed,
      queries: [
        {
          ...validSeed.queries[0],
          requiredCitationIds: ["missing-citation"]
        }
      ],
      tasks: [
        {
          ...validSeed.tasks[0],
          relatedDocumentIds: ["missing-document"]
        }
      ]
    };

    const result = validateSeed(invalid);
    assert.equal(result.ok, false);
    assert.match(result.errors.join("\n"), /unknown citation 'missing-citation'/);
    assert.match(result.errors.join("\n"), /unknown document 'missing-document'/);
  });

  it("rejects analyst-only approval reviewers", () => {
    const invalid: CascadeSeed = {
      ...validSeed,
      approvals: [
        {
          ...validSeed.approvals[0],
          reviewerUserId: "user-analyst"
        }
      ]
    };

    const result = validateSeed(invalid);
    assert.equal(result.ok, false);
    assert.match(result.errors.join("\n"), /must reference a reviewer or approver role/);
  });

  it("rejects invalid confidence thresholds and audit targets", () => {
    const invalid: CascadeSeed = {
      ...validSeed,
      queries: [
        {
          ...validSeed.queries[0],
          confidenceThreshold: 1.5
        }
      ],
      auditEvents: [
        {
          ...validSeed.auditEvents[0],
          targetId: "missing-target"
        }
      ]
    };

    const result = validateSeed(invalid);
    assert.equal(result.ok, false);
    assert.match(result.errors.join("\n"), /confidenceThreshold must be less than or equal to 1/);
    assert.match(result.errors.join("\n"), /unknown audit target 'missing-target'/);
  });
});
