/**
 * Phase 4 / T4.2 — <LoopZeroField name="..."> styled tier component.
 *
 * Per plan p4-plugin-forms v1.1 ADR D6 (styled tier + optional `@getloopscale/loopzero-ui` peer).
 *
 * Composition (v0.1):
 *   <LoopZeroField name="email">
 *     <FormField.Label>Email</FormField.Label>
 *     <FormField.Control>
 *       <Input {...useLoopZeroFieldRegister()} />
 *     </FormField.Control>
 *     <FormField.Error />
 *   </LoopZeroField>
 *
 * Wiring:
 *   1. useLoopZeroField(name) reads RHF state (value, error, register)
 *   2. <FormField invalid={isInvalid}> from @getloopscale/loopzero-ui (lazy peer-dep)
 *   3. Children read register via `useLoopZeroFieldRegister()` exported hook
 *      (no cloneElement magic; consumer pulls the props explicitly)
 *
 * Why explicit hook over cloneElement: keeps the data flow visible; avoids
 * brittle tree-walking when consumers wrap inputs in extra divs. Mirrors
 * Radix's "headless primitives + consumer-controlled rendering" philosophy.
 */
import { createContext, useContext, type ReactNode } from "react";
import { type FieldValues } from "react-hook-form";
import { useLoopZeroField, type UseLoopZeroFieldResult } from "../hooks/useLoopZeroField.js";

// Lazy resolve @getloopscale/loopzero-ui FormField (optional peer-dep per D6 / EC-10).
type FormFieldComponent = React.ComponentType<{
  invalid?: boolean;
  children: ReactNode;
}>;

let FormFieldImpl: FormFieldComponent | null = null;
let FormFieldImplFailed = false;

function loadFormField(): FormFieldComponent | null {
  if (FormFieldImpl !== null) return FormFieldImpl;
  if (FormFieldImplFailed) return null;
  try {
    // Synchronous CJS-style require via createRequire would be ideal but ESM
    // forbids it. We use a static dynamic-import marker resolved at first call.
    // For v0.1 we assume @getloopscale/loopzero-ui IS installed when LoopZeroField is imported.
    // Consumers without it: use useLoopZeroField() headless hook instead.
    // Bundlers (Vite) resolve this at build time via tree-shaking.
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const mod = (globalThis as { require?: (id: string) => unknown }).require?.(
      "@getloopscale/loopzero-ui/form-field",
    ) as { FormField: FormFieldComponent } | undefined;
    if (mod === undefined) {
      FormFieldImplFailed = true;
      return null;
    }
    FormFieldImpl = mod.FormField;
    return FormFieldImpl;
  } catch {
    FormFieldImplFailed = true;
    return null;
  }
}

/**
 * Internal Context — supplies the current field's useLoopZeroField result to
 * descendants. Consumer's `<Input {...useLoopZeroFieldRegister()}/>` reads from
 * this Context to get the register props for the current LoopZeroField scope.
 */
const LoopZeroFieldScopeContext = createContext<UseLoopZeroFieldResult | null>(null);

/**
 * Hook for descendants of <LoopZeroField> to pull RHF register props.
 * Spread onto your input: `<input {...useLoopZeroFieldRegister()} />`.
 * Throws when used outside a <LoopZeroField name="..."> wrapper.
 */
export function useLoopZeroFieldRegister(): UseLoopZeroFieldResult["register"] {
  const ctx = useContext(LoopZeroFieldScopeContext);
  if (ctx === null) {
    throw new Error(
      "useLoopZeroFieldRegister() must be called from a descendant of <LoopZeroField>. " +
        "Wrap your input scope with <LoopZeroField name=\"...\"> first.",
    );
  }
  return ctx.register;
}

/**
 * Hook for descendants of <LoopZeroField> to read the field's full state
 * (value, error, isInvalid, setValue). Useful for custom error rendering.
 * Throws when used outside a <LoopZeroField>.
 */
export function useLoopZeroFieldScope(): UseLoopZeroFieldResult {
  const ctx = useContext(LoopZeroFieldScopeContext);
  if (ctx === null) {
    throw new Error(
      "useLoopZeroFieldScope() must be called from a descendant of <LoopZeroField>. " +
        "Wrap your input scope with <LoopZeroField name=\"...\"> first.",
    );
  }
  return ctx;
}

export interface LoopZeroFieldProps {
  /** Dot-notation full path matching the form schema (e.g. "user.address.zip"). */
  name: string;
  /**
   * Children compose `<FormField.Label>`, `<FormField.Control>`,
   * `<FormField.Hint>`, `<FormField.Error>` from `@getloopscale/loopzero-ui`.
   * Input inside `<FormField.Control>` should spread `useLoopZeroFieldRegister()`.
   */
  children: ReactNode;
}

export function LoopZeroField<_TInput extends FieldValues = FieldValues>(
  props: LoopZeroFieldProps,
): React.JSX.Element {
  const { name, children } = props;
  const field = useLoopZeroField(name);
  const FormField = loadFormField();
  if (FormField === null) {
    throw new Error(
      "<LoopZeroField> requires @getloopscale/loopzero-ui — install with: pnpm add @getloopscale/loopzero-ui. " +
        "Or use the headless useLoopZeroField() hook for non-@getloopscale/loopzero-ui consumers.",
    );
  }

  return (
    <LoopZeroFieldScopeContext.Provider value={field}>
      <FormField invalid={field.isInvalid}>{children}</FormField>
    </LoopZeroFieldScopeContext.Provider>
  );
}
