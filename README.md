Upstream Engineering Simulator

Project Overview

Upstream Engineering Simulator is a professional 3D simulation, training, and competency assessment platform for the upstream oil and gas industry.

The platform is designed to simulate engineering equipment, operational workflows, engineering models, personnel roles, and realistic industrial scenarios.

Project Vision

Develop a modular, engineering-informed simulation environment that supports individual role training initially and full crew and team simulation in future releases.

Initial Development Target

Facility: Modern Land Drilling Rig

MVP: Basic Drilling and Mud-Circulation Operation

Initial User Role: Driller

First Fault Scenario: SCN-DRL-MUD-001 — Reduced Mud-Pump Performance / Abnormal Circulation Response

Learning Modes

- Learn
- Practice
- Assess

Core Architecture Principles

- Modular and extensible system architecture.
- Separation of engineering calculations and 3D rendering.
- Deterministic and reproducible simulation.
- Explicit engineering assumptions and model limitations.
- Version-controlled technical documentation.
- Traceable architecture decisions.
- Local-first development approach.
- Future support for offshore facilities and team simulation.

Documentation Structure

Directory| Purpose
00_GOVERNANCE| Document registers and architecture decisions
01_MASTER_ARCHITECTURE| Master architecture and system design
02_DRILLING_ENGINEERING| Drilling, fluids and hydraulics
03_EQUIPMENT| Equipment registers and specifications
04_OTHER_DISCIPLINES| Other upstream engineering disciplines
05_SCENARIOS_ASSESSMENT| Scenarios and competency assessment
06_CLAUDE_REPORTS| Claude reports and development outputs
prototype| Working prototype: web app, Android project, 3D asset pipeline, tests and reports
99_ARCHIVE| Superseded documents and historical versions

Project Governance

All technical architecture decisions remain subject to explicit Project Owner approval.

A document being present in this repository does not automatically mean that it is approved.

Document versions, approval status, source references, assumptions, and limitations must be preserved.

Development Status

ROADMAP.md is the development queue and the current source for project status.

Current phase: Prototype development on the develop branch, in the order set by ROADMAP.md, alongside architecture and governance documentation.

Implementation status: Authorized for ROADMAP Stages 0–5 (Project Owner, 18 Dec 2026, R1). Stage 2 (Kernel foundation) also requires Gate A: approval of ADR-03, 06, 09, 13, 14 and 15. Stages 6–8 are not yet authorized.

Prototype status: The prototype is illustrative (Class C). It is not a validated engineering model, operational guidance or an approved final architecture.

History: Until 18 Dec 2026 the project was in architecture and documentation consolidation, to establish a consistent, traceable and technically coherent baseline, and implementation was not authorized.

---

This repository is the central documentation source for the Upstream Engineering Simulator project.