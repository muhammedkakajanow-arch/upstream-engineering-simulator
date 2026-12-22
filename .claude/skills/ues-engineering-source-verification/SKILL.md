---
name: ues-engineering-source-verification
description: How to verify and label engineering content in the simulator - source hierarchy, terminology, values, units, assumptions, fidelity Classes A/B/C and source records. Use before adding or reviewing any technical value, formula, term or claim.
---
# Engineering source verification

**Never fill a gap from memory.** If you did not open the source, the claim is unverified.

## Fidelity classes (approved baseline BL-17)
| Class | Name | Needs |
|---|---|---|
| A | Reference-Verified | checked against a cited reference, with conditions recorded |
| B | Engineering-Informed | a cited engineering basis, stated assumptions, units and validity range |
| C | Illustrative | no source; plausible teaching content, labelled illustrative |

Class C is the default. Everything in the current prototype is Class C. Raising a class needs a recorded source in the same PR. Do not claim a higher class for a result than for its weakest input. (The formal rule is proposed in ADR-08 and not yet approved.)

## Source hierarchy
1. Approved project documents and registers on `main` (`00_GOVERNANCE/` lists the status). For project decisions these come first, but they do not prove a physical fact.
2. Published standards, read in the actual edition. A summary of a standard is not the standard.
3. Manufacturer documents for that exact model. Never generalise them, and never copy protected text or drawings.
4. Peer-reviewed papers, recognised textbooks, regulator publications.
5. Industry glossaries and training publishers: good for terms, weak for values.
6. Blogs, forums, wikis, AI output: leads only. Never cite them as proof.

A draft in the repository (PR #8, documents marked Draft or Proposed) is not an approved source.

## Check a claim
1. Write it as one testable sentence, with quantity, unit and conditions.
2. Find the highest source you can open. Read the passage itself.
3. Look for a second independent source for values and for anything related to safety.
4. Sources disagree? Record both and do not average them. Keep Class C or ask.
5. Not found? Use a qualitative Class C statement without numbers, or leave it out.

## Values and formulas
- Record value, unit, conditions and validity range together. A bare number is not data.
- Check dimensions on both sides. Test one case by hand and one limit case (zero flow, pump stopped).
- Convert units in one place, and keep the unit in the name (`sppPsi`, `flowInGpm`). Watch US and imperial gallons, gauge and absolute pressure, oilfield and SI units.
- Give no more digits than the source supports.

## Terminology
- One term per concept in the whole app, matching the learning catalogue. Give the English term beside the Russian one in documents.
- Rig Russian has jargon and formal terms. Prefer the formal term and mention jargon only where it helps.
- Do not blur similar items, such as standpipe / stand of pipe, top drive / rotary table, BOP / accumulator.

## Never ship
Invented specifications, ratings, limits, tolerances, standard numbers or editions; field procedures or safety limits presented as guidance; "typical" values without a source.

Record sources with the template in [references/source-record.md](references/source-record.md).
