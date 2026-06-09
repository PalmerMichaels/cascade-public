export type ConnectorKind = "drive" | "chat" | "wiki" | "ticketing";
export type ConnectorStatus = "connected" | "needs_attention" | "disabled";
export type DocumentStatus = "indexed" | "queued" | "failed";
export type TaskStatus = "todo" | "in_progress" | "done";

export interface CascadeSeed {
  generatedAt: string;
  workspace: Workspace;
  connectors: Connector[];
  documents: KnowledgeDocument[];
  queries: KnowledgeQuery[];
  tasks: WorkspaceTask[];
}

export interface Workspace {
  id: string;
  name: string;
  description: string;
}

export interface Connector {
  id: string;
  kind: ConnectorKind;
  displayName: string;
  status: ConnectorStatus;
  mocked: boolean;
}

export interface KnowledgeDocument {
  id: string;
  connectorId: string;
  title: string;
  source: string;
  classification: "synthetic";
  status: DocumentStatus;
  body: string;
  citations: Citation[];
}

export interface Citation {
  id: string;
  label: string;
}

export interface KnowledgeQuery {
  id: string;
  question: string;
  requiredCitationIds: string[];
  expectedTerms: string[];
}

export interface WorkspaceTask {
  id: string;
  title: string;
  status: TaskStatus;
  owner: string;
  relatedDocumentIds: string[];
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

export interface IngestionSummary {
  connectorId: string;
  connectorName: string;
  connectorStatus: ConnectorStatus;
  indexedDocuments: number;
  queuedDocuments: number;
  failedDocuments: number;
}

export interface RetrievedDocument {
  document: KnowledgeDocument;
  score: number;
  matchedTerms: string[];
}

export interface CitedAnswer {
  queryId: string;
  question: string;
  answer: string;
  citations: Citation[];
  retrievedDocuments: RetrievedDocument[];
  unsupportedTerms: string[];
}

export interface TaskSummary {
  todo: number;
  inProgress: number;
  done: number;
}

export interface KnowledgeReport {
  workspaceName: string;
  generatedAt: string;
  ingestionSummaries: IngestionSummary[];
  answers: CitedAnswer[];
  taskSummary: TaskSummary;
  recommendedActions: string[];
}
