import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { VoiceRecorderBar } from 'loopzero-plugin-voice/ui'

// Exercise the package export so the test uses tsup's JSX output, not Vitest's TSX transform.
it('renders the bundled recorder button without a global React binding', () => {
  const html = renderToString(createElement(VoiceRecorderBar, { onTranscript: () => undefined }))

  expect(html).toContain('aria-label="Voice"')
})
