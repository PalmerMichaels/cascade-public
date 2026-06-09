# Cascade Public

Cascade Public is a clean-room TypeScript CLI demo that turns synthetic operational planning data into a deterministic readiness report. It is intentionally small, auditable, and self-contained for public evaluation.

## What It Does

- Validates Cascade-style seed data for stages, owners, work items, dependencies, priorities, risk, and capacity.
- Computes readiness scores for work items and stages.
- Highlights blocked work and overloaded owners.
- Prints recommended next actions from fully synthetic inputs.

## Clean-Room Disclaimer

This repository is a public, clean-room reimplementation. It does not copy proprietary source code, private product behavior, private APIs, private datasets, customer data, or brand assets from any third party.

All included data is synthetic and created only for this demo.

## Non-Regulated Use Disclaimer

This tool is for software demonstration and evaluation only. It is not intended for medical, financial, legal, compliance, safety-critical, employment, insurance, lending, housing, or other regulated decisions. Do not use it with protected health information, financial account data, legal case data, personal data, or production operational data.

## Requirements

- Node.js 20 or newer
- npm

## Install

```bash
npm install
```

## Run

Print a readiness report from the bundled synthetic seed data:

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
- `organization`: demo organization metadata
- `stages`: ordered workflow stages with exit criteria
- `resources`: synthetic owners with capacity points
- `workItems`: synthetic tasks with owner, stage, priority, effort, risk, blockers, and tags

See `data/seed.json` for a complete example.

## Validation Rules

- IDs must be non-empty and unique within stages, resources, and work items.
- Stage orders must be unique positive integers.
- Work item owners and stages must reference existing records.
- Blockers must reference existing work items and cannot self-reference.
- Priority must be an integer from 1 through 5.
- Effort must be a positive integer.
- Risk must be a finite number from 0 through 1.
