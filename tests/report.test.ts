import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createKnowledgeReport, renderReport } from "../src/report";
import { CascadeSeed } from "../src/types";

const seed: CascadeSeed = {
  generatedAt: "2026-01-15T09:00:00.000Z",
  workspace: {
    id: "ws-test",
    name: "Synthetic Workspace",
    description: "Synthetic-only workspace"
  },
  connectors: [
    {
      id: "conn-drive",
      kind: "drive",
      displayName: "Mock Drive",
      status: "connected",
      mocked: true
    },
    {
      id: "conn-wiki",
      kind: "wiki",
      displayName: "Mock Wiki",
      status: "needs_attention",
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
      id: "doc-brief",
      connectorId: "conn-drive",
      title: "Synthetic Cited Brief",
      source: "mock-drive://brief",
      classification: "synthetic",
      status: "indexed",
      body: "The cited brief separates assumptions from facts and names an owner.",
      citations: [
        {
          id: "cite-brief",
          label: "Brief, paragraph 1"
        }
      ]
    },
    {
      id: "doc-queued",
      connectorId: "conn-wiki",
      title: "Queued Evidence",
      source: "mock-wiki://queued",
      classification: "synthetic",
      status: "queued",
      body: "Queued synthetic evidence.",
      citations: [
        {
          id: "cite-queued",
          label: "Queued, paragraph 1"
        }
      ]
    }
  ],
  queries: [
    {
      id: "qry-brief",
      question: "How should the team write a cited brief?",
      requiredCitationIds: ["cite-brief"],
      expectedTerms: ["cited brief", "assumptions", "owner"],
      confidenceThreshold: 0.95,
      reviewFlags: ["executive-facing"]
    }
  ],
  tasks: [
    {
      id: "task-open",
      title: "Resolve wiki attention",
      status: "in_progress",
      ownerUserId: "user-analyst",
      relatedDocumentIds: ["doc-queued"]
    }
  ],
  approvals: [
    {
      id: "approval-brief",
      queryId: "qry-brief",
      requestedByUserId: "user-analyst",
      reviewerUserId: "user-reviewer",
      status: "pending_review",
      notes: "Synthetic review gate."
    }
  ],
  auditEvents: [
    {
      id: "audit-brief",
      actorUserId: "user-analyst",
      action: "cited_answer_generated",
      targetId: "qry-brief",
      timestamp: "2026-01-15T09:00:00.000Z"
    }
  ]
};

describe("createKnowledgeReport", () => {
  it("creates ingestion, retrieval, citation, and task summaries", () => {
    const report = createKnowledgeReport(seed);

    assert.equal(report.workspaceName, "Synthetic Workspace");
    assert.equal(report.ingestionSummaries[0].indexedDocuments, 1);
    assert.equal(report.ingestionSummaries[1].queuedDocuments, 1);
    assert.equal(report.answers[0].citations[0].id, "cite-brief");
    assert.equal(report.answers[0].unsupportedTerms.length, 0);
    assert.equal(report.answers[0].reviewRequired, true);
    assert.equal(report.approvalSummary.pendingReview, 1);
    assert.equal(report.auditEventCount, 1);
    assert.equal(report.taskSummary.inProgress, 1);
    assert.ok(report.recommendedActions.some((action) => action.includes("Mock Wiki")));
    assert.ok(report.recommendedActions.some((action) => action.includes("reviewer approval")));
  });

  it("renders clean-room and no-accuracy-guarantee disclaimers", () => {
    const output = renderReport(createKnowledgeReport(seed));

    assert.match(output, /Cascade Public Enterprise Knowledge Report/);
    assert.match(output, /Confidence: /);
    assert.match(output, /Role-Aware Approvals and Audit/);
    assert.match(output, /Citations: Brief, paragraph 1/);
    assert.match(output, /no proprietary documents, real connectors, credentials, private datasets/);
    assert.match(output, /not accuracy guarantees/);
  });
});
