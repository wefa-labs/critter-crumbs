---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

Implement the work described by the user in the spec or tickets.

Use /tdd where possible, at pre-agreed seams.

Run typechecking regularly, single test files regularly, and the full test suite once at the end.

Once done, use the `review` skill to review the work.

Report the changes and proof. Use the `ship-change` skill only for an authorized next stage. A commit request ends with a verified local commit on the current branch.
