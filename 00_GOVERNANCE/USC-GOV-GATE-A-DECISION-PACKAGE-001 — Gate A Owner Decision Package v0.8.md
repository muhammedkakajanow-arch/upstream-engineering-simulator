# USC-GOV-GATE-A-DECISION-PACKAGE-001 — Gate A Owner Decision Package

## 0. Document control

| Field | Entry |
| --- | --- |
| Document ID | USC-GOV-GATE-A-DECISION-PACKAGE-001 |
| Title | Gate A Owner Decision Package |
| Version | 0.8 |
| Status | Draft — For Project Owner Review (proposal only; approves nothing) |
| Date | 18 Dec 2026 |
| Prepared by | Claude Code (scheduled task), under GitHub Issue #5, triggered by Issue #7 (v0.1); revised under GitHub Issue #9 (v0.2), Issue #12 (v0.3), Issue #13 (v0.4), Issue #14 (v0.5), Issue #15 (v0.6), the Project Owner-authorized v0.7 reference-cleanup revision, and Issue #16 (v0.8) |
| Repository basis | `main` at `59498118701182f759a52d5862360970265289bf` (merge of PR #4), verified before work started on v0.1 and again before v0.2 |
| Decision authority | Project Owner, for every decision in this package |
| Not registered | This package has no DR entry in USC-GOV-DOC-REG-001 and creates no decision record. Registering it, if wanted, is an owner action |
| Companion draft | USC-GOV-ADR-REG-001 v1.3 (Draft — For Project Owner Review), prepared in the same Draft PR #8, records the X-1 owner decision as DEC-GOV-016 and amends BL-08 (§8.1). It is coordinated with USC-GOV-DOC-REG-001 v0.8 (Draft — For Project Owner Review), also in Draft PR #8. The last accepted editions of both registers remain v0.7 on `main` (DEC-GOV-014, DEC-GOV-015) |

**Revision history**

| Version | Date | Description | Status |
| --- | --- | --- | --- |
| 0.1 | 18 Dec 2026 | Initial package under Issue #5 (Draft PR #8, commit `762b47d`) | Draft — For Project Owner Review |
| 0.2 | 18 Dec 2026 | Revised under Issue #9. Records the Project Owner's confirmed selection of option (b) for cross-cutting item X-1 (§8.1): the date, the exact scope and the items still open. Updated to match: document control, the executive summary, the Android/Google Play impact notes for ADR-15, ADR-06 and ADR-13, the §8.2 order table, checklist items 1, 8 and 9 (§10) and the Prototype 0.1 path (§11). The six ADR decision sheets, their options, recommendations and owner-choice fields are otherwise unchanged; no ADR is approved. v0.1 is preserved as a separate file and in Git history | Draft — For Project Owner Review |
| 0.3 | 18 Dec 2026 | Editorial correction revision under GitHub Issue #12. Corrects the conditional-decision count, the ADR-13 T2 cross-reference, the RA-15/RA-03 citation order and clarifies the v0.2 revision-history record for the ADR-13 Android impact note. No ADR recommendation, owner-choice field or status is changed; v0.1 and v0.2 are preserved in Git history | Draft — For Project Owner Review |
| 0.4 | 18 Dec 2026 | Version-reference synchronization revision under GitHub Issue #13. Updates the companion ADR Register reference from v0.9 to v1.0 to match the latest Draft register revision. No ADR recommendation, owner choice or status is changed | Draft — For Project Owner Review |
| 0.5 | 18 Dec 2026 | Companion-version synchronization revision under GitHub Issue #14. Updates the companion ADR Register reference from v1.0 to v1.1 to match the latest Draft register revision. No ADR recommendation, owner choice or status is changed | Draft — For Project Owner Review |
| 0.6 | 18 Dec 2026 | Final copy-edit revision under GitHub Issue #15. Corrects the stale end-of-document line (previously v0.2) so that it, the version field, this revision history and the companion-register reference consistently identify v0.6, and updates the companion ADR Register reference from v1.1 to v1.2. No ADR recommendation, owner choice or status is changed; v0.1 to v0.5 are preserved in Git history | Draft — For Project Owner Review |
| 0.7 | 18 Dec 2026 | Current-draft reference cleanup prepared under direct Project Owner instruction following Issue #15. Updates the source-abbreviation table, X-1 and RA-17 references, register-treatment and owner-next-step text so ADR-REG v1.2 is consistently identified as the current draft; v0.8 remains identified only as the historical first draft recording DEC-GOV-016. No decision, ADR recommendation, owner choice, record or status is changed; v0.1 to v0.6 are preserved in Git history | Draft — For Project Owner Review |
| 0.8 | 18 Dec 2026 | Companion-reference update prepared under GitHub Issue #16, as part of the coordinated governance set in Draft PR #8 (DOC-REG v0.8, ADR-REG v1.3, this package v0.8). Updates the companion reference and current-draft references from ADR-REG v1.2 to v1.3 and identifies the coordinated DOC-REG v0.8 draft. All six ADR sheets, recommendations, conditions, citations, owner-choice fields and the X-1 decision are unchanged; no approval is implied; v0.1 to v0.7 are preserved in Git history | Draft — For Project Owner Review |

**What this package is not.** It does not approve, reject or defer any ADR. It does not change any status in USC-GOV-ADR-REG-001 v0.7 or USC-GOV-DOC-REG-001 v0.7, does not itself create DEC-GOV records (the X-1 owner decision is recorded as DEC-GOV-016, first entered in ADR-REG v0.8 and carried forward in the current draft ADR-REG v1.3), does not select a technology stack or packaging method, and does not authorize implementation (BL-28). Accepting one ADR does not accept any other.

### 0.1 Source abbreviations used for traceability

| Short | Repository path (on `main`) |
| --- | --- |
| **ADR-REG** | `00_GOVERNANCE/USC-GOV-ADR-REG-001 — Architecture Decision Register (1) v0.7.md` (Approved — Project Owner Accepted, DEC-GOV-015) |
| **DOC-REG** | `00_GOVERNANCE/USC-GOV-DOC-REG-001 — Master Document Register v0.7.md` (Approved — Project Owner Accepted, DEC-GOV-014) |
| **README** | `README.md` (repository root) |
| **GOV-README** | `00_GOVERNANCE/README.md` |
| **ISSUE-5** | GitHub Issue #5, "Gate A — prepare six owner decisions for the Android-first simulator" (owner-authored task and constraints) |
| **ISSUE-9** | GitHub Issue #9, "OWNER DECISION — Amend BL-08 for Android-first installable Prototype 0.1" (owner decision on X-1, 18 Dec 2026) |
| **Current draft ADR-REG v1.3** | `00_GOVERNANCE/USC-GOV-ADR-REG-001 — Architecture Decision Register (1) v1.3.md` (Draft — For Project Owner Review; on the PR #8 branch, not on `main`) |
| **Coordinated draft DOC-REG v0.8** | `00_GOVERNANCE/USC-GOV-DOC-REG-001 — Master Document Register v0.8.md` (Draft — For Project Owner Review; on the PR #8 branch, not on `main`) |

Citations take the form *source §section, line N* (line numbers in the file on `main` at the SHA above). "Lines" refer to that commit only; unless stated otherwise, ADR-REG means the approved v0.7 on `main`, not the current v1.3 draft; DOC-REG means the approved v0.7 on `main`, not the coordinated v0.8 draft. References to ADR-REG v0.8 identify the first draft that recorded DEC-GOV-016.

### 0.2 Classification of statements

Every substantive statement in the decision sheets is tagged:

| Tag | Meaning |
| --- | --- |
| **[C]** Established constraint | Owner-stated constraint: an Approved BL record in ADR-REG, or a constraint or decision stated by the Project Owner in ISSUE-5 or ISSUE-9 |
| **[V]** Verified fact | Read in the current repository sources at the SHA above, with citation |
| **[R]** Recommendation | Claude's technical recommendation; has no authority until the owner decides |
| **[A]** Assumption | Requires owner confirmation, or rests on a source not available here |

---

## 1. Executive summary

**Gate A** consists of six separate owner decisions that ADR-REG places before the proof of concept: ADR-15, ADR-03, ADR-06, ADR-09, ADR-13 and ADR-14 [V] (ADR-REG §5, lines 201, 204, 207, 211, 212, 213; §9.2 RA-15 and RA-03, lines 718 and 721). All six are *Proposed — Pending Project Owner Approval* and remain so after this package [V].

**Main finding.** The six recommended directions in ADR-REG are internally consistent with each other and with the Approved baseline records (BL-12 to BL-22, BL-28). However, **none of the 13 Project documents whose sections the ADRs amend (HDO, MPB, PRD, ARC-REV, SYS, KRN, EQP, OPS, AI, 3D-ARC, 3D-MOD, REF, REG) is present in this repository** [V] (§9). Every citation to those documents in this package is therefore second-hand, through ADR-REG and DOC-REG. The option sets themselves trace to an uncontrolled source (DM-33; DEC-GOV-005 Open) [V] (ADR-REG §5 line 195; DOC-REG §A2.4 line 196).

**Gate A recommendation [R].** The Project Owner can make all six decisions now **at the level of principle**, because each recommended direction depends only on Approved baseline records and on each other, not on missing engineering data. Five decisions should be approved *with explicit conditions* rather than outright:

| ADR | Recommended owner choice [R] | Condition |
| --- | --- | --- |
| ADR-15 | Approve option A | None beyond §2 acceptance criteria |
| ADR-03 | Approve option B (keep six layers, map SYS's eight) | Mapping table in §3 to be confirmed against SYS §4.1/§4.3 and KRN §3.1 when those texts are available |
| ADR-06 | Approve option A (Kernel State Store sole custodian) | Also confirm the flagged BL-15 clause (RA-16) |
| ADR-09 | Approve option A (corrected REG §3 convention + four rules) with a minimum MVP dictionary | Dictionary contents (RG-01/RG-02) remain to be established; DM-01 missing |
| ADR-13 | Approve option A (fixed step) | Step size chosen in the proof of concept; cross-device determinism tier to be chosen (§6.3) |
| ADR-14 | Approve option C (engineering Z-up; single conversion in rendering adapter) | Engine-agnostic rule; engine conventions to be re-verified once BL-09 / DEC-MST-001 is confirmed |

**Cross-cutting item X-1 — decided by the Project Owner on 18 Dec 2026 (§8.1).** v0.1 identified that the Approved record BL-08 said *browser-first delivery for Android and desktop browsers; PWA and Android packaging may follow* [V] (ADR-REG line 146), while ISSUE-5 requires an Android app distributed through Google Play, with Android first-class from the start [C]. The Project Owner selected **option (b)** [C] (ISSUE-9): amend BL-08 so Prototype 0.1 must be runnable as an installable Android application package from the beginning; a browser-only or PWA-only build does not satisfy that requirement; desktop/browser execution is retained as a parallel validation target. The decision is recorded as DEC-GOV-016 with the amended BL-08 in the current draft ADR-REG v1.3 (first recorded in v0.8), pending its acceptance. The packaging framework, native or wrapper implementation, final stack and any paid service remain open (DEC-MST-001, DEC-MST-013, PRD-TBD-01, PRD-TBD-19, BL-09) [V].

---

## 2. Decision sheet — ADR-15: Architecture and Document Governance Registers

**Sources.** ADR-REG §5 table line 213; §5 ADR-15 detail lines 343–350; §7.1 line 649; §8 rules 1–11 lines 671–681; §9.1 lines 701–705; §9.2 RA-15 line 718. DOC-REG §8.1 line 317; §8.2 DA-13 line 337; §7 rules 1–10 lines 286–295. CG-02 (ADR-REG line 363), DEC-MOD-014, DEC-FAC-018, DEC-REG-015 (lines 517, 540, 560).

**Decision statement.** Should the project's governance approach be one Master Document Register and one Architecture Decision Register, with per-document decision tables reduced to references to the central register?

**Facts [V].**
- Both registers already exist and v0.7 of each is accepted (DEC-GOV-014, DEC-GOV-015). ADR-REG states explicitly that "neither their existence nor their acceptance approves ADR-15" (line 349) and that "Approving ADR-15 decides whether central registers are the governance approach at all" (line 705).
- ADR-15 option A was used to *prepare* the registers; option B would keep the nine per-document decision tables (line 347).

**Options.**

| Option | Description | Source |
| --- | --- | --- |
| A | One decision register and one document register; per-document decision tables become references at each document's next revision (rule 7) | ADR-REG line 347 |
| B | Keep per-document decision tables as the controlling record | ADR-REG line 347 |

**Recommendation [R].** Option A.

**Reasons [R].** The two registers already hold every source ID with back-references (rule 4, line 674), so A requires no new work to start; B would leave 130 records in nine documents that are not in this repository, so status could not be maintained from GitHub.

**Distinguish governance from architecture.** Approving ADR-15 approves a *record-keeping method*. It does not approve any technical content of either register, any other ADR, any BL record, or the option texts sourced from DM-33 [V] (lines 349, 705, 835).

**Trade-offs.** A: single source of truth, but every document revision must now update a register in the same cycle (DOC-REG rule 10, line 295). B: no central maintenance, but duplicates and divergent statuses persist (F-18, F-19, line 345).

**Dependencies.** None on other Gate A ADRs. Related but separate: DEC-GOV-002 (status vocabulary), DEC-GOV-005 (control status of DM-33), DA-11 (where controlled copies are stored) [V] (lines 610, 613; DOC-REG line 335).

**Android / desktop / Google Play impact.** None directly. Indirectly, the single register is where the X-1 delivery decision (§8.1) is recorded: DEC-GOV-016 and the amended BL-08 in the current draft ADR-REG v1.3 (first recorded in v0.8). Recording it there does not depend on approving ADR-15.

**Risks.** (1) Register maintenance overhead for an owner without a programming background — mitigated by Claude preparing register revisions on instruction. (2) Approving A while DEC-GOV-005 is open leaves ADR option texts traceable only to an uncontrolled source.

**Assumptions [A].** GitHub `main` remains the controlled location of the registers (DA-11 is still Open; DOC-REG line 335).

**Unresolved questions.** DEC-GOV-002 (vocabulary); DEC-GOV-005 (DM-33 status); DA-11 (storage location); whether this package itself should be registered.

**Acceptance criteria (if approved).** (a) ADR-15 status set to Approved in a later ADR-REG revision with date, approver and chosen option (rule 3, line 673); (b) RA-15 and DA-13 closed; (c) no other record's status changed by that revision.

**Owner choice.**

- [ ] Approve option A  - [ ] Approve option A with amendments: ________  - [ ] Option B  - [ ] Reject  - [ ] Defer
- Owner note / date: ________________________

---

## 3. Decision sheet — ADR-03: Canonical Architecture Layer Structure

**Sources.** ADR-REG §5 line 201; detail lines 235–242; BL-12, BL-13, BL-14 lines 150–152; §7.1 line 637; DEC-GOV-004 line 612; RA-07 line 725; MPB-OD-07 line 572. DOC-REG §A1.3 SYS and KRN rows lines 125–126.

**Decision statement.** Which layer structure is canonical: the Approved six layers (BL-12) or the eight layers of SYS §4.1?

**Facts [V].**
- BL-12 (six layers), BL-13 (seven subsystems) and BL-14 (ten kernel components) are Approved on PI §5 and HDO §4 (lines 150–152).
- SYS §4.1 defines eight layers and SYS §4.3 sixteen components, unmapped; KRN §3.1 lists a different ten kernel components (F-03; lines 151–152, 237).
- The recommended direction is: keep six layers, restore "Digital Facility, Equipment & Connectivity" beneath the kernel, treat SYS L8 as cross-cutting runtime, publish one mapping table, and amend KRN §3.1 to place the connection graph and control logic (line 240).
- Option A would require amending Project Instructions §5 and HDO §4.1 and deciding DEC-GOV-004 (lines 241, 612).

**Limitation [A].** The names of the six layers (PI §5, HDO §4.1) and the eight SYS layers (SYS §4.1) are **not present in any repository file**. ADR-REG names only one layer explicitly ("Digital Facility, Equipment & Connectivity") and one SYS layer by number (L8, cross-cutting runtime). A traceable layer-by-layer mapping therefore **cannot be completed from repository evidence**. The table below is the required mapping *structure*, with only the two verified rows filled; the rest must be completed from SYS, KRN, HDO and the Project Instructions before the mapping is published.

**Proposed mapping table (structure) [R]:**

| SYS layer (SYS §4.1) | Maps to approved layer (PI §5 / BL-12) | Status |
| --- | --- | --- |
| L1–L7 (names not in repository) | To be assigned one-to-one or many-to-one | Not traceable here — needs SYS §4.1 text |
| Layer containing equipment, facility and connectivity | "Digital Facility, Equipment & Connectivity", beneath the kernel | [V] line 240 |
| L8 | Cross-cutting runtime (not a seventh layer) | [V] line 240 |

| Component | Placement | Status |
| --- | --- | --- |
| Connection graph (ADR-05) | Kernel or Digital Facility layer, to be fixed in KRN §3.1 | [V] line 240; ADR-05 still Proposed |
| Control-logic model (ADR-04) | To be placed in KRN §3.1 | [V] line 240; ADR-04 still Proposed |
| 16 SYS components, 10 KRN components vs 10 BL-14 components | Each mapped to exactly one layer and one BL-13 subsystem | Not traceable here |

**Genuine gaps [V/A].** (1) No repository evidence of layer names. (2) The KRN vs BL-14 component-list difference is a *content* difference, not only a naming one; whether BL-14's list or KRN's list prevails is not addressed by ADR-03's recommendation and may need a separate owner statement.

**Options.**

| Option | Description |
| --- | --- |
| A | Adopt SYS's eight layers; amend PI §5 and HDO §4.1 (requires DEC-GOV-004) |
| B | Keep the approved six layers; map SYS into them (recommended in ADR-REG) |
| C | Leave both unmapped |

**Recommendation [R].** Option B, approved in principle, with publication of the completed mapping table as the acceptance condition.

**Reasons [R].** B keeps Approved BL-12 to BL-14 intact and needs no change to owner-authored PI; C blocks the code-module structure that the proof of concept needs (line 241); A would reopen three Approved records.

**Trade-offs.** B makes SYS and KRN the documents that change (§7.1 line 637); A would make PI and HDO change instead.

**Dependencies.** Places ADR-04 and ADR-05 components (line 241), but approving ADR-03 does not approve ADR-04 or ADR-05. Determines the initial software project structure (MPB-OD-07, line 572).

**Android / desktop / Google Play impact.** A clear layer boundary between engineering (kernel, models) and presentation is what allows one shared engineering core across desktop and Android with platform-specific presentation only [R]. No platform-specific layer is needed at Gate A.

**Risks.** Publishing a mapping without SYS/KRN text could misplace components; mitigated by the condition above.

**Assumptions [A].** SYS §4.1 and KRN §3.1 text, when made available, will permit a one-to-one or many-to-one mapping without a seventh layer.

**Unresolved questions.** Which kernel component list (BL-14 or KRN §3.1) is controlling; DEC-GOV-004 under option A only.

**Acceptance criteria.** (a) Mapping table covering all eight SYS layers, 16 SYS components and both kernel lists, each mapped to exactly one approved layer; (b) no change to PI §5 or HDO §4.1 under option B; (c) revision actions raised for SYS and KRN only after approval (rule 5, line 675).

**Owner choice.**

- [ ] Approve option B  - [ ] Approve option B with the condition above  - [ ] Option A  - [ ] Option C  - [ ] Reject  - [ ] Defer
- Owner note / date: ________________________

---

## 4. Decision sheet — ADR-06: Authoritative Simulation State

**Sources.** ADR-REG §5 line 204; detail lines 262–269; BL-15 line 153 and flagged clause line 188; BL-22 line 160; §7.1 line 640; DEC-KRN-003 line 393; DEC-EQP-004 line 430; DEC-EQP-012 line 438; CG-01 line 362. DOC-REG §A1.3 EQP row line 127; §6.5.

**Decision statement.** Is the Kernel State Store the sole authoritative custodian of simulation state?

**Facts [V].**
- BL-15 (Approved): one authoritative owner of engineering state. Its clause "UI and rendering never modify it" rests only on HDO §4.3 and is flagged for owner confirmation (lines 153, 188; RA-16 line 720).
- EQP §19.3 lets equipment entities retain state (F-06); three state taxonomies coexist (F-08) (line 264).
- Recommended: option A, with EQP §9.2's six state categories canonical and lifecycle kept outside session state (line 267). PRD §11.4 already makes its requirement conditional on ADR-06 (line 268).

**Options.**

| Option | Description |
| --- | --- |
| A | Kernel State Store sole custodian; equipment definitions hold schema; owners write only through the orchestrator's commit |
| B | Equipment objects hold state; kernel synchronises copies |

**Recommendation [R].** Option A.

**State boundaries [R].** The categories below are Claude's proposed boundary definitions; the six EQP §9.2 categories are not reproduced because EQP is not in the repository.

| Kind | Owner | May write | Persisted? | Reproducible? |
| --- | --- | --- | --- | --- |
| Authoritative state | Kernel State Store | Only the orchestrator commit at a step boundary, from accepted commands and model outputs | Yes, in snapshots | Yes — must replay exactly (§6) |
| Derived state (indications, computed quantities) | Computed from authoritative state by declared derivations | Nobody writes directly; recomputed | Optional (cache) | Yes, if derivation is deterministic |
| Rendering / UI state (camera, selection, animation interpolation, panel layout) | Presentation layer | Presentation only | No (or as user preference, outside session state) | No — never read by engineering models |
| Telemetry / event history | Kernel event log (append-only) | Kernel only | Yes | Yes — it is the replay input |
| Persistence snapshot | Persistence service (DM-03, missing) | Created from authoritative state at a step boundary | Yes | Restoring snapshot + replaying log must reproduce state |
| Equipment lifecycle (outside session state) | Configuration/registry data | Configuration change process | Yes, as configuration | N/A |

**Reasons [R].** A gives one copy of state, which makes snapshot and replay (ADR-13) and assessment evidence straightforward; B requires synchronisation rules that are themselves a source of nondeterminism.

**Trade-offs.** A centralises all writes (slight indirection for model authors); B is more object-oriented but duplicates state.

**Dependencies.** Implements BL-15. Works with ADR-13 (commit at step boundary) and ADR-09 (state keyed by entity ID). Snapshot format belongs to CG-01 (DM-03 missing) and is not decided here.

**Android / desktop / Google Play impact.** A single serialisable state store is required for saving and restoring a session when Android suspends or kills a backgrounded app [R]; the installable Android package is now required for Prototype 0.1 (X-1 decided, §8.1), but the packaging mechanism is still open, so its lifecycle behaviour is not verified here [A].

**Risks.** Store size/performance on low-end Android devices (CG-05, open; may stay open during the proof of concept, line 366).

**Assumptions [A].** EQP §9.2's six categories are suitable as canonical; not verifiable in the repository.

**Unresolved questions.** Confirm the BL-15 UI/rendering clause (RA-16); which of the three state taxonomies is retired.

**Acceptance criteria.** (a) No equipment or presentation object holds authoritative state; (b) all writes go through the commit; (c) presentation state is excluded from snapshots and replay; (d) proof-of-concept test: restore a snapshot and replay the log, and compare state to the original run.

**Owner choice.**

- [ ] Approve option A  - [ ] Approve option A and confirm the BL-15 clause  - [ ] Option B  - [ ] Reject  - [ ] Defer
- Owner note / date: ________________________

---

## 5. Decision sheet — ADR-09: Canonical Entity IDs and Quantity Dictionary

**Sources.** ADR-REG §5 line 207; detail lines 289–296; BL-19 line 157; BL-20 line 158; §7.1 line 643; linked DEC-MST-002, DEC-EQP-001/002, DEC-RIG3D-003, DEC-MOD-002, DEC-REG-001/002/010 (lines 409, 427–428, 487, 505, 546–547, 555); PRD-TBD-15 line 596. DOC-REG DM-01 line 143; RG-01 line 206; RG-02 line 207; §A1.3 REG row line 133.

**Decision statement.** Which entity ID convention is canonical, and what minimum quantity dictionary is required before the proof of concept?

**Facts [V].**
- BL-20 (Approved): stable identifiers; display names never used as IDs. BL-19 (Approved): central units and quantities dictionary with dimensional validation, provenance and quality classification.
- Three proposed ID conventions coexist (F-12); no canonical data model or quantity dictionary exists (M-03, M-04) (line 291).
- Recommended: option A — REG §3 conventions with corrections, plus four rules: IDs opaque once issued; IDs never encode ratings, parents or configuration facts; facility and equipment configuration records get distinct prefixes; port ID = equipment ID + local port name. Start the dictionary with MVP quantities only (line 294).
- The Data and Knowledge Architecture (DM-01), RG-01 and RG-02 do not exist in the repository or the Project Context (DOC-REG lines 143, 206–207).

**Options.**

| Option | Description |
| --- | --- |
| A | Corrected REG §3 convention, with the four rules |
| B | Opaque generated IDs plus readable tags |

**Recommendation [R].** Option A. Note that, once rule 1 ("opaque once issued") and rule 2 ("never encode ratings, parents or configuration") are applied, A and B converge: readable IDs are allowed, but no software may parse meaning from them.

**Minimum MVP quantity dictionary — scope proposal [R].** Only *quantity kinds* are proposed; no values, ranges, ratings or equations. Each entry needs: ID, quantity kind, canonical SI unit, permitted display units, dimension, provenance and quality fields (per BL-19).

| Quantity kind | Canonical SI unit [R] | Needed for |
| --- | --- | --- |
| Time / simulation time | s | ADR-13 |
| Pressure (pump discharge, standpipe) | Pa | ADR-02, ADR-10 |
| Volumetric flow rate (flow-in, return flow) | m³/s | ADR-02, ADR-10 |
| Volume (tank, loop) | m³ | ADR-11 |
| Rotational speed / stroke rate | rad/s or 1/s (choice open) | ADR-10 |
| Length / depth (bit depth, positions) | m | ADR-12, ADR-14 |
| Density (fluid) | kg/m³ | Fluid model (DM-05 missing) |
| Electrical power / availability state | W; enumerated state | ADR-01 (DM-06 missing) |
| Angle / orientation | rad; unit quaternion | ADR-14 |
| Dimensionless ratios (e.g. efficiency) | 1 | Pump model (CG-18) |

Field-unit display (for example psi, gpm, bbl, spm) is a presentation choice; the canonical unit set is a recommendation and must be confirmed by the owner [A].

**Reasons [R].** Unblocks the first entity in the proof of concept (line 295) while deferring the full data model to DM-01.

**Trade-offs.** Starting with a minimal dictionary risks later additions, but a dictionary entry is additive and does not break IDs.

**Dependencies.** Used by ADR-06 (state keyed by ID), ADR-13 (step-stamped inputs reference IDs), ADR-14 (placement records keyed by ID). DA-09 asks for RG-01 to RG-03 before the proof of concept (DOC-REG line 333).

**Android / desktop / Google Play impact.** None platform-specific; IDs and units must be identical on both platforms so saved sessions are portable [R].

**Risks.** Approving a convention before seeing the REG §3 text (not in repository); unit choice for rotational speed may affect display conventions.

**Assumptions [A].** REG §3 text, when read, admits the four corrections without conflict.

**Unresolved questions.** Exact prefix list; rotational-speed canonical unit; whether RG-01/RG-02 are documents, sections or data files (DA-09).

**Acceptance criteria.** (a) Written ID rule set with the four rules; (b) RG-01 established with the MVP quantity kinds, each with SI canonical unit and dimension; (c) no ID in the dictionary or registers encodes a rating; (d) dimensional-validation test in the proof of concept rejects a mismatched unit.

**Owner choice.**

- [ ] Approve option A with minimal MVP dictionary  - [ ] Approve with amendments: ________  - [ ] Option B  - [ ] Reject  - [ ] Defer
- Owner note / date: ________________________

---

## 6. Decision sheet — ADR-13: Deterministic Simulation Execution

**Sources.** ADR-REG §5 line 211; detail lines 325–332; BL-21 line 159; BL-27 line 165; §7.1 line 647; DEC-KRN-001/002/006 lines 391, 392, 396; DEC-OPS-007 line 452; DEC-OPS-014 line 459; DEC-AI-008 line 472. DOC-REG §6.5 line 275.

**Decision statement.** How is the simulation stepped, and what must be reproducible?

**Facts [V].**
- BL-21 (Approved): rendering frame rate never determines engineering behaviour.
- Recommended: fixed step chosen in the proof of concept within KRN §5.4's proposed range; each input applied on the step after acceptance; agents scheduled at a defined cycle step; faults injected as scenario-actor commands that set declared model fault parameters; pump–hydraulics load loop resolved by a declared method; runtime engine and version recorded (line 330).
- PRD §11.3 states these directions as requirements without a "subject to approval" qualifier (DOC-REG line 275).
- KRN §5.4's proposed step range is not in the repository [A].

**Options.**

| Option | Description |
| --- | --- |
| A | Fixed step; step-stamped inputs; defined cycle steps for agents and scenario; faults as commands |
| B | Frame-driven variable step — conflicts with BL-21 |

**Recommendation [R].** Option A. Option B is not viable because it conflicts with an Approved record.

**Determinism boundaries — proposal [R].**

| Tier | Requirement | Proposed status |
| --- | --- | --- |
| T1 | Same build, same device, same inputs → bit-identical authoritative state and event log | Required |
| T2 | Same build, different device or OS (desktop vs Android) → identical event log, command outcomes and discrete states; continuous values equal within a declared tolerance | Recommended minimum for assessment fairness |
| T3 | Bit-identical across devices | Only if proven in the proof of concept; not assumed |

**What must be reproducible on desktop and Android [R].** Accepted command sequence and the step each was applied on; scenario and fault activations; agent actions; discrete equipment states; assessment-relevant indications (within tolerance under T2). Rendering, frame timing and UI are explicitly outside the boundary.

**Technical basis [A — not verified against official documentation in this session].** Basic IEEE-754 double-precision arithmetic is generally reproducible across platforms, but transcendental math library functions and multi-threaded reduction order may differ between engines/devices. This is why T3 is not assumed. Verification against the chosen runtime's official specification is required once DEC-MST-001 is decided.

**Reasons [R].** Fixed step makes replay and assessment repeatable (line 331) and satisfies BL-21.

**Trade-offs.** Fixed step may need sub-stepping for stiff models (pump–hydraulics loop); on slow devices simulation may run slower than real time rather than change its results.

**Dependencies.** Resolves the loop raised by ADR-02 (line 331) without approving ADR-02. Requires ADR-06 (commit at step boundary) and ADR-09 (IDs in input records). BL-27 (Proposed) — deterministic rule-based crew — is consistent with A.

**Android / desktop / Google Play impact.** Android may throttle or suspend background execution; with a fixed step, the simulation pauses and resumes without changing results [R]. Because BL-08 as amended makes the installable Android package and desktop/browser parallel validation targets for Prototype 0.1 (§8.1), the T2 tier above is the relevant cross-platform test [R]. Specific Android lifecycle behaviour of the eventual packaging is not verified here [A].

**Risks.** T2 tolerance choice affects assessment; step size not yet known.

**Assumptions [A].** KRN §5.4 range is suitable for MVP models.

**Unresolved questions.** Step size (proof of concept); determinism tier (T1/T2/T3); load-loop method; record format of "runtime engine and version".

**Acceptance criteria.** (a) Engineering results independent of frame rate (test at two frame-rate caps); (b) T1 replay test passes; (c) chosen tier documented, and if T2, a tolerance is declared; (d) faults reach models only through commands; (e) PRD §11.3 qualifier added at the next PRD revision.

**Owner choice.**

- [ ] Approve option A  - [ ] Approve option A and choose tier: T1 / T2 / T3  - [ ] Reject  - [ ] Defer
- Owner note / date: ________________________

---

## 7. Decision sheet — ADR-14: Engineering and Rendering Coordinate Systems

**Sources.** ADR-REG §5 line 212; detail lines 334–341; §7.1 line 648; BL-09 line 147; BL-22 line 160; linked DEC-RIG3D-001/002/004/014 (lines 485, 486, 488, 498), DEC-MOD-003, DEC-MOD-010 (lines 506, 513), DEC-FAC-016 (line 538); CG-08 line 369. DOC-REG §A1.3 3D-ARC, 3D-MOD, REF rows lines 130–132.

**Decision statement.** Where and how is engineering data converted to the 3D renderer's coordinate frame?

**Facts [V].**
- The engineering frame is Z-up; glTF and Three.js are described in ADR-REG as Y-up; no conversion point is designated, and REF §6.5 implies conversion at export (F-17) (line 336).
- Recommended: option C. Positions map (x, y, z) engineering → (x, z, −y) runtime, a −90° rotation about X with determinant +1. Orientation stored as a unit quaternion or a stated Euler order. Each asset class declares which engineering direction its glTF front faces; an exporter's up-axis option counts as the asset-side conversion (line 339).
- The target 3D engine is **not selected**: BL-09 (TypeScript, Three.js, WebGL 2, glTF/GLB, …) is *Proposed*, to be confirmed after the proof of concept (line 147; DEC-MST-001 Open).

**Mathematical check [V — performed for this package].** The matrix for (x, y, z) → (x, z, −y) is R = [[1,0,0],[0,0,1],[0,−1,0]]. det R = +1, so it is a proper rotation (no mirroring). It equals Rx(−90°). Engineering up (0,0,1) maps to (0,1,0), i.e. runtime up. This holds for any right-handed Y-up target.

**Target-engine conventions — verification status.** ISSUE-5 requires verification against official, current documentation.

| Claim | Official source | Status at 18 Dec 2026 |
| --- | --- | --- |
| glTF 2.0 is right-handed, +Y up, +Z forward (front of asset faces +Z) | Khronos glTF 2.0 Specification §3.4 "Coordinate System and Units", https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html (accessed attempt 18 Dec 2026) | **Not directly verified.** The session's network policy blocked registry.khronos.org. A web search on 18 Dec 2026 located §3.4 and secondary quotations of this wording, but the official text, including its units statement, was not read |
| Three.js default up is +Y (`Object3D.DEFAULT_UP`) | https://threejs.org/docs/ (accessed attempt 18 Dec 2026) | **Not verified.** threejs.org blocked by network policy |

Conclusion on engine conventions: **provisional**. Because option C is engine-agnostic (only the adapter function changes), the decision can be made now; the adapter matrix must be re-verified against official documentation of the engine finally selected under DEC-MST-001.

**Import/export rules — proposal [R].**
1. Engineering data (registers, placements, model inputs) is Z-up, right-handed, metres; never stored in renderer coordinates.
2. Assets are standard glTF 2.0 as exported; the exporter's up-axis conversion is the *only* asset-side conversion, and is declared in asset metadata (CG-08).
3. Each asset class declares its glTF front direction in engineering terms.
4. Exactly one function in the rendering adapter converts placements; no scene-root rotation node (rejects option B) and no per-asset correction.
5. Orientation is stored as a unit quaternion (or an explicitly declared Euler order).
6. Proof-of-concept test asset verifies: up is up, no mirroring (a handedness marker is readable), front direction matches declaration.

**Options.**

| Option | Description |
| --- | --- |
| A | Convert at asset export |
| B | One rotation node at facility root, with per-asset corrections |
| C | Engineering Z-up; standard glTF assets; one rendering-adapter conversion per placement |

**Recommendation [R].** Option C.

**Reasons [R].** Keeps engineering data independent of any renderer (BL-22); a single conversion point prevents double conversion and mirroring (line 340).

**Trade-offs.** C requires all placement code to go through the adapter; A ties engineering data to export settings; B hides conversions in the scene graph.

**Dependencies.** Uses ADR-09 IDs for placement records. Independent of ADR-03/06/13 in substance. Coordinate origin (DEC-RIG3D-001, DEC-FAC-016) and horizontal axis meaning remain open.

**Android / desktop / Google Play impact.** None platform-specific: the same adapter runs on both [R].

**Risks.** Engine not selected; engineering horizontal axes (e.g. which is "north") undefined.

**Assumptions [A].** Engineering frame is right-handed (3D-ARC §5.2 not available to confirm).

**Unresolved questions.** Origin; horizontal axis definitions; final engine.

**Acceptance criteria.** (a) Single adapter function, documented matrix; (b) PoC test asset passes rule 6; (c) adapter re-verified against official docs of the selected engine; (d) REF §6.5 wording corrected at its next revision.

**Owner choice.**

- [ ] Approve option C  - [ ] Approve option C, engine-agnostic, re-verify after engine selection  - [ ] Option A  - [ ] Option B  - [ ] Reject  - [ ] Defer
- Owner note / date: ________________________

---

## 8. Cross-decision items

### 8.1 Cross-cutting item X-1 — Android / Google Play delivery (not a Gate A ADR) — decided 18 Dec 2026

| Element | Content |
| --- | --- |
| Constraint [C] | ISSUE-5: final product must be an Android app distributed through Google Play; Android first-class from the beginning; one shared codebase where justified |
| Register state at v0.1 [V] | BL-08 Approved: browser-first delivery; PWA and Android packaging may follow (ADR-REG line 146). BL-09 Proposed: web technology baseline (line 147). DEC-MST-013 (delivery approach) and PRD-TBD-19 (Android packaging) Open (lines 420, 600) |
| Observation in v0.1 [R] | Not a direct contradiction — a web codebase can later be packaged as an Android app — but "browser-first" and "Android app first-class from the start" set different priorities for the proof of concept |
| Owner options in v0.1 | (a) Confirm BL-08 as is, treating Google Play packaging as a later step; (b) amend BL-08 so the PoC must also run as an installable Android package; (c) open a separate decision record |
| **Owner decision [C]** | **Option (b)**, explicitly selected by the Project Owner on **18 Dec 2026** (ISSUE-9) |
| Exact scope decided | BL-08 is amended so that Prototype 0.1 must be runnable as an installable Android application package from the beginning. Android is a first-class delivery and validation target; a browser-only or PWA-only build does not satisfy the Prototype 0.1 Android requirement. Desktop/browser execution is retained as a parallel validation target, using a shared codebase where technically justified. The final product remains intended for distribution through Google Play |
| Explicitly not decided | Packaging framework; native or wrapper implementation; final technology stack; any paid service. Google Play publication is a final-product requirement; Prototype 0.1 need not be published to the public Play Store |
| Remaining open items | DEC-MST-013 (application delivery approach — packaging method), PRD-TBD-19 (Android packaging approach), DEC-MST-001 and PRD-TBD-01 (final stack), BL-09 (Proposed technology baseline, to be validated including the installable Android package), CG-05 (Android device profiles and performance targets), MPB-OD-11 (distribution model and monetization), the wording of Project Instructions §4 (new action RA-17 in the current ADR-REG v1.3 draft (RA-17 first introduced in v0.8)), and implementation authorization (BL-28) |
| Register treatment | Recorded in the current draft ADR-REG v1.3 (first recorded in v0.8) as new governance record **DEC-GOV-016** (Approved, 18 Dec 2026) and an in-place amendment of **BL-08** (ID and Approved status kept; v0.7 wording retained). ADR-REG v1.3 remains Draft — For Project Owner Review until separately accepted; v0.7 on `main` stays the current approved edition. USC-GOV-DOC-REG-001 carries no X-1 or BL-08 content; its coordinated draft v0.8 synchronizes only document-control metadata with ADR-REG v1.3, and DOC-REG v0.7 stays the current approved edition |
| Effect on Gate A ADRs | None. No ADR is approved, and the six decision sheets above keep their owner-choice fields open |

### 8.2 Dependency and recommended decision order [R]

Each row is a separate decision. Approving a row does **not** approve any other row.

| Order | ADR | Depends on (in substance) | Can be decided without | Note |
| --- | --- | --- | --- | --- |
| 1 | ADR-15 | — | All others | Governance method only |
| 2 | ADR-03 | BL-12–BL-14 | ADR-06/09/13/14 | Sets where state, kernel and adapter live |
| 3 | ADR-09 | BL-19, BL-20 | ADR-03 | IDs used by ADR-06/13/14 |
| 4 | ADR-06 | BL-15; ADR-03 placement; ADR-09 IDs | ADR-14 | Confirm BL-15 clause (RA-16) |
| 5 | ADR-13 | BL-21; ADR-06 commit model | ADR-14 | Choose determinism tier |
| 6 | ADR-14 | BL-22; ADR-09 IDs | ADR-06, ADR-13 | Engine conventions provisional |
| — | X-1 | BL-08, BL-09 | All Gate A ADRs | Decided 18 Dec 2026: option (b) (ISSUE-9; DEC-GOV-016 in current draft ADR-REG v1.3 (first recorded in v0.8)). Packaging method still open |

### 8.3 Impacted documents if approved as recommended [V]

From ADR-REG §7.1 (lines 637–649): ADR-03 → SYS, KRN; ADR-06 → MPB, KRN, EQP (PRD §11.4 conditional); ADR-09 → KRN, EQP, 3D-ARC, 3D-MOD, REF, REG; ADR-13 → KRN, OPS, AI (PRD §11.3 qualifier); ADR-14 → 3D-ARC, 3D-MOD, REF, REG; ADR-15 → all 13 documents (PI §11 wording). Under rule 5 (line 675), revisions are raised only after approval. None of these documents is in the repository (§9).

---

## 9. Source documents missing from the repository

**Verified [V]:** on `main` at the SHA above, the repository contains only README files, the two governance registers (v0.5, v0.6, v0.7 and an unversioned copy of each), and four reports in `06_CLAUDE_REPORTS/`. Directories `01_MASTER_ARCHITECTURE` to `05_SCENARIOS_ASSESSMENT` contain only README files.

| Missing from repository | Register key | Evidence therefore unavailable to this package |
| --- | --- | --- |
| HDO (USC-MST-HDO-001) | DR-01 | Six-layer names (HDO §4.1), kernel list (§4.3), BL-15 clause wording |
| MPB (USC-MST-MPB-001) | DR-02 | §8.5 state text; MPB-OD context |
| PRD (USC-MST-PRD-001) | DR-03 | §11.3–11.4 requirement texts; Phase 2 exit criteria |
| ARC-REV (USC-MST-ARC-REV-001) | DR-04 | §5–§7 findings F-03, F-06, F-08, F-12, F-16, F-17, F-18/19; gate definitions |
| SYS (USC-MST-SYS-ARC-001) | DR-05 | Eight layer names, 16 components (needed for ADR-03 mapping) |
| KRN (USC-SIM-KRN-001) | DR-06 | §3.1 kernel components; §5.4 proposed step range; §6 state |
| EQP (USC-EQP-ARC-001) | DR-07 | §9.2 six state categories; §19.3 |
| OPS, AI | DR-08, DR-09 | Scheduling and fault-injection texts for ADR-13 |
| 3D-ARC, 3D-MOD | DR-10, DR-11 | §5.2 engineering frame definition; §7.6–7.8 conversion and test asset |
| REF, REG | DR-12, DR-13 | REF §6.5; REG §3 ID convention (needed for ADR-09) |
| Project Instructions | DM-34 | PI §4–§7 wording behind Approved BL records |
| Integration Review | DM-33 | Source of all option texts (DEC-GOV-005) |
| Data and Knowledge Architecture | DM-01 | Canonical data model, dictionary (ADR-09) |
| Persistence and Session Architecture | DM-03 | Snapshot format (ADR-06 boundary) |
| Engineering specifications | DM-04 to DM-07 | Not needed for Gate A; needed for Gate B |
| Quantity dictionary, data dictionary, asset register | RG-01 to RG-03 | ADR-09 and first-asset evidence |

**Effect.** All conclusions that depend on the content of these documents are **provisional**, and the decision sheets say so where it matters (ADR-03 mapping, ADR-06 state categories, ADR-09 REG §3 text, ADR-13 step range, ADR-14 frame definition). This package did not read Claude Project Knowledge; it was not available in this execution environment.

**Official external documentation.** Access to registry.khronos.org and threejs.org was blocked by the session network policy on 18 Dec 2026 (§7).

---

## 10. Gate A release-readiness checklist

| # | Item | State at 18 Dec 2026 |
| --- | --- | --- |
| 1 | `main` SHA verified before preparing the package | Done (v0.1 and again for v0.2: `59498118701182f759a52d5862360970265289bf`) |
| 2 | ADR-15 decided (approve / modify / reject / defer) | Open — owner |
| 3 | ADR-03 decided | Open — owner |
| 4 | ADR-06 decided; BL-15 clause confirmed (RA-16) | Open — owner |
| 5 | ADR-09 decided | Open — owner |
| 6 | ADR-13 decided, determinism tier chosen | Open — owner |
| 7 | ADR-14 decided | Open — owner |
| 8 | X-1 (Android / Google Play vs BL-08) addressed | Decided by the owner on 18 Dec 2026: option (b) (ISSUE-9). Recorded as DEC-GOV-016 and amended BL-08 in the current draft ADR-REG v1.3 (first recorded in v0.8) — awaiting owner acceptance of that draft |
| 9 | Decisions recorded in a new ADR-REG revision (separate records, no bundling) | X-1: first recorded in ADR-REG v0.8 and carried into current draft v1.3. Six ADRs: not started — requires owner decisions |
| 10 | ADR-03 mapping table completed from SYS/KRN text | Blocked — SYS, KRN not in repository |
| 11 | RG-01 (MVP quantity dictionary) and RG-02 established (DA-09) | Not started |
| 12 | Target engine conventions verified from official docs | Blocked — network policy; and engine not selected |
| 13 | Implementation authorized under BL-28 | Not authorized — separate owner decision |

---

## 11. Next-step path toward Prototype 0.1 [R]

Each step needs its own owner instruction; none is authorized by this package.

1. Owner records a decision on each of the six ADRs (separately). X-1 was decided on 18 Dec 2026 (option (b)); the owner reviews and, if satisfied, separately accepts the current draft ADR-REG v1.3 (and, as a separate decision, the coordinated DOC-REG v0.8 draft), which carries forward the entry first recorded in v0.8.
2. Claude prepares an ADR-REG / DOC-REG revision recording those decisions only.
3. Make SYS, KRN, EQP, REG, 3D-ARC and 3D-MOD available in the repository (DA-05) so the ADR-03 mapping and ADR-09 ID rules can be completed and checked.
4. Establish RG-01/RG-02 with the minimum MVP dictionary (DA-09).
5. Owner decides whether to authorize a proof of concept (BL-28), and a provisional stack and Android packaging approach for validation (BL-09, DEC-MST-013, PRD-TBD-19; no final selection, no paid service). The delivery target is already set by BL-08 as amended.
6. Prototype 0.1 scope (proposal for later decision): one entity, fixed-step loop, one step-stamped command, snapshot/replay test, one glTF test asset through the single adapter, runnable as an installable Android application package on an Android device (not a browser-only or PWA-only build) and, in parallel, on desktop/browser, with minimal manual steps for the owner; no public Play Store publication.

---

**End of document — USC-GOV-GATE-A-DECISION-PACKAGE-001 v0.8 — Draft — For Project Owner Review.**
