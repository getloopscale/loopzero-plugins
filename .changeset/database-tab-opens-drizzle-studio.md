---
'loopzero-plugin-db-drizzle': patch
---

The Database tab opens Drizzle Studio. Its `studioUrl` pointed at the API of `drizzle-kit studio`, which answers 404 to a browser; it is now the page at `https://local.drizzle.studio`, and the frame may keep storage and ask to reach localhost ([#12](https://github.com/getloopscale/loopzero-plugins/issues/12)).
