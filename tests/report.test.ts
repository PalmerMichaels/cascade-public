import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createCascadeReport, renderReport } from "../src/report";
import { CascadeSeed } from "../src/types";

const seed: CascadeSeed = {
  generatedAt: "2026-01-15T09:00:00.000Z",
  organization: {
    name: "Synthetic Org",
    description: "Synthetic-only test organization"
  },
  stages: [
    {
      id: "shape",
      label: "Shape",
      order: 1,
      exitCriteria: ["Scoped"]
    },
    {
      id: "launch",
      label: "Launch",
      order: 2,
      exitCriteria: ["Ready"]
    }
  ],
  resources: [
    {
      id: "owner-one",
      name: "Owner One",
      capacityPoints: 4
    }
  ],
  workItems: [
    {
      id: "item-one",
      title: "High readiness work",
      ownerId: "owner-one",
      stageId: "shape",
      priority: 5,
      effortPoints: 2,
      risk: 0.1,
      blockedBy: [],
      tags: ["shape"]
    },
    {
      id: "item-two",
      title: "Blocked launch work",
      ownerId: "owner-one",
      stageId: "launch",
      priority: 4,
      effortPoints: 4,
      risk: 0.5,
      blockedBy: ["item-one"],
      tags: ["launch"]
    }
  ]
};

describe("createCascadeReport", () => {
  it("creates deterministic stage, load, and recommendation output", () => {
    const report = createCascadeReport(seed);

    assert.equal(report.organizationName, "Synthetic Org");
    assert.equal(report.ownerLoads[0].assignedPoints, 6);
    assert.equal(report.ownerLoads[0].utilization, 1.5);
    assert.equal(report.stageSummaries.length, 2);
    assert.equal(report.stageSummaries[1].blockedCount, 1);
    assert.ok(report.recommendedActions.some((action) => action.includes("Clear blockers")));
    assert.ok(report.recommendedActions.some((action) => action.includes("Rebalance Owner One")));
  });

  it("renders the clean-room disclaimer", () => {
    const output = renderReport(createCascadeReport(seed));

    assert.match(output, /Cascade Public Readiness Report/);
    assert.match(output, /clean-room demo only/);
    assert.match(output, /not for regulated medical, financial, legal, compliance, or production operational decisions/);
  });
});
