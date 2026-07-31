# CR Valencia — Radiology Operations Platform

Public engineering case study for a full-stack radiology information system and hybrid medical-imaging platform.

CR Valencia replaces fragmented spreadsheets and disconnected workflows with one operational system for scheduling, patient intake, study execution, payments, inventory, reports, portals, analytics, audit history, and DICOM imaging. The project combines product engineering with the reliability and privacy constraints of clinical operations.

> The production source code is private because it contains proprietary workflows, infrastructure details, and sensitive healthcare-domain logic. This repository documents the architecture, engineering decisions, verification strategy, and my responsibilities without exposing credentials, patient data, internal endpoints, or deployable clinical configuration. It is a case study, not a claim of regulatory certification.

## At a glance

| | |
|---|---|
| **Role** | Product Architect and Full-Stack Engineer |
| **Ownership** | Domain modeling, backend, frontend, data architecture, PACS integration, security, testing, deployment design, and operational runbooks |
| **Application stack** | TypeScript, NestJS, Next.js, React, PostgreSQL, Prisma, Redis, BullMQ |
| **Imaging stack** | Orthanc, DICOM, DICOMweb, Cornerstone, encrypted private networking |
| **Quality stack** | Jest, Supertest, Docker Compose, end-to-end workflows, smoke tests |
| **Current phase** | Substantial implementation complete; controlled field deployment and acceptance remain explicit gates |

## The problem

A radiology center is not one CRUD application. A single patient journey can cross scheduling, capacity, identity, pricing, payment, room worklists, study execution, image routing, radiologist reporting, delivery, inventory, and accounting. Failures can affect patient privacy, clinical continuity, cash reconciliation, and legal traceability.

The platform models that journey as connected domain state:

1. Search or register the patient with duplicate protection.
2. Reserve capacity or accept a walk-in.
3. Freeze the applicable exam and price context at attention time.
4. Move the study through room worklists and execution states.
5. Route images through a site PACS and encrypted central archive path.
6. Draft, review, sign, and deliver the report.
7. Reconcile payments, electronic receipts, inventory, and operational analytics.
8. Record sensitive mutations in an append-only audit trail.

## What I designed and built

- A modular NestJS backend for scheduling, attendances, patients, catalog, agreements, payments, inventory, reports, delivery, staffing, notifications, analytics, portals, and imaging.
- A strict PostgreSQL and Prisma domain model with explicit state machines, immutable financial and inventory movements, effective-dated pricing, and organization/location scope.
- JWT authentication plus role, permission, site, and active-workstation context.
- Append-only audit events protected at the database layer and queryable through authorized application surfaces.
- Resilient electronic-receipt integration using an outbox, background jobs, reconciliation, and duplicate-emission controls.
- Patient and referring-physician portals with scoped authentication and one-use report-download flows.
- A Next.js staff workspace spanning reception, agenda, worklists, reporting, cash, inventory, organization, users, audit, and operational surveillance.
- A browser DICOM viewer integration that goes through an authenticated RIS proxy instead of exposing the archive directly.
- A hybrid PACS architecture using site-local Orthanc nodes, central storage, encrypted networking, offline-aware replication, reconciliation, and restoration runbooks.
- A separate analytics path and dimensional model so operational reporting does not redefine transactional truth.

## System architecture

```mermaid
flowchart LR
    Staff["Reception, technologists, radiologists, operations"] --> Web["Next.js staff workspace"]
    Patients["Patients and referring physicians"] --> Portals["Scoped portals"]
    Web --> API["NestJS modular monolith"]
    Portals --> API

    API --> Auth["JWT, RBAC, site and workstation scope"]
    API --> Domain["Clinical and operational modules"]
    API --> Jobs["Outbox and background jobs"]
    API --> DB[("PostgreSQL via Prisma")]
    Jobs --> Redis[("Redis / BullMQ")]
    Jobs --> Billing["Electronic receipt provider"]

    Modalities["Imaging modalities"] --> SitePACS["Site-local Orthanc"]
    SitePACS --> CentralPACS["Encrypted central PACS"]
    SitePACS --> API
    CentralPACS --> API
    API --> Viewer["Authenticated DICOMweb proxy"]
    Viewer --> Web

    DB --> Warehouse["Read-only analytics model"]
```

The application is a modular monolith with explicit domain modules and one transactional source of truth. Imaging infrastructure is separated because DICOM networking, pixel storage, offline behavior, and long retention have different operational boundaries from the RIS.

See [Architecture](docs/architecture.md) for the domain boundaries and data flows.

## Operational state machine

```mermaid
flowchart LR
    Scheduled["Scheduled or walk-in"] --> Attention["Attention opened"]
    Attention --> Worklist["Room worklist"]
    Worklist --> Study["Study executed"]
    Study --> Images["Images reconciled"]
    Images --> Draft["Report drafted"]
    Draft --> Signed["Report signed"]
    Signed --> Delivered["Delivered"]

    Attention --> Payment["Payment and receipt"]
    Study --> Inventory["Immutable consumption movement"]
    Delivered --> Analytics["Operational read models"]
```

Each transition carries authorization, location context, timestamps, and audit implications. The design avoids deriving critical business truth from screen state or free-form status text.

## Engineering decisions that mattered

### Use a modular monolith for transactional consistency

Scheduling, execution, payment, inventory, and reporting frequently change together. Keeping them in one deployable backend supports direct transactions while module boundaries preserve future extraction points.

### Separate the RIS from the PACS

The RIS owns workflow, permissions, metadata, worklists, reports, and reconciliation. Orthanc owns DICOM storage and protocols. The web viewer reaches images through an authenticated proxy, not through a public PACS endpoint.

### Design for site outages

Imaging modalities send to a local node that can continue operating on the LAN. Replication to the central archive is asynchronous and reconciled, so a WAN interruption does not stop image capture.

### Make irreversible domains append-only

Audit records, inventory movements, and important financial events are retained as immutable facts. Corrections create compensating state rather than erasing history.

### Treat external billing as an eventually consistent system

Receipt issuance uses queued work, provider identifiers, idempotency, retries, and reconciliation instead of assuming one request equals one completed receipt.

More detail is available in [Engineering decisions](docs/engineering-decisions.md).

## Reliability, security, and privacy

- JWT authentication with role, permission, site, and active-workstation scope.
- Append-only audit events for sensitive mutations.
- Patient portals isolated from staff access and from each other.
- Short-lived or one-use download flows for report artifacts.
- DICOM services kept off the public internet and reached through private encrypted networking.
- Authenticated RIS proxy for browser image access.
- Site-local continuity plus central replication and daily reconciliation.
- Immutable inventory and financial movements with explicit correction paths.
- Outbox processing and anti-duplicate controls for external receipts.
- Separate least-privilege analytics access.

See [Reliability, security, and privacy](docs/reliability-security.md).

## Verified private-codebase scope

As of July 2026, a local audit across the private application and infrastructure repositories found:

- 436 backend TypeScript files across 29 top-level domain and platform modules;
- 65 Prisma models and 50 database migrations;
- 91 backend unit-spec files and 39 end-to-end spec files;
- 87 frontend TSX files across public, portal, and staff workflows;
- 8 PACS provisioning, operations, cutover, acceptance, and recovery runbooks.

These counts describe implementation scope. They are not claims about patient volume, production uptime, regulatory certification, or completed field acceptance.

## Current limitations and next work

- Complete controlled provisioning, cutover, and acceptance with real equipment and authorized clinical users.
- Add frontend component and end-to-end browser coverage; current automated depth is concentrated in the backend.
- Exercise backup restoration, long-outage reconciliation, access revocation, and incident response on a recurring schedule.
- Validate performance with representative DICOM study sizes and concurrent operational load.
- Finish external security and privacy review before broader production use.
- Promote the hybrid archive only after measured field evidence meets explicit safety, recovery, and retention gates.

## Repository contents

- [Architecture](docs/architecture.md)
- [Engineering decisions](docs/engineering-decisions.md)
- [Reliability, security, and privacy](docs/reliability-security.md)
- [Automated case-study checks](scripts/check-case-study.mjs)

## Contact

- [GitHub](https://github.com/AbelValencia)
- [LinkedIn](https://www.linkedin.com/in/ricardo-abel-valencia-0a728bb3/)
- [Email](mailto:uravvp@gmail.com)
