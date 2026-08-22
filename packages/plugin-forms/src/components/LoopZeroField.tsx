/**
 * Phase 4 / T4.2 — <LoopZeroField name="..."> styled tier component.
 *
 * Per plan p4-plugin-forms v1.1 ADR D6 (styled tier wrapping the design system's FormField).
 *
 * v0.1.1 change (P#4 EC-10 hardening):
 *   Previous v0.1.0 used `(globalThis as {require?...}).require?.(...)` lazy
 *   loader that ALWAYS fails in browser ESM context (globalThis.require is
 *   undefined). Switched to a static ESM import — clearer failure mode:
 *   importing <LoopZeroField> without `@getloopscale/ui` installed produces a module-
 *   resolution error at load time, not a render-time throw — and because the public barrel
 *   re-exports this component, that error reaches ANY import from the package root, including
 *   `useLoopZeroField()`. The peer is therefore required, and `peerDependenciesMeta` no longer
 *   claims otherwise (#103).
 *
 *   This paragraph used to promise that headless consumers "MUST use useLoopZeroField() (still
 *   works peer-free)". That escape has never existed: the barrel has re-exported LoopZeroField
 *   since the v0.1.0 scaffold, and both published versions carry `@getloopscale/ui` in dist/index.js.
 *   Making it real means moving this component to its own entry point, which is an API change
 *   with its own decision to make — see #104.
 *
 * Composition (v0.1.x):
 *   <LoopZeroField name="email">
 *     <FormField.Label>Email</FormField.Label>
 *     <FormField.Control>
 *       <Input {...useLoopZeroFieldRegister()} />
 *     </FormField.Control>
 *     <FormField.Error />
 *   </LoopZeroField>
 */
// `FormField` comes from `@getloopscale/ui`, not `@getloopscale/loopzero-ui`. The v1 split of
// `@getloopscale/loopzero-ui` moved the 54 non-AI components — FormField among them — to
// `@getloopscale/ui`, leaving `@getloopscale/loopzero-ui` AI-exclusive. See that package's
// wiki/migrations/v1-getloopscale-ui-split.md.
//
// IMPORTANT: import from the main barrel "@getloopscale/ui" (NOT sub-path
// "@getloopscale/ui/form-field"). The sub-path bypasses Vite's optimizeDeps
// bundling, while consumers typically import via main barrel; mixing
// produces two FormFieldContext instances at runtime and useFormField()
// reads null inside <FormField.Control>. Documented as v0.1.2 hotfix.
import { FormField } from '@getloopscale/ui'
import { createContext, useContext, type ReactNode } from 'react'
import { type FieldValues } from 'react-hook-form'
import { useLoopZeroField, type UseLoopZeroFieldResult } from '../hooks/useLoopZeroField.js'

/**
 * Internal Context — supplies the current field's useLoopZeroField result to
 * descendants. Consumer's `<Input {...useLoopZeroFieldRegister()}/>` reads from
 * this Context to get the register props for the current LoopZeroField scope.
 */
const LoopZeroFieldScopeContext = createContext<UseLoopZeroFieldResult | null>(null)

/**
 * Hook for descendants of <LoopZeroField> to pull RHF register props.
 * Spread onto your input: `<input {...useLoopZeroFieldRegister()} />`.
 * Throws when used outside a <LoopZeroField name="..."> wrapper.
 */
export function useLoopZeroFieldRegister(): UseLoopZeroFieldResult['register'] {
  const ctx = useContext(LoopZeroFieldScopeContext)
  if (ctx === null) {
    throw new Error(
      'useLoopZeroFieldRegister() must be called from a descendant of <LoopZeroField>. ' +
        'Wrap your input scope with <LoopZeroField name="..."> first.',
    )
  }
  return ctx.register
}

/**
 * Hook for descendants of <LoopZeroField> to read the field's full state
 * (value, error, isInvalid, setValue). Useful for custom error rendering.
 * Throws when used outside a <LoopZeroField>.
 */
export function useLoopZeroFieldScope(): UseLoopZeroFieldResult {
  const ctx = useContext(LoopZeroFieldScopeContext)
  if (ctx === null) {
    throw new Error(
      'useLoopZeroFieldScope() must be called from a descendant of <LoopZeroField>. ' +
        'Wrap your input scope with <LoopZeroField name="..."> first.',
    )
  }
  return ctx
}

/**
 * Props for `<LoopZeroField>`.
 *
 * `name` is the dot-notation path into the form schema (`"user.address.zip"`), not a display label:
 * it is what binds the field to its value and to the server's per-field errors.
 */
export interface LoopZeroFieldProps {
  /** Dot-notation full path matching the form schema (e.g. "user.address.zip"). */
  name: string
  /**
   * Children compose `<FormField.Label>`, `<FormField.Control>`,
   * `<FormField.Hint>`, `<FormField.Error>` from `@getloopscale/loopzero-ui`.
   * Input inside `<FormField.Control>` should spread `useLoopZeroFieldRegister()`.
   */
  children: ReactNode
}

/**
 * Scope one named field of the surrounding `<LoopZeroForm>`.
 *
 * It renders no input of its own. It establishes the scope that `<FormField.Label>`,
 * `<FormField.Control>`, `<FormField.Hint>` and `<FormField.Error>` read, so the label points at
 * the right control and the error appears next to the field that produced it — wiring that is easy
 * to get subtly wrong by hand and invisible when it is wrong to anyone not using a screen reader.
 *
 * @public
 */
export function LoopZeroField<_TInput extends FieldValues = FieldValues>(
  props: LoopZeroFieldProps,
): React.JSX.Element {
  const { name, children } = props
  const field = useLoopZeroField(name)
  return (
    <LoopZeroFieldScopeContext.Provider value={field}>
      <FormField invalid={field.isInvalid}>{children}</FormField>
    </LoopZeroFieldScopeContext.Provider>
  )
}
