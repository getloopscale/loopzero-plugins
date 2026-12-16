---
'loopzero-plugin-copilot': minor
---

`voice` and `canvas` do what they say: audio in a broadcast is transcribed, replies carry speech, and the model can add an artifact, broadcast as `artifact`. Before, activation only checked that the packages were installed. `voice.stt` and `voice.tts` take the provider settings, and activation fails when a key is missing ([#11](https://github.com/getloopscale/loopzero-plugins/issues/11)).
