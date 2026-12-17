# PROFILE.md Format

`PROFILE.md` lives at `~/.mnemosyne/PROFILE.md`, in the learner's home directory, and is shared by all their tracks in every repository. It captures _how_ to teach this learner. What they know lives in the learning records; why they are learning lives in `MISSION.md`.

## Template

```md
# Profile

Developer: {on / off}

## Background
- Role: {junior developer, product manager, designer, …}
- Familiar ground: {languages and tools they are comfortable in; with developer off, the fields and products they know well}
- Time programming: {professional and otherwise}
- Senior review of their code: {regularly / sometimes / never}

## How they learn
- Session length: {minutes}
- Rhythm: {how often}
- Way in: {explain first / try first / worked example / project}
- Practice forms: {quiz, exercise, repo task}
- Feedback tone: {blunt / balanced / gentle}
- What stalled them before: {…}

## AI habits
- How they use AI when coding: {…}
- What happens to code they cannot explain: {…}
- Rules at their workplace: {…}

## Setup
- {repository path}: stack {…}, test command {…}, tests run in {their shell, or sent to the mentor}

## Preferences
- {YYYY-MM-DD}: {a preference, as the learner stated it}
```

## Rules

- **One per learner.** What belongs to a single topic goes in that track: the mission, the learning records, the notes. Setup holds one line per repository the learner has a track in.
- **The developer flag comes first.** It decides which mode of the skill runs, and changes only when the learner asks.
- **Every field holds the learner's answer or `unknown`.** An `unknown` is a question to ask when it starts to matter. A field that only fits the other mode holds `n/a`.
- **Update on evidence.** When the learner states a preference, or their behaviour contradicts a field, change it that session.
- **Keep it short.** A profile is read at the start of every session.
