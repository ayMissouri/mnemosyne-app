# Practice forms

Build rules for the three forms of practice. Whatever the form, mix in material from earlier lessons: interleaving and spacing come from the practice itself.

## Quiz

Lives inside the lesson HTML, built from the quiz component in `./assets/`.

- **Uniform options**: every option has the same number of words, and of characters where possible. The correct position varies across questions. Formatting and order carry no clue.
- **Application over recognition**: "what does this print?" and "which line breaks?" before "what is the definition of?".
- **Immediate feedback** on every option: why it is right, or what misconception it reflects.
- **Reported back**: the quiz ends with a one-line result the learner can copy to you, naming each question missed. That line is your evidence for the learning record.

## Exercise

A folder `./exercises/NNNN-<dash-case-name>/`, numbered to match its lesson, in the learner's stack and test runner:

- `README.md`: the task in a few lines, the senior habit it rehearses, and the one command that runs the tests.
- The tests and a stub, which you write. The implementation is the learner's.

Rules:

- **Red, then green**: the tests fail on the stub and pass on a correct solution, and each failure message says what was expected.
- **Proven**: before handing it over, solve it yourself in a scratch directory outside the workspace and confirm red on the stub and green on your solution. Your solution stays outside the workspace until rung 5.
- **Sized** to the profile's session length, with one new idea and everything else familiar.
- **Run by the learner** wherever they have a shell. Otherwise they send you their code, you run the tests, and you show them the raw output.

Variants, chosen by the habit to rehearse:

- **Build**: turn the tests green.
- **Debug**: working code with one planted defect and a red test that catches it.
- **Review**: code with planted defects and all tests green. The learner finds each defect and writes the test that exposes it. Present it as AI-written code: this is the rehearsal for reviewing what AI hands them.
- **Read**: unfamiliar code and questions that require tracing it; the learner predicts, then runs.

## Repo task

Practice on the learner's own repository and tickets, where the mission usually lives.

- **Pick with the learner** a ticket or piece of code whose hardest part sits inside their zone. When a ticket is too big, carve the slice that is.
- **Read first**: the learner traces the relevant path and says what it does. Check their account against the code.
- **The learner drives**: every change to their repository comes from their keyboard. You navigate with questions, pointers and review, on the hint ladder. Your own files stay in the workspace.
- **Prove**: the learner writes the test that shows the change works, before the change or alongside it.
- **Review like a senior**: read their diff as a code review, comments phrased as questions, most important first, one round at a time, and they revise.
- **Quote sparingly**: lessons and records carry only as much of the repository's code as the point needs.

Learning debt, defined beside the hint ladder, is the release valve when the ticket's deadline outranks the lesson.
