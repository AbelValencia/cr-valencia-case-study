# Architecture

This document presents a public, implementation-informed view of CR Valencia. It intentionally omits patient information, credentials, hostnames, vendor account details, deployable infrastructure values, and private source code.

## Architectural forces

The platform must support:

- transactional consistency across scheduling, care delivery, payment, inventory, and reporting;
- role and location-aware access for operational staff;
- separate experiences for patients and referring physicians;
- image capture that continues through internet outages;
- large DICOM objects with long retention and constrained access;
- traceability for sensitive reads and mutations;
- external systems that can be slow, duplicated, or temporarily unavailable;
- staged adoption without an unsafe big-bang migration.

## System boundaries

```mermaid
flowchart TB
    subgraph Experience["Experience layer"]
        Public["Public catalog"]
        Staff["Staff application"]
        Patient["Patient portal"]
        Physician["Referring physician portal"]
    end

    subgraph RIS["NestJS modular monolith"]
        Access["Auth, RBAC, site scope"]
        Operations["Scheduling and attendances"]
        Clinical["Patients, studies, reports, delivery"]
        Finance["Pricing, payments, receipts"]
        Resources["Inventory and personnel"]
        Images["Worklist, events, reconciliation, proxy"]
        Audit["Append-only audit"]
    end

    subgraph Data["Data and jobs"]
        OLTP[("PostgreSQL OLTP")]
        Queue[("Redis / BullMQ")]
        BI[("Read-only analytics model")]
    end

    subgraph Imaging["PACS boundary"]
        Modality["Imaging equipment"]
        Node["Site-local Orthanc"]
        Central["Central Orthanc and object storage"]
    end

    Public --> RIS
    Staff --> RIS
    Patient --> RIS
    Physician --> RIS
    RIS --> OLTP
    Finance --> Queue
    OLTP --> BI
    Modality --> Node
    Node --> Central
    Node --> Images
    Central --> Images
```

## Domain modules

| Boundary | Responsibilities |
|---|---|
| Identity and organization | Users, roles, permissions, sites, workstations, staffing |
| Scheduling | Capacity, appointments, multi-slot reservations, walk-ins |
| Attendances | Frozen commercial context, room queues, study execution |
| Patients | Identity, duplicate protection, contact data, clinical references |
| Catalog and agreements | Exams, prices by site and validity, referring partners |
| Payments | Balances, payment events, receipts, daily reconciliation |
| Inventory | Products, immutable movements, stock by site, study consumption |
| Reports and delivery | Templates, assignment, drafting, signature, delivery history |
| Portals | Scoped patient and physician access, report retrieval |
| Imaging | Modality worklist, study events, DICOMweb proxy, reconciliation |
| Analytics | Dimensional projections and decision-oriented metrics |
| Audit | Append-only records for sensitive actions |

## Request authorization

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Auth guards
    participant M as Domain module
    participant D as PostgreSQL
    participant A as Audit interceptor

    C->>G: JWT plus active context
    G->>G: Resolve user, permissions, site, workstation
    G->>M: Authorized command
    M->>D: Transactional domain change
    D-->>M: Result
    M->>A: Mutation context
    A->>D: Append audit event
    M-->>C: Scoped response
```

The request boundary resolves more than identity. A valid user can still be denied when the action, site, or active operational context is outside their scope.

## Imaging topology

```mermaid
flowchart LR
    Equipment["Modality"] -->|"DICOM C-STORE"| Local["Local PACS node"]
    RIS["RIS worklist"] -->|"Authenticated contract"| Sidecar["Site sidecar"]
    Sidecar --> Local
    Local -->|"Asynchronous replication"| Central["Central PACS"]
    Local -->|"Study events"| RIS
    Reconcile["Scheduled reconciliation"] --> Local
    Reconcile --> RIS
    Viewer["Browser viewer"] -->|"Authenticated DICOMweb"| RIS
    RIS --> Central
```

Local capture protects clinical continuity. Central replication protects availability and remote access. Reconciliation closes the gap when finite retries are exhausted.

## Transactional and analytical separation

The OLTP schema owns operational truth. A separate read-only analytics model receives intentionally shaped data for cost, capacity, turnaround, attendance, and reconciliation metrics. Reporting users do not receive write access to clinical tables.

## Deployment strategy

The platform uses staged rollout:

1. Verify application and infrastructure in isolated environments.
2. Provision the central archive and site node.
3. Run a dual-send period while the existing archive remains authoritative.
4. Compare counts, failures, accessibility, and recovery behavior.
5. Accept or roll back based on predefined evidence.

## Tradeoffs

### Modular monolith

**Benefit:** direct transactions and simpler deployments across tightly coupled operations.

**Cost:** independent scaling is limited; background and analytical workloads need deliberate isolation.

### Hybrid PACS

**Benefit:** local continuity plus central access and redundancy.

**Cost:** two storage paths require reconciliation, capacity planning, and disciplined operations.

### Browser viewer through the RIS

**Benefit:** one authorization and audit boundary; the PACS stays private.

**Cost:** the RIS proxy must handle streaming, ranges, timeouts, and load safely.

## Scaling and extraction triggers

| Signal | Likely change |
|---|---|
| External receipt backlog affects API responsiveness | Separate workers while retaining the outbox contract |
| Analytics competes with transactional traffic | Increase read-model isolation and refresh controls |
| DICOM proxy load becomes dominant | Add dedicated authenticated imaging gateway capacity |
| Multi-site operations diverge | Extract site-aware policies behind explicit domain contracts |
| Audit volume affects operational queries | Partition audit storage and provide dedicated read models |
| Field evidence supports archive promotion | Execute the next PACS stage through a new acceptance gate |
