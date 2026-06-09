import {
  CascadeReport,
  CascadeSeed,
  OwnerLoad,
  StageSummary,
  WorkItem,
  WorkItemScore
} from "./types";

export function createCascadeReport(seed: CascadeSeed): CascadeReport {
  const ownerLoads = calculateOwnerLoads(seed);
  const ownerUtilization = new Map(ownerLoads.map((load) => [load.ownerId, load.utilization]));
  const workItemScores = seed.workItems
    .map((item) => scoreWorkItem(item, ownerUtilization.get(item.ownerId) ?? 0))
    .sort((left, right) => left.score - right.score || right.item.priority - left.item.priority);
  const stageSummaries = seed.stages
    .slice()
    .sort((left, right) => left.order - right.order)
    .map((stage) => summarizeStage(stage.id, seed, workItemScores));
  const overallScore = roundScore(average(workItemScores.map((score) => score.score)));

  return {
    organizationName: seed.organization.name,
    generatedAt: seed.generatedAt,
    overallScore,
    ownerLoads,
    stageSummaries,
    workItemScores,
    recommendedActions: createRecommendedActions(ownerLoads, workItemScores)
  };
}

export function renderReport(report: CascadeReport): string {
  const lines: string[] = [
    `Cascade Public Readiness Report`,
    `Organization: ${report.organizationName}`,
    `Seed generated: ${report.generatedAt}`,
    `Overall readiness: ${report.overallScore}/100`,
    "",
    "Stage Summary"
  ];

  report.stageSummaries.forEach((summary) => {
    lines.push(
      `- ${summary.stage.label}: ${summary.averageScore}/100 across ${summary.itemCount} item(s), ${summary.blockedCount} blocked`
    );
  });

  lines.push("", "Owner Load");
  report.ownerLoads.forEach((load) => {
    lines.push(
      `- ${load.ownerName}: ${load.assignedPoints}/${load.capacityPoints} points (${Math.round(load.utilization * 100)}%)`
    );
  });

  lines.push("", "Lowest Readiness Items");
  report.workItemScores.slice(0, 3).forEach((score) => {
    lines.push(`- ${score.item.title}: ${score.score}/100, priority ${score.item.priority}`);
  });

  lines.push("", "Recommended Actions");
  report.recommendedActions.forEach((action) => {
    lines.push(`- ${action}`);
  });

  lines.push(
    "",
    "Disclaimer: clean-room demo only; not for regulated medical, financial, legal, compliance, or production operational decisions."
  );

  return lines.join("\n");
}

function calculateOwnerLoads(seed: CascadeSeed): OwnerLoad[] {
  return seed.resources.map((resource) => {
    const assignedPoints = seed.workItems
      .filter((item) => item.ownerId === resource.id)
      .reduce((total, item) => total + item.effortPoints, 0);

    return {
      ownerId: resource.id,
      ownerName: resource.name,
      capacityPoints: resource.capacityPoints,
      assignedPoints,
      utilization: assignedPoints / resource.capacityPoints
    };
  });
}

function scoreWorkItem(item: WorkItem, ownerUtilization: number): WorkItemScore {
  const blockerPenalty = item.blockedBy.length * 12;
  const riskPenalty = item.risk * 35;
  const utilizationPenalty = Math.max(0, ownerUtilization - 1) * 18;
  const priorityLift = item.priority * 1.5;
  const score = clamp(roundScore(100 - blockerPenalty - riskPenalty - utilizationPenalty + priorityLift), 0, 100);

  return {
    item,
    score,
    blockerCount: item.blockedBy.length,
    ownerUtilization
  };
}

function summarizeStage(stageId: string, seed: CascadeSeed, workItemScores: WorkItemScore[]): StageSummary {
  const stage = seed.stages.find((candidate) => candidate.id === stageId);
  if (!stage) {
    throw new Error(`Unknown stage '${stageId}'`);
  }

  const stageScores = workItemScores.filter((score) => score.item.stageId === stageId);
  return {
    stage,
    itemCount: stageScores.length,
    averageScore: roundScore(average(stageScores.map((score) => score.score))),
    blockedCount: stageScores.filter((score) => score.blockerCount > 0).length
  };
}

function createRecommendedActions(ownerLoads: OwnerLoad[], workItemScores: WorkItemScore[]): string[] {
  const actions: string[] = [];
  const mostBlocked = workItemScores.find((score) => score.blockerCount > 0);
  const overloaded = ownerLoads.filter((load) => load.utilization > 1).sort((left, right) => right.utilization - left.utilization);
  const lowest = workItemScores[0];

  if (mostBlocked) {
    actions.push(`Clear blockers for '${mostBlocked.item.title}' before advancing downstream work.`);
  }

  overloaded.forEach((load) => {
    actions.push(`Rebalance ${load.ownerName}; assigned load exceeds capacity by ${load.assignedPoints - load.capacityPoints} point(s).`);
  });

  if (lowest) {
    actions.push(`Review '${lowest.item.title}' because it has the lowest readiness score.`);
  }

  if (actions.length === 0) {
    actions.push("No immediate action required for this synthetic scenario.");
  }

  return [...new Set(actions)];
}

function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function roundScore(value: number): number {
  return Math.round(value * 10) / 10;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
