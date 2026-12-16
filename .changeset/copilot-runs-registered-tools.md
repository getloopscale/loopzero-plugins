---
'loopzero-plugin-copilot': minor
---

An `execute-tool` trigger calls the tool: the model fills in the arguments and the page that registered it with `useCopilotTool` runs it, `authorize` included. Before, `toolName` was ignored and the room got an ordinary reply. A `custom` trigger with this action now needs a `toolName` too ([#10](https://github.com/getloopscale/loopzero-plugins/issues/10)).
