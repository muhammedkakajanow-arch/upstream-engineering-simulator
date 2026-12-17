# USC-GOV-REG-v0.7 — DA-14 Reconciliation and QA Report

**Prepared:** 17 Dec 2026  
**Governance task:** v0.7 DA-14 reconciliation draft (no separate task identifier assigned)  
**Current status:** Both v0.7 registers are Draft — For Project Owner Review; the v0.6 registers remain the current approved controlled editions  
**Working branch:** `draft/governance-v0.7-da14-reconciliation`  
**Base branch:** `main` at commit `61419db5a17b3113235f4b6a0d45f64130e168ad`

## 1. Purpose and scope

This report accompanies two coordinated Draft revisions:

- USC-GOV-DOC-REG-001 — Master Document Register v0.7
- USC-GOV-ADR-REG-001 — Architecture Decision Register v0.7

The revisions have two purposes:

1. Correct the reciprocal companion-register status errors in the v0.6 registers.
2. Record the partial DA-14 reconciliation of the Claude Project Context inventory.

They do not approve any technical decision, ADR, engineering model, equipment rating or technical specification. They do not authorize implementation, and they create no governance decision record.

## 2. Source baseline

The three v0.6 source documents were taken from `main` at commit `61419db5a17b3113235f4b6a0d45f64130e168ad`, and their blob SHAs were checked against the expected values. The v0.7 registers are new files at new paths. No v0.6 file, and no other file on `main`, was overwritten or modified.

| Source document | Source blob SHA | Check |
| --- | --- | --- |
| USC-GOV-DOC-REG-001 — Master Document Register v0.6 | `eb54f62ba330db3050cd8a91f6888bf044245902` | PASS — matches the expected SHA |
| USC-GOV-ADR-REG-001 — Architecture Decision Register (1) v0.6 | `8c9e15d79897d6bf7e1fc69240f6cb9faf08115e` | PASS — matches the expected SHA |
| USC-GOV-REG-v0.6 — Correction and QA Report | `029e127cf8e74173a9eb3b78f2b3d5e29094a98a` | PASS — matches the expected SHA |

The cross-check of the 15-document count also used USC-GOV-AUDIT-VER-001 on `main`, blob `4d2d33c213fcaee8f94bcb8b423d52b29670744e`.

## 3. Reconstruction and evidence provenance

A v0.7 package had previously been prepared as a local commit, `16a2c1d8b64ea96ae125fb7628e42ac62eec2b30`, on the local branch `draft/governance-v0.7-da14-reconciliation`. That commit and branch were not available to the Claude Code session that prepared this package, and they were never on the remote repository. The three v0.7 files were therefore reconstructed from two sources:

- **Verified v0.6 sources.** The three v0.6 documents listed in §2, read from `main`.
- **Historical DA-14 audit evidence.** The documented findings of the earlier DA-14 audit conducted in the Upstream Engineering Simulator Claude Project conversation. The Project Owner supplied these findings on 17 Dec 2026, in the instruction for this task, as historical audit evidence.

The Claude Code session that prepared v0.7 did not have access to Project Knowledge. It did not re-read any Project Knowledge document. The DA-14 findings are recorded as reported by the earlier audit and are not presented as a fresh inspection. The date of the earlier audit is not stated in the supplied evidence.

The reconstructed package is published under a new commit. It is not presented as identical to the unavailable commit `16a2c1d…`.

## 4. Changes in v0.7

### Master Document Register v0.7

- **Companion-register correction.** The v0.6 field described Architecture Decision Register v0.6 as "Draft — For Project Owner Review", although it was accepted on 16 Dec 2026 (DEC-GOV-013). v0.7 records v0.6 as the current approved edition (Approved — Project Owner Accepted) and v0.7 as the coordinated companion draft.
- **New §8.6, Project Context inventory reconciliation.** It contains:
  - the 16 displayed Project Knowledge items: 15 uploaded documents and one connected GitHub repository, which is not a document;
  - a table of the 15 documents, in which items 1–13 map to DR-01 to DR-13 and items 14–15 are the legacy register copies;
  - the per-document results of the earlier audit;
  - the three governance-register states;
  - the unresolved synchronization limitations.
- **DA-14.** Changed from Open / Not Started to **Open / Partially Completed**. The remaining items are listed in the DA-14 row.
- **Updated to match.** Version 0.7 and status; the approval record; the Prepared by and Evidence basis fields; the §8 introduction; the §8.3 Document status row; the Versioning paragraph; the end line; and the Inventory snapshot paragraph.
- **Inventory snapshot wording.** In the Inventory snapshot paragraph, "At the date of this revision (16 Dec 2026)" now reads "At the date of the v0.5 approval record (16 Dec 2026)". In v0.7, "this revision" would otherwise point to the wrong date. The fact it states (the Project Context copy held v0.3 on 16 Dec 2026) is unchanged, and the wording now matches §1 of both registers.
- **Revision history.** A v0.7 row was appended. All earlier rows are retained verbatim.

### Architecture Decision Register v0.7

- **Companion-register correction.** The v0.6 field described Master Document Register v0.6 as "Draft — For Project Owner Review", although it was accepted on 16 Dec 2026 (DEC-GOV-012). v0.7 corrects this in the same way as the Document Register.
- **New §9.6.** It summarizes the DA-14 reconciliation, with the same provenance statement, and points to USC-GOV-DOC-REG-001 §8.6.
- **Updated to match.** Version 0.7 and status; the §1 approval record; the Prepared by and Evidence basis fields; the §3 as-of-version marker, changed from v0.6 to v0.7 with a statement that no record changed; the §9.3 Document status row; the Inventory and Versioning paragraphs; and the end line.
- **Revision history.** A v0.7 row was appended. All earlier rows are retained verbatim.

## 5. DA-14 reconciliation summary

The following findings come from the earlier Claude Project audit, as supplied by the Project Owner.

| Finding | Result |
| --- | --- |
| Project Knowledge displayed items | 16: 15 uploaded documents and one connected GitHub repository (not a document) |
| Uploaded documents 1–13 | The 13 documents of the 15 Dec 2026 snapshot (DR-01 to DR-13). Codes, versions and statuses matched A1.1, with no duplicates. `created_at` 15 Dec 2026, about 04:50–06:54 UTC; no `updated_at` available |
| Uploaded documents 14–15 | Legacy copies of USC-GOV-ADR-REG-001 and USC-GOV-DOC-REG-001 in the `claude/` area. Filenames indicate v0.2; internal content is v0.3. They must not be treated as the current approved registers |
| Filename pattern | HDO, MPB, ARC-REV and PRD filenames do not begin with their codes. This was already recorded under DA-08 |
| Governance-register state 1 | Legacy v0.3 copies in the `claude/` area |
| Governance-register state 2 | v0.5 files added to GitHub sync on 16 Dec 2026. The sync configuration still pointed to them. Six sampled passages matched; full-text identity was not established |
| Governance-register state 3 | v0.6 files on `main`, the current approved editions. Not confirmed as synchronized into Project Knowledge |
| Consistency with repository records | The total of 15 documents (13 originals and two registers) agrees with USC-GOV-AUDIT-VER-001 §B.3. The v0.2 filenames and v0.3 content agree with DOC §8.5 and ADR §9.5 of v0.6 |

**Unresolved, so DA-14 remains Open / Partially Completed:**

- Full-text identity of the synchronized copies was not established.
- The last successful synchronization/refresh state could not be verified.
- The audit could not confirm that the synchronization had refreshed after the repository advanced to v0.6.
- The meaning of two items displayed as selected in the Project Knowledge interface was not established.

## 6. Invariants retained

- **Decision inventory.** 217 records: 30 Approved, 19 Proposed, 160 Open, 7 Deferred and 1 Requires Verification. Every record row and its status is identical to v0.6.
- **ADRs.** ADR-01 to ADR-15 remain Proposed — Pending Project Owner Approval.
- **Governance records.** 13 records, DEC-GOV-001 to DEC-GOV-013. No governance decision record was created.
- **Document Register actions.** 14 actions: 10 open and 4 closed (DA-01, DA-02, DA-10 and DA-12). DA-01 to DA-13 are unchanged, and only the DA-14 status text changed.
- **Snapshot.** The original 13-document snapshot (DOC §§3–4) is byte-identical to v0.6, and so are DOC §§5–7, §8.1, §8.4 and §8.5.
- **ADR sections.** ADR §§2–8 are byte-identical to v0.6 except the §3 as-of-version sentence. ADR §§9.1, 9.2, 9.4 and 9.5, and the closing "Not covered by this register" paragraph, are also byte-identical.
- **History.** The v0.3 historical copies, the v0.5 and v0.6 files, and all revision-history rows are preserved.
- **Project Knowledge.** No copy was deleted, replaced, relabelled or synchronized.
- **Status.** Both v0.7 registers are Draft — For Project Owner Review. Nothing in this package approves a technical ADR or authorizes implementation.

## 7. QA results

The checks were run against the complete v0.7 file contents on the working branch, comparing them with the v0.6 sources.

| Check | Result |
| --- | --- |
| Base `main` HEAD | PASS — `61419db5a17b3113235f4b6a0d45f64130e168ad`, unchanged |
| v0.6 source blob SHAs (DOC, ADR, QA) | PASS — all three match |
| DOC v0.7: version, status and end line | PASS — 0.7; Draft — For Project Owner Review |
| ADR v0.7: version, status and end line | PASS — 0.7; Draft — For Project Owner Review |
| Reciprocal companion-register status, DOC → ADR | PASS — v0.6 recorded as Approved (DEC-GOV-013); v0.7 as Draft |
| Reciprocal companion-register status, ADR → DOC | PASS — v0.6 recorded as Approved (DEC-GOV-012); v0.7 as Draft |
| No remaining "v0.6 (Draft — For Project Owner Review)" companion text | PASS — none in either v0.7 register |
| No v0.7 approval claim | PASS |
| Only intended lines changed (line-level diff against v0.6) | PASS — DOC: 12 changed lines, all intended; ADR: 11 changed lines, all intended; everything else is additions |
| Revision history | PASS — rows 0.1 to 0.6 (status transition) retained verbatim in both; v0.7 row appended last |
| 13-document snapshot (DOC §§3–4) | PASS — byte-identical; DR-01 to DR-13 and DM-01 to DM-35 keys unchanged |
| §8.6 versions against A1.1 | PASS — HDO 1.0, MPB 1.1 and the other eleven 0.2, consistent with A1.1 |
| ADR record count, parsed independently from the register tables | PASS — 217 unique IDs, no duplicates |
| ADR status distribution | PASS — 30 / 19 / 160 / 7 / 1. By section: BL 28, ADR 15, DEC 130, MPB-OD 11, PRD-TBD 20, DEC-GOV 13 |
| ADR record rows identical to v0.6 (ID and status) | PASS — all 217 |
| ADR-01 to ADR-15 | PASS — all Proposed — Pending Project Owner Approval |
| No new governance decision record | PASS — no DEC-GOV-014 |
| Document Register actions | PASS — 14; 10 open, 4 closed; DA-14 Open / Partially Completed |
| §8.5 (DOC) and §9.5 (ADR), the v0.6 review records | PASS — byte-identical; superseded for v0.7 only by §8.6 and §9.6 |
| Internal references (§8.6, §9.6, the ADR → DOC §8.6 cross-reference) | PASS — all resolve |
| Provenance of the DA-14 evidence stated, with no fresh-inspection claim | PASS — in DOC §8.6, ADR §9.6 and this report |
| No invented task identifier | PASS |
| Markdown table structure | PASS — every row has its header's column count |
| Diff against `main` | PASS — exactly the three added v0.7 paths; no modified, deleted or unrelated files; the GitHub write-access test file is not included |

## 8. Unresolved limitations

1. **DA-14 synchronization.** The four limitations listed in §5 remain open.
2. **Provenance of the DA-14 evidence.** The findings are historical evidence from the earlier Claude Project audit, supplied by the Project Owner. They were not re-verified against Project Knowledge in this task, and the date of that audit is not stated.
3. **Reconstruction.** The originally prepared local commit `16a2c1d8b64ea96ae125fb7628e42ac62eec2b30` was unavailable. This package is a documented reconstruction, and its wording may differ from the earlier prepared files.
4. **Task identifier.** No governance task identifier was assigned to v0.7. The Project Owner may assign one.
5. **Legacy copies.** Whether the two legacy register copies in Project Knowledge are retained, relabelled or removed is not decided.
6. **Superseded wording.** The v0.6 registers on `main` still carry the companion-register wording and DA-14 status that v0.7 corrects. They are preserved unchanged as approved historical editions.

## 9. Publication and approval boundary

This package is proposed through a Pull Request to `main` for Project Owner review. The Pull Request is not merged by this task. Both v0.7 registers remain Draft — For Project Owner Review, and the v0.6 registers remain the current approved controlled editions until the Project Owner decides otherwise. Merging would publish the files only. Accepting either v0.7 register requires a separate, express Project Owner decision. No Claude Project Context synchronization was performed.
