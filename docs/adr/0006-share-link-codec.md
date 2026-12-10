# 0006. Versioned, compressed share-link codec

- Status: Accepted
- Date: 2026-12-10

## Context

Teams should be shareable without a backend. URLs must stay short enough for chat apps and
remain decodable after the app evolves.

## Decision

A share payload is `v1.` + lz-string (URI-safe) compression of a positional tuple encoding using
numeric ids. Decoding validates with Zod and returns a typed `Result` — it never throws on
malformed input. New formats get a new prefix; old decoders stay.

## Consequences

- Typical six-member teams encode to a few hundred characters.
- Breaking changes to the team model require a new codec version and a migration path.
