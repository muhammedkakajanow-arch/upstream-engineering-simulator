# USC-GOV-ADR-REG-001 — Architecture Decision Register

Dec 15, 2026 @Muhammet

The register holds 220 decision records: rows with their own IDs, not 220 independent decisions. They come from the 13 registered Project documents and the Project Instructions, plus 16 governance records raised while building the two registers or recording Project Owner decisions about them. By status: 33 approved, 19 proposed, 160 open, 7 deferred and 1 requiring verification. The original 213 records are retained; DEC-GOV-010 and DEC-GOV-011 were added in v0.5 for the separate Project Owner acceptances of the two v0.5 registers, and DEC-GOV-012 and DEC-GOV-013 were added in v0.6 for the separate Project Owner acceptances of the two v0.6 registers, all on 16 Dec 2026; DEC-GOV-014 and DEC-GOV-015 were added in v0.7 for the separate Project Owner acceptances of the two v0.7 registers on 17 Dec 2026. DEC-GOV-016 was added in the v0.8 draft to record the Project Owner's decision of 18 Dec 2026 amending BL-08 so that Prototype 0.1 must be runnable as an installable Android application package from the beginning (§9.7). The 130 original source DEC records reduce to 34 decision topics. All 15 Stage 71 ADRs are recorded as proposals pending Project Owner approval; none is approved here.

## 1. Document control

| Field | Entry |
| --- | --- |
| Document ID | USC-GOV-ADR-REG-001, as specified in task USC-GOV-REG-001 |
| Title | Architecture Decision Register |
| Version | 1.3 |
| Status | Draft — For Project Owner Review |
| Approval record | Version 0.2 was accepted by the Project Owner on 15 Dec 2026 without substantive amendments (DEC-GOV-009, Approved; task USC-GOV-REG-003) and is preserved in artifact revision 77. Version 0.3 (task USC-GOV-REG-004, artifact revision 128) and version 0.4 (task USC-GOV-REG-005, artifact revision 142) are previous Draft revisions. Version 0.5 was accepted by the Project Owner on 16 Dec 2026 (DEC-GOV-011, Approved; task USC-GOV-REG-006) and is preserved as the previous approved edition. Version 0.6 was accepted by the Project Owner on 16 Dec 2026 (DEC-GOV-013, Approved; task USC-GOV-REG-008) and is preserved as the previous approved edition; the companion Master Document Register v0.6 was separately accepted under DEC-GOV-012. Version 0.7 was accepted by the Project Owner on 17 Dec 2026 as the current approved controlled edition (DEC-GOV-015, Approved; no separate task identifier assigned); the companion Master Document Register v0.7 was separately accepted under DEC-GOV-014. The v0.6 and v0.7 acceptances are administrative and do not approve technical decisions or authorize implementation. At the date of the v0.5 approval record (16 Dec 2026), the Claude Project Context copy held v0.3; subsequent synchronization of the two v0.5 governance files is recorded in §9.5, and the v0.7 Project Context inventory reconciliation (DA-14, partial) in §9.6. Version 0.8 is a previous Draft revision prepared on 18 Dec 2026 under GitHub Issue #9 to record the Project Owner's dated BL-08 amendment (DEC-GOV-016, §9.7). Version 0.9 is a previous Draft revision prepared on 18 Dec 2026 under GitHub Issue #12 to correct historical and cross-reference wording. Version 1.0 is a previous Draft revision prepared on 18 Dec 2026 under GitHub Issue #13 to synchronize the version-history references. Version 1.1 is a previous Draft revision prepared on 18 Dec 2026 under GitHub Issue #14 to complete copy-edit and as-of-version alignment. Version 1.2 is a previous Draft revision prepared on 18 Dec 2026 under GitHub Issue #15 to correct a stale version reference in the §9.7 Document Register entry. Version 1.3 is the current Draft revision, prepared on 18 Dec 2026 under GitHub Issue #16 as part of a coordinated governance set with the Master Document Register draft v0.8; it changes no decision or status. Version 1.3 has not been accepted: under rule 11 it remains Draft — For Project Owner Review, and v0.7 remains the last accepted and current approved controlled edition until the Project Owner separately accepts v1.3. See §9.3, §9.4 and §9.7 |
| Category | Governance register |
| Decision authority | Project Owner, for every status change to Approved, Rejected, Deferred or Superseded |
| Prepared by | Claude, under task USC-GOV-REG-001; revised under tasks USC-GOV-REG-002 (v0.2), USC-GOV-REG-003 (v0.2 status transition), USC-GOV-REG-004 (v0.3), USC-GOV-REG-005 (v0.4), USC-GOV-REG-006 (v0.5 status transition and change log), USC-GOV-REG-007 (v0.6 correction draft), USC-GOV-REG-008 (v0.6 owner acceptance and publication), the v0.7 DA-14 reconciliation draft of 17 Dec 2026, the v0.7 owner acceptance status transition of 17 Dec 2026 (no separate task identifier assigned to either), and the v0.8 BL-08 amendment draft under GitHub Issue #9, the v0.9 editorial correction draft under GitHub Issue #12, and the v1.0 version-history synchronization draft under GitHub Issue #13, the v1.1 copy-edit/as-of-version alignment draft under GitHub Issue #14, the v1.2 final copy-edit draft under GitHub Issue #15 and the v1.3 coordinated governance-set draft under GitHub Issue #16 (none with a separate task identifier assigned) |
| Evidence basis | Full text of the 13 Project documents and the Project Instructions, read on 15 Dec 2026. ADR subject, direction, priority and gate: USC-MST-ARC-REV-001 v0.2, a registered document whose status is Draft — For Project Owner Review. ADR options and rationale: the Cross-Document Architecture Integration Review of the same date, an uncontrolled source (DM-33). Neither source is an approved architecture authority. The v0.7 Project Context inventory summary in §9.6 rests on findings of the earlier DA-14 audit conducted in the Upstream Engineering Simulator Claude Project conversation, supplied by the Project Owner on 17 Dec 2026 as historical audit evidence; it concerns the document inventory and changes no decision record. The v0.8 amendment of BL-08 and the new record DEC-GOV-016 rest on the Project Owner's explicit decision of 18 Dec 2026, recorded in GitHub Issue #9, selecting option (b) of cross-cutting item X-1 in USC-GOV-GATE-A-DECISION-PACKAGE-001 v0.1 §8.1 (Draft Pull Request #8) |
| Review date | 15 Dec 2026. Every statement that a document is “not available” refers to the Claude Project Context on this date |
| Companion register | USC-GOV-DOC-REG-001 — Master Document Register. Last accepted companion edition: v0.7 (Approved — Project Owner Accepted, DEC-GOV-014, 17 Dec 2026), which remains the current approved companion edition. Coordinated companion draft: v0.8 (Draft — For Project Owner Review; not accepted), prepared in the same Draft Pull Request #8 together with this v1.3 draft. Previous approved edition: v0.6 (Approved — Project Owner Accepted, DEC-GOV-012, 16 Dec 2026). The v0.6 edition of this field described the companion v0.6 as Draft — For Project Owner Review; that status was superseded by its acceptance on 16 Dec 2026 and was corrected in v0.7. The v0.8, v0.9, v1.0, v1.1 and v1.2 drafts of this register were prepared without a companion Master Document Register revision; v1.3 is coordinated with DOC-REG v0.8 (§9.7) |
| Governing references | USC-MST-ARC-REV-001 §6, §8.1 and ADR-15 (proposed); USC-MST-PRD-001 §15 Phase 0. Both documents were accepted by the Project Owner on 15 Dec 2026 as working replacement baselines (DEC-GOV-003, DEC-GOV-007); both remain drafts and neither is an approved technical authority |

**Revision history**

| Version | Date | Description | Status |
| --- | --- | --- | --- |
| 0.1 | 15 Dec 2026 | Initial register prepared under task USC-GOV-REG-001 | Draft — For Project Owner Review |
| 0.2 | 15 Dec 2026 | Revised under task USC-GOV-REG-002. (B) ARC-REV-001 v0.2 described as a registered draft, not a controlled or approved source; the integration review remains a separate uncontrolled source (DM-33). (C) “What the totals count” added to §3, separating total records from source DEC records, consolidated topics, proposed ADRs, baseline records, open items and governance records. (D) All 22 Approved baseline records checked against their evidence (§4.1): 16 rest on the Project Instructions alone and 6 on both the Project Instructions and an HDO approval label; none rests on HDO alone, so no status changed. One clause each in BL-07, BL-15 and BL-23 is flagged for owner confirmation; the Approved definition was tightened. (E) Owner decisions separated: DEC-GOV-003 narrowed to Stage 71; DEC-GOV-007 (Stage 72), DEC-GOV-008 (acceptance of the Document Register) and DEC-GOV-009 (acceptance of this register) added; RA-01 split into RA-09 to RA-14; ADR-15 given its own action, RA-15. Totals rise from 210 to 213 records and open records from 161 to 164. (F) Documents described as missing are now described as not available in the Claude Project Context at the review date. ADR-03 note in §7.1 corrected: HDO and the Project Instructions change only under option A, which is not recommended. | Draft — For Project Owner Review |
| 0.2 (status transition) | 15 Dec 2026 | Administrative approval record under task USC-GOV-REG-003. The Project Owner accepted this register, v0.2, without substantive amendments (DEC-GOV-009, Approved), and the Master Document Register v0.2 (DEC-GOV-008, Approved). Only the following were changed: the document status; the approval record (document control and §9.3); the status, evidence and related fields of DEC-GOV-008 and DEC-GOV-009; the closure of RA-09 and RA-10 in §9; the status counts in the lead paragraph and §3; the Approved definition in §2; the wording of §8 that made the rules non-binding until acceptance; the introductory sentence of §9; the consequences note of ADR-15 (§5), which described both registers as drafts; the “Not covered” note; the end-of-document line; and this row. All other statuses are unchanged: ADR-01 to ADR-15 remain Proposed — Pending Project Owner Approval. The version number was not changed. | Approved — Project Owner Accepted |
| 0.3 | 15 Dec 2026 | Revised under task USC-GOV-REG-004, after the Project Owner confirmed ARC-REV-001 v0.2 and PRD-001 v0.2 as working replacement baselines on 15 Dec 2026. DEC-GOV-003 and DEC-GOV-007 set to Approved, with the selected decision recorded in §6 and §9.4; RA-11 and RA-12 closed, with Document Register DA-01 and DA-02. Counts: Approved 24 to 26 and Open 162 to 160; Proposed 19, Deferred 7, Requires Verification 1 and the total of 213 are unchanged. Also updated to match: the lead paragraph; the Approved, Rejected and Superseded rows of §2; the §3 count tables and check line; the ADR-detail and lost-history limitations; the §7.2 conflict rows; the §8 introduction and the wording of rules 3 and 11 (no rule added or removed); the §9 introduction, §9.1 to §9.3 and the “Not covered” note; new §9.4; version, status, approval record, companion-register version and end line. No other status changed: ADR-01 to ADR-15 remain Proposed — Pending Project Owner Approval, and BL-09, BL-25, BL-26 and BL-27 are unchanged. The accepted v0.2 text is preserved in the artifact revision history (revision 77). | Draft — For Project Owner Review |
| 0.4 | 16 Dec 2026 | Revised under task USC-GOV-REG-005, a final factual consistency correction coordinated with USC-GOV-DOC-REG-001 v0.4. Three wording corrections. (A) §3: the statement that no decision carried a dated owner approval is limited to the 130 original source DEC records, and the four separately approved governance records DEC-GOV-003, DEC-GOV-007, DEC-GOV-008 and DEC-GOV-009 are distinguished from them. (B) §4 introduction, with the matching sentence under §4.1: none of the 13 source Project documents in the 15 Dec 2026 inventory snapshot was approved as a document at that review date; no separate dated approval record was found for the 22 BL baseline decisions themselves; the four governance records have their own dated approval records. No BL status or evidence basis was changed. (C) §9.4, “Not covered by this register”: the statement that the register does not approve any decision is replaced by wording that records DEC-GOV-003 and DEC-GOV-007 and states what the confirmation does not approve. Also updated: version, status, approval record, prepared-by, companion-register version, the version labels in the Rejected and Superseded rows of §2 and under the §3 count table, the §9.3 document-status and versioning notes, and the end line. No decision status or count changed (Approved 26, Proposed 19, Open 160, Deferred 7, Requires Verification 1, total 213). No ADR was approved and no governance rule was changed. Version 0.3 remains the previous draft revision (artifact revision 128), and the accepted v0.2 text remains in revision 77. At the date of the v0.4 revision (16 Dec 2026), the copy in the Claude Project Context held v0.3. | Draft — For Project Owner Review |
| 0.5 | 16 Dec 2026 | Revised under the Project Owner-approved v0.5 correction package following USC-GOV-AUDIT-VER-001. Replaced the fixed-version wording in governance rule 11 with the approved generic register-status rule; clarified the historical version under decision in DEC-GOV-008 and DEC-GOV-009; synchronized the approval and versioning history; timestamped the Claude Project Context copy statement. At initial v0.5 issue, no approval or status change was made to ADR-01 to ADR-15 or to any of the original 213 decision records; the two later administrative approval records are documented in the separate status-transition entry. The accepted v0.2 baseline remains in artifact revision 77; v0.3 and v0.4 remain in revisions 128 and 142. The v0.5 Claude Artifact revision is not assigned by GitHub publication; record it only if a separate Claude Artifact is issued. | Draft — For Project Owner Review |
| 0.5 (status transition) | 16 Dec 2026 | Administrative approval record under task USC-GOV-REG-006. The Project Owner separately accepted this register, v0.5 (DEC-GOV-011, Approved), and the companion Master Document Register v0.5 (DEC-GOV-010, Approved). Two additional governance approval records were added; the original 213 records and their statuses remain unchanged, so the current register contains 215 records. No ADR-01 to ADR-15 was approved, and no technical decision, model, equipment rating, specification or implementation was authorized. The version number remains 0.5. | Approved — Project Owner Accepted |
| 0.6 | 16 Dec 2026 | Coordinated correction revision prepared under task USC-GOV-REG-007. Updated the §1 approval record, document-control version/status and Prepared by field; synchronized the companion-register reference to Master Document Register v0.6. Corrected the §9.3 Document status row and Versioning paragraph so v0.5 is the last approved edition and v0.6 is an unaccepted draft. Explicitly labelled the §9.3 status counts as historical at task USC-GOV-REG-003 and the §9.4 status counts as historical at task USC-GOV-REG-004, directing readers to current counts in §3. Updated the §3 as-of-version marker from v0.5 to v0.6. Clarified the §9.3 Inventory paragraph to distinguish the historical Project Context snapshot from later GitHub synchronization. Replaced non-durable references to “this conversation” in DEC-GOV-010/011 and the v0.5 approval record with decision/task references and the v0.5 QA source record. Removed the time-sensitive word “current” from the historic v0.5 governance-record description in §6. Added the Current revision review record and §9.5 Project Context synchronization status note, accurately describing synchronization, searchability and direct reading from main; repositioned §9.5 before the closing scope statement. No decision status or count, ADR status, action status, technical model, equipment rating, technical specification or implementation authorization changed. | Draft — For Project Owner Review |
| 0.6 (status transition) | 16 Dec 2026 | Administrative approval record under task USC-GOV-REG-008. The Project Owner separately accepted this Architecture Decision Register v0.6 as the current controlled document (DEC-GOV-013, Approved) and the companion Master Document Register v0.6 (DEC-GOV-012, Approved). The original 215 decision records and their statuses remain unchanged; two new governance acceptance records are added, bringing the register to 217 records. ADR-01 to ADR-15 remain Proposed — Pending Project Owner Approval. No technical decision, engineering model, equipment rating, technical specification or implementation was approved; the version number remains 0.6. | Approved — Project Owner Accepted |
| 0.7 | 17 Dec 2026 | Coordinated DA-14 reconciliation revision, prepared with USC-GOV-DOC-REG-001 v0.7 and the report USC-GOV-REG-v0.7 — DA-14 Reconciliation and QA Report. (a) Companion-register field corrected: the v0.6 field described Master Document Register v0.6 as Draft — For Project Owner Review, although it was accepted on 16 Dec 2026 (DEC-GOV-012); v0.7 records v0.6 as the current approved edition and v0.7 as the companion draft. (b) New §9.6 summarizes the Project Context inventory reconciliation recorded in USC-GOV-DOC-REG-001 §8.6, based on the earlier DA-14 audit conducted in the Upstream Engineering Simulator Claude Project conversation, supplied by the Project Owner on 17 Dec 2026 as historical audit evidence; DA-14 is Open / Partially Completed. (c) Updated to match: version, status, the §1 approval record, Prepared by and Evidence basis fields, the §3 as-of-version marker from v0.6 to v0.7, the §9.3 Document status row, the Inventory and Versioning paragraphs, and the end line. Unchanged: all 217 decision records and their statuses (30 Approved, 19 Proposed, 160 Open, 7 Deferred and 1 Requires Verification); ADR-01 to ADR-15 remain Proposed — Pending Project Owner Approval; §9.5, retained as the v0.6 review record; all RA action statuses; and the governance rules. No governance decision record was created; no technical decision was approved and no implementation was authorized. | Draft — For Project Owner Review |
| 0.7 (status transition) | 17 Dec 2026 | Administrative approval record; no separate task identifier assigned. The Project Owner separately accepted this Architecture Decision Register v0.7 as the current controlled document (DEC-GOV-015, Approved) and the companion Master Document Register v0.7 (DEC-GOV-014, Approved), and authorized the merge of Pull Request #3 (merge commit `c46c5e95bbcf8a7c6f0fd4a271218ff9ef37abfc`). The 217 decision records held before this transition and their statuses remain unchanged; two new governance acceptance records are added, bringing the register to 219 records (32 Approved, 19 Proposed, 160 Open, 7 Deferred and 1 Requires Verification). Changed to match: the lead paragraph; the §1 status, approval record, Prepared by and companion-register fields; the Approved definition in §2; the §3 governance-approval statement, count tables, as-of-version sentence and check line; the §6 governance-record heading, introduction and inventory total, with the new rows DEC-GOV-014 and DEC-GOV-015; the §8 introduction; the §9 introduction; §9.1; the §9.3 Document status row, the v0.6 approval-record heading, now Previous-version, the new current-version approval record for v0.7 and the Versioning paragraph; the time qualifier of the v0.6 statement in §9.6; the closing scope statement; and the end-of-document line. ADR-01 to ADR-15 remain Proposed — Pending Project Owner Approval; DA-14 remains Open / Partially Completed. No technical decision, engineering model, equipment rating, technical specification or implementation was approved; the version number remains 0.7. | Approved — Project Owner Accepted |
| 0.8 | 18 Dec 2026 | Ordinary draft revision prepared under GitHub Issue #9 (no separate task identifier assigned), as the owner-authorized follow-up to Issue #5 and Draft Pull Request #8. Records the Project Owner's explicit decision of 18 Dec 2026 selecting option (b) of cross-cutting item X-1 in USC-GOV-GATE-A-DECISION-PACKAGE-001 v0.1 §8.1. (a) New governance record DEC-GOV-016 (Approved, 18 Dec 2026) records the dated owner decision; rule 9 gives it the next free DEC-GOV ID. (b) BL-08 amended in place, keeping its ID and its Approved status: Prototype 0.1 must be runnable as an installable Android application package from the beginning; Android is a first-class delivery and validation target; a browser-only or PWA-only build does not satisfy the Prototype 0.1 Android requirement; desktop/browser execution is retained as a parallel validation target, using a shared codebase where technically justified; the final product remains intended for distribution through Google Play, and publication of Prototype 0.1 to the public Play Store is not required. The v0.7 wording is retained in the BL-08 row and in §9.7. (c) Updated to match: the lead paragraph; version, status, approval record, Prepared by, Evidence basis and companion-register fields in §1; the Approved definition in §2; the §3 governance statement, count tables, as-of-version sentence, “What the totals count” rows and check line; the §4 introduction, the BL-08 row, the BL-09 dependency note, the §4.1 evidence-basis table and its qualifications; the CG-17 row and the DEC-MST-013 and PRD-TBD-19 cross-references in §6; the §6 governance-record heading, introduction, new DEC-GOV-016 row and inventory total; a new §7.2 row on the Project Instructions §4 wording; new action RA-17 in §9.2; the §9.3 Document status row and Versioning paragraph; new §9.7; the closing scope statement; and the end line. Counts: 220 records (33 Approved, 19 Proposed, 160 Open, 7 Deferred and 1 Requires Verification). Unchanged: every other record and status; ADR-01 to ADR-15 remain Proposed — Pending Project Owner Approval; BL-09 remains Proposed; DEC-MST-001, DEC-MST-013, PRD-TBD-01 and PRD-TBD-19 remain Open; all other RA action statuses; and the governance rules. No packaging framework, native or wrapper implementation, technology stack or paid service was selected, and no implementation was authorized (BL-28). | Draft — For Project Owner Review |
| 0.9 | 18 Dec 2026 | Editorial consistency revision prepared under GitHub Issue #12. Corrected the version-specific Rejected/Superseded wording; completed the dated governance-record history in §4; aligned §1, §3, §4 and the closing scope statement with v0.9. No decision record, status, ADR, action, baseline or governance rule was changed; all 15 ADRs remain Proposed. v0.8 is preserved as the draft revision that first recorded DEC-GOV-016 and amended BL-08 | Draft — For Project Owner Review |
| 1.0 | 18 Dec 2026 | Version-history synchronization revision prepared under GitHub Issue #13. Updated the historical v0.2 approval record (§9.3) to list v0.8 and v0.9 as previous Draft revisions and v1.0 as the current Draft; updated the §9.3 Versioning paragraph, §1 approval record, Prepared by, companion-register note, §9.7 status and Document Register references, and the end line. No record ID, decision, status, ADR, action, baseline or governance rule was changed; v0.7 remains the last accepted edition and all 15 ADRs remain Proposed | Draft — For Project Owner Review |
| 1.1 | 18 Dec 2026 | Copy-edit and as-of-version alignment revision prepared under GitHub Issue #14. Removed the duplicate preservation sentence in §9.3 Versioning; updated Rejected/Superseded and §3 current-version statements to v1.1; updated the §9.3 historical Document Status and Versioning chronology, §1, §9.7, DOC-REG cross-reference and end line. No decision record, record ID, status, ADR, action, baseline or governance rule changed; v0.7 remains the last accepted edition and all 15 ADRs remain Proposed | Draft — For Project Owner Review |
| 1.2 | 18 Dec 2026 | Final copy-edit revision prepared under GitHub Issue #15. Corrected the stale “this v1.0 draft” reference in the §9.7 Document Register entry to the current draft version; updated the current-version metadata in §1, the Rejected/Superseded and §3 as-of-version statements, the §9.3 Document Status and Versioning chronology, the §9.7 Register status and DOC-REG cross-references and the end line to v1.2. USC-GOV-DOC-REG-001 v0.7 is unchanged. No decision record, record ID, status, ADR, action, baseline or governance rule changed; v0.7 remains the last accepted edition and all 15 ADRs remain Proposed | Draft — For Project Owner Review |
| 1.3 | 18 Dec 2026 | Coordinated governance-set revision prepared under GitHub Issue #16 in Draft Pull Request #8, together with USC-GOV-DOC-REG-001 v0.8 and USC-GOV-GATE-A-DECISION-PACKAGE-001 v0.8, so that both registers can be considered together. Updated the companion-register field to show DOC-REG v0.7 as the last accepted edition and DOC-REG v0.8 as the coordinated draft in the same PR; rewrote the §9.7 Document Register entry to state that DOC-REG v0.8 is now prepared in this Draft PR while v0.7 remains the last accepted companion until the Project Owner separately accepts the coordinated set; updated the current-version metadata in §1, the Rejected/Superseded and §3 as-of-version statements, the §9.3 Document Status and Versioning chronology, the §9.7 Register status entry and the end line to v1.3. No decision record, record ID, status, count, ADR, action, baseline or governance rule changed; v0.7 remains the last accepted edition and all 15 ADRs remain Proposed | Draft — For Project Owner Review |

## 2. Purpose, scope and definitions

The register is the single list of the project's architectural decisions and open architectural questions, with their source, status and owner action. It implements the Architecture Decision Register required by USC-MST-ARC-REV-001 §8.1 and proposed by ADR-15. Recording a decision here does not change its status.

**Scope.** Decisions and open questions stated in the 13 Project documents and the Project Instructions; the 15 proposed ADRs of Stage 71; governance conflicts that require a decision, and owner acceptance decisions, raised while building the two registers. In this register, a document described as not available is not available in the Claude Project Context at the review date (15 Dec 2026); it may exist elsewhere.

**Decision status values**

| Status | Meaning |
| --- | --- |
| Approved | Explicitly stated as an approved decision or a mandatory rule in the owner-authored Project Instructions (Document Register DM-34). An “approved” label in HDO alone is not enough, because HDO is itself a draft; such a record is marked Requires Verification (BL-24). Where one clause of an Approved record rests only on HDO or on a draft document, the record stays Approved and that clause is flagged for owner confirmation (§4.1). The eleven governance records DEC-GOV-003, DEC-GOV-007, DEC-GOV-008, DEC-GOV-009, DEC-GOV-010, DEC-GOV-011, DEC-GOV-012, DEC-GOV-013, DEC-GOV-014, DEC-GOV-015 and DEC-GOV-016 are Approved on explicit statements of the Project Owner: the first four dated 15 Dec 2026, the next four dated 16 Dec 2026, the next two dated 17 Dec 2026 and DEC-GOV-016 dated 18 Dec 2026 (§6 and §9.3 to §9.4, §9.7), not on the Project Instructions. BL-08, as amended in v0.8, rests on Project Instructions §4 together with the dated Project Owner decision DEC-GOV-016 (§4.1, §9.7) |
| Proposed — Pending Project Owner Approval | A recommended resolution exists in a source document but has not been approved |
| Open | The question is recorded but no resolution is proposed |
| Deferred | Owner-authored text explicitly defers the subject beyond the current scope |
| Rejected | The owner has rejected the proposal; none at v1.3 |
| Superseded | Replaced by a later decision; none at v1.3 |
| Requires Verification | The source claims a status that conflicts with other sources or cannot be confirmed from owner-authored text |

ARC-REV §8.1 proposes a different list (Proposed, Pending Review, Approved, Rejected, Deferred, Superseded, Implemented, Verified) and makes the final vocabulary subject to approval. This register uses the list above as instructed; reconciling the two is DEC-GOV-002.

**Record ID scheme**

| Prefix | Meaning | Origin of the ID |
| --- | --- | --- |
| BL-nn | Baseline product and architecture decision | Assigned by this register |
| ADR-nn | Proposed Architecture Decision Record | ARC-REV §6 |
| DEC-xxx-nnn | Open decision from a source document's decision table | The source document, unchanged |
| MPB-OD-nn | Open decision listed in MPB §24 | Position in that list |
| PRD-TBD-nn | Open item listed in PRD §22 | Position in that list |
| DEC-GOV-nnn | Governance conflict or owner acceptance decision raised while building these registers | Assigned by this register |
| CG-nn | Consolidation group of duplicate or closely related decisions | Assigned by this register |

**Decision categories.** Product and scope; Architecture structure; State and execution; Data and identity; Equipment and topology; Engineering models; Interaction (workflow, crew, permissions); 3D and assets; Persistence and session; Facility engineering data; Delivery and platform; Governance.

**Gates and priority.** Gate A (before the proof of concept), Gate B (before kernel and mud-circulation design) and Gate C (before workflow, crew and assessment) follow ARC-REV §7. P1 and P2 follow ARC-REV §6.

## 3. Recovery summary

The "approximately 130" open decisions reported by the audit are exactly 130 and are all recoverable by ID, title and required evaluation — but none of them records options, a recommendation, an owner or a rationale. None of the 130 original source DEC records carries a dated owner approval; each is Open or Deferred. This statement does not extend to the governance records. They are not original source DEC records: they were raised while building the registers. DEC-GOV-003, DEC-GOV-007, DEC-GOV-008 and DEC-GOV-009 were separately approved by the Project Owner on 15 Dec 2026; DEC-GOV-010 and DEC-GOV-011 were separately approved on 16 Dec 2026 under v0.5; DEC-GOV-012 and DEC-GOV-013 were separately approved on 16 Dec 2026 under v0.6; DEC-GOV-014 and DEC-GOV-015 were separately approved on 17 Dec 2026 under v0.7 (§6 and §9.3 to §9.4); DEC-GOV-016 records the Project Owner's decision of 18 Dec 2026 to amend BL-08 and was added in the v0.8 draft (§9.7). Each carries its own approval record.

**Records by register section and status**

| Register section | Approved | Proposed | Open | Deferred | Requires Verification | Total |
| --- | --- | --- | --- | --- | --- | --- |
| B1 Baseline decisions (BL) | 22 | 4 | 0 | 1 | 1 | 28 |
| B2 Stage 71 ADRs | 0 | 15 | 0 | 0 | 0 | 15 |
| B3 Source decision tables (DEC) | 0 | 0 | 126 | 4 | 0 | 130 |
| B3 MPB §24 open decisions (MPB-OD) | 0 | 0 | 10 | 1 | 0 | 11 |
| B3 PRD §22 open items (PRD-TBD) | 0 | 0 | 19 | 1 | 0 | 20 |
| B3 Governance records (DEC-GOV) | 11 | 0 | 5 | 0 | 0 | 16 |
| Total | 33 | 19 | 160 | 7 | 1 | 220 |

No record is Rejected or Superseded at v1.3. The v1.3 draft revision of 18 Dec 2026 coordinates this register with the Master Document Register draft v0.8; it changes no record or status. The v1.2 draft revision corrected a stale version reference in the §9.7 Document Register entry; it changed no record or status. The v1.1 draft revision corrected the duplicated sentence in §9.3 Versioning and the as-of-version references in §2 and §3; it changed no record or status. The v1.0 draft revision synchronized version-history references and changed no record or status. The v0.9 draft revision corrected historical and cross-reference wording only; it changed no record or status. The v0.8 draft revision added DEC-GOV-016 and amended the decision text and evidence of BL-08, whose status remains Approved; it changed no other record or status (§9.7). The v0.7 revision of 17 Dec 2026 added, removed or changed no record; its administrative status transition on the same date added DEC-GOV-014 and DEC-GOV-015 and changed no existing record or status. Version 0.1 held 210 records; three DEC-GOV records were added in v0.2 (DEC-GOV-007 to DEC-GOV-009), two additional owner-acceptance records were added in v0.5 (DEC-GOV-010 and DEC-GOV-011), two further separate v0.6 owner-acceptance records were added under task USC-GOV-REG-008 (DEC-GOV-012 and DEC-GOV-013), two separate v0.7 owner-acceptance records were added at the v0.7 status transition (DEC-GOV-014 and DEC-GOV-015), and one owner decision record was added in the v0.8 draft (DEC-GOV-016).

**What the totals count**

The total counts records, each with its own ID. It does not count independent or resolved architectural decisions: many records repeat the same topic, and only the Approved records are settled.

| Measure | Count | What it counts | What it does not mean |
| --- | --- | --- | --- |
| Total decision records | 220 | Every row in §4 to §6 with its own ID | 220 independent decisions, or 220 resolved decisions |
| Original source DEC records | 130 | Rows taken unchanged from the decision tables of nine source documents (DEC-KRN to DEC-REG) | Approved or proposed decisions; all are Open or Deferred |
| Consolidated decision topics | 34 | The 130 source DEC records grouped by subject: 12 ADRs (43 records), 17 consolidation groups (82 records) and 5 standalone records | Fewer records; every source ID is kept |
| Proposed ADRs | 15 | Stage 71 proposals ADR-01 to ADR-15, one decision each | Approved decisions; none is approved |
| Baseline decisions | 28 | BL-01 to BL-28: 22 Approved, 4 Proposed, 1 Deferred, 1 Requires Verification | That all 28 are approved |
| Open questions without source IDs | 31 | 11 MPB-OD and 20 PRD-TBD items. 29 are cross-referenced to an ADR or consolidation group (CG-18 holds only such items); MPB-OD-01 and MPB-OD-11 stand alone as product questions | New topics in addition to the 34 |
| Governance records | 16 | DEC-GOV-001 to 006, conflicts found while building the registers; DEC-GOV-007 to 009, separate v0.2 owner acceptance decisions; DEC-GOV-010 and DEC-GOV-011, separate v0.5 owner acceptance decisions; DEC-GOV-012 and DEC-GOV-013, separate v0.6 owner acceptance decisions; DEC-GOV-014 and DEC-GOV-015, separate v0.7 owner acceptance decisions; and DEC-GOV-016, the owner decision of 18 Dec 2026 amending BL-08. Eleven are Approved (DEC-GOV-003, 007, 008, 009, 010, 011, 012, 013, 014, 015 and 016); the other five are Open | Architecture decisions; DEC-GOV-016 amends a baseline record and does not approve any ADR |

Check: 28 + 15 + 130 + 31 + 16 = 220. The 33 Approved records comprise 22 baseline records and eleven governance approvals (DEC-GOV-003, DEC-GOV-007, DEC-GOV-008, DEC-GOV-009, DEC-GOV-010, DEC-GOV-011, DEC-GOV-012, DEC-GOV-013, DEC-GOV-014, DEC-GOV-015 and DEC-GOV-016); the 7 Deferred records are also settled. Every other record awaits the Project Owner.

**Source decision tables**

| Source | Section | IDs | Count |
| --- | --- | --- | --: |
| KRN | §25 | DEC-KRN-001 to 012 | 12 |
| SYS | §28 | DEC-MST-001 to 014 | 14 |
| EQP | §26 | DEC-EQP-001 to 014 | 14 |
| OPS | §29 | DEC-OPS-001 to 014 | 14 |
| AI | §27 | DEC-AI-001 to 015 | 15 |
| 3D-ARC | §31 | DEC-RIG3D-001 to 014 | 14 |
| 3D-MOD | §29 | DEC-MOD-001 to 014 | 14 |
| REF | §28 | DEC-FAC-001 to 018 | 18 |
| REG | §26 | DEC-REG-001 to 015 | 15 |
| **Total** |  |  | **130** |

**Limitations**

- **Missing decision fields.** The nine source tables give only a decision title and a "required evaluation" note. KRN §25 itself lists problem statement, options, criteria, selected approach, rationale, consequences, status and approval as required fields; all are absent and are shown here as "not documented".
- **Consolidation.** Of the 130, 43 map directly to 12 of the 15 ADRs, 82 fall into 17 consolidation groups and 5 stand alone — 34 distinct decision topics in total. Source IDs are kept; nothing is merged away.
- **ADR detail.** Each ADR’s subject, recommended direction, priority and gate come from ARC-REV §6–§7. ARC-REV-001 v0.2 is a registered Project document (Document Register DR-04), but its status is Draft — For Project Owner Review: it is not an approved architecture authority, and the Project Owner confirmed it as the Stage 71 working baseline on 15 Dec 2026 (DEC-GOV-003, Approved). Each ADR’s question, options, rationale and affected sections come from §7 of the 15 Dec integration review, an uncontrolled source outside the Project (Document Register DM-33) whose status is DEC-GOV-005. All 15 ADRs could be reconstructed without loss, but neither source makes any of them approved.
- **Overlap.** MPB-OD and PRD-TBD items repeat several DEC topics; they are kept as separate source records and cross-referenced to the same groups.
- **Lost history.** Decisions recorded only in the predecessor versions DM-21 to DM-32, which are not available in the Claude Project Context at the review date, cannot be recovered from the Project. DM-31 and DM-32 are recorded as Superseded, because the Project Owner confirmed their replacement on 15 Dec 2026 (DEC-GOV-003, DEC-GOV-007).

## 4. Register B1 — Baseline decisions

Twenty-two baseline decisions are recorded as Approved. Every one is supported by the owner-authored Project Instructions: 15 by the Project Instructions alone, 6 by both the Project Instructions and an HDO approval label, and 1 (BL-08, as amended in v0.8) by the Project Instructions together with the dated Project Owner decision DEC-GOV-016 (§4.1, §9.7). None rests on HDO alone. Three Approved records each contain one clause that rests only on HDO or on a draft document; those clauses are flagged for Project Owner confirmation. None of the 13 source Project documents in the 15 Dec 2026 inventory snapshot was approved as a document at that review date. No separate dated approval record was found for the 22 baseline (BL) decisions themselves; their approved status rests on the evidence in §4.1. The amendment of BL-08 was recorded through DEC-GOV-016 (18 Dec 2026) in the v0.8 draft (§9.7). The governance records are a different group: DEC-GOV-003, DEC-GOV-007, DEC-GOV-008 and DEC-GOV-009 each have their own Project Owner approval record dated 15 Dec 2026; DEC-GOV-010 and DEC-GOV-011 each have their own approval record dated 16 Dec 2026; DEC-GOV-012 and DEC-GOV-013 also have their own approval records dated 16 Dec 2026; DEC-GOV-014 and DEC-GOV-015 have their own approval records dated 17 Dec 2026; and DEC-GOV-016 records the dated owner decision of 18 Dec 2026 amending BL-08. Three Approved decisions — the six layers, seven subsystems and kernel component list — conflict with current drafts and await ADR-03.

| ID | Decision | Source evidence | Approval evidence (v0.2 check) | Category | Status | Conflicts and dependencies | Owner action |
| --- | --- | --- | --- | --- | --- | --- | --- |
| BL-01 | Integrated upstream platform, not a collection of separate simulators or games | PI §2; HDO §2–3; MPB §2, §23 items 1–2 | PI only; HDO §2–3 restates it without an approval label | Product and scope | Approved | Consistent across all documents | None |
| BL-02 | Learn, Practice and Assess as the three learning modes | PI §3; HDO §2; MPB §6 | PI only; HDO §2 restates it without an approval label | Product and scope | Approved | Consistent | None |
| BL-03 | Design for Full Crew & Team Simulation; implement Individual Role Simulation first | PI §4; HDO §5 | Both: PI §4 and HDO §5 (“Approved team architecture”) | Interaction | Approved | Consistent (AI §1.3, §8.7) | None |
| BL-04 | Multiplayer, cloud accounts and enterprise infrastructure deferred | PI §4; HDO §5 | Both: PI §4 defers all three; HDO §5 defers multiplayer | Delivery and platform | Deferred | Basis for the deferred items in CG-13 | None |
| BL-05 | Modern Land Drilling Rig first, adaptable to offshore and other upstream facilities | PI §4; HDO §6 | PI only; HDO §6 has no approval label | Product and scope | Approved | Consistent | None |
| BL-06 | Initial MVP: Land Drilling Rig — Basic Drilling and Mud-Circulation Operation | PI §4; HDO §7 | PI only; HDO §7 has no approval label | Product and scope | Approved | “Basic drilling” has no model owner (F-15) | Decide ADR-12 |
| BL-07 | First diagnostic scenario: Reduced Mud-Pump Performance / Abnormal Circulation Response, SCN-DRL-MUD-001 | PI §4 (title); HDO §7.3 (ID) | PI only, for the title. The ID appears only in HDO §7.3, which has no approval label, and in draft PRD §8.6: flagged for owner confirmation | Product and scope | Approved | Depends on ADR-01, ADR-02, ADR-10 | Decide those ADRs; confirm the scenario ID |
| BL-08 | Android-first delivery. Prototype 0.1 must be runnable as an installable Android application package from the beginning; Android is a first-class delivery and validation target, and a browser-only or PWA-only build does not satisfy the Prototype 0.1 Android requirement. Desktop/browser execution is retained as a parallel validation target, using a shared codebase where technically justified. The final product remains intended for distribution through Google Play; publishing Prototype 0.1 to the public Play Store is not required. Packaging framework, native or wrapper implementation, technology stack and any paid service are not decided by this record. Amended in v0.8 (DEC-GOV-016); wording to v0.7: “Browser-first delivery for Android and desktop browsers; PWA and Android packaging may follow” | PI §4; HDO §11; Project Owner decision of 18 Dec 2026, GitHub Issue #9 (DEC-GOV-016) | To v0.7: PI only; HDO §11 calls the technology baseline “proposed”. From v0.8: amended by the dated Project Owner decision DEC-GOV-016 (Approved, 18 Dec 2026); PI §4 wording not yet updated (RA-17) | Delivery and platform | Approved | Packaging approach open (DEC-MST-013, PRD-TBD-19); final stack open (DEC-MST-001, PRD-TBD-01, BL-09); PI §4 still states browser-first delivery (§7.2) | Decide whether to update PI §4 (RA-17); packaging approach through CG-17 |
| BL-09 | Technology baseline: TypeScript, Three.js, HTML/CSS, WebGL 2, JSON, IndexedDB; HDO §11 adds glTF/GLB | PI §4 calls it “proposed” and requires prototype validation; HDO §11 | Not approved: PI §4 and HDO §11 both call it proposed | Delivery and platform | Proposed — Pending Project Owner Approval | Validated in the proof of concept (PRD Phase 2); DEC-MST-001. From v0.8, validation must also cover the installable Android application package required by BL-08 as amended (DEC-GOV-016); BL-09 itself is unchanged | Confirm after the proof of concept |
| BL-10 | Zero development budget; no mandatory paid services, APIs, assets or cloud infrastructure | PI §4; HDO §12 | PI only; HDO §12 has no approval label | Delivery and platform | Approved | Consistent | None |
| BL-11 | Local-first persistence | PI §4; HDO §12 | PI only; HDO §12 has no approval label | Persistence and session | Approved | Persistence and Session Architecture not available in the Project Context (DM-03) | Decide DM-03 under ADR-15 |
| BL-12 | Six-layer architecture | PI §5; HDO §4.1 | Both: PI §5 and HDO §4 (“Approved product architecture”) | Architecture structure | Approved | Conflicts with the eight layers in SYS §4.1 (F-03) | Decide ADR-03 |
| BL-13 | Seven shared subsystems | PI §5; HDO §4.2 | Both: PI §5 and HDO §4 | Architecture structure | Approved | SYS §4.3 defines sixteen components, unmapped | Decide ADR-03 |
| BL-14 | Shared Simulation Kernel with ten named components | PI §5; HDO §4.3 | Both: PI §5 and HDO §4 | Architecture structure | Approved | KRN §3.1 lists a different ten | Decide ADR-03 |
| BL-15 | One authoritative owner of engineering state; UI and rendering never modify it | HDO §4.3; PI §5 | Both, for single ownership: PI §5 and HDO §4.3. The clause that UI and rendering never modify state is explicit only in HDO §4.3: flagged for owner confirmation | State and execution | Approved | Mechanism proposed in ADR-06 | Decide ADR-06; confirm the UI and rendering clause |
| BL-16 | Every state-changing command from users, AI crew and scenarios passes one validation pathway | PI §7; HDO §4.3 | Both: PI §7 and HDO §4.3 | State and execution | Approved | Mechanism proposed in ADR-04 and ADR-07 | Decide ADR-04, ADR-07 |
| BL-17 | Fidelity classes A (Reference-Verified), B (Engineering-Informed), C (Illustrative) | PI §6; HDO §10 | PI only; HDO §10 has no approval label | Engineering models | Approved | Effective-fidelity rule proposed in ADR-08 | Decide ADR-08 |
| BL-18 | No invented manufacturer data, ratings, limits, standards or reference values | PI §6 | PI only | Engineering models | Approved | Consistent (REF §19.9, REG §8.5) | None |
| BL-19 | Central units and quantities dictionary, dimensional validation, provenance and quality classification | PI §6; HDO §8 | PI only; HDO §8 has no approval label | Data and identity | Approved | Dictionary not yet established (RG-01); vocabularies diverge (F-09) | Decide ADR-08, ADR-09 |
| BL-20 | Stable identifiers; display names never used as IDs | PI §7 | PI only | Data and identity | Approved | Three proposed ID conventions (F-12) | Decide ADR-09 |
| BL-21 | Rendering frame rate never determines engineering behaviour | PI §7 | PI only | State and execution | Approved | Mechanism proposed in ADR-13 | Decide ADR-13 |
| BL-22 | Engineering calculations separate from rendering and UI code | PI §6; HDO §8 | PI only; HDO §8 has no approval label | Architecture structure | Approved | Consistent | None |
| BL-23 | Educational software only; not certified control software; no physical equipment control | PI §6; MPB §18; PRD §9.4 | PI only, for educational software that is not certified control software. “No physical equipment control” appears only in draft MPB §18 and PRD §9.4: flagged for owner confirmation | Product and scope | Approved | Consistent | Confirm the “no physical equipment control” clause |
| BL-24 | Initial development sequence of ten stages | HDO §13, labelled “approved” in a draft document | HDO approval label only; not in PI | Governance | Requires Verification | Conflicts with MPB §20, PRD §15 and SYS §26 (DEC-GOV-001) | Decide DEC-GOV-001 |
| BL-25 | Reference configuration: manufacturer-neutral 1,500 hp class AC electric/VFD Top Drive rig | HDO §6 calls it “proposed”; MPB §12.2; REF §1.3, §4.1 | Not approved: HDO §6 calls it proposed; not in PI | Facility engineering data | Proposed — Pending Project Owner Approval | Meaning of 1,500 hp open (DEC-FAC-001) | Confirm the reference |
| BL-26 | First human-controlled role: Driller | MPB §10.1, §23 item 5; SYS §7.2; AI §6.2; PRD §6.1 | Not approved: draft documents only | Interaction | Proposed — Pending Project Owner Approval | Not named in PI or HDO; Driller permission profile undefined (AI §30) | Confirm |
| BL-27 | Deterministic rule-based virtual crew in the MVP, with no mandatory external AI service | MPB §10.2, §17; AI §2.7, §10.2; PRD §6.2 | Not approved: draft documents only | Interaction | Proposed — Pending Project Owner Approval | PI §4 says only “virtual agents” | Confirm |
| BL-28 | No application code until the owner authorises implementation | PI §9, §12; HDO §16 | PI only; HDO §16 restates it without an approval label | Governance | Approved | Consistent | None |

PI = Project Instructions (USC-GOV-DOC-REG-001, DM-34).

**4.1 Verification of the 22 Approved records (v0.2)**

Each Approved record was checked against the Project Instructions and HDO. HDO counts as approval evidence only where it labels the content approved: §4 (“Approved product architecture”), §5 (“Approved team architecture”) and §13 (“approved initial development sequence”). Other HDO sections state requirements without an approval label.

| Evidence basis | Records | Count | Result |
| --- | --- | --- | --- |
| Project Instructions only | BL-01, BL-02, BL-05, BL-06, BL-07, BL-10, BL-11, BL-17, BL-18, BL-19, BL-20, BL-21, BL-22, BL-23, BL-28 | 15 | Approved retained |
| Both the Project Instructions and an HDO approval label | BL-03, BL-12, BL-13, BL-14, BL-15, BL-16 | 6 | Approved retained |
| Project Instructions, amended by a dated Project Owner decision | BL-08 (PI only to v0.7; amended in v0.8 under DEC-GOV-016, 18 Dec 2026) | 1 | Approved retained; decision text amended by the owner |
| HDO approval label only | None among the 22 | 0 | — |
| Total |  | 22 | No status changed |

The only record whose approval rests on an HDO label alone is BL-24 (HDO §13). It was already Requires Verification in v0.1 and remains so. BL-04 (Deferred) rests on both PI §4 and HDO §5.

Three Approved records each contain one clause without owner-authored support. Each record stays Approved for the part that the Project Instructions support, and the clause is flagged for Project Owner confirmation.

| Record | Clause flagged | Where the clause appears | Owner action |
| --- | --- | --- | --- |
| BL-07 | Scenario ID SCN-DRL-MUD-001 | HDO §7.3, which has no approval label; draft PRD §8.6 | Confirm the ID |
| BL-15 | UI and rendering never modify engineering state | HDO §4.3 only. PI §5 and §7 support it in substance through single state ownership and the separation of presentation from the kernel | Confirm the clause |
| BL-23 | No physical equipment control | Draft MPB §18 and PRD §9.4 | Confirm the clause |

Two qualifications apply to all 22 records. The Project Instructions are owner-authored but carry no document ID, version or date (Document Register DM-34). No separate dated approval record was found for any of the 22 baseline records in any source; from v0.8, the amendment of BL-08 is recorded with its own dated owner decision, DEC-GOV-016 (§9.7). The four governance records DEC-GOV-003, DEC-GOV-007, DEC-GOV-008 and DEC-GOV-009 are not part of this group and have their own dated approval records.

## 5. Register B2 — Stage 71 proposed ADRs

All 15 ADRs from USC-MST-ARC-REV-001 §6 are captured individually and remain Proposed — Pending Project Owner Approval (ARC-REV §6.1). For each one the owner may approve, modify, reject or defer. Subject, direction, priority and gate come from ARC-REV §6–§7, a registered document in Draft — For Project Owner Review; question, options and rationale come from §7 of the 15 Dec integration review, an uncontrolled source (DM-33). Neither source is an approved architecture authority. None needed to be marked Requires Verification.

| ADR | Title | Category | Priority | Gate | Recommended direction | Status |
| --- | --- | --- | --- | --- | --- | --- |
| ADR-01 | Mud Pump / Motor / VFD Representation | Equipment and topology | P1 | B | Separate VFD, motor and pump in a package assembly; commands resolve to the VFD | Proposed — Pending Project Owner Approval |
| ADR-02 | Ownership of Circulation Pressure and Flow | Engineering models | P1 | B | Hydraulics owns loop pressures at named nodes; pump model owns delivered flow | Proposed — Pending Project Owner Approval |
| ADR-03 | Canonical Architecture Layer Structure | Architecture structure | P1 | A | Keep the approved six layers; map SYS's eight into them | Proposed — Pending Project Owner Approval |
| ADR-04 | Command Validation and Control Logic Ownership | State and execution | P1 | B | Control-logic model owns permissives and transitions; gateway validates and enforces | Proposed — Pending Project Owner Approval |
| ADR-05 | Equipment Connectivity and Active Flow Path | Equipment and topology | P2 | B | Kernel connection graph resolves the live path; MVP valves registered or explicitly excluded | Proposed — Pending Project Owner Approval |
| ADR-06 | Authoritative Simulation State | State and execution | P1 | A | Kernel State Store is the sole authoritative custodian | Proposed — Pending Project Owner Approval |
| ADR-07 | Permissions, Actors and Event Logging | Interaction | P2 | C | One permission service; every actor action in the event log | Proposed — Pending Project Owner Approval |
| ADR-08 | Data Status, Provenance and Measurement Quality | Data and identity | P1 | B | Three separate axes; quality propagation; effective-fidelity cap | Proposed — Pending Project Owner Approval |
| ADR-09 | Canonical Entity IDs and Quantity Dictionary | Data and identity | P1 | A | One corrected ID convention; IDs opaque after issue; minimal dictionary | Proposed — Pending Project Owner Approval |
| ADR-10 | MVP Instrumentation and Measurement Set | Engineering models | P2 | B | Required indications, each with a declared source and derivation | Proposed — Pending Project Owner Approval |
| ADR-11 | MVP Mud-Circulation Topology and Volume Balance | Equipment and topology | P2 | B | Lumped segments, explicit simplifications, Well entity, volume balance | Proposed — Pending Project Owner Approval |
| ADR-12 | Basic Drilling State Model and Well Context | Engineering models | P2 | C | Limited Class C drilling-state model and Well Context service | Proposed — Pending Project Owner Approval |
| ADR-13 | Deterministic Simulation Execution | State and execution | P1 | A | Fixed step, step-stamped inputs, scheduled agents, faults as commands | Proposed — Pending Project Owner Approval |
| ADR-14 | Engineering and Rendering Coordinate Systems | 3D and assets | P1 | A | Engineering data stays Z-up; one conversion at the rendering adapter | Proposed — Pending Project Owner Approval |
| ADR-15 | Architecture and Document Governance Registers | Governance | P1 | A | One decision register and one document register | Proposed — Pending Project Owner Approval |

The entries below give the remaining fields for each ADR. "Linked" lists source decisions consolidated under it (Section 6).

### ADR-01 — Mud Pump / Motor / VFD Representation

- **Context.** REG gives the pump an electrical port while registering motor and VFD separately, with no motor–pump mechanical connection (findings F-01, critical, and F-11).
- **Source.** ARC-REV §5.1, §6; integration review §3 and §7.
- **Options.** A: one pump entity with package-level ports. B: separate VFD, motor(s) and pump in a package assembly, joined electrically and mechanically. C: separate entities plus an aggregate pump electrical port.
- **Recommended.** B. Commands resolve to the VFD; the UI may show one Mud Pump control point. Add an equipment-to-system association table and a primary-system rule. Motor arrangement and count stay TBD.
- **Consequences and dependencies.** Removes the double supply route and lets the scenario separate drive-side from pump-side causes. Needs ADR-09 IDs and, for data, USC-RIG-ELE-001 (DM-06, not available in the Project Context). Linked: DEC-REG-003, DEC-REG-004; related DEC-FAC-008, DEC-FAC-010.
- **Affected.** REG §3.5, §6.2, §6.5, §9.5, §12.3, §15.3, §22.2; EQP §21.1; OPS §25.4; PRD §8.3 wording.

### ADR-02 — Ownership of Circulation Pressure and Flow

- **Context.** Pump discharge and standpipe pressure are assigned to a pump model and an unregistered standpipe model, while hydraulics also owns pressure (F-02, critical).
- **Source.** ARC-REV §5.1, §6; integration review §3 and §7.
- **Options.** A: hydraulics owns every loop pressure by named node; pump owns delivered flow; instrument models own indications. B: pump model owns discharge pressure; hydraulics owns losses and standpipe pressure. C: a separate standpipe model.
- **Recommended.** A. The pump–hydraulics load loop is resolved under ADR-13.
- **Consequences and dependencies.** One pressure solution keeps both readings consistent. Provisional until checked against USC-DRL-HYD-001 and USC-DRL-MUD-001 (DM-04 and DM-05, neither available in the Project Context). Related PRD-TBD-07.
- **Affected.** REG §6.6, §14.3, §16.3; EQP §14.3.

### ADR-03 — Canonical Architecture Layer Structure

- **Context.** The approved six layers (BL-12) differ from SYS's eight, and the subsystem and kernel lists are unmapped (F-03).
- **Source.** ARC-REV §5.2, §6; integration review §7.
- **Options.** A: adopt eight layers and update Project Instructions §5 and HDO §4.1. B: keep six and map SYS into them. C: leave both unmapped.
- **Recommended.** B. Restore "Digital Facility, Equipment & Connectivity" beneath the kernel, treat SYS L8 as cross-cutting runtime, publish one mapping table, and amend KRN §3.1 to place the connection graph and control logic.
- **Consequences and dependencies.** Fixes code-module structure for the proof of concept. Depends on BL-12 to BL-14; places ADR-04 and ADR-05 components. Option A would also require DEC-GOV-004.
- **Affected.** SYS §4.1, §4.3; KRN §3.1–3.2; Project Instructions §5 and HDO §4.1 under option A only.

### ADR-04 — Command Validation and Control Logic Ownership

- **Context.** Permissives, interlocks and transitions to RUNNING are evaluated in four places, and COMPLETED is undefined (F-04, M-01).
- **Source.** ARC-REV §5.2, §6; integration review §7.
- **Options.** A: the gateway owns the rules. B: a control-logic model per controlled equipment owns permissives, interlocks and operational-state transitions; the gateway enforces and reads permissive status. C: equipment behaviour models own control and physics together.
- **Recommended.** B, with one command-outcome list. COMPLETED means processing finished; the physical result is known only from state and events.
- **Consequences and dependencies.** Keeps the gateway generic and lets scenarios fault control behaviour separately from pump physics. Implements BL-16; component placement depends on ADR-03; related DEC-OPS-008.
- **Affected.** KRN §2.4, §5.5, §6.5, §8.4–8.6; OPS §8.3, §10.3, §14.4; EQP §13.6; REF §14.4.

### ADR-05 — Equipment Connectivity and Active Flow Path

- **Context.** No runtime component resolves the active flow path, and no valves are registered (F-05).
- **Source.** ARC-REV §5.2, §6; integration review §7.
- **Options.** A: a kernel connection graph resolves the live network from connections, availability and valve states. B: the hydraulics model resolves topology. C: the workflow decides.
- **Recommended.** A. Register the MVP valves or record explicitly that the loop has none; positions are subject to OTD-LR-008.
- **Consequences and dependencies.** One resolution serves hydraulics, flow visualisation and agent observation. Depends on ADR-03 and on group CG-04. Linked: DEC-EQP-006; related PRD-TBD-09.
- **Affected.** KRN §3.1; EQP §12.6–12.8; REG §6.5, §23.3; OPS §13.4, §25.4.

### ADR-06 — Authoritative Simulation State

- **Context.** EQP lets equipment entities retain state, and three state taxonomies coexist (F-06, F-08).
- **Source.** ARC-REV §5.2, §6; integration review §7.
- **Options.** A: the kernel State Store is sole custodian; equipment definitions hold schema; owners write only through the orchestrator's commit. B: equipment objects hold state and the kernel synchronises copies.
- **Recommended.** A, with EQP §9.2's six state categories canonical and lifecycle kept outside session state.
- **Consequences and dependencies.** One copy of state simplifies snapshot and replay. Implements BL-15; PRD §11.4 already makes its requirement conditional on this ADR. Linked: DEC-KRN-003, DEC-EQP-004, DEC-EQP-012.
- **Affected.** EQP §9.3, §19.3; KRN §6.4; MPB §8.5.

### ADR-07 — Permissions, Actors and Event Logging

- **Context.** Permission checks sit in four places, non-state-changing actions bypass the event log, and no Driller permission profile exists (F-07).
- **Source.** ARC-REV §5.2, §6; integration review §7.
- **Options.** A: one Permission and Authority service decides and the gateway enforces; agents may pre-check. B: rules inside the gateway. C: each actor subsystem checks its own.
- **Recommended.** A. Every actor action, state-changing or not, is an event in the kernel event log. Define CONDITIONALLY\_ALLOWED handling, the Driller profile and the command-permission register (RG-12).
- **Consequences and dependencies.** One rule set for humans and agents and one evidence trail for assessment. Implements BL-16; depends on BL-26. Linked: DEC-OPS-005, DEC-AI-001, DEC-AI-003, DEC-AI-005, DEC-AI-006, DEC-AI-009.
- **Affected.** SYS §7; AI §3.1, §7.4, §9.4, §15.2, §16.2; KRN §8.4, §9, §14; OPS §24.2.

### ADR-08 — Data Status, Provenance and Measurement Quality

- **Context.** Six or more vocabularies coexist, with no quality-propagation or effective-fidelity rule (F-09, F-10).
- **Source.** ARC-REV §5.2, §6; integration review §7.
- **Options.** A: three axes — parameter data status (REF §20.2 list), value provenance (HDO §8), measurement quality (GOOD, UNCERTAIN, STALE, INVALID, UNAVAILABLE, SUBSTITUTED, INTERPOLATED). B: one merged field.
- **Recommended.** A. Outputs take the worst input quality unless the model contract says otherwise. Effective fidelity is capped by inputs: ILLUSTRATIVE caps at Class C, ASSUMED or ESTIMATED at Class B. Every indication carries simulated provenance.
- **Consequences and dependencies.** Implements BL-17 and BL-19; the Data and Knowledge Architecture (DM-01, not available in the Project Context) would normally own it. Linked: DEC-EQP-008, DEC-OPS-009, DEC-REG-008.
- **Affected.** KRN §10.4–10.5, §17; EQP §8.4; REF §3.3, §20.2, §21.5; REG §8.4, §13.5, §17.4; AI §12.4; 3D-ARC §5.9.

### ADR-09 — Canonical Entity IDs and Quantity Dictionary

- **Context.** Three proposed ID conventions coexist, and no canonical data model or quantity dictionary exists (F-12, M-03, M-04).
- **Source.** ARC-REV §5.2, §6; integration review §7.
- **Options.** A: the REG §3 conventions with corrections. B: opaque generated IDs plus readable tags.
- **Recommended.** A, with four rules: IDs are opaque once issued; IDs never encode ratings, parents or configuration facts; facility and equipment configuration records get distinct prefixes; a port ID is the equipment ID plus the local port name. Start the quantity dictionary with MVP quantities only.
- **Consequences and dependencies.** Unblocks the first entity in the proof of concept. Implements BL-19 and BL-20; needs RG-01 and RG-02; DM-01 is not available in the Project Context. Linked: DEC-MST-002, DEC-EQP-001, DEC-EQP-002, DEC-RIG3D-003, DEC-MOD-002, DEC-REG-001, DEC-REG-002, DEC-REG-010.
- **Affected.** REG §3, §6.5–6.6, §7.5, §17.3; EQP §6.2, §11.9; KRN §6.2; REF §3.5; 3D-ARC §6.3.

### ADR-10 — MVP Instrumentation and Measurement Set

- **Context.** No return-flow or pump-speed indication is registered, and the derivation of flow-in is undeclared (F-13).
- **Source.** ARC-REV §5.2, §6; integration review §7.
- **Options.** A: a full set — pump discharge and standpipe pressure, flow-in, return flow, pump speed or stroke rate, tank level, drive and electrical status — each with a declared derivation. B: pressure and true flow only.
- **Recommended.** A. Whether flow-in derives from pump speed or from delivered flow is a scenario-design choice that must be declared. Link standpipe pressure to the workflow.
- **Consequences and dependencies.** Defines the diagnostic signal of SCN-DRL-MUD-001. Depends on ADR-02; DM-07 is not available in the Project Context. Linked: DEC-FAC-014; related PRD-TBD-11.
- **Affected.** REG §6.6, §13, §16.3; REF §14.6; OPS §25.3–25.4.

### ADR-11 — MVP Mud-Circulation Topology and Volume Balance

- **Context.** Connection endpoints are unresolved, no well entity exists, the return stream and solids boundary are missing, simplifications are unstated and fluid in transit has no owner (F-14).
- **Source.** ARC-REV §5.2, §6; integration review §7.
- **Options.** A: lumped segments with an explicit simplification record. B: detailed piping and manifolds now.
- **Recommended.** A. A Well entity owns the annulus; every endpoint gets an entity and port; the standpipe-to-drillstring lumping is stated; a shaker-to-tank stream is added; removed solids are recorded as excluded; the single-tank loop is labelled a simplification. Tank inventory owns tank volume, and hydraulics or a loop-volume record owns fluid in transit, with a volume-balance check.
- **Consequences and dependencies.** Makes topology validation possible. Depends on ADR-01, ADR-05 and ADR-12. Linked: DEC-REG-007; related DEC-FAC-009, PRD-TBD-09. PRD §8.3 already includes the well and the return-to-tank path.
- **Affected.** REG §6.5, §9, §10.6, §11.3, §23.5; REF §9.2, §17; OPS §13.

### ADR-12 — Basic Drilling State Model and Well Context

- **Context.** Basic drilling and well context are MVP services in HDO §7.2 but have no model owner (F-15).
- **Source.** ARC-REV §5.2, §6; integration review §7.
- **Options.** A: a Class C drilling-state model (on or off bottom, Top Drive rotation state, bit-depth change at a scenario-declared rate) plus a Well Context service. B: drop drilling and retitle the MVP, which changes BL-06. C: drilling as animation only, which MPB §13.6 rejects.
- **Recommended.** A, added to MPB §13.3 and KRN §19.3 with limitations stated.
- **Consequences and dependencies.** Honours BL-06 at minimal scope and supplies annulus geometry to hydraulics. PRD §8.4 item 7 already lists basic drilling-state behaviour. Linked: DEC-RIG3D-010, DEC-FAC-017; related OTD-LR-013.
- **Affected.** MPB §13.3; KRN §19.3; REF §17, §21.4; REG §14.3, §19.3; OPS §25.5.

### ADR-13 — Deterministic Simulation Execution

- **Context.** The kernel cycle has no agent step and no rule mapping inputs to steps; fault injection has two paths; the pump load loop is unresolved (F-16).
- **Source.** ARC-REV §5.2, §6; integration review §7.
- **Options.** A: fixed step, step-stamped inputs, defined cycle steps for agents and scenario, faults as commands. B: frame-driven variable step, which conflicts with BL-21.
- **Recommended.** A. Choose the step in the proof of concept within KRN §5.4's proposed range; apply each input on the step after acceptance; schedule agents at a defined cycle step; inject faults as scenario-actor commands that set declared model fault parameters; resolve the load loop by a declared method; record the runtime engine and version.
- **Consequences and dependencies.** Makes replay and assessment repeatable. Implements BL-21; resolves the loop raised by ADR-02. PRD §11.3 already states these directions as requirements. Linked: DEC-KRN-001, DEC-KRN-002, DEC-KRN-006, DEC-OPS-007, DEC-OPS-014, DEC-AI-008.
- **Affected.** KRN §5.4–5.5, §8.3, §11.3, §12.4; AI §27; OPS §29; PRD §11.3 qualifier.

### ADR-14 — Engineering and Rendering Coordinate Systems

- **Context.** The engineering frame is Z-up while glTF and Three.js are Y-up; no conversion point is designated, and REF §6.5 implies conversion at export (F-17).
- **Source.** ARC-REV §5.2, §6; integration review §7.
- **Options.** A: convert at asset export. B: one rotation node at the facility root, with a correction per asset. C: engineering data stays Z-up; assets are standard glTF; one rendering-adapter function converts each placement once.
- **Recommended.** C. Positions map as (x, y, z) engineering → (x, z, −y) runtime, a −90° rotation about X with determinant +1. Orientation is stored as a unit quaternion or a stated Euler order. Each asset class declares which engineering direction its glTF front faces, and an exporter's up-axis option counts as the asset-side conversion.
- **Consequences and dependencies.** Prevents double conversion and mirroring; the proof-of-concept test asset (3D-MOD §7.8, PRD Phase 2 exit criteria) verifies it. Linked: DEC-RIG3D-001, DEC-RIG3D-002, DEC-RIG3D-004, DEC-RIG3D-014, DEC-MOD-003, DEC-MOD-010, DEC-FAC-016.
- **Affected.** 3D-ARC §5.2, §5.7, §25.3; 3D-MOD §7.6–7.7; REF §6.5; REG §17.2.

### ADR-15 — Architecture and Document Governance Registers

- **Context.** The 130 source decisions are spread across nine tables with duplicates, and no central registers exist (F-18, F-19, M-02).
- **Source.** ARC-REV §5.2, §6, §8; integration review §7.
- **Options.** A: one decision register and one document register in the Project, with per-document decision tables reduced to references. B: keep the per-document tables.
- **Recommended.** A. Import the 130 decisions, merge duplicates, add ADR-01 to ADR-15, and record transfer, replacement or deferral for each document not available in the Project Context. In this register, merging is done through consolidation groups that keep every source ID (§8, rule 4).
- **Consequences and dependencies.** This register and USC-GOV-DOC-REG-001 were prepared under option A and accepted as v0.2 on 15 Dec 2026 (DEC-GOV-008, DEC-GOV-009); neither their existence nor their acceptance approves ADR-15. Approving or rejecting ADR-15 is a separate decision from accepting either register (DEC-GOV-008, DEC-GOV-009). Related: DEC-GOV-002, DEC-GOV-003, DEC-GOV-005 and DEC-GOV-007. Linked: DEC-MOD-014, DEC-FAC-018, DEC-REG-015.
- **Affected.** The decision tables of all nine architecture documents; HDO §15; ARC-REV §3.1.

## 6. Register B3 — Open decisions recovered from source documents

The 130 source DEC records reduce to 34 decision topics: 12 ADRs, 17 consolidation groups and 5 standalone records. The 31 MPB and PRD open items are cross-referenced to the same ADRs and groups, or to CG-18, which holds only such items; the 11 governance records stand apart. For every B3 record, options, recommended option and owner are not documented in the source; the owner action is to decide it through its linked ADR or group.

**6.1 Consolidation groups**

Groups merge duplicate or closely related decisions without losing their source IDs. CG-18 holds only MPB and PRD items.

| Group | Topic | Member records | Linked ADR or gap | Timing |
| --- | --- | --- | --- | --- |
| CG-01 | Persistence, serialisation and storage format | DEC-KRN-004, KRN-005, KRN-009, MST-005, EQP-013, OPS-011, RIG3D-013, REG-014; MPB-OD-08; PRD-TBD-14, PRD-TBD-17 | Persistence and Session Architecture not available in the Project Context (DM-03) | PRD Phases 3 and 7 |
| CG-02 | Versioning and compatibility | DEC-KRN-008, EQP-009, REG-009 | ADR-15; one session manifest (M-08) | Gate A |
| CG-03 | Interface and model-contract conventions | DEC-KRN-007, MST-003, MST-004, EQP-007, OPS-006 | Related ADR-02, ADR-04 | Gate B |
| CG-04 | Ports, connections and compatibility rules | DEC-EQP-005, EQP-014, REG-005, REG-006 | Feeds ADR-01, ADR-05, ADR-11 | Gate B |
| CG-05 | Mobile and performance targets | DEC-KRN-011, MST-007, MST-014, RIG3D-009, MOD-013; MPB-OD-02; PRD-TBD-02, PRD-TBD-03 | Measured in the proof of concept | May stay open during the proof of concept (ARC-REV §7.4) |
| CG-06 | Asset sourcing and production tooling | DEC-MST-006, RIG3D-007, MOD-001, MOD-012; MPB-OD-06; PRD-TBD-18 | Asset and Licensing Register (RG-03) | May stay open during the proof of concept |
| CG-07 | Asset budgets and LOD | DEC-RIG3D-008, MOD-005, MOD-006, MOD-007 | None | May stay open during the proof of concept |
| CG-08 | Asset binding and metadata | DEC-EQP-010, MOD-004, MOD-011, REG-012 | Sub-node mapping (M-12) | Gate A, first asset |
| CG-09 | Scene, navigation and visual presentation | DEC-RIG3D-005, RIG3D-006, RIG3D-011, RIG3D-012, MOD-008, MOD-009; MPB-OD-05 | Visual-state owner (M-14) | May stay open during the proof of concept |
| CG-10 | Workflow engine design | DEC-OPS-001, OPS-002, OPS-003, OPS-004, OPS-010, OPS-013 | None | Gate C |
| CG-11 | Scenario and assessment | DEC-MST-008, OPS-012, AI-013; MPB-OD-09; PRD-TBD-12, PRD-TBD-13, PRD-TBD-16 | Scenario and Assessment Architecture not available in the Project Context (DM-02) | Gate C |
| CG-12 | Roles and virtual crew for the MVP | DEC-AI-002, AI-004, AI-007, AI-014 | Related ADR-07, ADR-13 | Gate C |
| CG-13 | Multi-user and team simulation | DEC-KRN-012, MST-010, AI-011, AI-012; MPB-OD-10; PRD-TBD-20 | Deferred by BL-04 | Post-MVP |
| CG-14 | AI integration and crew communication | DEC-MST-009, AI-010, AI-015 | Related BL-27 | Gate C |
| CG-15 | Facility engineering data | DEC-FAC-001 to FAC-013, FAC-015; REG-011; MPB-OD-03; PRD-TBD-04, PRD-TBD-05, PRD-TBD-06 | Related ADR-01 (FAC-008, FAC-010) and ADR-11 (FAC-009); DM-04 to DM-06 | Pump, tank and electrical data before Gate B; the rest may stay open |
| CG-16 | Standards and model governance | DEC-MST-011, MST-012 | Registers RG-06 and RG-07 | Gate B |
| CG-17 | Technology stack and delivery | DEC-MST-001, MST-013; PRD-TBD-01, PRD-TBD-19 | Related BL-08 (amended in v0.8: installable Android application package required for Prototype 0.1, DEC-GOV-016), BL-09. The delivery target is set; the packaging mechanism and stack remain open | Stack confirmed after the proof of concept |
| CG-18 | MVP engineering model specifications | MPB-OD-04; PRD-TBD-07, PRD-TBD-08, PRD-TBD-10 | Related ADR-01, ADR-02; DM-04 to DM-06 | Gate B |

Standalone DEC records: DEC-KRN-010, DEC-EQP-003, DEC-EQP-011, DEC-OPS-008 and DEC-REG-013.

**6.2 Source decision inventory**

Each table reproduces the source table's decision and required-evaluation text. Status is Open unless owner-authored text defers the subject.

**KRN §25 — Shared Simulation Kernel (12)**

| ID | Decision | Required evaluation (source) | Status | Consolidated under |
| --- | --- | --- | --- | --- |
| DEC-KRN-001 | Fixed versus variable simulation time step | Model requirements and performance | Open | ADR-13 |
| DEC-KRN-002 | Central versus subsystem-level scheduling | Dependency complexity and maintainability | Open | ADR-13 |
| DEC-KRN-003 | State update strategy | Consistency and execution performance | Open | ADR-06 |
| DEC-KRN-004 | Event storage format | Replay, storage size and query requirements | Open | CG-01 |
| DEC-KRN-005 | Snapshot frequency | Recovery and storage trade-offs | Open | CG-01 |
| DEC-KRN-006 | Determinism boundaries | Browser and hardware variability | Open | ADR-13 |
| DEC-KRN-007 | Model calculation interfaces | Type safety and numerical requirements | Open | CG-03 |
| DEC-KRN-008 | Data schema versioning strategy | Long-term compatibility | Open | CG-02 |
| DEC-KRN-009 | Local persistence structure | IndexedDB design and export/import format | Open | CG-01 |
| DEC-KRN-010 | Error severity and recovery policy | Model criticality and scenario requirements | Open | Standalone |
| DEC-KRN-011 | Mobile execution performance | Target Android devices and browser limitations | Open | CG-05 |
| DEC-KRN-012 | Future multiplayer architecture | Synchronization and authoritative-state ownership | Deferred | CG-13; deferred by BL-04 |

**SYS §28 — Master System Architecture (14)**

| ID | Decision | Required evaluation (source) | Status | Consolidated under |
| --- | --- | --- | --- | --- |
| DEC-MST-001 | Final technology stack | Compatibility, performance, licensing and maintainability | Open | CG-17 |
| DEC-MST-002 | Canonical data model | Domain coverage and stable identifiers | Open | ADR-09 |
| DEC-MST-003 | Module interface conventions | Type safety and versioning | Open | CG-03 |
| DEC-MST-004 | Engineering model execution contracts | Dependencies, units and calculation ownership | Open | CG-03 |
| DEC-MST-005 | Local persistence architecture | IndexedDB structure, export and recovery | Open | CG-01 |
| DEC-MST-006 | 3D asset pipeline | Asset size, quality, licensing and device performance | Open | CG-06 |
| DEC-MST-007 | Mobile rendering strategy | Android device capabilities | Open | CG-05 |
| DEC-MST-008 | Scenario definition format | Versioning, reproducibility and extensibility | Open | CG-11 |
| DEC-MST-009 | AI integration approach | Access boundaries, permissions and deterministic behaviour | Open | CG-14 |
| DEC-MST-010 | Future team simulation | Multi-user synchronization and session authority | Deferred | CG-13; deferred by BL-04 |
| DEC-MST-011 | Standards and references governance | Source reliability, editions and licensing | Open | CG-16 |
| DEC-MST-012 | Model verification governance | Evidence requirements and technical review | Open | CG-16 |
| DEC-MST-013 | Application delivery approach | Browser, PWA and native packaging | Open | CG-17. From v0.8, BL-08 as amended (DEC-GOV-016) sets the Prototype 0.1 delivery target (installable Android package; desktop/browser in parallel); the packaging approach is not decided, so the record remains Open |
| DEC-MST-014 | Performance targets | Representative hardware and acceptable workload | Open | CG-05 |

**EQP §26 — Universal Equipment Architecture (14)**

| ID | Decision | Required evaluation (source) | Status | Consolidated under |
| --- | --- | --- | --- | --- |
| DEC-EQP-001 | Final equipment ID convention | Consistency with facility and equipment registers | Open | ADR-09 |
| DEC-EQP-002 | Canonical equipment taxonomy | Coverage and extensibility | Open | ADR-09 |
| DEC-EQP-003 | Template inheritance strategy | Maintainability and configuration overrides | Open | Standalone |
| DEC-EQP-004 | Equipment state schema | Compatibility with the kernel | Open | ADR-06 |
| DEC-EQP-005 | Port and connection schema | Fluid, electrical, mechanical and signal interfaces | Open | CG-04 |
| DEC-EQP-006 | Equipment topology representation | Query requirements and model integration | Open | ADR-05 |
| DEC-EQP-007 | Behaviour model assignment rules | One-to-many model relationships | Open | CG-03 |
| DEC-EQP-008 | Equipment parameter schema | Units, types, provenance and validity | Open | ADR-08 |
| DEC-EQP-009 | Configuration versioning | Session compatibility and migration | Open | CG-02 |
| DEC-EQP-010 | Visual asset binding structure | Multiple asset variants per entity | Open | CG-08 |
| DEC-EQP-011 | Equipment degradation architecture | Required fidelity and future maintenance scope | Open | Standalone |
| DEC-EQP-012 | Equipment lifecycle states | Separation from operational and availability states | Open | ADR-06 |
| DEC-EQP-013 | Equipment schema serialization | Export, import and persistence | Open | CG-01 |
| DEC-EQP-014 | Connection compatibility rules | Class-specific technical validation | Open | CG-04 |

**OPS §29 — Operational Workflow & Process Simulation Architecture (14)**

| ID | Decision | Required evaluation (source) | Status | Consolidated under |
| --- | --- | --- | --- | --- |
| DEC-OPS-001 | Workflow definition schema | Extensibility, validation and versioning | Open | CG-10 |
| DEC-OPS-002 | Workflow execution model | Sequential, event-driven and concurrent execution | Open | CG-10 |
| DEC-OPS-003 | Step dependency representation | Complexity and maintainability | Open | CG-10 |
| DEC-OPS-004 | Workflow exception policy | Retry, block, fail or branch | Open | CG-10 |
| DEC-OPS-005 | Human and AI task assignment | Responsibility and authorization | Open | ADR-07 |
| DEC-OPS-006 | Process model interface convention | Inputs, outputs, units and ownership | Open | CG-03 |
| DEC-OPS-007 | Process execution scheduling | Synchronization with simulation time | Open | ADR-13 |
| DEC-OPS-008 | Process event and alarm model | Source, severity, acknowledgement and history | Open | Standalone; related ADR-04 |
| DEC-OPS-009 | Unknown-state handling | Behaviour when data or conditions are unavailable | Open | ADR-08 |
| DEC-OPS-010 | Concurrent workflow handling | Conflicting actions and shared equipment | Open | CG-10 |
| DEC-OPS-011 | Workflow persistence format | Session compatibility and replay | Open | CG-01 |
| DEC-OPS-012 | Assessment evidence structure | Traceability and evaluation integrity | Open | CG-11 |
| DEC-OPS-013 | Workflow assistance by learning mode | Guidance and assessment fairness | Open | CG-10 |
| DEC-OPS-014 | Fault injection interfaces | Controlled fault activation and model response | Open | ADR-13 |

**AI §27 — AI Crew, Human Roles & Team Simulation Architecture (15)**

| ID | Decision | Required evaluation (source) | Status | Consolidated under |
| --- | --- | --- | --- | --- |
| DEC-AI-001 | Final actor and role schema | Compatibility with other platform entities | Open | ADR-07 |
| DEC-AI-002 | Role hierarchy and inheritance | Operational clarity and maintainability | Open | CG-12 |
| DEC-AI-003 | Permission model | Role, command, equipment and scenario requirements | Open | ADR-07 |
| DEC-AI-004 | Virtual agent architecture | Determinism and implementation complexity | Open | CG-12 |
| DEC-AI-005 | Agent observation interface | Data access and provenance | Open | ADR-07 |
| DEC-AI-006 | Task assignment and delegation rules | Conflict handling and authority | Open | ADR-07 |
| DEC-AI-007 | Crew message format | Structured communication and context | Open | CG-12 |
| DEC-AI-008 | Agent execution scheduling | Synchronization with simulation time | Open | ADR-13 |
| DEC-AI-009 | Human oversight policy | Confirmation and override rules | Open | ADR-07 |
| DEC-AI-010 | Future generative AI integration | Cost, privacy, determinism and safety boundaries | Open | CG-14; not deferred by owner text, although MPB §22 and PRD §13.2 exclude it from the MVP |
| DEC-AI-011 | Future team session authority | Shared state and command arbitration | Deferred | CG-13; deferred by BL-04 |
| DEC-AI-012 | Role handover architecture | Responsibilities and outstanding tasks | Deferred | CG-13; deferred by BL-04 |
| DEC-AI-013 | AI-assisted assessment policy | Evidence integrity and fairness | Open | CG-11 |
| DEC-AI-014 | Agent failure and replacement policy | Session continuity | Open | CG-12 |
| DEC-AI-015 | Future communication interface | Text, audio and network requirements | Open | CG-14 |

**3D-ARC §31 — Land Drilling Rig 3D Environment Architecture (14)**

| ID | Decision | Required evaluation (source) | Status | Consolidated under |
| --- | --- | --- | --- | --- |
| DEC-RIG3D-001 | Final coordinate origin | Compatibility with facility reference data | Open | ADR-14 |
| DEC-RIG3D-002 | Spatial axis convention | Alignment with engineering drawings and Three.js | Open | ADR-14 |
| DEC-RIG3D-003 | Facility zone boundaries | Navigation, operational relevance and scene management | Open | ADR-09 |
| DEC-RIG3D-004 | Equipment placement schema | Stable references and configuration versioning | Open | ADR-14 |
| DEC-RIG3D-005 | Scene hierarchy conventions | Asset management and rendering performance | Open | CG-09 |
| DEC-RIG3D-006 | Initial navigation mode | MVP usability and implementation complexity | Open | CG-09 |
| DEC-RIG3D-007 | 3D asset source strategy | Licensing, quality and production effort | Open | CG-06 |
| DEC-RIG3D-008 | LOD thresholds | Device testing and visual quality | Open | CG-07 |
| DEC-RIG3D-009 | Mobile rendering configuration | Android device performance | Open | CG-05 |
| DEC-RIG3D-010 | Dynamic equipment movement | Simulation outputs and animation synchronization | Open | ADR-12 |
| DEC-RIG3D-011 | Crew character representation | MVP value versus development complexity | Open | CG-09 |
| DEC-RIG3D-012 | Environmental effects | Learning value and rendering cost | Open | CG-09 |
| DEC-RIG3D-013 | Facility configuration serialization | Local persistence and compatibility | Open | CG-01 |
| DEC-RIG3D-014 | Spatial validation rules | Expected placement and geometry checks | Open | ADR-14 |

**3D-MOD §29 — Detailed 3D Equipment Modeling & Asset Production Specification (14)**

| ID | Decision | Required evaluation (source) | Status | Consolidated under |
| --- | --- | --- | --- | --- |
| DEC-MOD-001 | Modeling application | Cost, accessibility, modeling capability and licensing | Open | CG-06 |
| DEC-MOD-002 | Final asset naming convention | Registry compatibility | Open | ADR-09 |
| DEC-MOD-003 | Coordinate conversion implementation | Engineering, glTF and runtime consistency | Open | ADR-14 |
| DEC-MOD-004 | Asset metadata format | Integration and versioning | Open | CG-08 |
| DEC-MOD-005 | Geometry detail budgets | Target device performance | Open | CG-07 |
| DEC-MOD-006 | LOD generation strategy | Manual versus automated production | Open | CG-07 |
| DEC-MOD-007 | Texture size policy | Quality and device memory | Open | CG-07 |
| DEC-MOD-008 | Collision proxy conventions | Navigation and interaction requirements | Open | CG-09 |
| DEC-MOD-009 | Animation interface conventions | Equipment state and model integration | Open | CG-09 |
| DEC-MOD-010 | GLB export configuration | Runtime compatibility | Open | ADR-14 |
| DEC-MOD-011 | Asset registry implementation | Search, reuse and version control | Open | CG-08 |
| DEC-MOD-012 | Asset source strategy | Licensing, originality and quality | Open | CG-06 |
| DEC-MOD-013 | Mobile asset variants | Performance and visual fidelity | Open | CG-05 |
| DEC-MOD-014 | Asset review workflow | Quality and release authority | Open | ADR-15 |

**REF §28 — Facility Reference Configuration & Technical Design Basis (18)**

| ID | Decision | Required evaluation (source) | Status | Consolidated under |
| --- | --- | --- | --- | --- |
| DEC-FAC-001 | Precise meaning of the 1,500 hp descriptor | Technical classification and intended rating | Open | CG-15 |
| DEC-FAC-002 | Manufacturer-neutral equipment selection | Reference availability and technical consistency | Open | CG-15 |
| DEC-FAC-003 | Actual rig configuration | Equipment package and facility arrangement | Open | CG-15 |
| DEC-FAC-004 | Rig structural dimensions | Drawings and reliable reference data | Open | CG-15 |
| DEC-FAC-005 | Mast and substructure configuration | Facility reference information | Open | CG-15 |
| DEC-FAC-006 | Hoisting equipment ratings | Equipment specification | Open | CG-15 |
| DEC-FAC-007 | Top Drive ratings | Manufacturer or approved technical data | Open | CG-15 |
| DEC-FAC-008 | Mud pump selection and performance | Equipment data and model requirements | Open | CG-15; related ADR-01 |
| DEC-FAC-009 | Mud tank capacities and layout | Facility drawings and equipment data | Open | CG-15; related ADR-11 |
| DEC-FAC-010 | Electrical power architecture | Electrical design basis | Open | CG-15; related ADR-01 |
| DEC-FAC-011 | Electrical load allocation | Equipment ratings and operating modes | Open | CG-15 |
| DEC-FAC-012 | Rig utility configuration | Utility requirements and equipment references | Open | CG-15 |
| DEC-FAC-013 | Well-control equipment scope | Reference configuration and technical requirements | Open | CG-15 |
| DEC-FAC-014 | Instrumentation architecture | Measurement and control requirements | Open | ADR-10 |
| DEC-FAC-015 | Environmental design conditions | Selected reference operating environment | Open | CG-15 |
| DEC-FAC-016 | Facility spatial origin | Controlled spatial reference | Open | ADR-14 |
| DEC-FAC-017 | Initial well configuration | MVP scenario requirements | Open | ADR-12 |
| DEC-FAC-018 | Facility configuration approval process | Document control and engineering review | Open | ADR-15 |

**REG §26 — Land Rig Equipment Configuration & System Interface Register (15)**

| ID | Decision | Required evaluation (source) | Status | Consolidated under |
| --- | --- | --- | --- | --- |
| DEC-REG-001 | Final canonical ID format | Platform-wide ID compatibility | Open | ADR-09 |
| DEC-REG-002 | Equipment tagging convention | Facility and technical drawing alignment | Open | ADR-09 |
| DEC-REG-003 | System hierarchy | Functional and physical organization | Open | ADR-01 |
| DEC-REG-004 | Assembly identity strategy | Equipment versus assembly entity boundaries | Open | ADR-01 |
| DEC-REG-005 | Connection schema | Port and topology requirements | Open | CG-04 |
| DEC-REG-006 | Port compatibility rules | Equipment class and interface constraints | Open | CG-04 |
| DEC-REG-007 | Process stream model | Relationship with process simulation | Open | ADR-11 |
| DEC-REG-008 | Parameter registry schema | Quantity dictionary and provenance | Open | ADR-08 |
| DEC-REG-009 | Configuration versioning | Session and model compatibility | Open | CG-02 |
| DEC-REG-010 | Instrument identifier convention | Measurement and equipment registry alignment | Open | ADR-09 |
| DEC-REG-011 | Electrical load data structure | Electrical architecture requirements | Open | CG-15 |
| DEC-REG-012 | Asset binding schema | Visual asset and equipment identity integration | Open | CG-08 |
| DEC-REG-013 | Cross-register validation method | Implementation and maintainability | Open | Standalone |
| DEC-REG-014 | Register storage format | JSON, structured data or database representation | Open | CG-01 |
| DEC-REG-015 | Change approval responsibility | Document and technical governance | Open | ADR-15 |

**MPB §24 — Open decisions without source IDs (11)**

| ID | Open decision (MPB §24) | Status | Consolidated under |
| --- | --- | --- | --- |
| MPB-OD-01 | Final product brand and public-facing name | Open | Standalone (product) |
| MPB-OD-02 | Detailed target-device performance requirements | Open | CG-05 |
| MPB-OD-03 | Exact dimensions and technical configuration of the reference land rig | Open | CG-15 |
| MPB-OD-04 | Final MVP engineering-model equations and validation references | Open | CG-18 |
| MPB-OD-05 | Detailed user-interface and interaction design | Open | CG-09 |
| MPB-OD-06 | Exact three-dimensional asset-production method | Open | CG-06 |
| MPB-OD-07 | Initial software project structure | Open | ADR-03 |
| MPB-OD-08 | Final persistence and export formats | Open | CG-01 |
| MPB-OD-09 | Detailed scenario-scoring methodology | Open | CG-11 |
| MPB-OD-10 | Future account, synchronization and cloud architecture | Deferred | CG-13; cloud accounts deferred by BL-04 |
| MPB-OD-11 | Future monetization strategy and distribution model | Open | Standalone (product) |

**PRD §22 — Open items and TBD register without source IDs (20)**

| ID | Open item (PRD §22) | Status | Consolidated under |
| --- | --- | --- | --- |
| PRD-TBD-01 | Final technology stack after proof-of-concept validation | Open | CG-17 |
| PRD-TBD-02 | Target desktop and Android device profiles | Open | CG-05 |
| PRD-TBD-03 | Measured performance and loading targets | Open | CG-05 |
| PRD-TBD-04 | Final detailed Land Rig equipment configuration | Open | CG-15 |
| PRD-TBD-05 | Manufacturer and rating data where required | Open | CG-15 |
| PRD-TBD-06 | Detailed mud-pump performance inputs | Open | CG-15; related ADR-01 |
| PRD-TBD-07 | Hydraulic model equations and validity range | Open | CG-18; related ADR-02 |
| PRD-TBD-08 | Fluid-property model scope | Open | CG-18 |
| PRD-TBD-09 | Final circulation topology and valve configuration | Open | ADR-11; related ADR-05 |
| PRD-TBD-10 | Detailed electrical availability model | Open | CG-18 |
| PRD-TBD-11 | Instrument derivation and display specifications | Open | ADR-10 |
| PRD-TBD-12 | Scenario fault parameters and operating envelope | Open | CG-11 |
| PRD-TBD-13 | Scenario and Assessment Architecture | Open | CG-11; not available in the Project Context (Document Register DM-02); DEC-GOV-006 |
| PRD-TBD-14 | Persistence and Session Architecture | Open | CG-01; not available in the Project Context (Document Register DM-03) |
| PRD-TBD-15 | Data and Knowledge Architecture | Open | ADR-09; not available in the Project Context (Document Register DM-01) |
| PRD-TBD-16 | Final assessment scoring methodology | Open | CG-11 |
| PRD-TBD-17 | Local export/import format and compatibility rules | Open | CG-01 |
| PRD-TBD-18 | Asset production tools and licensing requirements | Open | CG-06 |
| PRD-TBD-19 | Future Android packaging approach | Open | CG-17. From v0.8, BL-08 as amended (DEC-GOV-016) requires an installable Android package for Prototype 0.1, so packaging is no longer only a future matter; the approach remains Open |
| PRD-TBD-20 | Future team simulation and deployment model | Deferred | CG-13; deferred by BL-04 |

**Register-generated governance decisions (16)**

These records were not taken from any single source table. DEC-GOV-001 to 006 were raised while building the two registers, because the sources conflict or leave a control question unanswered. DEC-GOV-007 to 009 were added in v0.2 so that separate owner decisions are not combined in one record: the Stage 72 baseline confirmation was moved out of DEC-GOV-003, and acceptance of each v0.2 register was given its own record. DEC-GOV-010 and DEC-GOV-011 were added in v0.5 to record the separate Project Owner acceptances of the two v0.5 registers. DEC-GOV-012 and DEC-GOV-013 were added in v0.6 to record the separate Project Owner acceptances of the two v0.6 registers. DEC-GOV-014 and DEC-GOV-015 were added in v0.7 to record the separate Project Owner acceptances of the two v0.7 registers. DEC-GOV-016 was added in the v0.8 draft to record the Project Owner's decision of 18 Dec 2026 amending baseline record BL-08 (§9.7). All are recorded here so that no owner decision is combined with another.

| ID | Decision required | Evidence | Status | Related |
| --- | --- | --- | --- | --- |
| DEC-GOV-001 | Which development sequence is controlling | HDO §13, MPB §20, PRD §15 and SYS §26 describe different stage orders and boundaries (see Document Register §6) | Open | BL-24; RA-04 |
| DEC-GOV-002 | Which status vocabulary is controlling for documents and decisions | ARC-REV §8.1 lists eight statuses; task USC-GOV-REG-001 specifies seven decision statuses and seven document statuses; the source documents use further labels (Draft — For Project Owner Review, Draft — Project Owner Review) | Open | ADR-15; RA-14; Document Register DA-07 |
| DEC-GOV-003 | Whether ARC-REV-001 v0.2 is confirmed as the Stage 71 replacement baseline, including reuse of the ID of the unrecovered v0.1 (DM-31). Narrowed in v0.2; Stage 72 is now DEC-GOV-007 | ARC-REV-001 v0.2 states that the original text could not be recovered and that supersession is subject to Project Owner confirmation (ARC-REV §11 item 1). Approved by the Project Owner on 15 Dec 2026. Selected decision: confirm USC-MST-ARC-REV-001 v0.2 as the accepted Stage 71 reconstructed replacement baseline, including reuse of its original document ID. Accepted version v0.2; reconstruction status retained; technical contents remain subject to further review (task USC-GOV-REG-004) | Approved | RA-11; Document Register DR-04, DM-31, DA-01 (RA-11 and DA-01 closed 15 Dec 2026) |
| DEC-GOV-004 | Whether Project Instructions §12 (initial status) and §5 (six layers) are to be updated | §12 says documents have not been transferred, which is no longer true; §5 would change only if ADR-03 option A, which is not recommended, is approved | Open | ADR-03; RA-07; Document Register DA-06 |
| DEC-GOV-005 | What control status the Cross-Document Architecture Integration Review receives | It is cited by ARC-REV-001 and PRD-001 and is the source of the ADR options, but it is not a Project document and has no document ID | Open | ADR-15; RA-13; Document Register DM-33, DA-03 |
| DEC-GOV-006 | Whether Scenario and Assessment are covered by one Level-2 architecture document or two | PRD §5.3 and PRD §22 item 13 name a single “Scenario and Assessment Architecture”; task USC-GOV-REG-001 lists Scenario and Assessment as separate Level-2 documents; no source names separate document IDs | Open | CG-11; PRD-TBD-13; Document Register DM-02 |
| DEC-GOV-007 | Whether PRD-001 v0.2 is confirmed as the Stage 72 replacement baseline, including reuse of the ID of the unrecovered v0.1 (DM-32). New in v0.2 | The PRD header reads “Supersedes: Unrecovered Stage 72 draft v0.1, subject to Project Owner confirmation”; PRD §23 sets the acceptance conditions. Approved by the Project Owner on 15 Dec 2026. Selected decision: confirm USC-MST-PRD-001 v0.2 as the accepted Stage 72 reconstructed replacement baseline, including reuse of its original document ID. Accepted version v0.2; reconstruction status retained; technical contents remain subject to further review (task USC-GOV-REG-004) | Approved | RA-12; Document Register DR-03, DM-32, DA-02 (RA-12 and DA-02 closed 15 Dec 2026) |
| DEC-GOV-008 | Whether USC-GOV-DOC-REG-001, the Master Document Register, is accepted, amended or rejected (version under decision: v0.2). New in v0.2 | Prepared as a draft under tasks USC-GOV-REG-001 and USC-GOV-REG-002; no other decision implies its acceptance. Approved by the Project Owner on 15 Dec 2026. Selected decision: accept the respective governance register, version 0.2, without substantive amendments (task USC-GOV-REG-003) | Approved | RA-09; Document Register DA-10 (RA-09 and DA-10 closed 15 Dec 2026) |
| DEC-GOV-009 | Whether USC-GOV-ADR-REG-001, this register, is accepted, amended or rejected (version under decision: v0.2). New in v0.2 | Same basis as DEC-GOV-008; separate from the approval or rejection of ADR-15. Approved by the Project Owner on 15 Dec 2026. Selected decision: accept the respective governance register, version 0.2, without substantive amendments (task USC-GOV-REG-003) | Approved | RA-10; Document Register DA-12 (RA-10 and DA-12 closed 15 Dec 2026) |
| DEC-GOV-010 | Whether USC-GOV-DOC-REG-001, the Master Document Register, is accepted, amended or rejected (version under decision: v0.5) | The Project Owner accepted the Master Document Register v0.5 as the current controlled document on 16 Dec 2026 (task USC-GOV-REG-006). This is a separate acceptance from the Architecture Decision Register decision DEC-GOV-011. Selected decision: accept the Master Document Register v0.5 as the current controlled document without substantive amendment. USC-GOV-REG-v0.5 — Owner Acceptance, Change Log and Final QA, §2 and §6 (Pull Request #1; merge commit 09cf985c58f5da352e2297c31e3e37fe36a6758b). | Approved | Document Register §8.3; companion decision DEC-GOV-011 |
| DEC-GOV-011 | Whether USC-GOV-ADR-REG-001, this register, is accepted, amended or rejected (version under decision: v0.5) | The Project Owner accepted the Architecture Decision Register v0.5 as the current controlled document on 16 Dec 2026 (task USC-GOV-REG-006). This is a separate acceptance from the Master Document Register decision DEC-GOV-010 and is distinct from approval or rejection of ADR-15. Selected decision: accept the Architecture Decision Register v0.5 as the current controlled document without substantive amendment. USC-GOV-REG-v0.5 — Owner Acceptance, Change Log and Final QA, §2 and §6 (Pull Request #1; merge commit 09cf985c58f5da352e2297c31e3e37fe36a6758b). | Approved | ADR Register §9.3; companion decision DEC-GOV-010 |
| DEC-GOV-012 | Whether USC-GOV-DOC-REG-001, the Master Document Register, is accepted, amended or rejected (version under decision: v0.6) | The Project Owner expressly accepted the Master Document Register v0.6 in the reviewed form on 16 Dec 2026 and authorized its publication through GitHub Pull Request #2 (task USC-GOV-REG-008). This is a separate acceptance from the Architecture Decision Register decision DEC-GOV-013. Selected decision: accept the Master Document Register v0.6 as the current controlled document. | Approved | Document Register §8.3; companion decision DEC-GOV-013 |
| DEC-GOV-013 | Whether USC-GOV-ADR-REG-001, this register, is accepted, amended or rejected (version under decision: v0.6) | The Project Owner expressly accepted the Architecture Decision Register v0.6 in the reviewed form on 16 Dec 2026 and authorized its publication through GitHub Pull Request #2 (task USC-GOV-REG-008). This is a separate acceptance from the Master Document Register decision DEC-GOV-012. Selected decision: accept the Architecture Decision Register v0.6 as the current controlled document. | Approved | ADR Register §9.3; companion decision DEC-GOV-012 |
| DEC-GOV-014 | Whether USC-GOV-DOC-REG-001, the Master Document Register, is accepted, amended or rejected (version under decision: v0.7) | The Project Owner expressly accepted the Master Document Register v0.7 as an administrative controlled document on 17 Dec 2026 and authorized the merge of GitHub Pull Request #3 (merge commit `c46c5e95bbcf8a7c6f0fd4a271218ff9ef37abfc`). No separate task identifier was assigned. This is a separate acceptance from the Architecture Decision Register decision DEC-GOV-015. Selected decision: accept the Master Document Register v0.7 as the current controlled document. | Approved | Document Register §8.3; companion decision DEC-GOV-015 |
| DEC-GOV-015 | Whether USC-GOV-ADR-REG-001, this register, is accepted, amended or rejected (version under decision: v0.7) | The Project Owner expressly accepted the Architecture Decision Register v0.7 as an administrative controlled document on 17 Dec 2026 and authorized the merge of GitHub Pull Request #3 (merge commit `c46c5e95bbcf8a7c6f0fd4a271218ff9ef37abfc`). No separate task identifier was assigned. This is a separate acceptance from the Master Document Register decision DEC-GOV-014 and is distinct from approval or rejection of ADR-15. Selected decision: accept the Architecture Decision Register v0.7 as the current controlled document. | Approved | ADR Register §9.3; companion decision DEC-GOV-014 |
| DEC-GOV-016 | Whether Approved baseline record BL-08 (delivery and platform) is confirmed as recorded or amended, following cross-cutting item X-1 of USC-GOV-GATE-A-DECISION-PACKAGE-001 v0.1 §8.1 (Draft Pull Request #8). New in v0.8 | X-1 found that BL-08 (“browser-first delivery; PWA and Android packaging may follow”) set a different priority from the Project Owner's Android-first constraint stated in GitHub Issue #5. The Project Owner explicitly selected option (b) on 18 Dec 2026, recorded in GitHub Issue #9. Selected decision: amend BL-08 so Prototype 0.1 must be runnable as an installable Android application package from the beginning; Android is a first-class delivery and validation target; a browser-only or PWA-only build does not satisfy the Prototype 0.1 Android requirement; desktop/browser execution is retained as a parallel validation target, using a shared codebase where technically justified; the final product remains intended for distribution through Google Play. Not decided: packaging framework, native or wrapper implementation, final technology stack and any paid service, which remain open for evaluation; Google Play publication is a final-product requirement, and Prototype 0.1 need not be published to the public Play Store. This record approves no ADR, does not change BL-09 and does not authorize implementation (BL-28) | Approved | BL-08; BL-09; CG-17 (DEC-MST-001, DEC-MST-013, PRD-TBD-01 and PRD-TBD-19 remain Open); RA-17; §7.2; §9.7 |

**Inventory total:** 130 source DEC items + 11 MPB-OD + 20 PRD-TBD + 16 DEC-GOV = 177 records. Together with the 28 baseline records (§4) and the 15 ADRs (§5), the register holds 220 records (210 at v0.1).

## 7. Cross-document coordination

### 7.1 ADR impact matrix

For each ADR, the table lists the documents whose text would need revision if the ADR is approved as recommended (●), and the documents that need only a conditional qualifier or a wording change (○). The matrix authorises no revision. Revisions are raised only after the Project Owner approves the ADR (§8, rule 5).

| ADR | ● Revision required | ○ Conditional or wording | Note |
| --- | --- | --- | --- |
| ADR-01 Mud Pump / Motor / VFD Representation | EQP, OPS, REG, PRD | REF | PRD §8.3 defers to “the approved equipment architecture”, which does not yet exist; REF DEC-FAC-008 and DEC-FAC-010 are related |
| ADR-02 Ownership of Circulation Pressure and Flow | EQP, REG | — | Consistent with PRD §15 Phase 5 exit criterion on explicit flow and pressure ownership |
| ADR-03 Canonical Architecture Layer Structure | SYS, KRN | HDO, Project Instructions §5 | Six layers (PI §5, HDO §4) against eight layers (SYS). HDO §4.1 and PI §5 change only under option A, which is not recommended; see DEC-GOV-004 |
| ADR-04 Command Validation and Control Logic Ownership | KRN, OPS, EQP, REF | — |  |
| ADR-05 Equipment Connectivity and Active Flow Path | KRN, EQP, OPS, REG | — |  |
| ADR-06 Authoritative Simulation State | MPB, KRN, EQP | PRD §11.4 | PRD §11.4 already carries “subject to ADR-06 approval” |
| ADR-07 Permissions, Actors and Event Logging | SYS, KRN, OPS, AI | — |  |
| ADR-08 Data Status, Provenance and Measurement Quality | KRN, EQP, AI, 3D-ARC, REF, REG | — |  |
| ADR-09 Canonical Entity IDs and Quantity Dictionary | KRN, EQP, 3D-ARC, 3D-MOD, REF, REG | — | Quantity dictionary register not yet established (Document Register RG-01) |
| ADR-10 MVP Instrumentation and Measurement Set | OPS, REF, REG | — |  |
| ADR-11 MVP Mud-Circulation Topology and Volume Balance | PRD, OPS, REF, REG | — |  |
| ADR-12 Basic Drilling State Model and Well Context | MPB, KRN, OPS, REF, REG | — | PRD §8.4 item 7 and FR-013 depend on it |
| ADR-13 Deterministic Simulation Execution | KRN, OPS, AI | PRD §11.3 | PRD §11.3 states the recommended direction without the “subject to approval” qualifier used in §11.4 |
| ADR-14 Engineering and Rendering Coordinate Systems | 3D-ARC, 3D-MOD, REF, REG | — | PRD §15 Phase 2 requires the conversion to be validated |
| ADR-15 Architecture and Document Governance Registers | All 13 documents | Project Instructions §11 | Per-document decision tables become references to this register (§8, rule 7) |

Excluding ADR-15, the documents most affected are KRN and REG (nine ADRs each), OPS (eight), and EQP and REF (seven each). Revising these documents once per gate batch, instead of once per ADR, would reduce repeated revisions. This is a recommendation for the Project Owner, not a decision.

### 7.2 Conflicts that are not tied to a single ADR

| Conflict | Documents | Recorded as |
| --- | --- | --- |
| Development sequence and stage boundaries differ | HDO §13, MPB §20, PRD §15, SYS §26 | DEC-GOV-001; BL-24 |
| Status vocabularies differ between the sources and task USC-GOV-REG-001 | ARC-REV §8.1, all document headers | DEC-GOV-002 |
| Reconstructed Stage 71 baseline confirmed by the Project Owner on 15 Dec 2026 (control notice in ARC-REV not yet updated) | ARC-REV-001 v0.2 | DEC-GOV-003 (Approved) |
| Reconstructed Stage 72 baseline confirmed by the Project Owner on 15 Dec 2026 (control notice in PRD not yet updated) | PRD-001 v0.2 | DEC-GOV-007 (Approved) |
| Project Instructions §12 describes a starting state that is no longer current | Project Instructions | DEC-GOV-004 |
| The integration review is cited as a source but is not under document control | ARC-REV, PRD §24 | DEC-GOV-005 |
| One Scenario and Assessment document, or two | PRD §5.3, PRD §22; task USC-GOV-REG-001 | DEC-GOV-006 |
| ARC-REV §3.1 still lists PRD-001 as missing, although PRD-001 v0.2 is now in the Project | ARC-REV | Wording update at the next ARC-REV revision; no decision needed |
| PRD §11.3 and §11.4 treat proposed ADRs differently (one qualified, one unqualified) | PRD | Wording update at the next PRD revision, linked to ADR-13 |
| Project Instructions §4 states browser-first delivery, while BL-08 was amended by the Project Owner on 18 Dec 2026 to require an installable Android package for Prototype 0.1 | Project Instructions; BL-08 | Decided by the Project Owner (DEC-GOV-016, Approved); the Project Instructions wording is owner-authored and is not edited by this register (RA-17) |

## 8. Governance rules for decisions

These rules were accepted as part of the v0.2 register on 15 Dec 2026 (DEC-GOV-009). Rule wording was revised in v0.3, and rule 11 received the version-neutral current-status formulation in v0.5. The Project Owner separately accepted this v0.5 register on 16 Dec 2026 (DEC-GOV-011), this v0.6 register on 16 Dec 2026 (DEC-GOV-013) and this v0.7 register on 17 Dec 2026 (DEC-GOV-015). Those document acceptances do not themselves approve any ADR or change the substance of the decision rules; before the v0.2 acceptance they described how the register was built and bound nothing.

1. **Authority.** Only the Project Owner sets a decision to Approved, Rejected, Deferred or Superseded. Anyone may raise a decision or propose an option.
2. **Lifecycle.** Open → Proposed — Pending Project Owner Approval → Approved, Rejected or Deferred. An Approved decision becomes Superseded only through a later approved decision that names it. Requires Verification marks a record whose source evidence is incomplete or conflicting; it must be resolved before the record can be approved.
3. **Record content.** Every ADR carries the fields used in §5: context, source, options, recommended option, consequences and dependencies, and affected documents. On approval it also records the decision date, the approver, the chosen option and its status history. The template in ARC-REV §6.1 applies as a working baseline (DEC-GOV-003, Approved), subject to DEC-GOV-002.
4. **Consolidation keeps source IDs.** Grouping a source decision under an ADR or a consolidation group never deletes it. Each source item keeps its row, status and back-reference, and closes only when the consolidating decision is approved and the item is confirmed as covered.
5. **Impact review.** Before approval, the record lists every document marked ● or ○ in §7.1. After approval, a revision action is raised for each of those documents in the Document Register. No document is revised before the related decision is approved.
6. **No proposal presented as approved.** A specification may describe a proposed decision only with an explicit qualifier such as “subject to ADR-06 approval”.
7. **Single source of decision status.** Once this register is accepted, the open-decision tables in the source documents become references to this register at each document’s next revision. They are not edited now.
8. **Deferral.** A deferred record states the source of the deferral and what would trigger a review. BL-04 is the current deferral source for multiplayer and cloud subjects.
9. **Identifiers.** New records take the next free ID in their scheme (§2). IDs are never reused, including IDs of rejected or superseded records.
10. **Conflicts.** A conflict between sources is recorded as a DEC-GOV item and is never resolved silently, whichever document appears more recent or more detailed.
11. **Register status.** Version 0.2 of this register was accepted by the Project Owner on 15 Dec 2026 (DEC-GOV-009). Any version of this register that has not been expressly accepted by the Project Owner remains Draft — For Project Owner Review. The current version and its status are stated in §1. That acceptance is separate from the acceptance of the Master Document Register (DEC-GOV-008), from the Stage 71 and Stage 72 baseline confirmations (DEC-GOV-003, DEC-GOV-007) and from the approval or rejection of ADR-15.

## 9. Outstanding actions and owner priorities

The order below reflects dependencies between decisions. It is a proposal; the Project Owner sets the actual order. The governance acceptance decisions are listed first. Each is a separate Project Owner decision: none is combined with another, and taking one does not imply any other. The same decisions appear in USC-GOV-DOC-REG-001 §8.1. The v0.5, v0.6 and v0.7 acceptances are recorded as completed owner decisions and require no separate follow-up action key. RA-09, RA-10, RA-11 and RA-12 were closed on 15 Dec 2026 and remain listed for the record (§9.3 and §9.4).

**9.1 Governance acceptance decisions**

| Owner decision | Decision record | Action in this register | Action in USC-GOV-DOC-REG-001 |
| --- | --- | --- | --- |
| Accept, amend or reject USC-GOV-DOC-REG-001 | DEC-GOV-008 — Approved, 15 Dec 2026 | RA-09 — Closed / Completed | DA-10 — Closed / Completed |
| Accept, amend or reject USC-GOV-ADR-REG-001 (this register) | DEC-GOV-009 — Approved, 15 Dec 2026 | RA-10 — Closed / Completed | DA-12 — Closed / Completed |
| Accept USC-GOV-DOC-REG-001, version under decision: v0.5 | DEC-GOV-010 — Approved, 16 Dec 2026 | — (completed with approval) | — (see Document Register §8.1) |
| Accept USC-GOV-ADR-REG-001 (this register), version under decision: v0.5 | DEC-GOV-011 — Approved, 16 Dec 2026 | — (completed with approval) | — (see Document Register §8.1) |
| Accept USC-GOV-DOC-REG-001, version under decision: v0.6 | DEC-GOV-012 — Approved, 16 Dec 2026 | — (completed with approval) | — (see Document Register §8.1) |
| Accept USC-GOV-ADR-REG-001 (this register), version under decision: v0.6 | DEC-GOV-013 — Approved, 16 Dec 2026 | — (completed with approval) | — (see Document Register §8.1) |
| Accept USC-GOV-DOC-REG-001, version under decision: v0.7 | DEC-GOV-014 — Approved, 17 Dec 2026 | — (completed with approval) | — (see Document Register §8.1) |
| Accept USC-GOV-ADR-REG-001 (this register), version under decision: v0.7 | DEC-GOV-015 — Approved, 17 Dec 2026 | — (completed with approval) | — (see Document Register §8.1) |
| Confirm or reject ARC-REV-001 v0.2 as the Stage 71 replacement baseline, including reuse of its ID | DEC-GOV-003 — Approved, 15 Dec 2026 | RA-11 — Closed / Completed | DA-01 — Closed / Completed |
| Confirm or reject PRD-001 v0.2 as the Stage 72 replacement baseline, including reuse of its ID | DEC-GOV-007 — Approved, 15 Dec 2026 | RA-12 — Closed / Completed | DA-02 — Closed / Completed |
| Decide the control status of the Cross-Document Architecture Integration Review (DM-33) | DEC-GOV-005 | RA-13 | DA-03 |
| Choose the controlling status vocabulary | DEC-GOV-002 | RA-14 | DA-07 |
| Approve, modify, reject or defer ADR-15 (central document and decision registers) | ADR-15 | RA-15 | DA-13 |

Accepting a register accepts that version’s content as the controlled record. Approving ADR-15 decides whether central registers are the governance approach at all. The owner may, for example, approve ADR-15 and still require amendments to either register.

**9.2 All outstanding actions**

| ID | Priority | Action for the Project Owner | Records | Why at this point |
| --- | --- | --- | --- | --- |
| RA-01 | — | Split in v0.2 into RA-09 to RA-14, because it combined separate owner decisions. The key is not reused | — | — |
| RA-09 | 1 | Accept, amend or reject the Master Document Register, USC-GOV-DOC-REG-001 v0.2. Closed / Completed on 15 Dec 2026: accepted without substantive amendments | DEC-GOV-008 (Approved) | Records which documents are registered and in which status |
| RA-10 | 1 | Accept, amend or reject this register, USC-GOV-ADR-REG-001 v0.2. Closed / Completed on 15 Dec 2026: accepted without substantive amendments | DEC-GOV-009 (Approved) | Records which decisions exist and in which status |
| RA-11 | 1 | Confirm or reject ARC-REV-001 v0.2 as the Stage 71 replacement baseline, including reuse of its ID. Closed / Completed on 15 Dec 2026: confirmed by the Project Owner as the Stage 71 working baseline | DEC-GOV-003 (Approved) | ADR subjects, directions, priorities and gates come from it |
| RA-12 | 1 | Confirm or reject PRD-001 v0.2 as the Stage 72 replacement baseline, including reuse of its ID. Closed / Completed on 15 Dec 2026: confirmed by the Project Owner as the Stage 72 working baseline | DEC-GOV-007 (Approved) | The MVP requirements and roadmap come from it |
| RA-13 | 1 | Decide the control status of the Cross-Document Architecture Integration Review | DEC-GOV-005 | ADR options and rationale trace to it |
| RA-14 | 1 | Choose the controlling status vocabulary | DEC-GOV-002 | Every status in both registers depends on it |
| RA-15 | 1 | Approve, modify, reject or defer ADR-15 | ADR-15 | Gate A; decides whether central registers are the governance approach |
| RA-02 | 2 | Decide the mud pump, motor and VFD representation, and separately the ownership of circulation pressure and flow | ADR-01, ADR-02 | The first fault scenario, SCN-DRL-MUD-001, depends on both, and the integration review rates them critical |
| RA-16 | 2 | Confirm the three flagged clauses of Approved records: the scenario ID in BL-07, the UI and rendering clause in BL-15 and the “no physical equipment control” clause in BL-23 | BL-07, BL-15, BL-23 (§4.1) | Each record is Approved only for the part the Project Instructions support |
| RA-03 | 3 | Decide the other Gate A ADRs, which ARC-REV §7 places before the proof of concept; each ADR is a separate decision | ADR-03, ADR-06, ADR-09, ADR-13, ADR-14 (ADR-15 is RA-15) | PRD §15 Phase 2 cannot start cleanly without them |
| RA-04 | 4 | Confirm the controlling development sequence | DEC-GOV-001, BL-24 | Four documents describe different stage orders |
| RA-05 | 5 | For each Level-2 document and named engineering specification not available in the Claude Project Context, decide whether to transfer, recreate or defer it; start with Scenario and Assessment, Persistence and Session, and Data and Knowledge | DEC-GOV-006, PRD-TBD-13 to PRD-TBD-15; Document Register DM-01 to DM-07, DA-05 | Gates B and C depend on these documents |
| RA-06 | 6 | Decide the remaining ADRs according to the gate assignment in ARC-REV §7; each ADR is a separate decision | ADR-04, ADR-05, ADR-07, ADR-08, ADR-10, ADR-11, ADR-12 | Needed before kernel, mud-circulation, workflow and assessment design |
| RA-07 | 7 | Decide whether to update Project Instructions §5 and §12 | DEC-GOV-004; Document Register DA-06 | Depends on ADR-03 |
| RA-17 | 7 | Decide whether to update Project Instructions §4 so that its delivery wording matches BL-08 as amended. New in v0.8 | DEC-GOV-016 (Approved), BL-08; related RA-07 | PI §4 still states browser-first delivery; the Project Instructions are owner-authored and are not edited by this register |
| RA-08 | 8 | Work through the consolidation groups in gate order and close the source items they cover | CG-01 to CG-18 and their source items (§6) | Most open items close only once the related ADRs are approved |

**9.3 Approval records**

| Item | Entry |
| --- | --- |
| Approved document | USC-GOV-ADR-REG-001 — Architecture Decision Register, v0.2 |
| Approver and authority | Project Owner |
| Date | 15 Dec 2026 |
| Owner statement | “I confirm acceptance of both registers v0.2.” Recorded under task USC-GOV-REG-003 |
| Decision records | DEC-GOV-009 — Approved (this register). DEC-GOV-008 — Approved (Master Document Register). Selected decision for each: accept the respective governance register, version 0.2, without substantive amendments |
| Document status | Version 0.2: Approved — Project Owner Accepted, with document ID USC-GOV-ADR-REG-001 and version number unchanged by the transition. Version 0.3: Draft — For Project Owner Review, previous draft revision. Version 0.4: Draft — For Project Owner Review, previous draft revision. Version 0.5: Approved — Project Owner Accepted on 16 Dec 2026 (DEC-GOV-011), previous approved edition. Version 0.6: Approved — Project Owner Accepted on 16 Dec 2026 (DEC-GOV-013), previous approved edition. Version 0.7: Approved — Project Owner Accepted on 17 Dec 2026 (DEC-GOV-015), last accepted controlled edition. Version 0.8: Draft — For Project Owner Review, previous draft revision prepared on 18 Dec 2026 under GitHub Issue #9; not accepted. Version 0.9: Draft — For Project Owner Review, previous draft revision prepared on 18 Dec 2026 under GitHub Issue #12; not accepted. Version 1.0: Draft — For Project Owner Review, previous draft revision prepared on 18 Dec 2026 under GitHub Issue #13; not accepted. Version 1.1: Draft — For Project Owner Review, previous draft revision prepared on 18 Dec 2026 under GitHub Issue #14; not accepted. Version 1.2: Draft — For Project Owner Review, previous draft revision prepared on 18 Dec 2026 under GitHub Issue #15; not accepted. Version 1.3: Draft — For Project Owner Review, current draft prepared on 18 Dec 2026 under GitHub Issue #16, coordinated with Master Document Register draft v0.8; not accepted |
| Actions closed | RA-09 and RA-10, with Document Register DA-10 and DA-12 |
| Nature of the change | Administrative status transition, not a technical revision. The accepted baseline is the complete v0.2 text issued on 15 Dec 2026 |
| Statuses left unchanged | ADR-01 to ADR-15, all Proposed — Pending Project Owner Approval, including ADR-15; DEC-GOV-001 to DEC-GOV-007, all Open at that date (DEC-GOV-003 and DEC-GOV-007 were approved later, §9.4); BL-09, BL-25, BL-26 and BL-27; every other record |
| Not approved by this acceptance | ADR-01 to ADR-15; ARC-REV-001 v0.2 (Stage 71) and PRD-001 v0.2 (Stage 72), which were confirmed separately under task USC-GOV-REG-004 (§9.4); DEC-GOV-001 to DEC-GOV-007, of which DEC-GOV-003 and DEC-GOV-007 were approved separately under task USC-GOV-REG-004; BL-09, BL-25, BL-26 and BL-27; any engineering model, equipment rating or technical specification |

Historical status counts at task USC-GOV-REG-003 (15 Dec 2026). At that point the register held 213 records: 24 Approved (22 baseline records and DEC-GOV-008 and DEC-GOV-009), 19 Proposed, 162 Open, 7 Deferred and 1 Requires Verification. Only the status of DEC-GOV-008 and DEC-GOV-009 changed at that step. The current inventory total and status distribution are maintained in §3.

Governance interpretation. This register and USC-GOV-DOC-REG-001 v0.2 are accepted as the project’s official working document and decision records. The governance rules in Section 8 apply as written in the accepted v0.2; v0.3 changes only rules 3 and 11. The separate approval decisions listed above remain with the Project Owner.

Versioning. Rule 4 of USC-GOV-DOC-REG-001 increments the version for every revision. The v0.2 status transition was not a revision, so the version stayed 0.2 and a revision-history row records it. A numbering convention for approved issues remains proposed for owner decision and has not been applied. Version 0.3 followed rule 4 as an ordinary revision and is preserved in artifact revision 128. Version 0.4 was a further ordinary revision under rule 4 (task USC-GOV-REG-005), correcting three wording inconsistencies; it is preserved in artifact revision 142. Version 0.5 was a further ordinary revision under rule 4 and was accepted as the last approved controlled edition on 16 Dec 2026 (DEC-GOV-011, task USC-GOV-REG-006). Its acceptance was administrative: ADR-01 to ADR-15 remained Proposed and no technical content was approved. Version 0.6 is the next ordinary revision under rule 4, prepared under task USC-GOV-REG-007 to correct document-control inconsistencies; its administrative status transition on 16 Dec 2026 was recorded as Approved — Project Owner Accepted under DEC-GOV-013 and did not create a new numbered revision. Version 0.7 is the next ordinary revision under rule 4, prepared on 17 Dec 2026 to record the partial DA-14 reconciliation and correct the companion-register status; its administrative status transition on 17 Dec 2026 was recorded as Approved — Project Owner Accepted under DEC-GOV-015 and did not create a new numbered revision. Version 0.8 is a previous ordinary Draft revision under rule 4, prepared on 18 Dec 2026 under GitHub Issue #9 to record the Project Owner's dated BL-08 amendment (DEC-GOV-016). Version 0.9 is the next ordinary Draft revision, prepared on 18 Dec 2026 under GitHub Issue #12 to correct minor historical and cross-reference wording. Version 1.0 is the next ordinary Draft revision, prepared on 18 Dec 2026 under GitHub Issue #13 to synchronize the version-history statements in §9.3 and §9.7. Version 1.1 is the next ordinary Draft revision, prepared on 18 Dec 2026 under GitHub Issue #14 to correct the duplicated Versioning sentence and align the current as-of-version statements. Version 1.2 is the next ordinary Draft revision, prepared on 18 Dec 2026 under GitHub Issue #15 to correct a stale version reference in the §9.7 Document Register entry. Version 1.3 is the next ordinary Draft revision, prepared on 18 Dec 2026 under GitHub Issue #16 to coordinate this register with the Master Document Register draft v0.8. None of v0.8 through v1.3 has been accepted; v0.7 remains the last accepted controlled edition. The accepted v0.2 baseline remains preserved in artifact revision 77; the v0.3 and v0.4 draft revisions remain preserved in revisions 128 and 142. The v0.5 GitHub publication is recorded in PR #1 and merge commit `09cf985c58f5da352e2297c31e3e37fe36a6758b`; GitHub publication does not create or imply a Claude Artifact revision.



**Previous-version approval record — v0.5**

| Item | Entry |
| --- | --- |
| Approved document | USC-GOV-ADR-REG-001 — Architecture Decision Register, v0.5 |
| Approver and authority | Project Owner |
| Date | 16 Dec 2026 |
| Owner statement | The Project Owner accepted the Architecture Decision Register v0.5 as the current controlled document on 16 Dec 2026. The owner decision is recorded as DEC-GOV-011 under task USC-GOV-REG-006; the companion Master Document Register acceptance is recorded separately as DEC-GOV-010. Source record: USC-GOV-REG-v0.5 — Owner Acceptance, Change Log and Final QA, §2 and §6 (Pull Request #1; merge commit 09cf985c58f5da352e2297c31e3e37fe36a6758b). This record documents the owner's acceptance of the proposed formal acceptance of both v0.5 registers; DEC-GOV-010 and DEC-GOV-011 separately record acceptance of each register. |
| Decision record | DEC-GOV-011 — Approved. Selected decision: accept the Architecture Decision Register v0.5 as the current controlled document without substantive amendment. |
| Companion decision | DEC-GOV-010 — Approved on the same date, as a separate decision, for USC-GOV-DOC-REG-001 v0.5. |
| Document status | Approved — Project Owner Accepted |
| Nature of the change | Administrative approval/status transition, not a technical revision. The document version remains 0.5. |
| Statuses left unchanged | ADR-01 to ADR-15 remain Proposed — Pending Project Owner Approval. The original 213 decision records and their statuses remain unchanged; DEC-GOV-010 and DEC-GOV-011 are two additional governance acceptance records. |
| Not approved by this acceptance | Any ADR, engineering recommendation, architecture correction, engineering model, equipment rating, technical specification or implementation. The technical contents of Stage 71 and Stage 72 remain Draft. |

Inventory. The document inventory is held in USC-GOV-DOC-REG-001, whose original snapshot of 13 documents is not altered by this acceptance. At the date of the v0.5 approval record (16 Dec 2026), the copy in the Claude Project Context held v0.3. The later addition of the two v0.5 GitHub-synced files and the remaining legacy copies are recorded in §9.5; the v0.7 inventory reconciliation is summarized in §9.6, and DA-14 is Open / Partially Completed.

**Previous-version approval record — v0.6**

| Item | Entry |
| --- | --- |
| Approved document | USC-GOV-ADR-REG-001 — Architecture Decision Register, v0.6 |
| Approver and authority | Project Owner |
| Date | 16 Dec 2026 |
| Owner statement | The Project Owner expressly accepted the Architecture Decision Register v0.6 in the reviewed form on 16 Dec 2026 and authorized its publication through GitHub Pull Request #2. The acceptance was recorded under task USC-GOV-REG-008. The companion Master Document Register v0.6 was accepted separately under DEC-GOV-012. |
| Decision record | DEC-GOV-013 — Approved. Selected decision: accept the Architecture Decision Register v0.6 as the current controlled document in the reviewed form. |
| Companion decision | DEC-GOV-012 — Approved on the same date, as a separate decision, for USC-GOV-DOC-REG-001 v0.6. |
| Document status | Approved — Project Owner Accepted |
| Nature of the change | Administrative approval/status transition, not a technical revision. The document version remains 0.6. |
| Statuses left unchanged | ADR-01 to ADR-15 remain Proposed — Pending Project Owner Approval. The original 215 decision records and their statuses remain unchanged; DEC-GOV-012 and DEC-GOV-013 are two additional governance acceptance records. |
| Not approved by this acceptance | Any ADR, engineering recommendation, architecture correction, engineering model, equipment rating, technical specification or implementation. The technical content of Stage 71 and Stage 72 remains Draft. |


**Current-version approval record — v0.7**

| Item | Entry |
| --- | --- |
| Approved document | USC-GOV-ADR-REG-001 — Architecture Decision Register, v0.7 |
| Approver and authority | Project Owner |
| Date | 17 Dec 2026 |
| Owner statement | The Project Owner expressly accepted the Architecture Decision Register v0.7 as an administrative controlled document on 17 Dec 2026 and authorized the merge of GitHub Pull Request #3, which published the v0.7 files to `main` (merge commit `c46c5e95bbcf8a7c6f0fd4a271218ff9ef37abfc`). No separate task identifier was assigned. The companion Master Document Register v0.7 was accepted separately under DEC-GOV-014. |
| Decision record | DEC-GOV-015 — Approved. Selected decision: accept the Architecture Decision Register v0.7 as the current controlled document. |
| Companion decision | DEC-GOV-014 — Approved on the same date, as a separate decision, for USC-GOV-DOC-REG-001 v0.7. |
| Document status | Approved — Project Owner Accepted |
| Nature of the change | Administrative approval/status transition, not a technical revision. The document version remains 0.7. |
| Statuses left unchanged | ADR-01 to ADR-15 remain Proposed — Pending Project Owner Approval. The 217 decision records held before this transition and their statuses remain unchanged; DEC-GOV-014 and DEC-GOV-015 are two additional governance acceptance records, bringing the register to 219 records. DA-14 in the Document Register remains Open / Partially Completed. |
| Not approved by this acceptance | Any ADR, engineering recommendation, architecture correction, engineering model, equipment rating, technical specification or implementation. The technical content of Stage 71 and Stage 72 remains Draft. No Claude Project Knowledge synchronization was performed. |


**9.4 Baseline confirmation record**

| Item | Entry |
| --- | --- |
| Decision records | DEC-GOV-003 (USC-MST-ARC-REV-001 v0.2, Stage 71) and DEC-GOV-007 (USC-MST-PRD-001 v0.2, Stage 72), both Approved |
| Approver and authority | Project Owner |
| Date | 15 Dec 2026 |
| Selected decision | Confirm each document as the accepted reconstructed replacement baseline for its unrecovered v0.1, including reuse of its original document ID. Accepted version v0.2; reconstruction status retained; technical contents remain subject to further review. Recorded under task USC-GOV-REG-004 |
| Actions closed | RA-11 and RA-12, with Document Register DA-01 and DA-02 |
| Related Document Register changes | DR-03 and DR-04 record the confirmation; DM-31 and DM-32 changed to Superseded (USC-GOV-DOC-REG-001 §8.4) |
| Statuses left unchanged | ADR-01 to ADR-15, all Proposed — Pending Project Owner Approval, including ADR-15; BL-09, BL-25, BL-26 and BL-27; DEC-GOV-001, DEC-GOV-002, DEC-GOV-004, DEC-GOV-005 and DEC-GOV-006, all Open; every other record |
| Not approved by this confirmation | ADR-01 to ADR-15; any engineering recommendation, architecture correction, equipment rating, technical specification or model described in ARC-REV-001 or PRD-001 |

Historical status counts at task USC-GOV-REG-004 (15 Dec 2026). At that point, after recording DEC-GOV-003 and DEC-GOV-007 as Approved, the register held 213 records: 26 Approved (22 baseline records and DEC-GOV-003, DEC-GOV-007, DEC-GOV-008 and DEC-GOV-009), 19 Proposed, 160 Open, 7 Deferred and 1 Requires Verification. Only the status of DEC-GOV-003 and DEC-GOV-007 changed at that step. Current counts are maintained in §3.

Source of the ADR directions. ADR subjects, directions, priorities and gates still come from ARC-REV-001 v0.2, which is now the accepted working baseline but remains a draft. Their options and rationale still come from the uncontrolled integration review (DM-33; DEC-GOV-005, Open). Confirming the baseline therefore approves none of the 15 ADRs.

Scope of the confirmation. The Project Owner’s confirmation is recorded as given. The acceptance lists in ARC-REV §11 and PRD §23 were not recorded item by item (USC-GOV-DOC-REG-001 §8.4).

**9.5 Project Context synchronization status — v0.6 review**

On 16 Dec 2026, the two v0.5 governance-register files were added to the Claude Project's GitHub synchronization from branch `main`. The files are included in that synchronization and are searchable in Project Knowledge. The Project Knowledge interface did not expose the complete synchronized file contents for direct reading in this check. Both full files were therefore read directly from the repository's `main` branch at commit `3a75416305827cf8abf709e456243e069443b53e`. Earlier Project Knowledge copies with filenames indicating v0.2 and content corresponding to v0.3 remain present. The complete current Project Context inventory and the disposition of those duplicate or legacy copies have not yet been reconciled; DA-14 therefore remains Open / Not Started. This note does not change the original 13-document inventory snapshot in USC-GOV-DOC-REG-001 §§3–4 and does not close DA-14.

**9.6 Project Context inventory reconciliation status — v0.7**

DA-14 is a Document Register action. The reconciliation is recorded in full in USC-GOV-DOC-REG-001 §8.6 and is summarized here because §9.5 records the earlier synchronization state. For v0.7, this section supersedes the DA-14 status stated in §9.5, which is retained unchanged as the v0.6 review record.

Provenance. The findings come from the earlier DA-14 audit conducted in the Upstream Engineering Simulator Claude Project conversation. The Project Owner supplied them on 17 Dec 2026 as historical audit evidence for this revision. The Claude Code session that prepared v0.7 did not itself re-read the Project Knowledge documents.

- **Inventory.** Project Knowledge displayed 16 items: 15 uploaded documents and one connected GitHub repository, which is not a document. The 15 documents are the 13 documents of the 15 Dec 2026 snapshot and two legacy copies of the governance registers, USC-GOV-ADR-REG-001 and USC-GOV-DOC-REG-001, in the `claude/` area.
- **Document-level comparison.** According to the earlier audit, all 15 documents were opened and read completely. The codes, versions and statuses of the 13 snapshot documents matched the 15 Dec 2026 snapshot, with no duplicates. The two legacy register copies have filenames indicating v0.2 and internal content v0.3; they must not be treated as the current approved registers.
- **Synchronization.** The GitHub synchronization configuration still pointed to the two v0.5 register files. Six sampled passages matched the corresponding source material, but full-text identity was not established; the last successful synchronization/refresh state could not be verified; the audit could not confirm that the synchronization had refreshed after the repository advanced to v0.6; and the meaning of two items displayed as selected in the Project Knowledge interface was not established. The v0.6 registers, the current approved editions at the time of the audit and of the v0.7 draft, are not confirmed as synchronized into Project Knowledge.

DA-14 is therefore Open / Partially Completed. No decision record, decision status, ADR or RA action changes as a result of this reconciliation.

**9.7 BL-08 amendment record — v0.8 draft**

| Item | Entry |
| --- | --- |
| Decision record | DEC-GOV-016 — Approved |
| Approver and authority | Project Owner |
| Date | 18 Dec 2026 |
| Owner statement | Recorded in GitHub Issue #9, “OWNER DECISION — Amend BL-08 for Android-first installable Prototype 0.1”: the Project Owner explicitly selected option (b) of cross-cutting item X-1 in USC-GOV-GATE-A-DECISION-PACKAGE-001 v0.1 §8.1 (Draft Pull Request #8). The owner's wording: “Amend BL-08 so Prototype 0.1 must be runnable as an installable Android application package from the beginning. Android is a first-class delivery and validation target; a browser-only or PWA-only build does not satisfy the Prototype 0.1 Android requirement. Retain desktop/browser execution as a parallel validation target, using a shared codebase where technically justified. The final product remains intended for distribution through Google Play.” |
| Origin | Issue #5 states the Android / Google Play constraint; the Gate A decision package v0.1 (§8.1, X-1) set out options (a) confirm BL-08, (b) amend BL-08, (c) open a separate record |
| Decided | Delivery and validation target of Prototype 0.1 (installable Android application package from the beginning); desktop/browser execution retained as a parallel validation target; shared codebase where technically justified; Google Play distribution as the final-product objective |
| Not decided | Packaging framework; native or wrapper implementation; final technology stack; any paid service; publication of Prototype 0.1 to the public Play Store (not required; Google Play publication is a final-product requirement) |
| Record treatment | BL-08 is amended in place: it keeps its ID, category and Approved status, and its decision text, evidence, conflicts and owner action are revised. In-place amendment follows the owner's instruction to amend BL-08 and keeps the subject (delivery and platform) unchanged. The v0.7 wording is retained in the BL-08 row and in the v0.7 file. The owner decision itself takes the next free governance ID, DEC-GOV-016 (rule 9). An alternative treatment under rules 2 and 9 — a new record BL-29 with BL-08 set to Superseded — was not applied; the Project Owner may require it when reviewing this draft |
| Records amended | BL-08 |
| Records cross-referenced only | BL-09 (dependency note), CG-17, DEC-MST-013 and PRD-TBD-19 (§6), §7.2, RA-17 |
| Statuses left unchanged | ADR-01 to ADR-15, all Proposed — Pending Project Owner Approval; BL-09, Proposed; DEC-MST-001, DEC-MST-013, PRD-TBD-01 and PRD-TBD-19, all Open; every other record and every RA action other than the new RA-17 |
| Not approved by this decision | Any ADR; BL-09 or any technology stack; any packaging framework or method; any paid service; implementation, which still requires separate authorization under BL-28 |
| Register status | This record enters the controlled register only when the Project Owner separately accepts the current draft v1.3. Until then v0.7 remains the current approved edition (rule 11) |
| Document Register | The coordinated revision USC-GOV-DOC-REG-001 v0.8 (Draft — For Project Owner Review) is now prepared in the same Draft Pull Request #8 as this v1.3 draft (Document Register rule 10). It synchronizes only its document-control metadata: its companion-register field distinguishes the last accepted ADR Register v0.7 from this unaccepted v1.3 draft. It contains no BL-08 text and changes no inventory entry, action status or governance rule. DOC-REG v0.7 remains the last accepted and current approved companion edition until the Project Owner separately accepts the coordinated set; each register requires its own accept / amend / reject decision, and neither acceptance approves any ADR |

**Not covered by this register.** The baseline confirmation records the Project Owner’s decisions DEC-GOV-003 and DEC-GOV-007. It does not approve ADR-01 to ADR-15, additional technical or architectural decisions, engineering models, equipment ratings or technical specifications, and it does not authorize implementation. Baseline acceptance remains distinct from technical approval, and no Project document was revised. The v0.2 acceptance of the two registers (DEC-GOV-008 and DEC-GOV-009) is recorded separately in §9.3; the v0.5 acceptances are recorded as DEC-GOV-010 and DEC-GOV-011, the v0.6 acceptances as DEC-GOV-012 and DEC-GOV-013, and the v0.7 acceptances as DEC-GOV-014 and DEC-GOV-015, in the same section. The v0.8 draft first recorded DEC-GOV-016, the Project Owner's dated amendment of BL-08's delivery target (§9.7); v0.9 carries that unchanged record forward. It selects no packaging method or technology stack and authorizes no implementation. Accepting v0.6 or v0.7 establishes these registers as controlled governance records only; it does not approve any of the 15 ADRs or other technical content. Option details for the 15 ADRs trace to the Cross-Document Architecture Integration Review, which is not yet under document control (DEC-GOV-005).



**End of document — USC-GOV-ADR-REG-001 v1.3 — Draft — For Project Owner Review.**
