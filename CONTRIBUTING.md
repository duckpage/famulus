# Contributing to Famulus

Thanks! Bug reports, skills, modules, new triggers and documentation are all welcome. Modules have their own
repositories; the core takes only what every agent needs.

The workflow — **issue → branch → verify → PR**, with commits **without a co-author** — is in
[AGENTS.md](AGENTS.md) and applies to both people and agents.

## Rules for changes

- TypeScript strict, Node 22. `npm run build` and `npm test` must pass; a change in behaviour comes with its test.
- Comments are one line and say why.
- Nothing phones home: no telemetry, update checks or downloads at runtime (see AGENTS.md, *Local by design*).
- Never commit secrets, hostnames or customer data — not in code, examples, skills or tests.
- One commit per logical change.

## License of the contributions

Famulus is distributed under the **Apache License 2.0** ([LICENSE](LICENSE)); attribution is in [NOTICE](NOTICE),
third-party components in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md), and the name is covered by
[TRADEMARKS.md](TRADEMARKS.md).

A contribution is accepted under the same license and you keep the copyright on what you wrote. There is no CLA:
every commit carries a **sign-off**, the [Developer Certificate of Origin](DCO) 1.1:

```sh
git commit -s -m "email: retry IMAP after a dropped connection"
```

A pull request whose commits are not signed off is asked to amend them; it is a formality, not a review.
