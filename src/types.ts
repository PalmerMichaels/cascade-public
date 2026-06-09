export interface CascadeSeed {
  generatedAt: string;
  organization: Organization;
  stages: Stage[];
  resources: Resource[];
  workItems: WorkItem[];
}

export interface Organization {
  name: string;
  description: string;
}

export interface Stage {
  id: string;
  label: string;
  order: number;
  exitCriteria: string[];
}

export interface Resource {
  id: string;
  name: string;
  capacityPoints: number;
}

export interface WorkItem {
  id: string;
  title: string;
  ownerId: string;
  stageId: string;
  priority: number;
  effortPoints: number;
  risk: number;
  blockedBy: string[];
  tags: string[];
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

export interface OwnerLoad {
  ownerId: string;
  ownerName: string;
  capacityPoints: number;
  assignedPoints: number;
  utilization: number;
}

export interface WorkItemScore {
  item: WorkItem;
  score: number;
  blockerCount: number;
  ownerUtilization: number;
}

export interface StageSummary {
  stage: Stage;
  itemCount: number;
  averageScore: number;
  blockedCount: number;
}

export interface CascadeReport {
  organizationName: string;
  generatedAt: string;
  overallScore: number;
  ownerLoads: OwnerLoad[];
  stageSummaries: StageSummary[];
  workItemScores: WorkItemScore[];
  recommendedActions: string[];
}
