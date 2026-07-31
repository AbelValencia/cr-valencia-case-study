# Reliability, security, and privacy

CR Valencia coordinates clinical operations and sensitive information. The engineering approach assumes failures will occur and requires that they be visible, recoverable, and bounded.

## Reliability controls

### Explicit domain state

Appointments, attendances, studies, reports, payments, deliveries, inventory movements, and external receipts have explicit lifecycles. The system does not rely on UI state to infer operational truth.

### Transactional consistency

Related operational changes share PostgreSQL transactions where appropriate. Historical prices and movements remain attributable even after configuration changes.

### Outbox and reconciliation

External receipt issuance is persisted before delivery, retried in background work, and reconciled when provider response is uncertain. Stable provider identifiers and anti-duplicate logic protect against repeated emission.

### Imaging continuity

A site-local PACS accepts studies without a WAN dependency. Replication retries handle transient outages, and periodic reconciliation detects studies that did not reach every required destination.

### Restore and acceptance runbooks

Provisioning, cutover, restoration, viewer access, and field acceptance are written as repeatable operational procedures. A feature is not considered field-ready solely because its configuration exists in version control.

## Security boundaries

### Application access

- JWTs establish user identity.
- Permissions gate actions within role groups.
- Site and active-workstation context constrain operational scope.
- Patient and physician portals use separate scoped identities.
- Sensitive mutations emit append-only audit events.

### Patient artifacts

- Report-download access is narrow and revocable.
- Browser image access traverses an authenticated RIS proxy.
- DICOM and PACS HTTP services are not intentionally exposed to the public internet.
- Infrastructure templates exclude real credentials and deploy-time secrets.
- Public case-study material contains no patient or study identifiers.

### Infrastructure

- Private encrypted networking connects sites, authorized viewers, and central infrastructure.
- Imaging services use least-privilege identities and scoped storage access.
- Database roles separate application, portal, and analytics responsibilities.
- Long-retention objects require explicit immutability and restoration controls.

## Privacy posture

The architecture treats patient identity, reports, DICOM metadata, and pixel data as sensitive. Privacy controls are designed around purpose limitation, least privilege, traceability, retention, and revocation. Formal compliance still requires organizational policy, contracts, training, incident handling, and legal validation beyond source code.

## Verification evidence

The private backend contains 91 unit-spec files and 39 end-to-end spec files. The suites cover areas including authentication and RBAC, site isolation, scheduling, attendances, patients, payments, receipts, inventory, reports, portals, analytics, image proxying, reconciliation, and database grants.

The PACS repository complements automated tests with dry runs and operational acceptance scripts because real DICOM behavior also depends on networks, modalities, viewers, storage, and field procedures.

## Current limitations

- Field provisioning and acceptance are not complete for every site and device.
- Frontend automated coverage trails backend coverage.
- Disaster recovery, long-outage reconciliation, and access revocation require repeated exercises, not one-time validation.
- Performance claims require representative study sizes and production-like concurrency.
- Regulatory and privacy readiness require external review and operating controls in addition to technical safeguards.

## Release gates

1. Unit, integration, and end-to-end suites pass against a clean database.
2. Authorization tests confirm role, permission, site, portal, and database boundaries.
3. Receipt retry and reconciliation scenarios do not produce duplicates.
4. Backup restoration succeeds within the agreed recovery objective.
5. DICOM send, query, retrieve, proxy, and reconciliation flows pass with representative studies.
6. Site operations continue during a controlled WAN interruption.
7. Audit events exist for the agreed sensitive actions.
8. Authorized clinical and operational users complete the field acceptance script.
9. Rollback remains available until the acceptance owner signs off.
