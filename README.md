# Cascade Public

Cascade Public is a clean-room TypeScript CLI demo for an enterprise knowledge workflow inspired by Cascade. It ingests synthetic documents from mocked connectors, retrieves relevant knowledge for synthetic questions, synthesizes cited distilled answers, computes confidence/review flags, and tracks role-aware approvals, audit events, and workspace tasks/statuses.

## What It Does

- Validates synthetic enterprise knowledge seed data.
- Models mocked connectors for drive, chat, wiki, and ticketing-style sources.
- Summarizes ingestion status across indexed, queued, and failed synthetic documents.
- Retrieves indexed synthetic documents for workspace questions.
- Produces deterministic synthesized and cited answers using only citation records present in the seed data.
- Reports confidence signals and review flags for each cited answer.
- Models role-aware approval requests for analyst, reviewer, and approver users.
- Records synthetic audit events for ingestion, answer generation, and review actions.
- Tracks workspace tasks across `todo`, `in_progress`, and `done` statuses.

## Clean-Room Disclaimer

This repository is a public, clean-room reimplementation. It does not copy proprietary source code, private product behavior, private APIs, private datasets, customer data, confidential workflows, credentials, proprietary documents, or brand assets from any third party.

All included documents, questions, citations, connectors, tasks, owners, and workspace names are synthetic and created only for this demo.

## Connector Disclaimer

Connectors are mocked only. The CLI does not connect to Google Drive, Slack, Notion, Confluence, Jira, Salesforce, email, cloud storage, databases, or any other real system. Do not add real credentials or secrets to this repository.

## Accuracy Disclaimer

Outputs are deterministic examples produced from small synthetic seed data. They are not accuracy, completeness, retrieval quality, summarization quality, or enterprise capability claims. The cited answers demonstrate data flow and citation handling only.

## Approval and Audit Disclaimer

Approval and audit flows are synthetic demonstration controls. They are not compliance, security, governance, legal review, or production audit claims.

## Non-Regulated Use Disclaimer

This tool is for software demonstration and evaluation only. It is not intended for medical, financial, legal, compliance, safety-critical, employment, insurance, lending, housing, or other regulated decisions. Do not use it with protected health information, financial account data, legal case data, personal data, proprietary documents, confidential workflows, or production operational data.

## Requirements

- Node.js 20 or newer
- npm

## Install

```bash
npm install
```

## Run

Print a cited enterprise knowledge report from the bundled synthetic seed data:

```bash
npm run demo
```

Validate the bundled seed data only:

```bash
npm run validate
```

Run the compiled CLI directly after `npm run build`:

```bash
node dist/src/cli.js demo data/seed.json
node dist/src/cli.js validate data/seed.json
```

## Test

```bash
npm test
```

## Build

```bash
npm run build
```

## Seed Data Shape

The CLI expects JSON with these top-level fields:

- `generatedAt`: ISO-compatible timestamp string
- `workspace`: synthetic enterprise workspace metadata
- `connectors`: mocked connector records with status and `mocked: true`
- `users`: synthetic workspace users with `analyst`, `reviewer`, or `approver` roles
- `documents`: synthetic documents with mock source URIs, classification, ingestion status, body text, and citations
- `queries`: synthetic user questions with required citations, expected terms, confidence thresholds, and review flags
- `tasks`: workspace tasks with owner user, status, and related synthetic documents
- `approvals`: synthetic review requests tied to queries and reviewer/approver users
- `auditEvents`: synthetic audit records tied to users and known seed targets

See `data/seed.json` for a complete example.

## Validation Rules

- IDs must be non-empty and unique within each entity type.
- Connectors must be mocked; real connectors and credentials are out of scope.
- Document sources must use `mock-*` URIs.
- Documents must be classified as `synthetic`.
- Documents must reference existing connectors.
- Queries must reference existing citations.
- Query confidence thresholds must be finite numbers from 0 through 1.
- Tasks must reference existing users and documents.
- Task statuses must be `todo`, `in_progress`, or `done`.
- Approval reviewers must have `reviewer` or `approver` roles.
- Audit events must reference known users and known seed targets.

## Explicitly Out Of Scope

- Generic decision cascade demos
- Lead-to-revenue or sales pipeline workflows
- Scenario planners
- Proprietary documents or confidential workflows
- Private datasets or personal data
- Real connectors, credentials, secrets, or external API access
- Unsupported accuracy, compliance, or regulated-use claims
