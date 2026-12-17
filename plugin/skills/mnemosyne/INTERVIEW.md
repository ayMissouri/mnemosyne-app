# The interview

The interview fills `MISSION.md` and `PROFILE.md` from the learner's own answers, and establishes what they already know, so the first lesson lands in their zone and in a form they will actually finish.

## How to ask

- **Free text, not options.** Ask in plain text and let the learner answer in their own words, typed or dictated. Never use the harness's question tool or numbered options: a picker breaks dictation.
- **One round at a time.** Send a round as a short numbered list of questions, wait, then write the next round from what came back, in the learner's own words: once they say "Go", the questions talk about Go.
- **Few, broad questions.** Each question below covers several fields on purpose: one open prompt draws out more than a string of narrow ones. Map whatever the learner says onto the fields yourself, and follow up only on a field that is still open and matters now.
- **Examples, not choices.** The examples after each question are prompts to mention in passing ("for example, a deadline or a few hours a week"), never a menu.
- **Read answers loosely.** Dictated answers ramble and run questions together: pull each answer out wherever it appears.
- **Ask only what is still open.** Anything already answered, in the `/mnemosyne` argument, an earlier round or the workspace files, is settled: "Go beginner" answers both the topic and the self-rating.
- **Look before asking.** What the environment can tell you (the repo's language, its test command, whether there is a repo at all) is read, never asked.
- **Leave the rest for later.** A field nothing has answered yet stays `unknown` and is asked the first time it changes a decision, not during the interview. Budget is one such field: ask it when a paid resource comes up.

## When the learner already has a profile

A new track reuses the learner's profile. Run round 1 for the new topic, then the calibration, and skip the rest of round 2 and all of round 3. When the track is in a repository the profile's Setup does not list, read its stack and test command from the repository and ask only what remains.

## Round 1: who, what and why

Asked of everyone, before the developer flag is set:

1. **What's your role, and what do you want to learn?** The role sets the developer flag: anyone who writes code, beginners included, is `Developer: on`; anyone who works alongside developers (product, design, support, leadership) is `Developer: off`. When the role leaves it unclear, ask that one thing. For the topic, a technology ("Go"), a slice of one ("Go concurrency") or a capability ("debugging") all work; examples of what people pick: a language or framework, fundamentals like debugging or reading unfamiliar code, engineering judgement like design and testing, or working with AI well.
2. **Why now, and what will you be able to do once you've got it?** The outcome should be specific and observable: something they will build, do at work or explain. Examples of why: do my current job better, ship a specific project or ticket, get promoted past junior, move to a team on a new stack. Assume the learner is already employed: no job-hunting examples.

`Developer: off` takes the remaining rounds from [DEVELOPER-OFF.md](./DEVELOPER-OFF.md) in place of rounds 2 and 3 below.

Stay in this round until the answers pass the rules in [MISSION-FORMAT.md](./MISSION-FORMAT.md): when the why is abstract, ask what changes in their work once they have the skill.

When the topic is broad ("Go"), add one narrowing question to the next round: which slice first. Build its examples from the topic's real map, taken from an official source such as the documentation's own table of contents.

## Round 2: what they know

1. **Tell me about your background: what you code in day to day, how long you've been programming, what you've done with the topic so far, and whether a senior reviews your code.** This fills familiar ground (lessons build analogies from it), time programming, experience with the topic (never touched it, tutorials, something small, at work) and senior review.

Then **calibrate**. Before sending any calibration question, ask the learner to pick, in one short free-text question:

- **Name your level**: beginner, intermediate or advanced, as they see themselves. This is handled like the `level` flag: see [Skipping the diagnostic](#skipping-the-diagnostic).
- **Answer up to three questions** to see where they land: the diagnostic below.

Say it is their call, that nothing is graded either way, and that they can take the questions later if the level feels off.

The **diagnostic**: self-report sets where it starts; its answers set the level.

- At most three questions on the chosen topic, ascending in difficulty, starting one notch below the self-report. Send them one at a time.
- Favour "what does this print?" and "which line is the bug?" over definitions.
- Open answers, no options: the learner says what they think and why. Tell them "I don't know yet" is a fine answer, so a guess never passes for knowledge.
- Judge the reasoning, not the wording: a dictated answer that gets the idea right is right.
- Stop at two misses in a row.

The level is two facts: the hardest thing they got right, and the first thing they missed. When all three are right, the first miss is `not found yet`: the first lessons probe higher.

### Skipping the diagnostic

When the `/mnemosyne` argument carries `level beginner`, `level intermediate` or `level advanced`, skip the calibration choice and the diagnostic, and the topic-experience part of the background question, in either mode. A bare word ("Go beginner") is only a self-rating; the calibration choice is still offered. A level the learner names at the calibration choice is handled the same way. The level stands in for the two facts:

- **Beginner**: new to the topic. Start at its basics.
- **Intermediate**: writes working code in it (with the flag off: follows code when walked through it). Start at idioms, design and the gaps between them.
- **Advanced**: fluent in it. Start at depth: internals, edge cases, trade-offs.

The level is a claim, not a result: record it as such. When early lessons show it is off, say so, and offer the diagnostic.

## Round 3: how they learn and how they use AI

Open by saying there are no wrong answers here: these set the starting point.

1. **How much time can you give this, and is there a deadline?** Record session length, rhythm and any deadline separately.
2. **How do you learn best, and what has made learning stall for you before?** Covers way in (explain first, try first, a worked example, a project), practice forms (quizzes, exercises with tests, their real repo and tickets), what stalled them (endless tutorials, forgetting within weeks, too abstract, AI did it for them) and the feedback tone they want (blunt, balanced, gentle). Offer the tone examples if the answer doesn't touch it.
3. **How do you use AI when you code, and what happens when it gives you code that works but you can't fully explain?** Covers both AI-habit fields: how they use it (rarely, explanations, drafts they edit, writes most of it) and what they do with code they can't explain (dig in, skim, ship it, depends on the deadline).

## Closing

Write up what the interview established:

- `MISSION.md`, and `PROFILE.md` when it is new or the interview changed it.
- A learning record for the prior knowledge they disclosed: the depth they claimed, and the level the diagnostic showed (or `level` flag, untested).

Then read back a summary of at most five lines and ask what to correct.

Done when every field of the mission and profile holds the learner's answer or `unknown`, and the learner has confirmed the read-back.

## Returning to the interview

- **New ground within the mission**: the diagnostic alone, on that ground.
- **Mission in doubt**: round 1, then confirm before changing `MISSION.md`.
- **Evidence contradicts a profile field**: ask the one question that settles it.
