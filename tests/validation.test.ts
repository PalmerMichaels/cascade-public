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
      expectedTerms: ["cited brief"]
    }
  ],
  tasks: [
    {
      id: "task-test",
      title: "Review synthetic brief",
      status: "todo",
      owner: "Ava Synthetic",
      relatedDocumentIds: ["doc-test"]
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
});
