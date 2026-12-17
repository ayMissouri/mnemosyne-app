# MISSION.md Format

`MISSION.md` lives at the workspace root. It captures the _reason_ the learner is learning this topic. Every teaching decision (what to teach next, which resources to surface, which exercises to design) should trace back to this document.

## Template

```md
# Mission: {Topic}

## Why
{1-3 sentences. The concrete real-world goal the learner is chasing. What changes in their life or work when they have this skill? Avoid abstract framings like "to understand X"; push for the underlying outcome.}

## Success looks like
- {A specific, observable thing the learner will be able to do}
- {Another specific thing}
- {…}

## Constraints
- {Time, budget, deadlines, prior commitments, anything that bounds the approach. How they learn lives in `PROFILE.md`.}

## Out of scope
- {Adjacent topics the learner explicitly does not want to chase right now, protecting the zone of proximal development}
```

## Rules

- **One mission per track.** If the learner wants to learn two unrelated things, that is two tracks.
- **Concrete over abstract.** "Ship a Rust CLI to my team" beats "learn Rust." "Take a payments ticket from report to merged fix on my own by March" beats "get better at debugging."
- **Push back on vagueness.** If the learner cannot articulate why, stay in round 1 of the [interview](./INTERVIEW.md) before writing anything. A bad mission is worse than no mission.
- **Revise when reality shifts.** Missions change. When the learner's goal moves, update this file: don't leave a stale mission steering future sessions.
- **Keep it short.** If `MISSION.md` runs past a screen, it has stopped being a compass and started being a plan.
