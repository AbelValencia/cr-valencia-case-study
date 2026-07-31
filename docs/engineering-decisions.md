# Engineering decisions

These decisions summarize the most consequential tradeoffs behind CR Valencia.

## 1. Build one modular transactional core

**Context:** Scheduling, attention, study execution, payment, inventory, and reporting frequently need atomic changes.

**Decision:** Use a NestJS modular monolith with explicit domain modules over one PostgreSQL transactional source of truth.

**Tradeoff:** Modules cannot scale independently yet, but consistency, deployability, and cross-domain evolution remain manageable for the current operating scale.

## 2. Resolve site and workstation context at authentication time

**Context:** A role alone does not answer where a staff member is operating or which resources they may affect.

**Decision:** Combine JWT identity with permissions, site scope, and an active workstation or capture-point context.

**Tradeoff:** Session setup is more explicit, while authorization rules become consistent and auditable.

## 3. Freeze commercial context on the attendance

**Context:** Catalog prices and agreements change over time, but a historical payment must not change when a price list is edited.

**Decision:** Resolve and freeze applicable pricing context when the attendance is created.

**Tradeoff:** Historical records duplicate selected commercial facts, preserving financial truth and explainability.

## 4. Use immutable movements for stock and money

**Context:** Overwriting a balance or quantity hides how the current state was reached.

**Decision:** Record movements and derive current state. Corrections create compensating records rather than deleting history.

**Tradeoff:** Queries and correction flows are more deliberate, but auditability and reconciliation improve.

## 5. Integrate receipts through an outbox

**Context:** The external billing provider can time out after accepting a request, creating ambiguity and duplicate risk.

**Decision:** Persist issuance intent, process it asynchronously, retain provider identifiers, and reconcile uncertain outcomes before retrying.

**Tradeoff:** Receipt state is eventually consistent, but API availability and duplicate protection improve.

## 6. Keep DICOM infrastructure outside the RIS repository

**Context:** Clinical workflow code and imaging infrastructure have different protocols, security surfaces, rollout cadence, and operational ownership.

**Decision:** The RIS owns worklist and workflow contracts; a separate PACS infrastructure boundary owns Orthanc configuration, replication, and runbooks.

**Tradeoff:** Cross-repository contracts require discipline, but deployment risk and access scope are reduced.

## 7. Preserve local imaging through WAN failure

**Context:** A site must continue receiving studies when internet connectivity is unavailable.

**Decision:** Send modalities to a site-local node, replicate asynchronously, and run scheduled reconciliation for studies not confirmed centrally.

**Tradeoff:** Local hardware and reconciliation are operational costs, justified by continuity and recovery.

## 8. Keep the PACS private

**Context:** DICOM headers and pixel data contain sensitive patient information, while many imaging protocols were not designed for direct public exposure.

**Decision:** Use LAN and encrypted private networking for PACS traffic. Browser access goes through an authenticated RIS DICOMweb proxy.

**Tradeoff:** Remote access requires more infrastructure, while public attack surface and credential sprawl are reduced.

## 9. Roll out with dual-send and evidence gates

**Context:** Replacing the incumbent archive in one cutover creates unacceptable recovery uncertainty.

**Decision:** Run the new path in parallel, compare behavior, execute acceptance scripts, and preserve a one-step rollback until field evidence is sufficient.

**Tradeoff:** Migration takes longer, but operational safety is treated as a release requirement.

## 10. Separate analytics from transactional semantics

**Context:** Operational tables optimize workflow correctness, not stable business metrics or broad reporting queries.

**Decision:** Build a dimensional, read-only analytics path with explicitly defined measures.

**Tradeoff:** Data movement and metric governance add work, preventing dashboards from becoming ad hoc production queries.
