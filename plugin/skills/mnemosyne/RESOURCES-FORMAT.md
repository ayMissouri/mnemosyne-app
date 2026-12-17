# RESOURCES.md Format

`RESOURCES.md` is the curated set of trusted sources for this topic. Knowledge for lessons should be drawn from here, not from parametric guesses. Wisdom comes from the communities listed here.

## Structure

```md
# {Topic} Resources

## Knowledge

- [Spec: _The Go Programming Language Specification_](https://go.dev/ref/spec)
  The language's own definition. Use for: settling what the language guarantees.
- [Doc: "Effective Go" by the Go team](https://go.dev/doc/effective_go)
  The maintainers' guide to idiomatic style. Use for: naming, error handling, when to reach for goroutines.

## Wisdom (Communities)

- [{The topic's official forum, or a well-moderated subreddit}]({url})
  {Why it is high-signal.} Use for: code critique, library choices.
- Team: code review from {senior's name}
  Use for: feedback on real changes against the team's standards.
```

## Rules

- **High-trust only.** Prefer primary sources, recognised experts, peer-reviewed work, and communities with strong moderation. If a resource is marketing dressed as education, leave it out.
- **Annotate every entry.** A bare link is useless in three months. Add one line: what it covers and when to reach for it.
- **Group by Knowledge / Wisdom.** Mirrors the philosophy in [SKILL.md](./SKILL.md). It is fine for a resource to appear in only one group.
- **Surface gaps explicitly.** If no good resource exists for an area the mission needs, write a `## Gaps` section listing what is missing. This drives future search.
- **Prune ruthlessly.** A resource that turned out to be wrong, shallow, or off-mission should be removed, not buried. Better five sharp sources than thirty mediocre ones.
- **Record community preferences.** If the learner has opted out of joining communities, note it here so future sessions don't keep proposing them.
