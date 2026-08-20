---
'@getloopscale/loopzero-auth-github': patch
'@getloopscale/loopzero-auth-google': patch
'@getloopscale/loopzero-auth-magic-link': patch
'@getloopscale/loopzero-plugin-canvas': patch
'@getloopscale/loopzero-plugin-copilot': patch
'@getloopscale/loopzero-plugin-email': patch
'@getloopscale/loopzero-plugin-forms': patch
'@getloopscale/loopzero-plugin-payments': patch
'@getloopscale/loopzero-plugin-voice': patch
---

Every published export now carries documentation an editor can show. Previously 63.4% of them did (230 of 363), and two packages showed nothing at all: `@getloopscale/loopzero-auth-github` and `@getloopscale/loopzero-auth-google` measured 0/4, because their module headers began with `@getloopscale/loopzero-...`, which TypeScript parses as a tag name and swallows the whole block — text was written and no reader ever got it.

Seven docblocks were also stranded above another docblock, so they attached to nothing: the symbol they described shipped undocumented and the text shipped invisible. `defineCopilot`'s documentation, including its full usage example, was one of them.

Type shapes are unchanged. This is visible to consumers because documentation ships in the `.d.ts`.
