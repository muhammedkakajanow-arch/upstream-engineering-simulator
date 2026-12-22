---
name: ues-learning-and-voice
description: How to design and build learning content for the simulator - objectives, instruction sequence, equipment explanations, guided tours, exercises, mini-games, feedback, progress, and voice (TTS, speech recognition). Use for Stage 1c items and any learning text or flow.
---
# Learning and voice

## Scope check
| Stage | Allowed |
|---|---|
| 1c (now) | exploration, guided tour, find-the-equipment game; presentation only |
| 5 | Driller workflow, Learn / Practice / Assess, scoring |
| 6 (not authorized) | saved progress, RU/EN localization |

Points and stars in 1c are game feedback. Never call them a competence result, a certificate or a pass.

## Design in this order
1. **Objective**: one sentence, "After this the learner can …" with an observable verb (name, locate, trace, explain).
2. **Prior knowledge**: assume a beginner. Explain a term the first time it appears.
3. **Sequence**: orient (where am I) → show → explain purpose → explain the connection to the previous part → learner acts → feedback → recap.
4. **One idea per step.** One or two short sentences, then an action or "next".
5. **Function before detail**: what it does and what happens without it, then its parts.
6. **Check**: the learner finds, orders or predicts something. Do not ask for a memorised definition.

Teach mud circulation as a loop, in flow order: tank → pump → standpipe → drill string → bit → annulus → shaker → tank. Say where the mud goes next at each stop.

## Feedback and errors
- Say what happened, why, and what to try next. No blame and no bare "wrong".
- First miss: a hint. Second miss: a stronger hint or highlight. Then show the answer and let the learner repeat it.
- Give points for finding and understanding, not for speed alone. Do not take away earned progress.

## Content rules
- Russian on-screen text, short and generic, marked «Иллюстративно (класс C)».
- No digits in equipment cards. `validateCatalogue()` and the tests reject them.
- No field procedures, limits, brands or manufacturer names.
- Say openly what the model does not simulate.
- Check technical claims with `ues-engineering-source-verification`.

## Structure
| Layer | Place | Rule |
|---|---|---|
| Content | `src/learn/*Catalogue.js` | data only, stable ids (reuse `hs-*`) |
| Learning logic | `src/learn/*.js` | pure functions, no DOM or three.js, unit-tested |
| Presentation | `src/ui/*.js`, `src/scene/rig.js` | reads state, shows it |
| Simulation | `src/sim/*.js` | never imports learning code |

Keep texts out of logic so that they can be translated and spoken later: one id per text, and no sentences assembled from fragments. A learning error must switch the layer off, not stop the render loop. Follow `src/learn/hotspots.js`.

Usability: large touch targets, readable on a 412 px wide phone, a visible way to skip, go back and leave, and no information by colour or sound alone.

## Voice
Do not implement voice in 1c unless a ROADMAP item asks for it. For evaluation or design read [references/voice-options.md](references/voice-options.md).

## Done when
Unit tests cover content validity and state transitions, a phone-size browser check passes, and `prototype/docs/LEARN-1c.md` has a section for the item with its limitations.
