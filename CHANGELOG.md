# Changelog

Workspace-level changes for the `loopzero-plugins` monorepo. Per-package changes live in each `packages/plugin-*/CHANGELOG.md` (auto-managed by Changesets).

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this repo adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **ci:** the CHANGELOG drift gate runs after a release publishes, which is the one moment it can
  answer (#215). It already ran on push to `main` with `fetch-tags: true` and still missed the
  2026-09-03 release — not because the run was absent, but because it is SIMULTANEOUS: `ci.yml` and
  `release.yml` trigger on the same push, so CI compares the CHANGELOG against the tags that exist
  at that instant, and the tags the release is about to create are not among them. The drift
  surfaced days later on an unrelated pull request, reading as that pull request's problem. The same
  script now runs at the end of `release.yml`, gated on `changesets.outputs.published`, where the
  tags exist. It cannot PREVENT an unrecorded release — by then the packages are published — and
  that limit is written beside it.
- **ci:** per-commit package previews via pkg.pr.new. A fix here is unverifiable from a sibling
  repository until it is on a registry, and this ecosystem has nine interdependent publishable
  repositories — measured 2026-08-31, `loopzero-http` reached 2.0.0 in one while three packages in
  another declared a range excluding it, and nothing found out until a release gate ran. Previews
  cost nothing and burn no npm version, so they are the first thing to reach for; the snapshot path
  is for when the answer has to come from registry.npmjs.org specifically.

- **release:** the release channel this repository declares is now guarded. `"releaseChannel"` in
  the root manifest and `.changeset/pre.json` must agree, checked on every pull request and again
  immediately before a release. `changeset pre exit`, a bad merge, or a conflict resolved the wrong
  way removes `pre.json`; nothing errors; the next release publishes a stable version and moves the
  `latest` dist-tag for every consumer, reporting success. Cutting a stable release stays available
  and becomes deliberate — it takes both edits, in the same pull request.

### Changed

- The oldest supported Node is 22.19. It was 22.12.
- The packages in this repository are published without an npm scope as `loopzero-<name>`, following the framework's new name, LoopZero. Imports, `LOOPZERO_*` environment variables, the `.loopzero/` directory and exported symbols carry the new name, and nothing answers to the previous one. Update every import and script when upgrading.
- **docs:** the root README's core-primitives table names what `loopzero@0.75.1` exports, and the
  doc-api gate checks it (#225). Four of its names (`usePostgres`, `useRedis`, `useStorage`,
  `defineWebSocket`) were not exports at all, and a fifth, `defineRoute`, had been replaced by
  `route()`. Each row now carries the import a reader copies, or the `getStorageManager()` method
  call for the three that are `StorageManager` methods, and a compiled example below the table
  exercises those methods. Documents outside every package are now checked against the `loopzero`
  pinned in the root `package.json` (a new dev dependency, `^0.75.1`) instead of the one in
  `integration/`, which its seam tests hold at 0.48.x. Against 0.48.x the gate would have reported
  `parseRequestBody` missing from `loopzero/server/http`, where 0.75.1 does export it.

### Fixed

- `loopzero-auth-jwt`: a token without `exp`, a request with two `Authorization` values, a Bearer credential that is not one token after the scheme, and a Firebase token whose `auth_time` is missing or in the future are refused. A `requireClaims` check that throws counts as a failed check, and `defineJwtAuth` refuses an empty audience or a blank issuer at startup. (#19)
- `loopzero-auth-jwt`: the message of `JwtRejectedError` is `Bearer token rejected` for every reason, because the caller sees it; the reason stays on the error and in the log, and text from the token cannot add a line to the log. (#19)

### Security

- `loopzero-auth-jwt`: `requireScopes` and `requireAnyRole` admit only a subject this verifier returned. In 0.1.0 a subject built by hand, or issued by another verifier for the same issuer, passed them when it carried `kind: 'jwt'` and the issuer, and a verified subject could gain a scope by changing its list. (#20)

## 2026-11-14 (nineteenth cut)

One package: `loopzero-plugin-voice@0.13.0`.

It exports `transcribe()` and `synthesize()`, plain functions that return the transcript string and
the audio bytes. They throw `VoiceInputError` (new) for invalid input and `VoiceProviderError` with
a `code` for upstream failures; `handleSttRequest` and `handleTtsRequest` now wrap them with
unchanged responses. The `TranscribeAudio`, `TranscribeOptions` and `SynthesizeOptions` types are
documented in the published declarations, and the STT and TTS handlers share one error-to-response
mapping.

## 2026-11-13 (eighteenth cut)

Three packages: `loopzero-auth-magic-link@0.7.1`, `loopzero-plugin-db-drizzle@0.7.0`,
`loopzero-plugin-payments@0.9.1`.

`loopzero-plugin-db-drizzle@0.7.0` stops writing the database URL into the generated
`drizzle.config.ts` and the `push` argv: the config reads `process.env[urlEnv]` (new option, default
`DATABASE_URL`) and `push` runs through `--config`, like `migrate` and `studio`. The other two are
documentation releases: the production store example in the `loopzero-auth-magic-link` README and
the docblocks in `loopzero-plugin-payments` no longer name `loopzero-orm` APIs that do not exist,
and the magic-link README now shows a Drizzle adapter covered by a test over a real SQLite database.

## 2026-11-12 (seventeenth cut)

Two packages: `loopzero-plugin-email@0.3.1`, `loopzero-plugin-voice@0.12.0`.

`loopzero-plugin-voice@0.12.0` adds an on-device wake-word detector: `enrollWakeWord`,
`createWakeWordDetector` and `startWakeWordListener` spot an enrolled keyword in the microphone
stream and start a recording, without sending audio to a provider before it fires. The README
example now declares `clips` and compiles as written, and the detector and listener types carry
their descriptions in the published declarations. `loopzero-plugin-email@0.3.1` changes only its
test config: `loopzero-auth-magic-link` resolves to its source, so the magic-link seam test runs in
coverage runs that do not build first. No runtime code changed in the email package.

## 2026-10-30 (sixteenth cut)

Two packages: `loopzero-plugin-db-drizzle@0.6.2`, `loopzero-plugin-voice@0.11.2`.

Text fixes for two places that sent a reader to something that does not exist (#231). The
plugin-voice README and its published docblocks named `defineRoute`, which loopzero does not export;
they now name `route()` from `loopzero/server/define`. The plugin-db-drizzle error for a missing
`seed` or `reset` script also pointed at `package.json#loopzero.db.seed`, a key nothing reads; it now
names only `drizzleDb({ seedScript })` and `drizzleDb({ resetScript })`.

## 2026-10-30 (fifteenth cut)

One package: `loopzero-plugin-db-drizzle@0.6.1`.

A documentation and manifest release (#226). The README claimed `loopzero-orm` was a required peer
the plugin wraps and re-exports, showed an `OrmModule.forRoot` call that throws, and gave the
license as MIT. None of that was true of 0.6.0. The README now describes what ships: option
resolution, an empty `register()`, and builders for a `db` script you own. The `reflect-metadata`
peer, which nothing in the package imports, is removed. No runtime code changed.

## 2026-09-03 (fourteenth cut)

Three packages, now stable: `loopzero-plugin-canvas@0.8.1`, `loopzero-plugin-payments@0.8.2`,
`loopzero-plugin-voice@0.11.1`.

The same fix as the thirteenth cut, promoted off the `next` channel. Nothing new shipped: these are
the `-next.0` versions below, published without the prerelease suffix, so the `loopzero-http` peer
widening reaches anyone installing from `latest`.

**This section was written on 2026-09-05, two days after the tags.** It is backfilled, and saying
so matters more than the tidiness of pretending otherwise: the release went out through
`Version Packages` (#213) and nobody recorded it, so for two days the repository's own record said
the newest release was 2026-08-31. The drift was found by `tools/check-changelog-structure.mjs`
running in CI on an unrelated pull request — the first CI run in this repository after the tags
were created. The gate did its job; what was missing was a run to carry it.

## 2026-08-31 (thirteenth cut)

Three packages, all prerelease: `loopzero-plugin-canvas@0.8.1-next.0`,
`loopzero-plugin-payments@0.8.2-next.0`, `loopzero-plugin-voice@0.11.1-next.0`.

The first cut on the `next` channel. `latest` did not move and cannot move from here — the
repository is in changesets prerelease mode, and a guard now refuses a release whose declared
channel and `.changeset/pre.json` disagree.

What shipped is one fix. All three declared `"loopzero-http": ">=1.1.1 <2"`, an upper bound written
before `loopzero-http@2.0.0` existed. `loopzero@0.64.0` depends on `loopzero-http@^2.0.0`, so the
ranges were disjoint and `npm i` answered ERESOLVE: **these three packages could not be installed by
any npm user alongside the current framework.** pnpm never showed it, having defaulted
`strict-peer-dependencies` to false since v8; the `dep-check` gate caught it on a release pull
request.

2.0.0 is a behavioural major — a controller route declaring neither a guard nor an explicit access
decision is refused rather than served. It does not reach these packages: each ships an abstract
base with no `@Controller` and no access decoration, deliberately, because the URL space and the
access decision belong to the application that extends it. The dev dependency moved with the peer,
so the claim is exercised rather than asserted: typecheck clean, build green, 563 tests passing.

## 2026-08-29 (twelfth cut)

One package: `loopzero-auth-github@0.6.0`.

The provider sends PKCE when the transaction carries a verifier. Its own comment said GitHub
"ignores PKCE params (RFC 7636 not implemented)" and called the absence "not an omission" — true
when written, false since July 2025. Measured against the live endpoint rather than a changelog:
sending `code_challenge_method=plain` answers that S256 is expected. An endpoint ignoring the
parameters would have rendered the consent screen.

Opt-in rather than mandatory, and the difference from `auth-google` is deliberate: Google REQUIRES
PKCE and rejects a transaction without a verifier, GitHub recommends it. Demanding one here would
break every consumer calling `newTransaction(false)` — a breaking change for a defence-in-depth
gain, which is not a trade to make on their behalf.

`state` was already verified and stays the CSRF defence. PKCE covers a different risk: an
authorization code that leaks through a log, a redirect or a proxy cannot be exchanged without the
verifier.

## 2026-08-28 (eleventh cut)

Two packages: `loopzero-plugin-voice@0.11.0` and `loopzero-plugin-canvas@0.8.0`.

Both published a base controller whose own JSDoc prescribes handing their exported schema to
`loopzero-http`'s `@Body()`, and that pattern did not compile in any consumer. `loopzero-http` types
the decorator against zod 4; both packages declared `dependencies: { zod: ^3.24.0 }`, which puts a
second zod in the consumer's tree, and their published `.d.ts` resolved its bare `import { z } from
'zod'` to that copy. A zod 3 `ZodObject` is not assignable to a zod 4 `ZodType`.

Nothing here caught it, and the reason is worth recording: `pnpm typecheck` verifies each package
against its own resolution — the one resolution a consumer never has. Inside the monorepo the pair
was consistent and every gate was green. The new gate is on the manifest rather than on types,
because the manifest is what decides whether a second copy exists at all.

Migrating surfaced a defect that was never a compile error. In zod 4 `.default({})` is applied after
the sub-schema parses, so `resolveVoiceConfig()` returned stt/tts objects with no provider, model or
endpoint — fields the rest of the package treats as always present. `.prefault({})` restores the
zod 3 semantics.

Minor rather than patch on both: the peer range no longer accepts zod 3, so a consumer on that line
must move. Neither package's own API changed.

## 2026-08-27 (tenth cut)

One package: `loopzero-plugin-forms@0.5.2`.

`0.5.1` could not render. The bundle carried five bare `React.createElement` calls and no `React`
import, so any page mounting `LoopZeroForm` died with `ReferenceError: React is not defined` — and the
error boundary took the whole route down, hiding every other component on it.

Nothing in the package changed; its build did. `emitDecoratorMetadata` had been added to the shared
`tsconfig.base.json` for three unrelated packages, and that flag makes tsup abandon the automatic JSX
transform for everything that extends it. The flag now lives only where it is needed.

Worth recording for anyone reading the gates: the broken build passed all of them — 1068 tests,
typecheck, lint, format, manifests. None of them renders a component, and an HTTP probe returns 200
for the route because the server shell renders before React hydrates. A browser was the only thing
that could see it.

## 2026-08-27 (ninth cut)

One package: `loopzero-plugin-forms@0.5.1`.

A field error returned by a local action lands on the input that produced it again. The package's
headline feature had been unreachable from a browser: the submit rejected with an unhandled promise
and the user saw nothing — no banner, no inline message, no network request.

The root cause was one layer down, in `loopzero`, and shipped in `0.57.0`: the framework discarded the
`fields` map on its way to the client, so this package correctly refused to guess and re-threw. This
release is the other half — the case where the action resolves with an envelope rather than throwing.

## 2026-08-27 (eighth cut)

Three packages: `loopzero-plugin-canvas@0.7.1`, `loopzero-plugin-voice@0.10.1`,
`loopzero-plugin-payments@0.8.1`.

The `loopzero-http` peer floor moves off `1.1.0`, which is deprecated on npm because it was
published carrying `license: MIT` while its repository licenses the code under Apache-2.0. A range
whose floor is that version means a consumer resolving to the bottom installs a package whose
recorded licence contradicts its source — nothing breaks at runtime, which is why it would have sat
there until an audit asked.

Found by the dependency gate's floor check, which installs the bottom of every declared range rather
than the version a lockfile happens to hold. No behaviour changes.

## 2026-08-27 (seventh cut)

Four packages: `loopzero-plugin-canvas@0.7.0`, `loopzero-plugin-voice@0.10.0`,
`loopzero-plugin-payments@0.8.0`, `loopzero-plugin-realtime@0.2.2`.

All three owned HTTP behaviour and published it as **functions you wire to a route yourself** — which
put the plugin's own logic on your side of the line, to be re-derived once per app. Each now also
ships a base class you extend, and each base binds no URL and no access decision, because both of
those are yours. Every existing function still works; nothing here is a migration.

The half each one takes over is the half that was easy to get wrong: the XSS gate and the drained
`Request` for canvas, the multipart parse for voice, and for payments the retry semantics — answering
200 to a handler error tells Stripe to stop retrying a delivery that never succeeded — plus the raw
body, which Stripe signs byte for byte.

`plugin-realtime` also corrects a `loopzero` peer floor that was fifty minor versions stale — a
leftover from the beta line, decorative until a gate started installing the bottom of every declared
range and pinning a `loopzero` that predated half the surface its siblings use. Nothing installable
changes for a real consumer; the narrowed range describes what was already true.

`plugin-email` and `plugin-realtime` deliberately got none. They publish interfaces, so you already
vary everything through them, and a base there would be a seam nobody has.

### Added

- **ci:** `Promotion gate` refuses a pull request into `develop` that does not come from this repository's own `workspace`. `git-safety.md` has always said so and `validate-command.sh:245` has always blocked it — for a `git merge` typed locally, which is not how any of this repository's 79 promotions landed (getloopscale/loopzero#606)

- `loopzero-plugin-voice` exports `VoiceControllerBase` from `./server` — the `stt` and `tts` endpoints as a controller your app extends. It carries the multipart parsing every consumer wrote by hand, and rejects a request with no audio as a typed `MISSING_AUDIO` instead of letting `undefined` reach the provider. It also exports `ttsInputSchema`, the zod schema `tts` validates against, so an app that wants a narrower or wider body starts from ours instead of retyping the fields. `handleSttRequest` / `handleTtsRequest` are unchanged. (#176)
- `loopzero-plugin-payments` exports `StripeWebhookControllerBase` from `./server` — the webhook endpoint as a controller your app extends. It owns the result-to-status mapping `processWebhook` only documented (answering 200 to a handler error tells Stripe to stop retrying a delivery that never succeeded) and reads the body as unparsed text, because Stripe signs the exact bytes it sent. Your subclass still declares the endpoint public and CSRF-exempt. `processWebhook` is unchanged. (#176)
- `loopzero-plugin-canvas` exports `ArtifactsControllerBase` from `./server` — the artifact endpoints as a controller your app extends, instead of handlers it mounts by hand. The plugin keeps the verbs and the behaviour behind them; your app supplies the URL, the store, and the access decision per verb, without editing the plugin to vary any of them. `createArtifactRouteHandlers` is unchanged and still supported. (#176)

### Changed

- `loopzero-http` is now an OPTIONAL peer dependency of `loopzero-plugin-canvas`, `loopzero-plugin-voice` and `loopzero-plugin-payments`. An app that never touches controllers installs no decorator runtime and keeps using the handlers exactly as before.

## 2026-08-25 (sixth cut)

Four packages: `loopzero-plugin-db-drizzle@0.6.0`, `loopzero-plugin-forms@0.5.0`,
`loopzero-plugin-payments@0.7.0`, `loopzero-plugin-realtime@0.2.1`.

Three of the four are the same defect wearing different clothes: **a declaration that promised
something it did not deliver.** `plugin-realtime` declared a `lib0` peer no published version could
satisfy. `plugin-payments` declared a `stripe` peer spanning eight majors it cannot compile against.
`plugin-db-drizzle` declared a `buildArgs(opts)` parameter its implementation never read — measured
by handing it a postgresql config and watching the argv still say `--dialect sqlite`.

The db-drizzle cut also removes five fabricated issue citations from `dist/index.d.ts`, which is
what an editor shows a consumer on hover. Two of the five pointed at numbers that existed in no
repository; a third resolved, on the day this shipped, to an unrelated issue that had just taken the
number — worse than dangling, because only a dangling reference announces itself.

`plugin-forms` takes `useAction` from `loopzero` instead of an orphan package that no longer
receives fixes. Consumers who imported the hook from the old path have a one-line change; the
package changelog names it.

### Changed

- **The eleven gate scripts are linted.** `pnpm lint` covered `{packages,integration}` and `.ts`
  only, so `scripts/` and `tools/` — every quality gate in the repository, plus the shared library
  three of them build on — were the only code nothing checked. They sit outside every tsconfig, so
  the type-aware program cannot parse them; a config block scoped to those paths turns the
  type-aware rules off and keeps the recommended set. `no-dupe-keys` is the reason: a duplicate key
  in the peer triage map silently dropped an entry, in an object where a missing entry means
  "nobody looked" reads as "somebody looked". All eleven pass as they are — nothing was wrong, and
  now something would say so (#168)

- **`plugin-forms` no longer depends on an unmaintainable package.** `LoopZeroForm` took `useAction`
  from `loopzero-react` — one version, published once in June, no `repository` field, and a
  `loopzero-sdk ^1.1.0` peer against a published 4.x. Requiring it meant a consumer installing forms
  next to a current SDK got an unmet peer nobody could fix, because the package has no source
  anybody can reach. The hook now ships in `loopzero/client` itself, so the peer becomes
  `loopzero >=0.52.1` — which every consumer of a `<LoopZeroForm>` already has, since the `action` it
  takes comes from loopzero's own `@loopzero/actions` module. **To upgrade:** drop `loopzero-react` from
  your dependencies and make sure `loopzero` is at `0.52.1` or newer — not `0.52.0`, which shipped
  the hook with a defect that turned a validation failure into a generic 500 with its field
  messages dropped (getloopscale/loopzero#453)

- **The imports-nothing peer rule covers every peer, not only the framework's.** It refused a
  `loopzero` or `loopzero-*` peer that nothing imported and ignored `stripe`, `drizzle-orm`, `react`,
  `zod` and the rest. Widened, it found eight such peers across five packages — and every one turned
  out to be correct and already explained somewhere: the ORM install line in two READMEs, a docblock
  saying `plugin-email` deliberately avoids an unconditional `react` import, another saying
  `plugin-forms` reads Zod class names off the constructor. Those are now entries in the triage map,
  so the next undeclared peer is the one that gets refused. `@types/*` is excluded by construction —
  ambient types are never imported by anyone (#166)

- **The manifest gate checks every peer dependency, not only the framework's.** Its three peer
  rules were all scoped to `loopzero` and `loopzero-*`, so a third-party peer — `lib0`, `yjs`,
  `react`, `stripe`, `drizzle-orm` — was checked by nothing. It now asserts, for every peer, that
  the version this repository actually builds against satisfies the range the package publishes.
  Comparing against the INSTALLED version is what the previous rule could not do: it compares two
  ranges, and a peer floor sitting above the devDependency's reads as caution rather than as a
  promise of a version that does not exist. Offline by construction — a peer with nothing installed
  is reported as unmeasured rather than counted as a pass (#164)

### Fixed

- **`plugin-payments` no longer claims stripe majors it cannot compile against.** The peer said
  `>=14.0.0` while npm serves 22.5.0. `src/options.ts` types the API version as
  `Stripe.LatestApiVersion` and assigns `'2023-10-16'` to it — stripe 14's literal, and only 14's
  (15 says `2024-04-10`, 22 says `2026-07-29.dahlia`), so the file does not typecheck above 14. On a
  newer SDK a consumer either hit `StripeApiVersionError` at client construction or was silently
  pinned to an API version three years older than their own types described. The supported range is
  unchanged; the manifest now states it at install time rather than leaving it to runtime (#166)

- **`plugin-realtime` no longer asks for a `lib0` version that does not exist.** It declared the
  peer as `^1`; npm's latest `lib0` is `0.2.117` and the whole `1.x` line is prereleases, which a
  caret without a prerelease tag excludes — so the range matched nothing a consumer could install,
  while `yjs` and `y-protocols` both depend on `lib0@^0.2.x`. Nothing imported it: the provider
  loads `yjs` and `y-protocols/awareness.js`, and its own error message already said to install
  those two. It stayed invisible because the devDependency said `^1.0.0-rc.1`, which does match the
  rc line — so the package built here against a version its published peer forbade (#164)

- **`plugin-db-drizzle` no longer declares a `buildArgs` parameter it never reads.** The interface
  said `buildArgs(opts: ResolvedDrizzleDbOptions)`; the implementation was a zero-argument closure
  over the options handed to `buildDbCommands`. Measured: one command built from a sqlite config
  returned a byte-identical argv when handed a postgresql config, `{}`, or nothing — still saying
  `--dialect sqlite`. A caller who resolved their config twice and passed the fresh copy got the
  first one's argv, silently. **To upgrade:** delete the argument — `cmd.buildArgs(resolved)`
  becomes `cmd.buildArgs()`. It is a compile error rather than a quiet change, which is how a
  caller learns the argument never worked; nothing that runs today changes behaviour. The
  documented wiring now also names where `buildDbCommands`' own argument comes from
  (`drizzleDb(...).options`), because a hand-written one short by a field builds
  `["migrate", "--config", undefined]` with no diagnostic (#170)

- **Five fabricated issue citations are gone from `plugin-db-drizzle`'s published types.**
  `dist/index.d.ts` — what an editor shows on hover — cited `#170`, `#168`, `#169`, `#206` and
  `#207` for subjects those numbers do not describe; two existed in no repository at all, and a
  third resolved, the day this shipped, to an unrelated issue that had just taken the number. A
  citation that resolves to the wrong subject is worse than one that dangles, because only the
  dangling one announces itself. The rationale in each docblock stands without the link, so the
  number is dropped and the sentence kept — except where `#48` genuinely covers it (#171)

## 2026-08-25 (fifth cut)

Three packages: `loopzero-auth-github@0.5.1`, `loopzero-auth-google@0.5.1`,
`loopzero-auth-magic-link@0.6.1`.

The route examples in all three READMEs named `server/routes/api/auth/<provider>/…`. LoopZero
already serves `server/routes/` under `/api`, so those files answer at
`/api/api/auth/<provider>/…` — a reader who registered `/api/auth/<provider>/callback` with
GitHub or Google got a 404 on the redirect, and the generated typed client carried the same
redundant segment.

Found by building a consumer app against these examples and watching a real OAuth callback fail.

## 2026-08-25 (fourth cut)

<!-- Dated in UTC, which is what `tools/check-changelog-structure.mjs` compares against and what
     the tags carry. This section said 2026-08-24 for a release tagged 00:48 UTC on the 25th — the
     same instant, two calendar days, written from a UTC-3 clock. The tool's own docblock warns
     about exactly that and it happened anyway, which is why the note is here rather than there. -->

Four packages: `loopzero-auth-github@0.5.0`, `loopzero-auth-google@0.5.0`,
`loopzero-auth-magic-link@0.6.0`, `loopzero-plugin-copilot@0.5.0`.

All three auth READMEs opened by importing `defineAuth` — a function that shipped in
`loopzero-sdk` 2.x and is gone from 4.x, the version npm serves. A reader following the
first example imported something that does not exist. The orchestrator is `Auth.create`
and the options are unchanged.

Nothing here caught it because these packages were verified against `loopzero-sdk@^2.18.0`,
two majors behind a consumer's install. The gate that type-checks README examples was
reading a version where the function still existed.

`plugin-copilot` also composes with the two packages it was always supposed to: its agent
contract could not be satisfied by any real agent, and its mirror of the realtime frame had
stopped at four of six variants.

### Changed

- The auth packages and `plugin-copilot` are built, tested and documented against `loopzero-sdk@4.54.0`; the peer floor moves to match, instead of admitting two majors nobody here verifies (#158).

### Fixed

- All three auth READMEs opened by importing `defineAuth`, which shipped in `loopzero-sdk` 2.x and is gone from 4.x — the version npm serves. The orchestrator is `Auth.create`; the options are unchanged (#158).
- `plugin-copilot`'s agent contract could not be satisfied by any agent: it promised an output type no parameter determined, so `loopzero-sdk`'s `Agent` was not assignable while the README invited exactly that wiring. It is now parameterised on the schema, as the SDK is (#158).
- `plugin-copilot` accepts `loopzero-plugin-realtime`'s provider again — the package it declares as a peer. Its mirror of the realtime frame had stopped at four variants while the original grew to six (#158).

## 2026-08-24 (third cut)

Nine packages: `loopzero-auth-github@0.4.0`, `loopzero-auth-google@0.4.0`,
`loopzero-auth-magic-link@0.5.0`, `loopzero-plugin-canvas@0.6.0`,
`loopzero-plugin-copilot@0.4.0`, `loopzero-plugin-db-drizzle@0.5.0`,
`loopzero-plugin-email@0.3.0`, `loopzero-plugin-payments@0.6.0`,
`loopzero-plugin-voice@0.9.0`.

The `route()` examples in four READMEs declared no policy. `loopzero@0.50.0` made
`.policy()` mandatory on every route, so a reader copying one of our examples got a build
failure produced by our own documentation. Every example now declares its policy and says
why that policy is the right one.

The peer floor moves to `loopzero@>=0.50.1` for the same reason it moved in the tests: these
packages are built, tested and documented against it and against nothing older. A consumer
on `loopzero@0.48.x` can still install the previous release.

### Added

- `pnpm check:manifests` now refuses a framework peer range whose ceiling nobody typed — a `^` on a `0.x` version, which pins the MINOR rather than admitting the next release (#151).
- `pnpm quality:route-examples` refuses a README `route()` example that declares no policy, which `loopzero@0.50.0+` requires (#155).

### Changed

- These packages are built, tested and documented against `loopzero@0.50.1`; the peer floor moves to match, instead of admitting versions nobody here verifies (#155).

### Fixed

- The `route()` examples in four READMEs declared no policy, so a reader copying one got a build failure from `loopzero@0.50.0+`, which requires it (#155).

## 2026-08-24 (second cut)

Four packages: `loopzero-auth-github@0.3.1`, `loopzero-auth-google@0.3.1`,
`loopzero-auth-magic-link@0.4.1`, `loopzero-plugin-copilot@0.3.2`.

A patch release carrying one change to what these packages declare, and no change to what they do.

The versions were cut here rather than left for the release workflow, for the reason the earlier
section on this date records: `release.yml` cannot open the "Version Packages" pull request in this
organisation. The previous PR forgot that and shipped its changeset to `main`, where the release run
duly failed at exactly that step — nothing was published and the changeset survived, which is the
recoverable half of the defect B-023 measured.

### Added

- The `loopzero-sdk` peer range on the three auth packages and `plugin-copilot` widened to `>=2.18.0`: they work with the current sdk major, and the old `^2.18.0` produced a peer mismatch pnpm did not warn about in any app scaffolded by `create-loopzero` (B-019)

- A `.mailmap` canonicalises author identity, so `git log`, `git blame` and `git shortlog` show one author for commits made under two of the maintainer's email addresses — no commit is rewritten, so tags and published provenance attestations stay valid

## 2026-08-24

Four packages cut together: `loopzero-plugin-realtime@0.2.0`, `loopzero-plugin-forms@0.4.0`,
`loopzero-plugin-payments@0.5.0`, `loopzero-plugin-copilot@0.3.1`.

The release a maintenance run produced: 36 of 37 registry items closed, two of them by measurement
refuting the hypothesis rather than by shipping code. Two defects were reported upstream instead of
worked around (`getloopscale/loopzero#429`, `#430`), and the run's own tooling gained seven gates — each
one seen failing before it was trusted.

The versions were cut on `workspace` and promoted through the normal review path rather than by a
"Version Packages" pull request. That is not a shortcut: `release.yml` cannot open that pull request
in this organisation, so leaving the changesets for it would have stopped the release at exactly the
step B-023 documented. Consuming them here means the same bumps get MORE review, not less — two pull
requests instead of one.

### Added

- The Google OAuth success leg — code exchange, PKCE form body, bearer credential, claims mapping — now runs end-to-end across a real socket against a loopback OIDC sidecar, instead of being exercised only by a script nobody can run unattended (B-035 follow-up)

- The dependency-advisory gate is cross-checked against `osv-scanner`, as the deps-audit golden rule always required — a disagreement between the two scanners is reported rather than resolved toward either, and the coverage note stops saying single-sourced (B-034)

- The consumer gate now loads every published entry from a layout holding only that package's declared dependencies, so an entry importing something it never declared fails here instead of in somebody's install — the gate that said it checked peers could not (B-032)

- A live-test suite that tells you to run a `flow:*` script now fails when that script does not exist — `auth-google`'s OAuth success path was exercised by neither CI nor a documented procedure, and nothing detected it (B-031)

- `loopzero-plugin-realtime`: a client subscribing to a Yjs room receives the document's current state instead of an empty one — the second person to open a document no longer waits for somebody to type (B-029)

- `pnpm check:lockfile` fails locally when a `package.json` gains a dependency the lockfile does not carry — the same `ERR_PNPM_OUTDATED_LOCKFILE` CI reports, in about a quarter of a second instead of two minutes into a red pull request (B-027)

- `CONTRIBUTING.md` states which parts of this repository CI does not cover: the `.claude/` maintenance kit is installed tooling, absent from a fresh clone, and checked by no gate here — the product itself is unaffected and fully gated (B-025)

- `loopzero-plugin-payments` exports `STRIPE_DECORATION_KEY` from its `/stripe` subpath, so the key `ctx.stripe` is published under can be imported rather than retyped; the key's value is unchanged and nothing breaks (B-024)

- A `release-dryrun` workflow (`workflow_dispatch`) computes and reports the release this repository would cut — the planned version table and the files a bump would touch — running the same typecheck and test gates the real release runs, and publishing nothing (#16, B-023)
- Backlog B-001 closed: every one of the 11 packages now declares its integration seam, and the conformance suite hands each export to the real `createPluginRunnerFromConfig` / `defineAuth`. Re-verified by mutation: a capability check that `pnpm test` accepts turns the seam suite red (#116, #120)

- `pnpm quality:deps` — a dependency-advisory gate that fails only when a HIGH advisory reaches a package's **runtime** chain, and reports the ones contained in dev chains. Wired into CI, where no audit ran at all before. All nineteen HIGH advisories in this workspace enter through a devDependency, so it is green today — deliberately, because a gate red on arrival gets deleted and then the real one is invisible too (#B-018)
- `pnpm flow:google` in the integration suite — the manual OAuth round trip script `auth-github` already had. The skip message told Google users to run "the flow:\* script for this service"; there was none, so `auth-google`'s success path was exercised by neither CI nor a documented procedure (#B-015)
- Embedded checkout in `loopzero-plugin-payments`: `createCheckout({ uiMode: 'embedded', returnUrl })` returns a `clientSecret` to mount the payment form inside your own page. Proven against real Stripe, not only typed (#B-013)
- `<LoopZeroForm encType="multipart/form-data">` in `loopzero-plugin-forms` converts values to the multipart shape the framework reconstructs, so file uploads work. The README said "No file uploads in v0.1"; the file always reached the action, and what was missing was one schema-guided conversion (#B-012)
- `useYDoc()` in `loopzero-plugin-realtime` returns the room's Yjs document instead of throwing. Pass a stable `ydoc` to `<RoomProvider>`; live edits flow both ways. There is no initial sync yet — a client joining an existing document sees it empty until somebody types. `yjs` stays an optional peer (#B-011)
- `loopzero-plugin-realtime`'s `RoomProvider` takes an optional `sender` port, so presence and broadcasts reach other participants instead of staying local (#B-010)
- `pnpm quality:doc-api` now type-checks the TypeScript blocks of every published README, not just their import names. A block declares what it assumes with a `doc-example` comment (#B-009)
- `pnpm quality:changelog` now fails when a package tag is newer than the newest dated section — a release that shipped without being recorded (#B-008)

### Changed

- A quality gate that examined nothing now fails instead of reporting a pass. Two gates were printing `PASS` for a run that checked zero files or zero packages — one of them printing `0/0 = 0.0% (floor 100%)` and `PASS` on adjacent lines — and every gate now derives its summary from what it actually checked, through one shared helper (B-026)

- **BREAKING:** `CheckoutResult` in `loopzero-plugin-payments` is discriminated by `uiMode`. Narrow on it to read `url` (hosted) or `clientSecret` (embedded). `url` stays required on the hosted branch rather than becoming optional, so the guarantee every existing caller relies on is unchanged — but reading it without narrowing is now a compile error (#B-013)
- `CheckoutInput` makes the invalid URL combination unrepresentable: an embedded call takes `returnUrl`, a hosted one takes `successUrl`/`cancelUrl`. Stripe refuses the two together, so the type refuses first (#B-013)
- The root CHANGELOG uses dated release sections instead of version headers. This repository releases packages, not itself: the root manifest is a private `0.0.0`, and five version headers named a version no tag or manifest carried. Decision in `docs/adr/0002` (#B-008)

## 2026-08-23

Eleven packages cut together: `loopzero-auth-github@0.3.0`, `loopzero-auth-google@0.3.0`,
`loopzero-auth-magic-link@0.4.0`, `loopzero-plugin-canvas@0.5.0`, `loopzero-plugin-copilot@0.3.0`,
`loopzero-plugin-db-drizzle@0.4.0`, `loopzero-plugin-email@0.2.0`, `loopzero-plugin-forms@0.3.0`,
`loopzero-plugin-payments@0.4.0`, `loopzero-plugin-realtime@0.1.4`, `loopzero-plugin-voice@0.8.0`.

### Added

- `pnpm check:manifests` now fails when a package declares a seam and no code block in its README calls that seam's factory (#B-007)
- `pnpm check:manifests` now fails when two packages claim the same request-decoration key — the framework accepts a collision silently and keeps only the last plugin registered (#B-002)
- Seam-conformance registry: every package under `packages/` now declares which LoopZero surface it plugs into, and a test fails when one is missing (#B-001)
- Seam-conformance suite for the plugin packages: `plugin-payments`, `plugin-voice` and `plugin-db-drizzle` are now handed to the real `createPluginRunnerFromConfig` on every pull request (#B-001)
- Seam-conformance suite for the auth packages: `auth-google` is now driven through the real `defineAuth` orchestrator, with OIDC discovery served from loopback so the check needs no network (#B-001)
- The OAuth transaction cookie's `HttpOnly` / `Secure` / `SameSite` attributes are asserted for the first time; nothing in this repository covered them before (#B-001)

- `plugin-realtime`'s React surface has frame-reduction tests: which `joined` frame means "you"
  rather than "somebody else", where a `presence-changed` is routed, and what a `left` with no
  connectionId must not do. It moved from 69.73% to 98.52% statements and 53.12% to 87.5%
  branches (#113)
- `<CopilotProvider />` has tests. `handleFrame` — the whole translation from room frames into
  messages, presence and the error banner — was almost entirely unexecuted at 41.93% statements
  and 9.61% branches. `plugin-copilot`'s React surface is now at 100% and the package went from
  81.55% to 93.59% statements, 66.49% to 89.7% branches. No defect this time: every assertion
  passed on the first run (#113)
- `<CopilotChat />` has tests. It was at 0% coverage in every metric — the whole component, never
  mounted — and is now at 100% lines, statements and functions. Mounting it is what found #114
  (#113)
- **Coverage is measured, and has a floor.** Nothing measured it before: no provider was
  installed and the project's own `coverage.min_percent = 80` sat commented out, so the number
  had never been produced in this repository. Measured on the first run it ranged from 58.82% to
  97.74% — and the lowest, `plugin-forms`, had never mounted either of its components.
  `pnpm coverage` now runs every package through `@vitest/coverage-v8` with an 80% line floor,
  and `ci.yml` runs it beside the unit suite (#109)
- `loopzero-plugin-forms` gains component-level tests: `<LoopZeroField>` was at 8.33% line coverage
  and `<LoopZeroForm>` at 40%, neither had ever been mounted. Line and function coverage for the
  package went from 58.82% / 50% to 100% / 100%, and the new assertions are about accessible
  relationships and submit behaviour rather than markup — which is how the two defects above were
  found
- `Workflow Lint`, a CI gate running actionlint and zizmor over `.github/workflows/` (#74)
- Every published package declares `engines.node`; none of the eleven did (#74)
- `pnpm quality:changelog`, a CI gate that fails when the `[Unreleased]` block declares a category
  twice or out of the Keep a Changelog order (#100)

### Changed

- Framework peer ranges now describe the version each package is built against. `loopzero-sdk`
  was `>=2.18.0` — unbounded — on the four packages that import it, while the published SDK is
  4.53.1 and their devDependency pins `^2.18.0`: a consumer on the current SDK satisfied the peer
  and received code compiled two majors earlier. `plugin-canvas` declared `loopzero-ui: ^1.1.0`
  while building against `^1.3.2`. Both narrowed, and `check:manifests` now compares the floor of
  EVERY framework peer against its devDependency rather than only `loopzero`'s (#107, #108)
- The `loopzero` peer floor on nine packages is `>=0.48.7`, the version they are built against.
  The declared floors ran from `>=0.1.0-alpha.5` to `>=0.4.0-beta.0` — ranges spanning the
  framework's move to a builder API — while every one of those packages carries `loopzero: ^0.48.7`
  as its devDependency. They admitted versions the code does not compile against, and the failure
  would land in a consumer's build pointing at our package. `check:manifests` now fails when a
  peer floor drops below the devDependency the package is built with (#69)
- `loopzero-plugin-forms` declares `zod: ^4.0.0` and is developed against zod 4. It advertised
  `^3.25.0 || ^4.0.0` while its own peer chain forbids zod 3 — `loopzero-react` requires
  `loopzero-sdk@^1.1.0`, which requires `zod@^4.0.0` — and the repository built and tested it
  against `zod@3.25.76`, so the version tested was not a version a consumer could install. This
  does not by itself make `npm install` succeed; the remaining conflict is upstream and is
  measured on #64
- **Breaking:** the minimum supported Node is 22.12.0, was 20.12.0. Node 20 reached end of life,
  and CI had been running 22 all along — so the version tested was never the version declared (#74)
- pnpm pinned to 10.34.1 across the repository, resolved from `packageManager` (#74)
- The npm used by the publish step is pinned to an exact version rather than a range that could
  drift into npm 12, which breaks the release path (#74)

- **Test runs no longer claim every core on the host.** None of the 11 package configs capped `maxWorkers`, so vitest's default applied — `os.availableParallelism()`, one fork per core, each booting a full test environment. This repo's `test` script fans out across packages, so that default is paid once per package _concurrently_: measured on a 12-thread machine, pnpm runs 6 packages at a time, which is 72 CPU-bound forks on 12 cores. The cap now leaves 4 cores free (`Math.max(2, cpus().length - 4)`), which scales with the runner instead of hard-coding one machine's core count. It costs no wall-clock — measured in `loopzero-ui`, the full suite ran 73.96s at 4 workers against 74.36s at 12, so the parallelism above the cap was already noise. (getloopscale/loopzero-ui#51)

- The four actions in the release workflow are pinned by commit SHA instead of by ref. The job
  publishes as this organization, so a moving ref decides what runs in it. `changesets/action@v1`
  was the sharpest edge: `v1` is not a tag in that repository but a **branch** — the tag lookup
  returns 404 — so any push to it changed the code running with those credentials, with no release
  and no version bump to notice. Each pin carries the version it resolved to, read from the
  action's own tags. Majors are unchanged: this freezes what already runs rather than upgrading it.

### Deprecated

### Removed

- `RoomContextValue.subscribe` in `loopzero-plugin-realtime`, along with the listener set it was
  the only writer to. Nothing called it, and neither the context nor its type is exported, so the
  notify loop ran over an empty set on every frame (#115)

### Fixed

- The three auth packages now document `LOOPZERO_OAUTH_TX_SECRET` as **required in production**. Without it, `loopzero-sdk@2.18.0` encrypts the OAuth transaction cookie — which carries `state` and `pkceVerifier` — with a constant published inside the package. These packages cannot fix it (they implement a type contract and never construct the orchestrator); the defect is pinned by a test that goes red when the sdk fixes it (#B-021)
- The auth conformance suite now says why it breaks on an `loopzero-sdk` major bump, instead of failing with a bare `TypeError`. Measured: `defineAuth` is absent in sdk 4, but **no package imports it** — all four take types only, and those types exist in both majors. The packages were never affected; the test was (#B-019)
- `loopzero-plugin-forms` documented a headless tier "usable in any React stack" that cannot be reached: the package has one entry point and it imports `@getloopscale/ui` at module scope, so the import fails before any component renders. Three README claims were false, one contradicting the package's own manifest. The behaviour is now documented and pinned by a consumer test (#B-016)
- The auth caveats now say the round trip is blocked by a **session credential**, not by the absence of a browser, and carry the date last measured. A headless browser without a session gets the same redirect to a login screen, so "needs a browser" invited reaching for one and discovering the real cost late (#B-015)
- The AbacatePay readiness caveat listed the refund happy path as uncovered. It was covered by a test in the same commit that added the caveat, so the claim was false from the day it was written — not stale. The remaining two entries now carry the kind of block (provider capability vs structural) and the date last measured (#B-014)
- Yjs frames now carry base64 in both directions in `loopzero-plugin-realtime`. Only the server-to-client half was encoded, so a frame produced by a browser could not survive `JSON.stringify` — the transport the package's own README documents. `dispatchFrame` still accepts raw bytes (#B-028)
- A CRDT frame sent to a room whose descriptor never declared `storage: 'yjs'` is now refused by name. It was silently dropped on a provider without Yjs support, and silently _applied_ on one with it — writing document state into a room that never opted in (#B-011)
- A corrupt Yjs frame no longer ends the whole room subscription in `loopzero-plugin-realtime`'s React provider. One bad payload used to take presence and broadcast down with it, with no error anywhere (#B-011)
- Three documented examples did not compile: `withAgentContext({ userId })` against an `AgentContext` that has no `userId`, two untyped parameters in `auth-google`'s wrapper example, and a React example calling `useState` without importing it (#B-009)
- `loopzero-plugin-copilot`'s README and npm description named `defineCopilot` and never the plugin, so a consumer following them never registered it (#B-007)
- The seam registry is now load-bearing: a package declared as plugging into a seam fails the suite unless a conformance case builds it or names where one lives (#B-001)

- **`<CopilotChat />` showed the user to themselves as another participant.**
  `useCopilotPresence()` filters the local user out only when given its connectionId, and the
  component passed none — while naming the result `otherPresence`. It had no id to pass:
  `CopilotContextValue` never exposed one, though `CopilotProvider` receives `userConnectionId`
  and broadcasts with it, and a consumer's `renderParticipants` inherited the same blind spot.
  The id is now on the context, optional so a hand-built provider keeps working (#114)
- **A release could reach npm without a single test having run on the commit it published.**
  `release.yml` and `ci.yml` trigger on the same event — a push to `main` — and run in parallel
  with nothing linking them, and the release job did `install` + `build` + `changeset publish`
  and no gates. The merge of the "Version Packages" pull request creates a commit neither
  branch's CI had seen, so the publish could win the race against a CI run that was failing on
  it. The release job now typechecks and runs the full suite before publishing (#112)
- `BACKLOG.md` is excluded from Prettier. Its `## Index` block is generated by
  `backlog_index.py --write`, and Prettier pads table columns the generator does not — so
  `--check` reported the index stale after every `pnpm format`, and the two gates could never
  both be green (#111)
- **A `plugin-realtime` client that reconnected disappeared from the room for everyone.** Presence
  is keyed by `connectionId` and `leaveRoom` deletes by that key alone, so when a reloaded tab
  reconnected under the same id, the previous session's late `release()` removed the live
  registration — and the other participants got a `left` frame for somebody who had just joined.
  Measured over a real WebSocket: first session `getPresence` returns `["alice"]`, after a
  reconnect `[]`, unchanged at +400ms. The runtime now records which handle owns each
  `(room, connectionId)` and a superseded release is a no-op (#110)
- **The README's Status section linked a file that was deliberately deleted and counted tests that
  had not been counted in a long time.** `ROADMAP.md` was removed in `6159e6d` ("no longer
  relevant") and the link to it survived, so the published README pointed at a 404. The same
  paragraph claimed "661 tests" where the suites now run 897, and cited an "ecosystem milestone
  M6" and an "M0–M3 Harness" that nothing in this repository defines any more. It now states only
  what is checkable here, and the test count is gone rather than corrected — a hardcoded number
  rots the same way twice
- **The `loopzero-plugin-forms` README documented a form that no screen reader could use.**
  `FormField.Control` clones its direct child to inject `id` / `aria-invalid` /
  `aria-describedby`, and Cookbook 1 put a consumer component in that slot, which swallowed all
  three — the label pointed at an id nothing had (#105). Its `<FormField.Error />` was
  self-closing, and that component renders only its children, so the alert appeared empty and the
  reason the server gave was discarded (#106). Both were invisible to anyone reviewing by sight.
  The cookbook is corrected and both shapes are pinned by tests (#105, #106)
- **A mis-permissioned `.env` made CI green without calling a single provider.** The `.env` load
  had a comment-only `catch {}`, so EACCES, EISDIR and any parse error were all reported as the
  comment's "No local .env is the normal case in CI". A correctly populated but unreadable file
  therefore yielded an empty credential set, every live suite skipped naming a credential that
  was right there, and the run passed — the exact outcome this package exists to prevent. Only
  ENOENT is recoverable now; anything else propagates (#81)
- **`E2E_LIVE=false` turned the paid suites ON.** The switch was `!== '0'`, so every non-empty
  value except the literal `0` opted in: a developer editing `E2E_LIVE=0` to `E2E_LIVE=false` to
  stop live runs started them — real email through Resend, real Stripe and AbacatePay checkouts,
  real OpenAI credit — while the generated `.env.example` header promises "Nothing runs without
  E2E_LIVE=1". It is now equality against that documented value, and an unrecognised value stays
  off rather than being guessed at (#79)
- `loopzero-plugin-forms` built with `tsup src/index.ts --format esm --dts --clean`, and a CLI
  entry argument overrides `tsup.config.ts`, so that config's `entry` was dead. Every sibling
  package runs bare `tsup` and lets the config decide; adding an entry to the config here would
  have been silently ignored. The script now matches its siblings
- `loopzero-plugin-forms` declared `@getloopscale/ui` an OPTIONAL peer while its public barrel imports
  it at module scope, so a clean install succeeded and the first `import` threw
  `ERR_MODULE_NOT_FOUND`. The declaration now matches the code. The "headless works peer-free"
  path the flag promised has never existed in any published version — the barrel has re-exported
  `LoopZeroField` since the v0.1.0 scaffold — so the promise is retracted rather than left broken, and
  making it real is tracked as its own API decision (#103)
- **`npm install loopzero-plugin-forms` succeeds.** `@hookform/resolvers` was declared a peer,
  putting it in the consumer's top-level resolution, where npm eagerly satisfies its own optional
  peer `@typeschema/main` — and `@typeschema/zod` pins `zod@^3.23.8` while `loopzero-sdk`
  requires `zod@^4.0.0`. Two transitive chains, mutually exclusive, neither of them this
  repository's. It was never a consumer contract either: `LoopZeroForm` imports `zodResolver` from it
  internally and the consumer never names the package. As a dependency it resolves inside the
  package's own subtree and the conflict does not arise (#64)
- **The peer-without-use gate checked exactly one name.** `checkFrameworkContract` asked whether
  `loopzero` was declared and unimported, so any `loopzero-*` peer in the same state was invisible
  to it — seven of them were, across five packages. A peer nobody imports is not inert: it drags
  its own dependency tree into the consumer's resolution, which is how `loopzero-plugin-forms`
  became impossible to install. The gate now covers every framework peer, with per-peer
  exemptions, and the seven decorative peers are gone (#66)
- Clicking "Cancel" on the GitHub consent screen made `pnpm flow:github` sit for two minutes and
  then report "timed out waiting for the consent redirect" — about a redirect that had already
  arrived. The denial redirect carries `?error=access_denied` and no code, which fell into the
  no-code branch: 204, server left listening, timer left running. It now answers the browser,
  closes the server and rejects immediately with the error GitHub named (#98)
- `pnpm flow:stripe-webhook` failed runs in which nothing had gone wrong. Async event types with
  no instance on the account yet — which the script itself describes as arriving
  minutes-to-hours later — were pushed into the same array as triggered events that never
  arrived, and the exit check counted that array against the number of events triggered. On a
  fresh test account where all three triggered events arrived, verified and mapped correctly, the
  run still exited 1 reporting "2 of 3 event types never arrived", counting two that were never
  among the three. They are now reported as a note (#88)
- `pnpm flow:stripe-webhook` reported `NEVER ARRIVED` for two event types it had just verified.
  The handler registrations were a second, hand-written copy of the normalised types `EXPECTED`
  declares, and it held four of the five: `checkout.expired` and `payment.disputed` had no
  handler, so a real delivery with a Stripe-produced signature was normalised correctly, recorded
  nowhere, and reported as unverified after burning the full 120-second window. The registrations
  are now derived from `EXPECTED` (#87)
- The Stripe reconciliation test asserted `amountInCents: 500` and `currency: 'USD'` against a
  fixture whose provisioning instructions say only "create a product with a one-time price". An
  operator following them to the letter got a failure naming the provider, for a requirement
  nobody had written down. It now reads the amount and currency off the price the session was
  built from — which is also the stronger claim: comparing the reported amount to the price tests
  the provider, comparing it to a literal tests the dashboard (#94)
- `LONG_BASE`, a constant the delivered-mail suite explained two of its tests by, produced a
  byte-identical message. The magic-link callback path is absolute, so
  `new URL('/auth/magic-link/callback', base)` discards whatever path the base carried. A
  maintainer shortening it would have believed they were weakening coverage, and one lengthening
  it that they were strengthening it; neither is true. Removed, and the comments now name what
  does produce the fold — a 102-character link against a 76-column quoted-printable line (#102)
- The text-part magic-link test asserted that the delivered link survives recovery without ever
  asserting that it had been folded — the guard its sibling html test carries. A change that
  stopped folding the link would have left it green while its name claimed to cover the fold. It
  now asserts the link is longer than a quoted-printable line, so the fold is necessary rather
  than assumed (#97)
- **The delivered-mail suite was correct only in declaration order.** Six tests shared one
  module-level `delivered` array, and two of them sent nothing — they asserted against whatever
  a describe-level `beforeAll` had left behind. Under `--sequence.shuffle` one failed on a
  mailbox address, pointing at the delivery path rather than the ordering, and the other — whose
  comment calls it a guard for the next test — kept passing against an unrelated message, which
  is a guard that cannot fail. Every test now produces its own delivery (#86)
- The service registry described `exercise` as "the load-bearing field. It is not decoration",
  and nothing branches on it: its only readers are a printed label in the readiness report and a
  comment in the generated `.env.example`. A reader who believed the docblock would assume that
  changing `api-key` to `oauth-redirect` changed what runs, when it changes one printed word. It
  now says what the field does, and names the choice that actually decides — the suite author
  reaching for `describeLive` or `describeManualOAuth` (#96)
- The `auth-github` live suite read `.code` off a variable only assigned inside a `catch`. If
  GitHub ever stopped refusing a deliberately invalid code — the upstream drift that suite's one
  live assertion exists to detect — the catch would not run and the read would throw a
  `TypeError`, reporting a harness crash instead of naming the contract that moved. It now
  asserts the rejection happened before reading off it (#89)
- **The seam suite proved that the auth providers compose with a hand-written shim, not with a
  LoopZero route.** It called `config.handler(ctx)` directly and built `ctx` itself, so it skipped
  every stage the framework runs before a handler and, worse, built a `ctx` the framework never
  builds. Three defects hid behind that: the shim put a body-carrying `Request` on `ctx.request`
  where LoopZero puts a bodyless one, so the magic-link assertion the file called load-bearing
  passed on an accident (#76); the CSRF stage never ran, so a POST route with no `csrf: false`
  read as composable while a real consumer gets 403 before the handler (#78); and the suite saw
  the handler's throw rather than the response, so it could not see that a rejected state answers
  500 with the provider's internal message echoed to the caller (#95). The suite now runs a live
  `node:http` server through LoopZero's own `executeRoute`
- **The assertion guarding the packaging contract's coverage was the inverse of the comment
  beside it.** `toBeGreaterThanOrEqual(11)` passes when a package is added — 12 >= 11 — and fails
  only when one is removed, while the comment promised the opposite: "if a package is added, this
  fails until it is acknowledged". Alongside it, `private: true` dropped a package from all four
  assertions with a bare `continue`, leaving no trace: marking one private removes six tests and
  nothing objected. The count is now exact, and packages outside the contract must be declared in
  a named list rather than disappear (#93)
- **The packaging contract resolved one subpath out of four.** Presence in the tarball and a
  shipped `.d.ts` are static facts that keep holding while `dist/stripe.js` imports a chunk that
  stopped being packed, or pulls a peer nobody declared — so `loopzero-plugin-payments/stripe`
  could throw `ERR_MODULE_NOT_FOUND` for a consumer with all three assertions green. That is the
  exact shape of the incident this file was written for. Every subpath with a runtime entry is
  now imported: seven secondary subpaths across five packages that had never been loaded (#83)
- **The `node:`-prefix packaging check would have reddened every pull request over legal code.**
  It found module specifiers with a regex, and `from` matched inside `Buffer.from('crypto')` —
  the optional-paren group ate the parenthesis and the argument was read as an import. Both
  `crypto` and `os` are builtin names, so `Buffer.from('crypto')` or `Array.from('os')` anywhere
  in a published bundle reported a packaging BLOCKER that was not there. Specifiers now come from
  the TypeScript AST, covering static imports, re-exports and dynamic `import()`, with comments
  and string literals excluded by construction (#84)
- **The generated `.env.example` had drifted and nothing compared it to its generator.** The
  committed copy still carried the pre-rename header, telling a contributor to copy it to
  `e2e/.env` and to regenerate with `pnpm --filter loopzero-plugins-e2e env:example` — a filter
  matching no project in this workspace, so following it looks like a broken generator and ends
  in the hand-edit that generation exists to prevent. Regenerated, and a drift gate now compares
  the committed file against a pure `renderEnvExample()` extracted from the script. The write
  side is guarded to run only when the script is the entry point: importing it used to write the
  file as a side effect, which would have made the comparison agree with itself (#90)
- **Two variables the suites read were declared nowhere, so both CI gates were blind to them.**
  `GROQ_API_KEY` is read by the voice suite and lived only in prose inside that service's
  `caveat`, plus a hand-appended block in the `.env.example` generator — the drift that
  generator's own docblock forbids. The registry had no slot for it: the model had required
  credentials and targets, and this is neither, so `ServiceSpec` gained `optionalCredentials`.
  `E2E_LIVE` is the master switch and belongs to no service; deleting its three mappings from
  `integration.yml` made the entire nightly live run skip and still exit 0, a green tick over
  zero provider calls. It is now a named constant with its own gate. A third gate closes the
  class rather than the two instances: every variable any suite reads through `required('NAME')`
  must be declared in the registry (#80)
- **A suite that narrowed its credentials with `requires` lost the rail that says where it is
  safe to act.** The two options answer different questions — `requires` narrows which
  credentials a contract needs, `sends` declares that the suite writes or spends and so makes the
  spec's target variables mandatory — and they were one branch, so passing the first dropped the
  second. All three voice suites narrow with `requires` and spend real money, so
  `VOICE_TEST_TTS_VOICE` was never checked: the suite fell back to a default voice and billed
  OpenAI while the readiness report in the same run printed that variable as missing. The
  decision is now a pure function, `missingForSuite`, with the environment reader injected so it
  can be tested without one (#82)
- **A hardcoded credential in the workflow block that runs the paid suites passed the gate meant
  to stop exactly that.** `integration.yml` maps every registry variable twice — once for the
  readiness report, once for the live suites — and the check read `.find()`, the first match. A
  literal in the second block left it green while the value would land in the public git history.
  The sibling check, which asserts every registry variable is mapped at all, settled for a
  substring, so a mapping that had been commented out still counted. Both now match a YAML key
  anchored to the start of a non-comment line, and the literal check reports every occurrence with
  its line number (#85)
- The assertion that `ci.yml` invokes the credential-free suites was `toContain('integration:offline')`
  — satisfied by the comment three lines above the step, the one explaining that the assertion
  exists. Deleting the step left the gate green and every credential-free suite would have stopped
  running on pull requests. It now matches a `run:` line (#91)
- The stranded-suite walk descended exactly one directory level while vitest's include glob is
  `tests/**` at any depth, so a credential-free suite three directories down ran only in the
  nightly and the gate reported nothing — the gate's blind spot having the same shape as the
  defect it exists to report. The walk is now recursive (#92)
- **The gate that finds stranded test suites was satisfied by prose.** It decided whether a suite
  needs a credential by regexing the raw source for `required(` and `describeLive(`, comments
  included — so a file that merely _described_ the convention was read as credential-bound and
  dropped out of the walk, leaving the gate to report an empty list, which reads exactly like
  coverage. The classification is now structural, from the TypeScript AST: it asks whether the
  file _calls_ one of those helpers, resolving renamed and namespace imports, so comments, JSDoc
  and string literals are excluded by construction rather than by another pattern. Verified in
  both directions against a probe suite: the old detector classified it credential-bound and went
  green; the new one names it as stranded (#99)
- **Every CI-wiring gate in this repository ran only in the 04:00 nightly.** `readiness.test.ts`
  holds the assertions that the registry reaches CI — that each variable is mapped into the
  workflow, that each mapping is a secret reference and not a literal, that no test directory
  lacks a registry entry, and that every credential-free suite runs on every PR. It was selected
  by neither command `ci.yml` invokes (`vitest run tests/consumer .offline.test.ts` matches
  neither filter), so a variable added to the registry with no workflow mapping went green on the
  pull request and surfaced to whoever read the nightly. Renamed to `readiness.offline.test.ts`,
  which is the convention the file itself defines and had exempted itself from (#77)
- The `[Unreleased]` block declared `Added`, `Changed` and `Security` twice each, leaving two
  `Changed` entries fourteen lines away from the other three. The release bump is derived from
  those sections, and the rule that derives it assumes each names one place in the file — so the
  entry marked `**Breaking:**` was reachable or not depending on which of the two `Changed`
  headings an extractor happened to match. Merged into one canonical series, every entry kept (#100)

### Security

- A `workflow_dispatch` input reached the shell as text spliced into a command line, in the step
  holding every service credential. It is now passed as an environment variable (#74)
- Every GitHub Action is pinned to a commit SHA rather than a movable tag (#74)

## 2026-08-21 (recorded at the time as 0.7.0)

Derived by `cycle-release.md`: non-empty `Added`, so **minor**. `Removed` is also non-empty,
which the rule reads as major; here that would mean `1.0.0`, and three things say it is not.
In `0.x` the breaking slot is the minor, that is what the `0.2.0` and `0.4.0` releases did with
a non-empty `Removed`, and a `1.0.0` claim is blocked by `dogfood-golden-rule.md`: there is
no dogfood manifest in this repository, so there is no evidence of sustained use to
back it.

### Added

- `loopzero-auth-github`, `loopzero-auth-google` and `loopzero-auth-magic-link` accept a Web `Request` wherever they accepted Node's `IncomingMessage`, so the three of them can be wired into a LoopZero route for the first time. The session is created with `createSessionManagerWeb` from `loopzero/server/auth`, keeping the whole flow on Web shapes; the Node-shaped `defineAuth` orchestrator is unchanged (#68)

- Three documentation gates run on every pull request (`pnpm quality:docs`): `check-doc-api-drift.mjs` compiles every `import { … }` in the versioned Markdown and asks the compiler whether the names exist; `check-orphan-docblocks.mjs` finds docblocks stranded above another docblock; `check-doc-coverage.mjs` measures how much of the published surface an editor can actually show, read from the emitted `.d.ts` rather than from source, with a ratchet floor (#67)
- `loopzero-plugin-copilot` is now a real LoopZero plugin: `copilot()` returns something `loopzero.config.ts` accepts, publishing read-only spend and copilot data on `ctx.copilot` (#62)

### Changed

- The framework usage examples in eight READMEs and `CONTRIBUTING.md` are written against the API `loopzero@0.48` actually exports, and each one was verified by compiling it. `defineConfig`/`defineLoopZeroConfig` → `config().set({…}).build()`, `definePlugin` → `plugin(name)…build()`, `defineAction` → `action().input(schema).handler(fn).build()`, `defineAgentTool` → `tool(name)…build()`, `useAgentStream` → `useAgent`. Ten documented names existed in none of that version's 24 export subpaths (#67)
- `loopzero-auth-google` and `loopzero-auth-magic-link` document the HTTP wiring on a Node server, which is the only shape that compiles: the auth orchestrator takes `IncomingMessage`/`ServerResponse` and LoopZero's route handler hands a Web `Request` (#68)
- Every published export of the plugin packages now carries documentation an editor can show; measured coverage went from 63.4% to 100% (356 of 356), and `loopzero-auth-github` and `loopzero-auth-google` went from showing nothing at all (#67)
- `loopzero-plugin-canvas` README no longer tells the reader to import `createArtifactBus` from the package root — it is exported from `loopzero-plugin-canvas/server`, so the documented example did not compile (#67)
- `loopzero-plugin-payments` "Migrating from 0.2.x" no longer moves `payments` to the `/stripe` subpath, which does not export it. The prose two lines above already said only Stripe exports moved; the example contradicted it (#67)
- **BREAKING** `loopzero-plugin-copilot` spend limits are enforced by the SDK's budget engine instead of a local tracker. `monthlyUsd` is now a rolling 30-day window rather than a calendar month; `perRoom.limits` accepts the SDK's own windows (`1h`/`1d`/`1w`/`30d`/`365d`) where the exact boundary matters (#62)
- `loopzero-plugin-copilot` reports in-flight spend separately from committed spend in `getUsage`, so a meter can tell money promised from money charged (#62)

### Deprecated

### Removed

- `loopzero-plugin-forms` no longer declares `loopzero` and `loopzero-ui` as peer dependencies — neither was imported, and the first made the package impossible to install even with `zod@4` pinned (#64)

- `loopzero-plugin-copilot` `BudgetBridge.charge()` — fire-and-forget charging that bypassed the reservation accounting (#62)

### Fixed

- `loopzero-plugin-forms` can now be installed with npm by naming `zod@^4`. The default `npm install` still fails on a zod major split outside this package's control; the README states the exact cause and the one-flag fix (#64)

- `loopzero-plugin-copilot` charged every invocation at its estimate instead of its real cost, so a spend ceiling never moved no matter how much an agent spent. Cost is now priced from the tokens the SDK reports (#61)
- `loopzero-plugin-copilot` typed a streaming `partial` chunk as the complete object, promising consumers fields the stream had not produced yet (#62)

### Security

## 2026-08-19 (recorded at the time as 0.6.1)

Derived by `cycle-release.md`: only `Fixed` entries, so **patch**.

### Added

### Changed

### Deprecated

### Removed

### Fixed

- **`plugin-forms`: `applyActionErrorsToForm(form.setError, …)` compiles again (#54).** The usage that the adapter's own documentation describes did not pass TypeScript: `SetErrorCallback` declared `name: string`, react-hook-form's `setError` accepts a narrow union of the form's paths, and because of **parameter contravariance** the narrower function is not assignable where the wider one is expected. It worked at runtime (the integration test proves the whole round-trip); only the types refused to compose, which is the worst place for a form library to be strict for no reason.

  `SetErrorCallback` became generic over the name, with a `string` default, so **every existing usage stays valid** (verified by compiling the old shape). The cast the bridge cannot avoid (the keys arrive from the server as strings at runtime, and `TName` is the set the form knows at compile time) now lives **inside the plugin, once**, instead of at every call. Measured for the case the cast admits: `setError` with a path the form does not have **does not throw and is not discarded**; RHF stores it nested, so a stray key becomes an error that no field renders and nothing else breaks.

  The alternative of importing `UseFormSetError` from react-hook-form was rejected: it would abandon the ADR D3 decision to keep the adapter free of peer-deps at the type level.

### Security

## 2026-08-18 (recorded at the time as 0.6.0)

Derived by `cycle-release.md`: empty `Removed`, no `Changed` entry starting with
**BREAKING**, non-empty `Added`, so **minor**, without the tension that 0.4.0 and 0.5.0 had.

### Added

- **`plugin-forms`: the server error is now followed to the field that produced it.** The existing integration test already did the transport half well (real `http.createServer`, real fetch) but called the adapter with `vi.fn()` as `setError`, so it proved that it _invokes a callback_, not that a real form shows anything. The new test closes the loop: real 422 → fetch → `applyActionErrorsToForm` → **real react-hook-form** → `useLoopZeroField(nome).isInvalid`. It covers the nested key `address.city`, which is where the adapter relies on a claim about a third-party library (_"RHF accepts flat dot-notation keys directly"_) that nobody had verified, the `''` → `root` convention, and recovery: editing the field clears the server error without clearing the others.

- **`plugin-canvas`: the SQLite store is now exercised against a real database.** The existing coverage was 5 cases, all table-name validation, all against `{} as db`, an empty object cast to the driver type. No SQL was executed, `autoMigrate` never ran, and insert/get/getVersions/list/nextVersion/delete against real SQL were entirely unverified: the package shipped a SQLite store without ever having run one. The new test is a **conformance** test: the same sequence goes through both stores and they must observe the same thing, which makes the in-memory store the executable specification it already was in practice. It includes the out-of-band corrupted row path, which the store itself documents and nobody tested, and proves that a custom table name is honored (the 5 old cases only proved that an invalid name is rejected).

### Changed

- **`pnpm typecheck` now looks at `.tsx` files.** The root `include` covered `**/*.ts` and not `.tsx`, so **13 React test files were never checked**, and one of them already had an error from an earlier commit. Widening it exposed 22 errors: a `fetch` mock signature narrower than the real function (which made flow analysis narrow later reads to `never`), `HTMLElement` where narrowing to `HTMLInputElement` was missing, and generic variance in `UseFormReturn`. All fixed, none silenced with `any`. Reverting the widening would leave the 13 files blind forever, which is the same blindness as the gates fixed above.

### Deprecated

### Removed

### Fixed

- **`plugin-realtime`: a Yjs edit never reached the other clients (#53).** `applyYjsUpdate` applied the bytes to the server's `Y.Doc` and notified no subscriber: no observer on the doc, no `fanout` of `yjs-update`. In a `storage: 'yjs'` room, collaborative editing seemed to work for whoever was typing and synced with nobody. `applyYjsAwareness` had the same omission, so remote cursors never appeared. Side effect: the base64 branch of `frameToOutput` was dead code, because nothing produced the frame it converted.

  Found while writing the B-003 integration test: the 57 existing tests stopped before the wire, and two of them declare `(in-process)` in their own name.

### Security

## 2026-08-18 (recorded at the time as 0.5.0)

**Why 0.5.0 and not 1.0.0.** The mechanical rule in `cycle-release.md` would derive `major`: there are
`Changed` entries starting with **BREAKING**. But `1.0.0` is a claim about maturity,
and `rules/public-copy.md § 3` forbids `production-ready` without measured evidence of sustained use
in production, which `dogfood-golden-rule.md` also requires and which does not exist. The breaking change is
contained in `loopzero-plugin-db-drizzle`, itself at 0.x, where `^0.2.0` does **not** resolve to
`0.3.0`: anyone depending on the old range does not get the change without acting. Same reasoning applied
in 0.4.0.

### Added

- **`db generate`, `db migrate`, `db studio`, `db check` and `db reset` now work (#48).** Before, five of the six verbs the plugin declared as `drizzle-kit` passthroughs built a command line the binary **rejects**: `loopzero db generate` answered `Please provide required params: dialect`, and `loopzero db reset` invoked a subcommand that does not exist in any drizzle-kit version. Only `db push` worked. Each verb now receives exactly the flags that `drizzle-kit@0.31.10` accepts, measured against the binary.

- **`renderDrizzleConfig(options)` exported.** `migrate` and `studio` accept **only** `--config`, so the plugin synthesizes `drizzle.config.ts` from the options you already passed to `drizzleDb(...)`, and the connection stays declared in a single place. The file is written to `configPath` (default `./.loopzero/drizzle.config.ts`) and rewritten on every run: **add `.loopzero/` to your `.gitignore`**.

- **`resetScript` option.** `db reset` runs your script, as `db seed` already did. With no script configured, the error names the missing configuration instead of naming drizzle-kit.

- **The `loopzero-plugin-email` ↔ `loopzero-auth-magic-link` seam is now actually exercised.** `sendMagicLink()` exists to satisfy the `sendEmail` port that `auth-magic-link` declares, and both packages had good coverage, each against its **own idea** of the other. The only compatibility assertion said "returns a SendMagicLinkFn-compatible async function", checked inside the email package against its own type; nothing ever handed the real adapter to the real port. Now four assertions walk the whole path: `startSignIn` mints and persists the token, the template renders, the URL is recovered from the HTML the way an email client would, and `handleCallback` accepts it. It also covers the plain-text body, a callback base that already has a query string (where `&` becomes `&amp;` in the href), and single use end to end.

- **The magic-link email is now actually sent in e2e.** The live email suite sent a hand-built `<p>marker</p>`; the template the user actually receives had never gone through the Resend API. `e2e/tests/email/magic-link-live.test.ts` now goes through `magicLink()` → `sendMagicLink()` → `ResendProvider` → real HTTP, and asserts the message-id UUID that Resend returns **before** claiming anything about the content. Verified by mutation: an invalid key breaks all three with `EmailSendError … statusCode: 401`.

  **What it does not prove, and the file header says so:** nobody read this email from an inbox. `EMAIL_TEST_RECIPIENT` is the `resend.dev` sandbox address, which accepts and discards, and the key is restricted to sending (`GET /emails` → `401 restricted_api_key`). The asserted link is the one **we** transmitted, recovered from the outgoing HTML. That last leg remains open as B-004.

- **`db studio` opens (#49).** With the arguments already fixed by #48, the verb still died while reading the config: `drizzle-kit@0.31.10` imports `drizzle-orm/singlestore-core`, a subpath that only exists from `drizzle-orm@0.37.0` onward, and the package peer accepted `>=0.36.0`. The lower bound moved to `>=0.37.0`. Measured: fails on 0.36.4, starts on 0.45.2 (`Drizzle Studio is up and running`), honoring the `studioHost`/`studioPort` you pass.

- **And the link is now read from a message that arrived (#B-004).** `e2e/tests/email/magic-link-delivered.test.ts` starts a real SMTP server, sends over TCP with real MIME, parses what **arrived** and extracts the link from the received body, which then has to sign the user in. It needs no credentials at all: verified passing with `env -i`.

  **It found a real failure mode.** Quoted-printable wraps lines at column 76, and a magic-link URL is longer than that. Measured on the wire: `…token=3DFwjS2sHm5q2XCdvqB6cIvbhtiOOYL1BvU1=` at column 76, with the rest on the next line. Every JSON transport test in this repo stays green despite this, and anyone using SMTP (the obvious choice for self-hosting) goes through that path. The test asserts that the wrap **happened** before asserting recovery, so it cannot pass without exercising the case; extracting from the raw bytes breaks 3 of the 6 assertions.

### Changed

- **Credential-free e2e tests now run on every PR, not only overnight.** `magic-link-delivered` was written in `e2e/tests/email/`, which only the nightly job reaches: a PR went green over it, and the breakage would be found by whoever read the 04:00 run. `pnpm e2e:offline` runs everything that needs no credentials (`tests/consumer/` plus any `*.offline.test.ts`) and was added to `ci.yml`. The convention is mechanical on purpose: `readiness.test.ts` fails when a credential-free suite is written outside it, and also fails if `ci.yml` stops invoking the command.
- **`pnpm lint` and `pnpm typecheck` now cover the integration suite.** The root `tsconfig.json` included only `packages/*/src` and `packages/*/tests`, and the lint pattern pointed only at `packages/**`, so `integration/` was checked by nobody in CI, and the `typecheck` script the package itself declares was never invoked. Widening both surfaced **9 lint errors** that had never been seen.

- **`check:cycles` no longer downloads `madge` from the network on every run.** It was `npx --yes madge`, which fetches the latest version on every CI run; a gate that installs an unpinned tool from the internet is a reproducibility problem and a supply chain problem at the same time. It is now a devDependency (`^8`), pinned in the lockfile.

- **BREAKING (`loopzero-plugin-db-drizzle`): the arguments each verb emits changed (#48).** Anyone consuming `buildDbCommands()` directly and depending on the old shape needs to reread: `--schema` leaves `migrate`/`studio`/`check`, `--dialect` **enters** `generate` (drizzle-kit requires it there), `--url` stays only in `push`, and `--out` now also applies to `check`. `DbCommand.kind` gained a third value, `'drizzle-kit-with-config'`: whoever runs these commands **must** write `renderDrizzleConfig(opts)` to `opts.configPath` before the spawn, otherwise `--config` points at nothing. `reset` is no longer `'drizzle-kit'` and is now `'user-script'`.

- **The `e2e/` folder became `integration/`, because that is what it always was.** Measured against `rules/testing.md § 2`: seven of the ten suites are clients against real APIs (the literal definition of integration), one is our code against real SMTP transport, one is a readiness report that does not test product behavior, and only `tests/consumer/` has any claim to E2E (for a library, install-and-import is the user flow). It stayed inside, with the reason written down, instead of becoming a folder of one.

  This is not tidying: "e2e passed" reads as a stronger claim than "integration passed", and the name is the first thing people read. Overstating in a folder name is the same defect as overstating in a report.

  **Renamed commands:** `pnpm e2e` → `pnpm integration`, and `e2e:consumer` / `e2e:readiness` / `e2e:offline` → `integration:*`. The `e2e.yml` workflow became `integration.yml`. **Not** renamed on purpose: `environment: e2e` (it is a GitHub Environment declared in the settings; renaming only one side breaks the job) and the values `loopzero_e2e_probe` / `loopzero-e2e-hmac-probe-fixture` in the `plugin-payments` fixtures, which are bytes captured from a real delivery and changing them would invalidate the HMAC signature.

- **BREAKING (`loopzero-plugin-db-drizzle`): the `drizzle-orm` peer now requires `>=0.37.0` (#49).** The previous range (`>=0.36.0`) admitted versions in which `db studio` does not open, so it was never a valid range for the verb. Projects on `drizzle-orm@0.36.x` need to upgrade. We deliberately did NOT touch the `plugin-payments` peer, which also declares `>=0.36.0`: it does not drive drizzle-kit, and there is no measurement that justifies tightening it.

### Deprecated

### Removed

### Fixed

- **Three CI jobs ran before the build, and none of them could pass on a clean checkout.** `lint`, `typecheck` and `test` ran `install` and went straight to work, but imports between workspace packages resolve through each package's `exports`, which points to `dist/`. On my machine it passed because of a leftover `dist/`; in CI the same thing failed with `Failed to resolve entry for package "loopzero-auth-magic-link"` and a wall of `type that could not be resolved`. `pnpm build` now runs before all three, and in the typecheck job it **moved up** to before `typecheck` instead of staying after it. Reproduced locally by deleting the 11 `dist/` folders before confirming the fix; without that I would have no way to know whether I had fixed it.

- **`pnpm lint` was red and nothing pointed it out.** Four of the nine errors came from `magic-link-seam.test.ts`, written in this same sequence of work: the commit that brought it ran tests and typecheck, and did not run lint. The other five were mine too, in the two magic-link files in `integration/`. Fixed: `async` generators without `await`, `as string` casts on a field already typed `string`, and a spread of `any` coming from `Array.isArray` on `readonly string[]`.

- **A timeout in the integration suite could report `[object Object]`.** `integration/src/harness.ts` did `String(last)` on a caught error; a thrown object without its own `toString` became `[object Object]`, turning the timeout report into a dead end. It now reads `.message` when it exists and serializes the rest.

- **The `plugin-db-drizzle` tests checked the arguments against our own expectation, never against drizzle-kit (#48).** Six assertions asserted the wrong shape and stayed green while the CLI was broken, the same defect class as #43: a test that confirms the fabrication instead of catching it. They were rewritten against the measured grammar, and `tests/integration/drizzle-kit-grammar.test.ts` now **runs the real drizzle-kit** per verb, and also proves on a real sqlite that `generate` writes the migration and `migrate` creates the table. The old `tests/integration/lifecycle.test.ts` promised "drizzle-kit-compatible args" without ever consulting drizzle-kit; its name was corrected to what it measures.

### Security

## 2026-08-18 (recorded at the time as 0.4.0)

### Added

- **The AbacatePay HMAC contradiction resolved by a real delivery, and an undocumented secret channel (#44).** A public tunnel (`npx localtunnel`) plus `POST /webhooks/create` made it possible to receive a real `transparent.completed` and compare the `X-Webhook-Signature` **they sent** against the two candidate keys. Result: it matches `base64(HMAC-SHA256(rawBody, CONSTANTE_PUBLICADA))`, and **not** the merchant secret, in base64 or in hex. In other words, the signature is computed with a key anyone can read in their docs: it proves the body was not altered in transit and **not** that AbacatePay sent it. That is why checking it stays opt-in: turning it on by default would add a check that **looks like** authentication and is not. (abacatepay-live-2026-08)

  The finding that changes security: the per-merchant secret **also arrives in an `x-webhook-secret` header**, undocumented. The provider now prefers it over the query string: a secret in a URL ends up in proxy logs, browser history and Referer, and the query string is the part of the request people paste into tickets. `verifyWebhook` accepts the header, or the URL, or both, and rejects when neither carries the secret; before, it required the URL.

  The capture became an **offline regression fixture** (`tests/abacatepay-real-delivery.test.ts`, 5 assertions, no credentials): the measurement happened once and now runs on every push. One of them asserts that the signature does **not** match under the merchant secret: if AbacatePay switches to signing with it, the test turns red and warns that the default needs review, instead of the change passing silently.

  Two details the docs do not mention and the measurement caught: `POST /webhooks/create` requires a `secret` of **≥ 32 characters** ("Expected string length greater or equal to 32"), and `POST /webhooks/delete` requires a permission beyond "Leitura e escrita" (read and write): with read and write scope it answers "Insufficient permissions", so the probe webhook was removed through the dashboard and the removal confirmed through the API.

- **AbacatePay live suite against the real sandbox API, and it refuted the documentation three times (#41).** Twelve assertions: hosted checkout, inline PIX with a payable BR Code, status reconciliation on both resource types, full refund **reread from the API** to confirm `refunded`, and the typed rejections. Until now the provider was written from the published docs and covered only against a fake `fetch`; the README said so in a warning block, which was removed. Sandbox guard mirroring Stripe's: a key that does not start with `abc_dev_` is treated as **not configured**, and every created resource comes back with `devMode: true`, which is confirmation independent of the prefix. (abacatepay-live-2026-08)

  The devMode `POST /transparents/simulate-payment` is the equivalent of `pm_card_visa`: it takes the charge from `PENDING` to `PAID` without a browser, and it is what makes the refund truly verifiable. Its `id` travels in the **query string**: in the body, the API answers `Expected property 'id' to be string but found: undefined`, and the docs do not say where.

- **The INBOUND leg of the Stripe webhook, which the suite did not cover and cannot cover.** The thirteen live assertions are all outbound. The webhook path is the other direction, and coverage looked complete exactly where it was missing: `webhook-crypto.test.ts` signs the payloads with `generateTestHeaderString` (Stripe's own SDK, genuine HMAC) but **the bytes are born in our process**. That proves our wiring passes the raw body and header through without mangling them; it does not prove that what Stripe's infrastructure transmits is what we know how to verify. `pnpm flow:stripe-webhook` closes that: `stripe listen` opens the tunnel, `stripe trigger` makes Stripe **create a real event on the account**, and Stripe delivers it, with body and `stripe-signature` produced by them. The receiver is the shipped plugin, through `payments({ providers }).handleWebhook`. Test mode is enforced, not assumed: the CLI config on a dev machine may hold an `rk_live_` key, so `--api-key` comes explicitly from `STRIPE_SECRET_KEY` and is rejected if it does not start with `sk_test_`. (payments-multi-provider-2026-08)

  **`EVENT_MAP` is now verified against real events, at three levels the report keeps separate**, because merging them would turn two uncertainties into a claim. Live delivery (signature **and** mapping): `checkout.session.completed`, `payment_intent.payment_failed`, `charge.refunded`. Fetched from the account (mapping only, against a name Stripe chose; a fetched event never had a signature): `checkout.session.expired`, `charge.dispute.created`. Measured: Stripe **emits** both, three of each on the account, but minutes to hours later, on its own clock. And two that **nothing here verifies**: `checkout.session.async_payment_succeeded` and `..._failed`, with **zero** occurrences on the account after the trigger, because they require a deferred settlement method actually completed by a customer. Five of seven against a real event, and the other two named instead of omitted.

  This closes, by another route, the check I had declared impossible: `/v1/events?types[]=` accepts a fabricated event name with HTTP 200 and therefore confirms nothing; an event Stripe actually emitted, carrying the name we map, does confirm it.

- **Guard against a dark suite in CI: every registry variable must be mapped in the workflow.** The failure it prevents was made by whoever wrote the test, on the same day: `STRIPE_TEST_RECURRING_PRICE_ID` went into the registry and the local `.env`, and into neither of the two places that matter: not `e2e.yml`, not the repository secrets. Locally the suite ran; in the nightly cycle it would skip forever, printing the variable name as missing next to a green tick. A variable outside the workflow is a suite that is **off in CI and on on the author's machine**, the most convincing way to believe in coverage that does not exist. A second test checks that each mapped variable points to `secrets.` and not to a literal, which would be a credential in public history. Verified both ways: removing the mapping, the guard names exactly the missing variable. (e2e-2026-08)

- **The plugin is multi-provider too, not only the types.** `payments({ providers })` at the top-level import holds the gateways, an idempotency store and a registry, so a webhook route becomes `plugin.handleWebhook(gateway, request)`. Until now the contract knew several gateways and the thing a consumer actually puts in `loopzero.config.ts` knew exactly one: the `/stripe` factory, which returns `getStripeClient()`. Providers are keyed by the name under which the application routes them, **not** by `provider.name`: two Stripe accounts is a real setup (marketplace, distinct legal entities) and deriving the key from the provider would silently collapse the two. No route is registered automatically: a plugin that claims `/api/payments/webhook` collides with an application that already had one. The single-gateway factory became `stripePayments()`: two `payments` in two subpaths is a trap, and what people should reach for by default is the multi-provider one. It still has a reason to exist, because it pairs with `defineStripeWebhook`, which narrows `Stripe.Event` in a way the neutral contract does not express. (payments-multi-provider-2026-08)

  Five new tests run the webhook path against Stripe's **real signature cryptography** (`generateTestHeaderString` producing a genuine `t=…,v1=…`, verified by an untouched `constructEvent`), covering a tampered body, a wrong secret and a stale timestamp. All the other tests on that path mock `constructEvent`, meaning none of them ever ran the HMAC and none could catch our wiring mangling the raw body. They were written in the e2e package and **moved out of it**: they make no network calls, and putting a credential gate on an assertion that needs no credentials trades feedback on every push for feedback once a night.

- **`loopzero-plugin-payments` covers the whole lifecycle, not only its start.** A payment plugin that only creates checkouts forces the consumer to bypass the contract and talk to the gateway SDK precisely in the parts that touch money after the sale. Added to the base contract: **`retrieveCheckout(reference)`**, because webhook delivery is at-least-once and at-least-once is not at-least-one: a lost delivery, a deploy inside the retry window, or an endpoint that returns 500 until the provider gives up all end the same way, customer charged and order unfulfilled, and reconciling requires being able to **ask**; and **`refund(input)`**, which both gateways do in full. **Partial** refund is a capability (`supportsPartialRefund`) because AbacatePay refunds only in full and documents it. Subscriptions gained both ends: `mode: 'subscription'` on the input (closes (#39)) and `cancelSubscription` behind `supportsSubscriptions`. The split follows a rule, not mood: a **value** the provider does not serve is validated and rejected at runtime (that is how AbacatePay already rejects any currency other than BRL); a **method** it does not have must be visible to the compiler, otherwise the consumer writes a call that compiles and blows up. (payments-multi-provider-2026-08)

  **Proven against the real Stripe API, without a browser.** Thirteen assertions run in the nightly cycle, including the ones no fake can back: the same idempotency key returning the same session; a real charge confirmed with `pm_card_visa` and then refunded in full and partially; a subscription actually `active` cancelled and then **reread from Stripe** to confirm it took effect (asserting the call's own return value would only prove that the code agrees with itself). The AbacatePay provider is implemented from the published documentation and covered only against a fake: nobody here has an account, and the README says so where the reader sees it before turning the plugin on, not in a footnote.

  That distinction paid off immediately: the AbacatePay documentation contradicts itself about the status endpoint (the `llms.txt` index says `/checkouts/one`, the OpenAPI on the same page says `/checkouts/get`) and measuring settled it. Without authentication, `/checkouts/get` answers **401** (it exists, requires auth) and `/checkouts/one` answers **400**, identical to a nonexistent route. Following the index would have shipped a status lookup that fails on every call.

- **`payments` live suite against real Stripe, and the assertion that was measured and not written.** The central one is the same as in `email` and for the same reason: `StripeProvider` passes `idempotencyKey` as the **second** argument of `sessions.create` (a request option, not a param) and both spellings compile. It is exactly the shape of #37, which in `plugin-email` traveled as a decorative payload for months while the README said it worked; only the round trip tells them apart. It passed on the first run, and green on the first run is when the assertion has to be proven capable of failing: the #37 defect was **replanted** in the provider (key moved into the payload), the suite turned red with two distinct session ids, and restoring it brought back all four greens. A fourth assertion was designed, measured and **discarded before it existed**: checking that every `EVENT_MAP` key is still a real Stripe event type via `GET /v1/events?types[]=…`. Measured on 2026-08-18: `types[]=checkout.session.this_does_not_exist` returns **HTTP 200 with an empty list**, indistinguishable from a valid type with no events, so the assertion would pass with a fabricated name. It is the `auth-github` defect again, this time caught before the code rather than after. Stripe publishes no endpoint that enumerates valid types; that map stays covered by review. (e2e-2026-08)

  Two traps recorded in the registry and in `.env.example`: `STRIPE_TEST_PRICE_ID` must be a **one-time** price (`StripeProvider` fixes `mode: 'payment'` and Stripe rejects recurring prices in that mode), and the ten active prices on the project's test account are all recurring, so the suite could not borrow any of them and points to a throwaway product (`loopzero-e2e — do not use`). That the real catalog is unusable through the neutral contract is a finding of its own, filed as (#39). The second: an `sk_live_` key makes the whole suite skip with that reason printed; `unsafeReason()` treats a production key as **not configured**, not as something to handle carefully.

- **`loopzero-plugin-payments` is now multi-provider: Stripe and AbacatePay behind a single contract.** The package was Stripe to the bone: `payments()` returned a `getStripeClient()`, the webhook dispatcher spoke `Stripe.Event`, and the only way to accept PIX in Brazil was to not use this plugin. Bolting a second gateway next to the first would produce two parallel surfaces with nothing in common. The neutral contract is the **measured** intersection of what both actually do, not a generalization of one of them: create a hosted checkout and get a redirect URL (`checkout.sessions.create → session.url` on Stripe, `POST /checkouts/create → data.url` on AbacatePay) and verify an inbound webhook. That is all: what only one of the two does stays **out**, because an interface that describes a capability half of its implementations lack forces those implementations to lie (throw `NotImplemented`, return null) and teaches nothing to whoever reads the type. (payments-multi-provider-2026-08)

- **PIX is a typed optional capability, not a common denominator.** AbacatePay serves an inline QR payload (`POST /transparents/create` → `brCode` + `brCodeBase64`); Stripe has no equivalent. Instead of giving `PaymentProvider` a `createPixCharge` that Stripe would have to throw from, it lives in `PixCapableProvider`, reached through the `supportsPix` type guard, so the compiler blocks the call on Stripe, and AbacatePay is not cut down to fit the other's shape. `definePaymentProvider` rejects, at boot, a `createPixCharge` that is not a function: half an implementation is worse than none, because the guard would report the capability as present and the call would fail the moment someone tries to pay. (payments-multi-provider-2026-08)

- **`processPaymentWebhook`: verification, deduplication and dispatch for any provider.** The Stripe path has had this since 0.1; without the neutral equivalent, AbacatePay would come in as a provider **with no idempotency at all**, the second gateway worse than the first precisely where money is lost, a payment processed twice. The logic of "claim the id before dispatching, release it if the handler fails, never let the error text cross the HTTP boundary" was extracted into a shared core instead of duplicated: two copies are two chances to get the release path wrong, and the release path is the one nobody exercises by hand. (payments-multi-provider-2026-08)

- **`e2e/`: live tests against the providers' real APIs, following the same pattern as `loopzero-gateways`.** The suites in `packages/*/tests` prove what this code does against fakes, and a fake agrees with whoever wrote it; what they cannot prove is that the contract we program against is still what the provider serves. Only Resend can say whether the deduplication header is still `Idempotency-Key`. Each suite covers three things and nothing more: the credential reaches the provider, the payload we build is accepted, and a real error arrives in the shape we say we translate. Nothing runs without `E2E_LIVE=1`, and the package **has no `test` script**, on purpose, so that `pnpm test`, which runs on every push, cannot spend money or send email. The field that structures the registry is how the credential can be exercised without a human: `api-key` covers the whole path in CI; `oauth-redirect` covers only the server-side half, because getting the authorization code requires a browser and someone clicking "allow", and those suites say which half they covered instead of implying both. Every skip names the exact missing variable, because "5 skipped, 1 passed" read at a glance is indistinguishable from six services passing. A Stripe `sk_live_` key is **rejected**, not handled carefully. `pnpm e2e:readiness` prints what is configured and where to get each missing credential, and `.env.example` is generated from the same registry, so it cannot drift from what the code reads. (e2e-2026-08)

  Four plugins were deliberately left out, and that is a finding, not a gap: `plugin-db-drizzle` reads `DATABASE_URL` but never connects (it registers CLI verbs and a devtools tab, and passes the URL to the consumer's drizzle-kit); in `plugin-realtime` Redis appears only in a comment and an example, and the providers that ship are in-memory and Yjs; `plugin-canvas` renders in-process; `plugin-forms` is zod + react-hook-form. A live suite for any of them would be a unit test with extra latency.

- **`auth-github` live suite, with a single assertion, and the reason is the finding.** The first draft had four; two were **measured and deleted** for being worse than nothing. The one that said "GitHub accepts the authorize URL we build" **passed with a fabricated client_id, and also with an empty one**: without an authenticated session, `/login/oauth/authorize` answers `302 → /login` before validating anything, so the assertion had no way to fail; it looked like it covered the app registration and covered nothing. The unregistered `redirect_uri` one is unreachable for the same reason, because GitHub only validates it after login. The third, for the `state` guard, fires locally without touching the network: it belongs in the unit test and here would only add latency. What remains is the token exchange, which is the one that matters: GitHub rejects an invalid code with HTTP **200** and `{"error":"bad_verification_code"}`, not with a 4xx, so `tokenRes.ok` is true, the `token_exchange_failed` guard never fires for the most common failure in the flow, and the reason GitHub itself reported is discarded, so the consumer cannot tell an expired code from a revoked app or a wrong secret. No fake would say that. The harness gained a per-variable gate (`requires`), because a missing credential should not wipe out assertions that never needed it. (e2e-2026-08)

- **The GitHub OAuth credentials in e2e are named `GH_OAUTH_*`, and the reason is a restriction that only shows up in CI.** Registry variable names become GitHub Actions secret names, and the API rejects any secret starting with `GITHUB_`: `HTTP 422: Secret names must not start with GITHUB_.` They started as `GITHUB_OAUTH_*`, which nothing local would reject (a `.env` accepts any name), and the suite would pass on a local machine while `secrets.GITHUB_OAUTH_CLIENT_ID` resolved to an empty string every night in CI, reporting a missing credential that nobody could add. Discovered when uploading the actual secrets, not when writing the workflow. Recorded in the registry and the README, because it is invisible until the scheduled run. (e2e-2026-08)

- **GitHub OAuth error contract confirmed against the real API:** an invalid authorization code comes back with **HTTP 200** and `{"error":"bad_verification_code","error_description":"The code passed is incorrect or expired."}`, not with a 4xx. So in `loopzero-auth-github`'s `githubExchangeToken`, the `token_exchange_failed` guard **never fires** for the most common failure in the flow (what surfaces is `missing_access_token`) and the `error_description` GitHub provides is discarded, so the consumer cannot tell an expired code from a revoked app or a wrong secret. The live suite records this; the behavior itself was not changed in this entry. (e2e-2026-08)

- **Packaging contract covered for all eleven packages: the missing half of "live testing".** The provider suites ask whether the third party still accepts what we send; this one asks the question that cost the most: **if someone installs it, does it load?** Nothing in `packages/<nome>/tests` answers that: unit tests import from `src/` through the workspace, so they never touch `dist/`, never consult `exports` and never notice a subpath pointing to a file that `files` does not ship. #9 had exactly that shape: wrong imports, green unit suites, and the failure only visible when a consumer resolved the package. There are three mechanical assertions per package: every `exports` subpath resolves to a file the **tarball** actually ships (measured with `npm pack --dry-run`, not read from the working tree), every declared `.d.ts` is also shipped (a missing one silently downgrades the consumer to `any`, which is worse than an error), and the main entry imports with a non-empty barrel. It also covers the four plugins with no external service: they have no provider contract, but they do have a packaging contract, and that is the one that broke. It runs without credentials and without network, so it goes into `ci.yml` on every push and is **not** gated by `E2E_LIVE`: a packaging failure is ours, not a provider's bad afternoon. Verified adversarially instead of assumed: planting each defect (subpath to a nonexistent file, `.d.ts` declared and not shipped, `files` without `dist`) turns the suite red, and restoring brings back the 45 greens. (e2e-2026-08)

- **`auth-google` live suite checks a security decision against reality, and runs with no credentials at all.** Google's discovery document is public and `createAuthorizationURL` fetches it on every call (the `clientId` only becomes a query parameter, never checked during the fetch), so three assertions run with a placeholder. The one that matters: `index.ts` **deliberately does not** implement the SSRF check "discovered endpoint host == base host" that the review prescribed, and justifies in a comment that Google's real discovery spans several hosts, so host-equality would break production. Nothing verified that. Now it does, measured: `authorization_endpoint` on `accounts.google.com`, `token_endpoint` on `oauth2.googleapis.com`, `userinfo_endpoint` on `openidconnect.googleapis.com`, three distinct hosts, which makes the looser guard the correct one. If Google consolidates, the suite turns red and the comment stops being true, which is a design decision to be warned about and not discovered later. The sibling assertion covers the other side: all endpoints on https, because the guard accepts any https host and would start rejecting real traffic the day one of them was not. The credential-dependent half (token exchange error mapping) is kept separate, so the discovery assertions are not held hostage by a nonexistent client secret. (e2e-2026-08)

- **`voice` live suite, with a round trip no fixture reproduces.** The unit suites inject `fetchImpl`, so they prove the **built** request is the intended one, not that OpenAI still accepts it, and the format is theirs: multipart on `/v1/audio/transcriptions`, JSON on `/v1/audio/speech`. The central assertion makes the two halves check each other: TTS synthesizes real audio, that audio feeds STT, and the transcription must contain the spoken words. Neither half can fake this alone: broken TTS produces audio STT cannot read, broken STT fails on audio proven good, and a canned `.wav` would only test STT. The comparison is by content words, not string equality, because Whisper punctuates and capitalizes as it likes, and pinning the exact text would turn a formatting change into a broken contract. It costs a fraction of a cent per run. The Groq backend is optional and sits in its own `describeLive`: without `GROQ_API_KEY` that test skips and the OpenAI path keeps running. (e2e-2026-08)

  Naming trap recorded in the registry: the key was in the environment as `OPEN_AI_API_KEY`, and the plugin reads `OPENAI_API_KEY` (`DEFAULT_STT_ENV_VAR` / `DEFAULT_TTS_ENV_VAR`). With the other spelling the credential **looks** configured and silently is not; the suite would skip, naming a variable the owner swears they set.

- **`copilot`: live coverage recorded where it exists, instead of duplicated.** The package's real LLM probe already walks the whole path (`defineCopilot` + `CopilotRuntime` + `Agent.prompt` + OpenRouter) and passes against `gpt-4o-mini`. Copying it into `e2e/` would only assert the same thing twice, and it depends on an in-memory `CopilotRealtimeProvider` fixture the package does not export. The registry gained `coveredElsewhere`, and readiness now prints "live suite lives outside e2e/" with the path, instead of listing the service as uncovered: **"no suite here" and "not covered" are different claims**, and printing the first as if it were the second is exactly the confusion this package exists to prevent. Two things keep this honest: the probe is gated by `E2E_LIVE` in addition to the key, so `pnpm test` does not spend on it, which forces the nightly workflow to invoke it by name (and it does); and a readiness assertion checks that the referenced file exists, because a pointer to coverage that moved is worse than no pointer: the report would claim the gap closed while nothing runs. Verified both ways: pointing to a nonexistent file turns readiness red. (e2e-2026-08)

  Two OpenRouter keys found in the ecosystem were **revoked** (HTTP 401 on `/api/v1/key`); the valid one had a US$ 5 limit and zero usage. Testing all three before choosing avoided a suite that would fail on a dead credential and look like a product bug.

- Two-layer secret scanning: a `pre-commit` hook that scans the staged content with TruffleHog and rejects the commit, and `.github/workflows/secret-scan.yml`, which rescans the pushed range in CI. The hook is what keeps the credential out of history; the workflow is what `git commit --no-verify` cannot skip. Confirmed false positives are silenced line by line with a `trufflehog:ignore` comment, never by excluding the path: excluding the path would also hide a real secret added later to that same fixture. (secret-scanning-2026-08)

### Changed

- **Breaking in `loopzero-plugin-payments@0.3.0`: every Stripe-specific export moved to the `/stripe` subpath.** Nothing was removed or renamed: `payments`, `defineStripeWebhook`, `WebhookRegistry`, `processWebhook`, `createCheckoutSession`, `verifyAndParseWebhook` and the Stripe errors now come from `loopzero-plugin-payments/stripe`; `createMemoryStore`, `createOrmStore`, `IdempotencyStore` and the currency helpers stay at the top-level import, because idempotency and minor-unit arithmetic are not Stripe's. They are subpaths and not a single bundle on purpose: a Brazilian store that accepts only PIX should not load the Stripe SDK types in its build, and neither of the two peerDependencies is required until the corresponding subpath is imported (verified in the artifact: `dist/abacatepay.js` imports `node:crypto` and nothing else). The break is acceptable now because the package is at 0.2.1 and has no consumer in the ecosystem; postponing it would make the cost real. (payments-multi-provider-2026-08)

- **The repository moved to the official `getloopscale` organization.** Existing clones keep working: GitHub permanently redirects the old remote `getloopscale/loopzero-plugins`. The `repository`, `bugs` and `homepage` fields of every package, the README and `CONTRIBUTING.md` now point to `getloopscale`. (getloopscale/loopzero#316)

- **The license changed from MIT to Apache-2.0, aligning with the rest of the ecosystem.** The twelve packages in this repository were the only ones under MIT while all the rest of LoopZero is Apache-2.0; the divergence forced anyone consuming more than one pillar to reconcile two licensing regimes, with no recorded decision in favor of that. Apache-2.0 adds an explicit patent grant, which MIT lacks. The relicensing was checked for ownership: this repository's history has only two author identities, both the maintainer's, with no third-party contributions to relicense. (getloopscale/loopzero#316)

- Command validation hook is faster: ~6 processes per tool call instead of ~50, with no behavior change

- The `loopzero-plugin-voice` README no longer references `loopzero-plugin-cors`, a package that does not exist in this repo. (docs-reorg-2026-08)
- `ROADMAP.md` no longer points to a cross-pillar roadmap in `loopzero-tools/ROADMAP.md`; that group-level file did not survive the 2026-08 reorganization and does not exist anywhere. (docs-reorg-2026-08)

### Deprecated

### Removed

- The `tests/lint/no-ptbr.test.ts` gate (the repository's English-only sweep) was removed along with the root `tests/` folder. It was never run by any gate: `pnpm test` walks only `./packages/*`, there is no root `vitest.config`, `pnpm lint` covers only `packages/**` and the root `tsconfig.json` `include` is `packages/*/src` + `packages/*/tests`, so the root `tests/` sat outside all of them. The repository declared a protection that was not wired in anywhere; removing it does not reduce any check that was actually running. (B-065)

### Fixed

- **The release no longer goes green when the version PR is not opened (#16).** When the token cannot create pull requests, `changesets/action` still pushes the `changeset-release/main` branch and the job **finishes green**: the changesets stay pending, no version is bumped, nothing is published, and the only signal is a branch nobody watches, which is exactly how a broken release survived five runs over two months. A new step fails when `hasChangesets` is true, `pullRequestNumber` is empty and nothing was published (the only combination that represents that state) and writes the diagnosis with the two possible ways out to the job summary. Verified by running the step body (exits 1, writes 27 lines) and evaluating the condition in all four states: it fails only in that one. (release-hardening-2026-08)

  The workflow now accepts `RELEASE_PAT` with a fallback to `GITHUB_TOKEN`, so adding the secret is the only step needed and, without it, behavior is identical to before. The choice between the two ways out remains the owner's and is documented where it shows up: flipping the **organization** flag also lets Actions **approve** pull requests in all of its repositories, which is a review-bypass vector next to required review; a PAT confines the grant to this workflow. Measured: the repository flag does not override the org flag; the API answers `409 The organization does not allow GitHub Actions to create or approve pull requests`.

- **An unmeasured claim of mine, corrected in `AbacatePayProvider`.** The docstring stated as fact that an AbacatePay error "can arrive with HTTP 200"; that came from the description of the `{data, success, error}` envelope in the docs, not from a response. Measured: every rejection arrives with a 4xx (400 `"No products found"`, 422 on a malformed body). The guard that checks `res.ok` **and** `error` stays, because it costs nothing and a `success:false` body behind a 200 would return `undefined` as the checkout URL; what changed is the label: **defensive** coverage of a shape the API never produced, not a measured contract. Same standard applied to three of their claims on the same day, now to one of mine. No behavior change. (abacatepay-live-2026-08)

- **Three `AbacatePayProvider` defects, all from trusting the documentation instead of measuring (#41).** The third is the most serious and no unit test could catch it. (abacatepay-live-2026-08)

  **1. A successful refund threw an error.** The docs show `{ refundPublicId }`; the API returns `{ id, status: "COMPLETE", amount, originalId, createdAt }`. Reading only the documented key, the provider threw `refund_failed` on **every refund that worked**. Invisible to the unit test because the fake had been written from the same docs; it is the same pattern as `re_xxx` in `plugin-email`, where the fake taught the wrong contract. It now accepts both keys, and the fake teaches the **measured** shape.

  **2. Refund routing by prefix was restored after I had deleted it.** The docs' prefix table claims `/checkouts/refund` accepts `bill_`, `char_`, `pix_char_` and `card_`, which made the branch look like one that "could only be wrong", and I removed it with that argument written in the commit message. The API disagrees: `POST /checkouts/refund { id: "pix_char_…" }` answers `"Use a rota /v2/transparents/refund para reembolsar cobranças transparentes."`, and `/transparents/refund` accepts and completes. Documentation lost to measurement; the branch is load-bearing.

  **3. `createCheckout` could not create anything on this store.** Without `methods`, the API inherits the default that includes CARD and answers `"CARD is not available for this store"`. AbacatePay has since **commented CARD out of its own docs**, which makes PIX-only the norm, not an edge case. It became a provider option (`AbacatePayProvider({ apiKey, methods: ['PIX'] })`) and not a `CheckoutInput` field, because which methods a store supports is account configuration, defined once where the key is configured.

  Also recorded is what **cannot** be covered, measured instead of assumed: subscriptions (AbacatePay commented out the whole section of its docs, and `/subscriptions/create` answers `"PIX Automático is not available for this store"`: the endpoint exists, the capability does not); webhook delivery (requires a public HTTPS endpoint, and signing locally to verify locally would only prove that our HMAC agrees with our HMAC); and `GET /store/get`, a documented endpoint that answers `"Not found"`, so the store's capabilities cannot be read programmatically.

- **The plugins are now actual LoopZero adapters, and two of them stopped typing against a nonexistent API (#42).** Measured: of the 11 packages, **none** used the framework's plugin authoring API, and two declared a local `LoopZeroPluginApp` describing methods `LoopZeroApp` does not have: `registerRoute`/`hasRoute` in payments, `registerModule`/`registerCliCommand`/`registerDevtoolsTab`/`hasCliCommand` in db-drizzle. Both compiled because TypeScript is structural and the parameter was never used. The real contract is `{ addHook, decorateRequest }`, and `import type` is erased at build time, so importing the real one costs nothing at runtime, which `plugin-voice` already documented two directories away. (adapters-2026-08)

  **`plugin-payments`**: `register()` publishes the surface on `ctx.payments`, the equivalent of NestJS's `@InjectStripeClient`. It is deliberately narrower than the plugin: `providers`, `provider(key)`, `handleWebhook`, and **not** `store` or `registry`. The narrowness buys a security property, not tidiness: a handler with `store` claims or releases an event id outside the dispatcher and breaks idempotency; one with `registry` rewrites routing in the middle of a request. `stripePayments()` publishes the client on `ctx.stripe` and **resolves it at boot**, so a missing key became a crash at startup instead of a 500 in the middle of a payment.

  **Prose corrected along with it**: the README said that "no route is registered automatically" as a design decision and promised an `autoRegisterRoutes` opt-in. A LoopZero plugin **cannot** register a route: `PluginBuilder` has hooks, `decorateRequest` and `build()`, nothing more. It was a platform limitation presented as a choice, written without reading the contract.

  **Rule 4 in `check:manifests`**, so the remaining 9 cannot stay wrong silently: no package declares a type the framework owns, and every peer on `loopzero` is either used or listed in a triage list with the reason and the shape of the work that would remove the exemption. Verified in all three directions (fabricated type reintroduced, exemption removed, stale exemption): the gate names each one. The message for `LoopZeroPluginApp` is different on purpose: telling people to import it would send them looking for something that never existed.

- **`node:` survives the build in all eleven packages, with a guard that prevents regression (#38).** tsup 8 strips the prefix by default, so `node:crypto` was published as bare `crypto`, which Deno, Bun and Workers-style runtimes do not resolve. It affected `auth-magic-link`, `plugin-realtime` and `plugin-voice`; `plugin-payments` had already been fixed in the previous commit. What was missing was not the one-line fix but someone noticing: the **source code was right** and no unit test reads the built artifact. The packaging contract now reads it: one assertion per package, comparing each import specifier against Node's builtin list, and the comparison is against the list and not a `node:` regex because a bare `crypto` could in theory be a real npm package; what breaks resolution is the collision with the builtin name. Verified both ways: run against the defective `dist`, it flags exactly the three packages the issue names; after the rebuild, 45 → **56 assertions** green. (payments-multi-provider-2026-08)

- **`verifyWebhook` threw synchronously despite declaring a `Promise` return.** A missing signature header or an unconfigured secret escaped the caller's `.catch()` and took down the request instead of becoming a 400. Discovered by the first test that used `rejects`; the `async` on both providers is now load-bearing and commented as such, because removing it breaks no type, only behavior. (payments-multi-provider-2026-08)

- **Event ids are now namespaced per provider in the shared idempotency store.** Nothing guarantees uniqueness **across** gateways: both can emit `evt_1`, and without a prefix the second would be swallowed as a duplicate and that payment would never be fulfilled. It costs one concatenation. (payments-multi-provider-2026-08)

- **The `node:` prefix survives the `plugin-payments` build.** tsup 8 strips `node:` by default (`removeNodeProtocol`), so `node:crypto` was published as bare `crypto`, which Deno, Bun and Workers-style runtimes do not resolve. Every package in this repository still publishes that way (for example `auth-magic-link`, which emits `from "crypto"`); this one stopped, because `/abacatepay` is a new entry and there was no reason for it to be born with the defect. The default flips in tsup 9. The three remaining packages are tracked in (#38). (payments-multi-provider-2026-08)

- **`loopzero-plugin-canvas` and `loopzero-plugin-forms` now work with the current `loopzero-ui`.** `loopzero-ui@1.0.0` moved its 54 non-AI components to `@getloopscale/ui` and became AI-exclusive; these two packages never ran that migration and kept importing `Alert`, `Button`, `CodeBlock`, `CopyButton`, `DropdownMenu`, `FormField` and `Tooltip` from a package that no longer exports them. In the workspace this left `pnpm typecheck` (10 errors), `pnpm build` (DTS) and 4 suites red, and, since the release workflow runs `pnpm build`, no new version could ship. `DiffViewer` stays in `loopzero-ui`: it is an AI component and did not move. **Consumers need to install `@getloopscale/ui` (`>=0.22.0 <1`)**: a required peer in canvas, optional in forms (only the styled tier uses it; the `useLoopZeroField()` hook still has no peer). Verified on the registry after publishing: `loopzero-plugin-canvas@0.4.0` installed in a clean project imports `loopzero-plugin-canvas/ui` with 32 exports and no missing symbol. (#9)

  A precision about what was published, correcting what an earlier version of this entry claimed: the versions on the registry (`plugin-canvas@0.3.3`, `plugin-forms@0.1.4`) declare the peer `loopzero-ui@^0.14.2`, the **pre-split** era, when that package still exported the primitives. They were internally consistent with the time they shipped; what they were not is compatible with the `loopzero-ui@1.x` that any new install resolves. The real contradiction lived **in the repository and was never published**: a peer declared at `^1.1.0` (post-split) with imports written for `0.14.x` (pre-split). Whether `0.3.3` actually loaded with `loopzero-ui@0.14.x` was not verified (three attempts to build that environment failed with cascading `ERESOLVE`), so it is recorded as unverified, not as working or broken.

- **CI can pass again.** Nine of the eleven packages declared `"loopzero": "link:../../../loopzero/packages/loopzero"` as a devDependency, a path outside the repository that exists only on the machine of whoever created it. On the runner `loopzero` did not resolve, and the three jobs failed together: `typecheck` with `TS2307` on `loopzero/server` and `loopzero/server/auth`, the `auth-google` tests with `ERR_MODULE_NOT_FOUND`, and `lint` with 30 `no-unsafe-*` errors that were only the reflection of the unresolvable types. It now points to `loopzero@^0.48.7` from the registry, exactly the same version the linked directory contained, so no behavior changes. This did not affect consumers of the packages (a devDependency is not shipped); it affected the repository's ability to verify itself. To develop against a local version of `loopzero`, use an uncommitted local override instead of a `link:` in `package.json`. (#13)

- **The release versioning step never ran.** `release.yml` passed `version: pnpm version` to Changesets, and `version` is a native npm/pnpm command: without a semver argument it prints `process.versions`, exits with 0 and **does not run** the script of the same name. Result: `changeset version` was never called, every release pushed a `changeset-release/main` branch identical to `main` (changesets intact, no version bumped) and the step still looked like it had worked. The script was renamed to `version:packages`, away from the reserved word, and the workflow now invokes it with an explicit `pnpm run`; the rename is what keeps the trap from coming back if someone removes the `run`. (#15)

- **The secret scanning hook is no longer installed in CI, where it blocked the release.** The `prepare` script pointed `core.hooksPath` to `.githooks` in every environment, including the runner. When Changesets tried to create the `Version Packages` commit, `pre-commit` looked for `trufflehog`, did not find it on the runner's PATH and (correctly, because it is fail-closed) rejected the commit. The bump was computed and then discarded right there. `prepare` now does nothing when `CI` is set; CI coverage is still `secret-scan.yml`, which is the layer designed for it. No check was lost: locally the hook stays identical. (#19)

- **A peer dependency bump no longer drags along dependents that were already within range.** `loopzero-plugin-copilot` declares `loopzero-plugin-canvas` as a peer at `>=0.3.3`; when canvas moved to `0.4.0`, Changesets rewrote the range and bumped the dependent, and its rule for peer dependents is _major_, which on a `0.x` package took `0.1.2` straight to `1.0.0`, under a CHANGELOG labeled "Patch Changes". The package had no change at all, and `>=0.3.3` already accepted `0.4.0`, so the bump was unnecessary as well as disproportionate: it would publish a `1.0.0` declaring a stable API that nobody decided to declare. `onlyUpdatePeerDependentsWhenOutOfRange` now applies, and the dependent is only bumped when the new version actually leaves the declared range. Verified: with the option on, `changeset version` produces canvas `0.4.0`, forms `0.2.0` and copilot untouched at `0.1.2`. (#22)

- **CI now runs on the `workspace → develop` promotion, which until now went in with no verification at all.** `ci.yml` triggered only with base `main`, and both legs of the flow are PRs, so a PR to `develop` did not run `lint`, `typecheck`, `build` or `test`, and the reviewer saw "all checks passed" coming only from the secret scan. The branch whose job is to integrate accepted code that was never verified. That hole is what hid the local `loopzero` `link:` for months and, behind it, the broken release. Both bases are now listed, as `secret-scan.yml` already did; `workspace` stays out of `push` on purpose, because every promotion from it is a PR and the `pull_request` trigger already covers that commit. Since widening the triggers multiplies runs, in-flight runs are now superseded, never on `main` or `develop`, whose runs are the record of what the protected branch actually passed. The comment that said "when `packages/` is empty the jobs pass" was removed: it describes a state that has not existed since the 11 packages, and it is the same premise this CHANGELOG already recorded as having hidden two broken gates. (#11)

- **npm publishing can now authenticate.** `changeset publish` calls `npm publish`, and OIDC trusted publishing only exists from npm `11.5.1` onward, but the Node 22 from `setup-node` ships `10.9.7`, which has no OIDC code at all (measured in the tarballs: `10.9.7` → 0 files, `11.4.1` → 0, `11.5.1` → 2). Without it the CLI published with no credential and the registry answered `E404 Not Found - PUT`, which is what it returns instead of `403` so as not to reveal a package's existence to someone who cannot publish it. The message said `loopzero-plugin-canvas@0.4.0` "is not in this registry" (about a package whose `0.3.3` is published) and sent people looking for a typo instead of an old CLI. Two clues reinforced the mistake: `changesets/action` announces `OIDC is available - using npm trusted publishing` without checking whether the CLI knows how to use it, and the provenance signature worked in the same run, because provenance has used OIDC since npm 9.5 and is a mechanism separate from authentication. The workflow now installs `npm@^11.5.1` before publishing. This does not replace the trusted publisher link on npmjs.com: both halves are needed. The link authorizes the workflow; this line is what makes the CLI present the token the link grants. (#29)

- **Nine of the eleven packages did not declare `repository`, and with provenance on none of them could be published.** The provenance signed by GitHub Actions carries the source repository, and npm validates that claim against the `repository.url` in `package.json`; when it is missing, the comparison was against an empty string and the registry rejected the bundle with `E422 ... "repository.url" is "", expected to match "https://github.com/getloopscale/loopzero-plugins"`. That is why `plugin-canvas@0.4.0` published in the same run in which `plugin-forms` failed: canvas and voice were the only two that already had the field. The difference was not permissions, it was metadata. The nine now declare `repository` (with `directory`, since it is a monorepo), `homepage` and `bugs`, following the pattern the other two already used. No changeset, on purpose: `plugin-forms` already had `0.2.0` pending and ships with the field, and the other eight get the metadata in their next release that has its own reason to exist; cutting eight versions just for metadata would be the waste the previous entry describes. (#34)

- **The `plugin-copilot` real LLM probe no longer charges people who only ran `pnpm test`.** `tests/integration/copilot-real-llm.test.ts` was gated only by the presence of `OPENROUTER_API_KEY`, and `pnpm test` reaches that file, so anyone with the key exported in their shell (which includes everyone who has run the probe once) paid for an LLM round trip on every unrelated test run. It now also requires `E2E_LIVE`, the same gate as `e2e/`. It still lives in the package, not in `e2e/`, because it depends on an in-memory `CopilotRealtimeProvider` fixture that is not exported. (e2e-2026-08)

- **`pnpm check:manifests` now blocks, on every push, what used to show up only on a package's first release.** Three rules, each matching a defect that cost a release: `repository` present with the correct `directory` (without it npm rejects the upload with `E422`, because it cannot match the signed provenance to the package), no `link:`/`file:` (a local path resolves to nothing on the runner, and that is what made the three jobs impossible to pass), and `publishConfig.provenance` declared per package (the workflow already turns provenance on globally, but the local declaration keeps the guarantee when someone publishes by hand; that is how the nine versions from 2026-07-10 reached the registry without attestation). The gate immediately found two violations nobody had seen: `plugin-copilot` and `plugin-realtime` without `publishConfig.provenance`, both fixed. It runs in the `Typecheck + Build` job. (#34, #13)

- **`loopzero-plugin-email`: `idempotencyKey` did nothing, and the email was sent twice.** The key was written to `payload.headers` (the **message MIME** headers) while Resend deduplicates on the **request HTTP `Idempotency-Key`** header, which the SDK accepts only in the second argument of `emails.send`. In other words, the key traveled as a decorative header and deduplication never happened. Anyone relying on it to make a retry safe (webhook redelivery, queue reprocessing) **delivered the message twice**, and the README claimed it worked. It is now `send(payload, { idempotencyKey })`; the consumer's `headers` stay intact on the message. Found by the live suite on its first real run: the same key twice returned two different ids. The unit test asserted `payload.headers['Idempotency-Key']` under the name "maps to Idempotency-Key HTTP header"; both things cannot be true, so it passed. Verified against the real API: two sends with one key now return the same id. (#37)

  Secondary finding from the same source: the mocks returned `id: 're_xxx'`, but Resend message ids are **UUIDs**; `re_` is an **API key** prefix. The fake taught the wrong format and the first version of the live suite inherited the mistake before the API corrected it. Every unrealistic id in the package tests was replaced with a UUID, because a fake with an invented format is a trap for whoever writes the next test.

- The migration gate failed silently and it is worth recording: the official codemod (`loopzero-ui/codemod/split-getloopscale.mjs`) rewrites nothing in a repository without semicolons (its regex requires `;` at the end of the import) and still prints `codemod applied to N file(s)`, because it counts the arguments received, not the files changed. The imports here were repointed by hand, checked against the codemod's own `MOVED` list. Reported in `getloopscale/loopzero-ui#41`. (#9)

### Security

## [0.3.0] - 2026-07-10

### Added

- Roadmap converted to a milestone-tracked format and amended: added `## M0 — [x]` (shipped plugin cluster baseline) and `## M1 — [ ] Architecture remediation (audit 2026-07-10)` covering the four findings of the 2026-07-10 architecture audit (score 88/100, verdict KEEP); added the `## State-of-the-art references` anchor (`/roadmap-feature architecture-remediation`)
- Architecture audit (2026-07-10, loop-codebase-architect) of the 11 `loopzero-*` packages — verdict KEEP (88/100); 1 critical (canvas circular dependency) + 3 low normalizations, full report + migration plan in `architect-output/`

### Changed

- **M2 — Lint & format compliance.** Brought the workspace to `pnpm lint --max-warnings=0` (437 pre-existing ESLint errors across all 11 packages) and `prettier` green. The CI `lint-and-format` job had only ever passed while `packages/` was empty, so the shipped plugins never satisfied the strict gate. All fixes are behavior-preserving (665/665 tests still green): `require-await` → `Promise.resolve(...)` where a Promise contract is required; `no-unsafe-*` → precise types (no `any`); `unbound-method` → property signatures / arrow wrappers. Scoped the prettier gate to product source via `.prettierignore` (excludes the synced `.claude` cycle-kit + generated `knowledge-base` / `agents` audit trail + `architect-output`).

### Fixed

- Workspace `pnpm typecheck` was silently broken — the root `tsconfig.json` never set `jsx`, so every `.tsx` source failed `tsc --noEmit` (33 errors) and the CI `typecheck-build` job only passed while `packages/` was empty. Added `"jsx": "react-jsx"` to the root config and fixed the remaining 7 type errors (voice `fetchImpl` mock-type mismatch, a dead `??` in the canvas markdown renderer). Root typecheck is green again (0 errors) (M1)
- M1 architecture remediation — see per-package changesets: `loopzero-plugin-voice` (loopzero M31 `defineLoopZeroPlugin` boot crash + `src/server/` relocation), `loopzero-plugin-canvas` (broke the `canvas-panel` ↔ `canvas-toolbar` import cycle), `loopzero-plugin-email` (`defineEmailProvider` fail-fast validation)

## [0.2.0] - 2026-06-17

### Added

- Code review audit (2026-06-16) of all 11 `loopzero-*` packages — 72 findings (1 critical, 26 high, 34 medium, 11 low) in `code-review-output/final_report.md`
- Remediation plan for all 72 findings — `knowledge-base/plans/remediate-code-review-2026-06-16-plan.md` (verdict SHIPPABLE 96.8) + edge-case review

### Changed

- Reduced the cyclomatic complexity of eight functions flagged by the audit (CC 16–24) by extracting behavior-preserving named helpers — no behavior change, all existing tests stay green: `auth-github` `github()` callback, `plugin-canvas` `createInMemoryArtifactStore`/`serializeArtifactForCopy`/`classifyRemoved`, `plugin-copilot` `defineCopilot`, `plugin-realtime` subscription effect, and `plugin-voice` `handleSttRequest`/`handleTtsRequest` (#182, #183, #184, #185, #186, #187, #188, #189)
- plugin-forms: `LoopZeroForm`'s error routing is extracted into exported `routeActionError`/`extractFieldsFromError` helpers (no behavior change) so the routing (ActionInputError fields → RHF `setError`; other errors re-thrown) is unit-tested against the same single source the component uses, instead of a duplicated copy of the catch-block logic (#227)
- plugin-canvas: removed a no-op `try/catch` around the agent-tool security gate (internal cleanup, no behavior change) (#181)
- plugin-payments: `payments()` now logs a loud warning when it falls back to the default in-memory idempotency store under `NODE_ENV=production` — that store is not multi-replica safe; pass an explicit `idempotencyStore` in production (#202)

### Removed

- Stale prior-run review artifacts from `code-review-output/` (2026-06-11 phase reports + figures superseded by the 2026-06-16 audit)

### Fixed

- plugin-payments: a failure while releasing the idempotency claim after a webhook handler error is now logged with secrets redacted, instead of logging the raw error object — a `release()` error carrying credentials (e.g. a DB connection string) no longer leaks into the server log. Mirrors the existing redaction on the handler-error log (review finding F-dom-pay-5)
- auth-google: a discovered OIDC endpoint at `http://0.0.0.0:PORT` is now rejected as an insecure (plaintext) URL instead of being treated as loopback-exempt. `0.0.0.0` is the wildcard bind address, not a loopback destination, so a poisoned discovery document could previously route a `client_secret`-bearing request over plaintext http; only genuine loopback hosts (`localhost`, `127.0.0.0/8`, `::1`) remain http-exempt (review finding F-sec-3)
- plugin-copilot: untrusted user text framed for the agent now has forged fence markers stripped to a fixpoint, so a nested payload like `<<<UNTRUSTED_USER<<<UNTRUSTED_USER_INPUT>>>_INPUT>>>` can no longer reconstruct a fence marker and escape the untrusted-data block. The previous single-pass strip left a reconstructed marker behind (prompt-injection hardening, OWASP LLM01; review finding F-sec-2)
- plugin-canvas: the HTML `srcdoc` security gate no longer misses an **unquoted** `<meta http-equiv=refresh>` (or any iframe / object / embed / on-handler / `javascript:` / `data:` vector). The verdict is now derived from what DOMPurify actually removed (parsing the srcdoc as a whole document, the way a browser renders an iframe `srcdoc`) instead of a regex that only matched a quoted `http-equiv` — so a crafted unquoted meta-refresh artifact is correctly rejected by `enforceArtifactSecurity` rather than passing as clean (review findings F-arch-1, F-sec-1)
- plugin-copilot: a throw from the typing-indicator update (`setTyping(true)`) at the start of an agent invocation now releases the held budget reservation instead of leaking it — the call was moved inside the try that owns the reconcile/release path (review finding F-conc-2)
- plugin-copilot: the per-room round-robin dispatcher state (`roundRobinCursor`/`roundRobinDecision`) is now pruned when a room's last copilot unregisters, fixing an unbounded-memory growth across long-running processes that cycle through many transient rooms. Pruning is guarded so a room with remaining copilots keeps its rotation state (review finding F-arch-2)
- plugin-voice: `<VoiceRecorderBar>` now passes its `onError` handler to the recorder, so a `MediaRecorder` error that fires mid-recording (no `stop()` pending) surfaces via the bar's `onError` + error state instead of being silently lost while the bar stays in the recording state. The `recorderFactory` test seam now receives the recorder options (review finding F-wire-1)
- plugin-copilot: the README Quick start now matches the real API — `CopilotProvider` takes `userConnectionId` (not `localConnectionId`) and has no `runtime` prop, and the headless hooks use their object-argument signatures (`useCopilotReadable({ description, value })`, `useCopilotTool({ name, description, handler })`). The documented integration path now compiles and runs as written (guarded by a test that mirrors it) (#172, #173)
- plugin-copilot: budget usage now reflects the provider's actual reported cost (from the agent's `complete` event `usage.costUsd`) instead of always charging a fixed per-invocation estimate; when the provider reports no cost, it falls back to the configured estimate. Builds on the reservation model (the reservation is reconciled to the actual on completion) (#174)
- plugin-copilot: the agent completion is now validated against a real `z.object({ text: z.string() })` schema instead of a passthrough that accepted any shape — a non-conforming completion is rejected rather than silently coerced (#224)
- plugin-copilot: the `round-robin` dispatcher now rotates fairly across copilots in a room. The cursor is keyed by room (not by connection) and the dispatch decision is computed once per frame, so exactly one copilot responds per frame and rotation is shared across connections — previously every copilot responded to every frame (round-robin behaved like `all`) (#220)
- plugin-copilot: a failed queued frame/idle task is now logged with copilot + room context instead of being silently swallowed by an empty catch — the chain stays alive but failures are observable (#222)
- plugin-copilot: budget accounting is now race-safe. Idle-trigger invocations run through the same per-copilot queue as broadcasts (so they can no longer run concurrently and double-spend), the budget preflight now atomically reserves the estimated cost (check + hold in one step) and reconciles it on completion / releases it on failure (no leaked budget on a failed invocation), and an idle trigger can no longer fire after `deactivate()` (#219, #223, #221)
- plugin-voice: `<VoiceRecorderBar>` now guards the STT success-response JSON parse — a malformed (non-JSON) 200 body surfaces a specific `VoicePluginError` ("Invalid STT response…") via `onError` instead of throwing an opaque `SyntaxError` (#217)
- plugin-voice: `useTts` no longer lets a stale `speak()` whose `audio.play()` resolves late override a newer `speak()`/`stop()`. Each call captures its own controller and, after every await, bails when it is no longer the active call — tearing down only its own audio/blob URL/listeners instead of clobbering the newer call's state (#216)
- plugin-voice: the TTS `voice` option is now validated against a single shared enum (`alloy`/`echo`/`fable`/`onyx`/`nova`/`shimmer`) at construction, so a misconfigured default voice fails fast instead of diverging from the server's runtime check and only surfacing as a 400 on the first request. The server's per-request voice validation now derives from the same source of truth (#215)
- plugin-voice: a `MediaRecorder` error that fires while recording (with no `stop()` in flight) now always releases the media stream and is surfaced via a new `onError` recorder option, instead of being silently dropped with the microphone stream left open (#213)
- plugin-voice: the STT and TTS server handlers now bound the upstream provider call with a timeout (default 30s, configurable via `timeoutMs`) and accept a client `signal`, so a stalled provider no longer hangs the handler indefinitely — a timeout or client abort returns `504 UPSTREAM_TIMEOUT` instead. Passing the signal to the real `fetch` also cancels the TTS streamed body when the client disconnects mid-stream (#211, #212)
- plugin-realtime: concurrent `applyYjsUpdate`/`applyYjsAwareness` calls on a fresh room now share a single `Y.Doc` via an in-flight single-flight memo, fixing a check-then-act race that orphaned a duplicate `Y.Doc` (and its `Awareness`); a failed doc init clears the memo so a later call can recreate it (no permanently bricked room). The redundant second `loadYjs()` per apply is removed — `ensureYjs` now returns the loaded modules in its bundle (#193, #196)
- plugin-realtime: a room declared with `storage: "yjs"` wired to a provider that does not implement Yjs (`applyYjsUpdate`/`applyYjsAwareness`, e.g. the in-memory provider) now throws a `RealtimeError` (`yjs_provider_unsupported`) when a Yjs frame is dispatched, instead of silently dropping it and losing document state. Rooms without `storage: "yjs"` are unaffected — a stray Yjs frame is still a no-op (#197)
- plugin-db-drizzle: the studio devtools `studioUrl` is now built from the resolved `studioHost`/`studioPort` options (default `localhost:4983`) instead of a hardcoded URL, so a custom studio host/port is honored (#207)
- plugin-db-drizzle: the CLI `db`-namespace conflict guard is no longer a no-op — when the `db` namespace is already registered (e.g. by `loopzero-orm`), the plugin now warns that it is extending an existing namespace before merging its verbs, instead of both branches handling the case identically (#171)
- plugin-db-drizzle: `db seed` now runs the user's configured seed script instead of invoking a nonexistent `drizzle-kit seed` subcommand. The `seed` command is flagged `kind: "user-script"` and runs `seedScript` (settable on `drizzleDb(...)` or resolved from `package.json#loopzero.db.seed`); when no script is configured it fails with a clear, actionable error (#170)
- plugin-db-drizzle: the configured `driver`/`url` connection options are now forwarded to drizzle-kit (as `--dialect`/`--url`) for the verbs that open a connection (`migrate`/`push`/`studio`/`check`) — previously they were accepted but dropped. `generate` (schema-diff only) is unaffected, and flags are omitted when their source is unset (#169)
- plugin-db-drizzle: the destructive `db reset` command is now flagged `requiresForce`, so the CLI runner refuses it unless the user passes `--force` (the documented destructive-op guard that previously did not exist) (#168)
- plugin-realtime: a subscription that is aborted mid-stream now reliably releases its connection handle and abort listener instead of leaking them — the abort listener is registered before the connection await (and an already-aborted signal is honored up front), so an abort during connection setup is no longer missed. The per-subscription frame buffer is now bounded: a consumer that cannot keep up is disconnected (close 1013) rather than letting the server buffer grow without limit, and no frames are buffered after abort (#195, #198)
- plugin-realtime: a Yjs update can no longer be applied to a destroyed/garbage-collected `Y.Doc`. In-flight applies now hold a per-room refcount that defers room teardown until they finish, so a concurrent `leaveRoom` can't destroy the doc mid-apply; an apply that races room eviction is a safe no-op. This also closes a doc leak where a room garbage-collected while its doc was still initializing left the `Y.Doc` orphaned (never destroyed) (#194)
- auth-github: a failed `/user/emails` fetch is now surfaced as a typed `GitHubAuthError` (`emails_fetch_failed`) instead of being silently swallowed into a null-email identity. This only fires when the `user:email` scope was granted and `/user` returned no email — a genuinely email-less account (endpoint OK, no verified address) still resolves to a documented null, distinct from a fetch failure (#203)
- auth-magic-link: the default email resolver caps the buffered request body (16 KB) to prevent a large-POST DoS (#204) and narrows error handling so transport/stream errors propagate instead of being swallowed (#209); the callback URL is built via the URL API (no double slash) and `magicLink()` validates `callbackBaseUrl` at construction (#205)
- plugin-payments: the Stripe client now validates `apiVersion` against the SDK's accepted set at runtime and throws `StripeApiVersionError` on an unsupported value, instead of blind-casting it past the type system — so a JS consumer can no longer silently send an unsupported version to Stripe (#210)
- plugin-payments: webhook dispatch now aggregates every failed handler's error into a single `AggregateError` (instead of throwing only the first and losing the rest to a log), and `processWebhook` returns a **sanitized** `{code,message}` error at the HTTP boundary while logging the full error server-side with secrets redacted — closing a PII/secret leak (#201) and a lost-errors gap (#208). `WebhookResult.error` shape narrowed (see changeset)
- plugin-payments: webhook events are now claimed before dispatch and **released on handler failure** so Stripe's retry re-runs a failed handler instead of silently deduping it — restoring exactly-once-on-success + retry-on-failure (previously a thrown handler left the event marked, dropping it permanently). `IdempotencyStore` gains a required `release()` and `IdempotencyRepository` a required `delete()`; webhook handlers must be idempotent (#167)
- plugin-payments: `formatAmountForStripe` now detects zero-decimal currencies from Stripe's published currency set keyed on the ISO code (not amount/locale-dependent `Intl` introspection) and scales to minor units with integer-exact arithmetic — fixing a 100x undercharge for codes like ISK/HUF/UGX, a 10x undercharge for 3-decimal currencies (BHD/KWD/…), and a binary-float rounding error (e.g. 1.005 USD). Non-finite/negative/overflowing amounts now fail loudly (#199, #200)

### Security

- plugin-db-drizzle: the studio devtools iframe no longer pairs `sandbox="allow-scripts allow-same-origin"` (which lets framed content remove its own sandbox and escape) — it now uses `sandbox="allow-scripts"` only. Studio runs on its own host:port, so same-origin was unnecessary (#206)
- plugin-copilot: untrusted room text is no longer concatenated into the agent's system prompt. User content is now passed as an isolated, fenced user-role message (marked as untrusted data, with forged fence markers stripped) while the trusted system prompt travels in its own role — mitigating prompt injection (OWASP LLM01) (#218)
- plugin-voice: the STT and TTS handlers no longer reflect the raw upstream provider error body to the client (which could leak provider internals). The body is now logged server-side under a correlation id, and the client receives a generic message with that same id for support correlation (#214)
- auth-google: the OIDC flow now refuses any non-`https` URL it would fetch — the discovery base, and the discovered `authorization_endpoint`, `token_endpoint`, and `userinfo_endpoint` — with a loopback (`localhost`/`127.0.0.0/8`/`::1`) carve-out for local test sidecars. The `MOCK_GOOGLE_OIDC_BASE_URL` test override is now honored only when it targets a loopback host, so a leaked `NODE_ENV=test` can no longer redirect the credential-bearing token exchange to an attacker, closing an SSRF that could exfiltrate `client_secret` + auth code. Note: the audit's prescribed "discovered endpoint host must equal the base host" check was deliberately **not** adopted — Google's real discovery spans `accounts.google.com`/`oauth2.googleapis.com`/`openidconnect.googleapis.com`, so host-equality would break production; the https-except-loopback rule closes the same plaintext-exfil vector without that breakage (#192)
- auth-magic-link: magic-link tokens are now hashed (SHA-256) at rest in the built-in memory and ORM stores, so a store/DB/log leak no longer exposes live credentials (#191). Also documents that magic-link tokens are intentionally unbound bearer credentials — cross-device by design — relying on token entropy + short TTL + single-use + hash-at-rest rather than OAuth `tx.state` binding (#190; supersedes plan ADR D6)
- plugin-canvas: enforce artifact security on the REST `POST /artifacts` route — script-bearing SVG and meta-refresh HTML are now rejected with 400 before persistence, closing a stored-XSS bypass that previously only guarded the agent-tool path (#176)
- plugin-canvas: the artifact security gate now also covers `image` (`data:image/svg+xml`), `mermaid`, and `slide-deck` kinds — SVG data URLs are decoded and sanitized (malformed base64 rejected cleanly), and mermaid/slide-deck sources are scanned for script vectors (#178)
- plugin-canvas: the mermaid renderer now sanitizes the rendered SVG (DOMPurify) before injecting it into the DOM, adding defense-in-depth on top of mermaid's `securityLevel:'strict'` (#177)
- plugin-canvas: the SVG sanitizer now derives its removal verdict from DOMPurify's reported removals (not an input/output regex diff) and drops the post-sanitize regex pass — fixing a false rejection of valid `https` URLs that merely contained `javascript:` in a query string, and an inaccurate `removedJsUrl` verdict (#179, #180)

## [0.1.0] - 2026-06-11

### Added

- Code review report covering all 11 packages — 166 findings across 182 files (`code-review-output/REVIEW-REPORT.md`)
- Implementation plan to remediate all 23 blocking findings (`knowledge-base/plans/fix-code-review-findings-plan.md`)
- DOMPurify-based SVG/HTML sanitization in plugin-canvas, replacing regex-based approach (OWASP recommendation)
- Resend provider test suite (`packages/plugin-email/tests/resend-provider.test.ts`)
- Budget bridge calendar-month test suite (`packages/plugin-copilot/tests/budget-bridge.test.ts`)
- Initial monorepo scaffold — `pnpm-workspace.yaml` + `tsconfig.base.json` + ESLint + Prettier + Changesets + CI workflows

### Changed

- Bump `loopzero-ui` peer dependency to `^0.14.2` in plugin-canvas, plugin-copilot, and plugin-forms
- plugin-copilot: `CopilotAgentConfig.apiKey` now accepts `string | (() => string)` for lazy key resolution
- plugin-payments: `WebhookRegistry.dispatch()` now runs all handlers even when one throws (first error rethrown, subsequent logged)
- plugin-voice README updated to reflect v0.7.0 capabilities; removed false auto-endpoint claim
- plugin-realtime README documents `useBroadcast`/`updateMyPresence` as local-only in v0.1

### Fixed

- plugin-canvas: SQL injection via unvalidated table name in `createSqliteArtifactStore` — now validated against `/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/`
- plugin-canvas: SVG sanitizer bypass vectors (foreignObject, CSS expression, case-mixed javascript: URIs, external xlink:href)
- plugin-canvas: 500 error responses no longer leak internal error messages
- plugin-canvas: `onAfterInsert` side-effect errors now logged instead of silently swallowed
- plugin-canvas: invalid `kind` query param now returns 400 instead of unchecked type assertion
- plugin-copilot: race condition in `CopilotRuntime.handleFrame` — concurrent calls now serialized per-registration
- plugin-copilot: `deactivate()` now drains pending frame queue before leaving room
- plugin-copilot: `BudgetBridge` uses calendar month boundaries instead of fixed 30-day window
- plugin-copilot: agent errors in `runAgent` now propagated to callers after broadcast
- plugin-db-drizzle: devtools iframe now sandboxed (`allow-scripts allow-same-origin`)
- plugin-email: `ResendProvider.send` preserves error cause chain from Resend API
- plugin-forms: non-`ActionInputError` exceptions in `LoopZeroForm` `onSuccess` now rethrown
- plugin-payments: webhook handler errors no longer block subsequent handlers
- plugin-realtime: listener errors in fanout loops now logged instead of silently swallowed
- plugin-realtime: mermaid and Yjs lazy loaders use single-flight pattern (no concurrent double-init, no permanent error cache)
