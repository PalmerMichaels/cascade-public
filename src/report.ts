import {
  CascadeSeed,
  Citation,
  CitedAnswer,
  Connector,
  IngestionSummary,
  KnowledgeDocument,
  KnowledgeQuery,
  KnowledgeReport,
  RetrievedDocument,
  TaskSummary
} from "./types";

export function createKnowledgeReport(seed: CascadeSeed): KnowledgeReport {
  const answers = seed.queries.map((query) => answerQuery(seed.documents, query));

  return {
    workspaceName: seed.workspace.name,
    generatedAt: seed.generatedAt,
    ingestionSummaries: seed.connectors.map((connector) => summarizeConnector(connector, seed.documents)),
    answers,
    taskSummary: summarizeTasks(seed),
    recommendedActions: createRecommendedActions(seed, answers)
  };
}

export function renderReport(report: KnowledgeReport): string {
  const lines: string[] = [
    "Cascade Public Enterprise Knowledge Report",
    `Workspace: ${report.workspaceName}`,
    `Seed generated: ${report.generatedAt}`,
    "",
    "Mock Connector Ingestion"
  ];

  report.ingestionSummaries.forEach((summary) => {
    lines.push(
      `- ${summary.connectorName}: ${summary.connectorStatus}; indexed ${summary.indexedDocuments}, queued ${summary.queuedDocuments}, failed ${summary.failedDocuments}`
    );
  });

  lines.push("", "Cited Answers");
  report.answers.forEach((answer) => {
    lines.push(`- ${answer.question}`);
    lines.push(`  ${answer.answer}`);
    lines.push(`  Citations: ${answer.citations.map((citation) => citation.label).join("; ")}`);
    if (answer.unsupportedTerms.length > 0) {
      lines.push(`  Unsupported expected terms: ${answer.unsupportedTerms.join(", ")}`);
    }
  });

  lines.push("", "Workspace Tasks");
  lines.push(
    `- Todo: ${report.taskSummary.todo}; in progress: ${report.taskSummary.inProgress}; done: ${report.taskSummary.done}`
  );

  lines.push("", "Recommended Actions");
  report.recommendedActions.forEach((action) => lines.push(`- ${action}`));

  lines.push(
    "",
    "Disclaimer: clean-room synthetic enterprise knowledge demo only; no proprietary documents, real connectors, credentials, private datasets, or regulated decision support. Outputs are deterministic examples, not accuracy guarantees."
  );

  return lines.join("\n");
}

function summarizeConnector(connector: Connector, documents: KnowledgeDocument[]): IngestionSummary {
  const connectorDocuments = documents.filter((document) => document.connectorId === connector.id);

  return {
    connectorId: connector.id,
    connectorName: connector.displayName,
    connectorStatus: connector.status,
    indexedDocuments: connectorDocuments.filter((document) => document.status === "indexed").length,
    queuedDocuments: connectorDocuments.filter((document) => document.status === "queued").length,
    failedDocuments: connectorDocuments.filter((document) => document.status === "failed").length
  };
}

function answerQuery(documents: KnowledgeDocument[], query: KnowledgeQuery): CitedAnswer {
  const retrievedDocuments = retrieveDocuments(documents, query);
  const citedDocuments = documents.filter((document) =>
    document.citations.some((citation) => query.requiredCitationIds.includes(citation.id))
  );
  const citations = query.requiredCitationIds
    .map((citationId) => findCitation(citedDocuments, citationId))
    .filter((citation): citation is Citation => citation !== undefined);
  const supportText = retrievedDocuments.map((match) => match.document.body.toLowerCase()).join(" ");
  const unsupportedTerms = query.expectedTerms.filter((term) => !supportText.includes(term.toLowerCase()));

  return {
    queryId: query.id,
    question: query.question,
    answer: summarizeRetrievedKnowledge(query, retrievedDocuments),
    citations,
    retrievedDocuments,
    unsupportedTerms
  };
}

function retrieveDocuments(documents: KnowledgeDocument[], query: KnowledgeQuery): RetrievedDocument[] {
  const queryTerms = tokenize(`${query.question} ${query.expectedTerms.join(" ")}`);

  return documents
    .filter((document) => document.status === "indexed")
    .map((document) => {
      const documentTerms = tokenize(`${document.title} ${document.body}`);
      const matchedTerms = [...queryTerms].filter((term) => documentTerms.has(term));

      return {
        document,
        score: matchedTerms.length,
        matchedTerms
      };
    })
    .filter((result) => result.score > 0)
    .sort((left, right) => right.score - left.score || left.document.title.localeCompare(right.document.title))
    .slice(0, 3);
}

function summarizeRetrievedKnowledge(query: KnowledgeQuery, retrievedDocuments: RetrievedDocument[]): string {
  if (retrievedDocuments.length === 0) {
    return "No indexed synthetic knowledge matched this query. Add evidence before producing a brief.";
  }

  const topTitles = retrievedDocuments.map((result) => result.document.title).join("; ");
  const supportedTerms = query.expectedTerms.filter((term) =>
    retrievedDocuments.some((result) => result.document.body.toLowerCase().includes(term.toLowerCase()))
  );

  return `Retrieved ${retrievedDocuments.length} synthetic source(s): ${topTitles}. Distilled guidance: ${supportedTerms.join(", ") || "review cited source notes"}.`;
}

function summarizeTasks(seed: CascadeSeed): TaskSummary {
  return {
    todo: seed.tasks.filter((task) => task.status === "todo").length,
    inProgress: seed.tasks.filter((task) => task.status === "in_progress").length,
    done: seed.tasks.filter((task) => task.status === "done").length
  };
}

function createRecommendedActions(seed: CascadeSeed, answers: CitedAnswer[]): string[] {
  const actions: string[] = [];
  const needsAttention = seed.connectors.filter((connector) => connector.status === "needs_attention");
  const openTasks = seed.tasks.filter((task) => task.status !== "done");
  const unsupported = answers.filter((answer) => answer.unsupportedTerms.length > 0);

  needsAttention.forEach((connector) => {
    actions.push(`Review mocked connector '${connector.displayName}' before relying on newly ingested synthetic notes.`);
  });

  openTasks.forEach((task) => {
    actions.push(`Track workspace task '${task.title}' with owner ${task.owner}.`);
  });

  unsupported.forEach((answer) => {
    actions.push(`Add synthetic evidence for '${answer.question}' covering: ${answer.unsupportedTerms.join(", ")}.`);
  });

  if (actions.length === 0) {
    actions.push("No immediate action required for this synthetic workspace.");
  }

  return [...new Set(actions)];
}

function findCitation(documents: KnowledgeDocument[], citationId: string): Citation | undefined {
  for (const document of documents) {
    const citation = document.citations.find((candidate) => candidate.id === citationId);
    if (citation) {
      return citation;
    }
  }
  return undefined;
}

function tokenize(value: string): Set<string> {
  return new Set(
    value
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, " ")
      .split(/\s+/)
      .filter((term) => term.length > 2)
  );
}
