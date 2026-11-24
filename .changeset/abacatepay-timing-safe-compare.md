---
'@getloopscale/loopzero-plugin-payments': patch
---

Compare AbacatePay secrets and signatures with `timingSafeEqual` from `loopzero/server/webhook` instead of a private helper.
