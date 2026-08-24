// Public barrel for @getloopscale/loopzero-plugin-forms v0.1.0.

// Phase 2 — Adapter (pure function, no React deps)
export { applyActionErrorsToForm } from './adapter/applyActionErrorsToForm.js'
export type { ActionInputErrorLike, SetErrorCallback } from './adapter/applyActionErrorsToForm.js'
export { valuesToFormData } from './adapter/valuesToFormData.js'

// Phase 3 — Context + hooks
export { LoopZeroFormContext, useLoopZeroFormState } from './context/LoopZeroFormContext.js'
export type { LoopZeroFormContextValue, LoopZeroFormErrorLike } from './context/LoopZeroFormContext.js'
export { useLoopZeroField } from './hooks/useLoopZeroField.js'
export type { UseLoopZeroFieldResult } from './hooks/useLoopZeroField.js'

// Phase 4 — Components (styled tier + scope hooks)
export { LoopZeroForm } from './components/LoopZeroForm.js'
export type { LoopZeroFormProps, LoopZeroFormAction } from './components/LoopZeroForm.js'
export { LoopZeroField, useLoopZeroFieldRegister, useLoopZeroFieldScope } from './components/LoopZeroField.js'
export type { LoopZeroFieldProps } from './components/LoopZeroField.js'
