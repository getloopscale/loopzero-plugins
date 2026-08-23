# @getloopscale/loopzero-plugin-forms

Declarative form binding for LoopZero. Glues `zod` + `react-hook-form` + `useAction` (from `@getloopscale/loopzero-react`) into a single `<LoopZeroForm action={actions.X}>` component. Field-level errors from `ActionInputError.fields` map straight into the form via a small adapter; pending state flows through Context.

> **Status:** v0.1.0 (early). Requires JavaScript on the client (no progressive enhancement in v0.1 — see Limitations).

## Install

```bash
pnpm add @getloopscale/loopzero-plugin-forms react-hook-form @hookform/resolvers zod@^4
# Optional (recommended) for the styled <LoopZeroField> tier:
pnpm add @getloopscale/ui
```

Peer-dep matrix:

| Package               | Range                 | Required?                                             |
| --------------------- | --------------------- | ----------------------------------------------------- |
| `react`               | `>=19.0.0`            | yes                                                   |
| `react-hook-form`     | `^7.50.0`             | yes                                                   |
| `@hookform/resolvers` | `^5.0.0`              | yes                                                   |
| `zod`                 | `^3.25.0 \|\| ^4.0.0` | yes (matches `@getloopscale/loopzero-sdk` peer range)               |
| `loopzero`             | `>=0.2.3`             | yes (G3 `__zodSchema` extension)                      |
| `@getloopscale/loopzero-react`      | `>=1.1.0`             | yes (`useAction` hook)                                |
| `@getloopscale/ui`         | `>=0.14.0`            | **optional** (only for the styled `<LoopZeroField>` tier) |

### `zod@^4` is required, and npm refuses without it

Pin zod 4 explicitly. `npm install @getloopscale/loopzero-plugin-forms` on its own **fails** with
`ERESOLVE`, and the reason is a zod major split between two optional-peer chains neither
this package nor npm can reconcile:

| Chain                                                                   | Requires      |
| ----------------------------------------------------------------------- | ------------- |
| `@hookform/resolvers@5` → `@typeschema/main` → `@typeschema/zod@0.14.0` | `zod@^3.23.8` |
| `@getloopscale/loopzero-react@1.1.0` → `@getloopscale/loopzero-sdk@1.9.0`                           | `zod@^4.0.0`  |

npm resolves `zod` to the 3.x ceiling of the first chain and then refuses the second. Both
sides are _optional_ peers and it refuses anyway — which is why `--legacy-peer-deps` works
and pnpm only warns. Naming `zod@^4` at the root resolves it.

The underlying cause is outside this package: `@getloopscale/loopzero-react` has a single published
version pinned to the `@getloopscale/loopzero-sdk@1.x` line, three majors behind current. Tracked in
[#64](https://github.com/getloopscale/loopzero-plugins/issues/64); this note goes away when a
`@getloopscale/loopzero-react` on the current SDK line ships.

## Convention — shared schemas

Author each action's input schema in an **isomorphic** file under `server/actions/schemas/<name>.ts`:

```ts
// server/actions/schemas/save-memory.ts
import { z } from 'zod'
export const schema = z.object({
  conversationId: z.string().min(1),
  content: z.string().min(1),
})
```

Then import it from the action handler:

<!-- doc-example: needs="./schemas/save-memory.js" -->

```ts
// server/actions/save-memory.ts
import { action } from 'loopzero/server'
import { schema } from './schemas/save-memory.js'

export const saveMemory = action()
  .input(schema)
  .handler(async ({ input }) => {
    // persist input.content under input.conversationId
    return { id: 'mem_...' }
  })
  .build()
```

The LoopZero Vite plugin detects the convention and exposes the schema at runtime as `actions.saveMemory.__zodSchema`. `<LoopZeroForm>` reads it to drive RHF's `zodResolver` — no client re-declaration.

## Cookbook 1 — basic form with `<LoopZeroForm.Field>` (styled tier)

<!-- doc-example: needs="@loopzero/actions" -->

```tsx
'use client'
import { actions } from '@loopzero/actions'
import { LoopZeroForm, LoopZeroField, useLoopZeroFieldRegister, useLoopZeroFieldScope } from '@getloopscale/loopzero-plugin-forms'
import { FormField, Input, Button } from '@getloopscale/ui'

// `FormField.Control` clones its DIRECT child to inject `id`, `aria-invalid` and
// `aria-describedby`. So the direct child has to be the real `<Input>`: a component of
// your own in that slot receives those props and drops them, leaving the label pointing
// at an id nothing has and the error announced to nobody (#105). Keep `FormField.Control`
// INSIDE the component that calls the hook.
function ControlForCurrentField() {
  const register = useLoopZeroFieldRegister()
  return (
    <FormField.Control>
      <Input {...register} placeholder="Type something..." />
    </FormField.Control>
  )
}

// `FormField.Error` renders its CHILDREN — it does not read the message from anywhere. Left
// self-closing it shows an empty alert: the field goes `aria-invalid`, the icon appears, and
// the reason the server gave is dropped (#106). `useLoopZeroFieldScope()` is exported for this.
function ErrorForCurrentField() {
  const { error } = useLoopZeroFieldScope()
  return <FormField.Error>{error?.message}</FormField.Error>
}

export default function MemoryPage() {
  return (
    <LoopZeroForm
      action={actions.saveMemory}
      defaultValues={{ conversationId: 'default', content: '' }}
      onSuccess={(data) => console.log('Saved:', data)}
    >
      <input type="hidden" name="conversationId" value="default" readOnly />
      <LoopZeroField name="content">
        <FormField.Label required>Memory</FormField.Label>
        <ControlForCurrentField />
        <ErrorForCurrentField />
      </LoopZeroField>
      <Button type="submit">Save</Button>
    </LoopZeroForm>
  )
}
```

What's happening:

- `<LoopZeroForm action={actions.saveMemory}>` wires `useAction` + RHF `useForm({resolver: zodResolver(actions.saveMemory.__zodSchema)})` + provides Context.
- `<LoopZeroField name="content">` reads RHF state for the field; renders `<FormField invalid={hasError}>` from `@getloopscale/ui`.
- `useLoopZeroFieldRegister()` inside the descendant input pulls RHF's `register` props and spreads them onto the `<Input>`.
- On submit failure with `ActionInputError`, `<FormField.Error/>` populates from `errors.content.message` via the internal adapter.

## Cookbook 2 — pending state via `useLoopZeroFormState`

Submit buttons (and any descendant) read pending/error/data via Context:

```tsx
import { useLoopZeroFormState } from '@getloopscale/loopzero-plugin-forms'
import { Button } from '@getloopscale/ui'

function SubmitButton() {
  const { isPending, isError, error } = useLoopZeroFormState()
  return (
    <>
      {isError && <p role="alert">{error?.message ?? 'Submission failed'}</p>}
      <Button type="submit" disabled={isPending}>
        {isPending ? 'Saving...' : 'Save'}
      </Button>
    </>
  )
}
```

## Cookbook 3 — headless `useLoopZeroField` (no `@getloopscale/ui`)

For consumers who don't use `@getloopscale/ui` (shadcn primitives, MUI, raw HTML):

<!-- doc-example: needs="@loopzero/actions" -->

```tsx
'use client'
import { actions } from '@loopzero/actions'
import { LoopZeroForm, useLoopZeroField } from '@getloopscale/loopzero-plugin-forms'

function MyField({ name, label }: { name: string; label: string }) {
  const field = useLoopZeroField(name)
  return (
    <label>
      {label}
      <input {...field.register} />
      {field.error && <span role="alert">{field.error.message}</span>}
    </label>
  )
}

export default function MyForm() {
  return (
    <LoopZeroForm
      action={actions.saveMemory}
      defaultValues={{ conversationId: 'default', content: '' }}
    >
      <input type="hidden" name="conversationId" value="default" readOnly />
      <MyField name="content" label="Memory content" />
      <button type="submit">Save</button>
    </LoopZeroForm>
  )
}
```

The headless tier has **no `@getloopscale/ui` dependency** — keeps the plugin usable in any React stack.

## Field-error adapter — `applyActionErrorsToForm`

`<LoopZeroForm>` calls this internally on submit failure, but it's exported for advanced use:

```ts
import { applyActionErrorsToForm } from '@getloopscale/loopzero-plugin-forms'
import { useForm } from 'react-hook-form'

const form = useForm()
// After a custom mutation:
applyActionErrorsToForm(form.setError, {
  'user.name': ['Required'],
  'items.0.qty': ['Must be >= 1'],
  '': ['Form-level error'], // root → 'root' per RHF convention
})
// → errors.user.name.message === 'Required'
// → errors.items[0].qty.message === 'Must be >= 1'
// → errors.root.message === 'Form-level error'
```

First message per field wins (HTML5 single `aria-describedby` convention). For multi-message rendering, read `formState.errors[name]` directly.

## Limitations (v0.1)

- **Requires JavaScript on the client.** No progressive-enhancement path in v0.1 — forms will not submit without JS. FormData wire (PE) is targeted for v0.2.
- **No file uploads in v0.1.** `multipart/form-data` deferred to v0.2.
- **No form arrays / wizards.** RHF `useFieldArray` works inside `<LoopZeroForm>` but plugin sub-parts don't ship special UX for it.
- **`<LoopZeroField>` (styled tier) throws at first render if `@getloopscale/ui` is not installed**, not at module import. Use `useLoopZeroField` (headless) when `@getloopscale/ui` is not in the dep tree.
- **Async zod refinements (`.refine(async)`) are stripped client-side.** RHF cannot handle async resolvers cleanly; rely on the server's `ActionInputError` for those.
- **Shared-schema convention is required for `__zodSchema` auto-detection.** If you keep `input: z.object({...})` inline in `defineAction(...)`, `actions.X.__zodSchema` is `undefined` and `<LoopZeroForm>` falls back to no client-side validation (server-side `ActionInputError` still hydrates).

## API surface

| Export                                      | Kind      | Notes                                                                   |
| ------------------------------------------- | --------- | ----------------------------------------------------------------------- |
| `LoopZeroForm`                                  | Component | Root + `Object.assign` sub-part `LoopZeroForm.Field`                        |
| `LoopZeroField`                                 | Component | Styled tier (peer `@getloopscale/ui`); same as `LoopZeroForm.Field`              |
| `useLoopZeroField(name)`                        | Hook      | Headless tier — returns `{value, error, isInvalid, register, setValue}` |
| `useLoopZeroFieldRegister()`                    | Hook      | Inside `<LoopZeroField>` descendants — spread onto your input               |
| `useLoopZeroFieldScope()`                       | Hook      | Inside `<LoopZeroField>` descendants — full field state                     |
| `useLoopZeroFormState()`                        | Hook      | Form-level state (isPending, isSuccess, isError, error, data, reset)    |
| `applyActionErrorsToForm(setError, fields)` | Function  | Pure adapter — maps `ActionInputError.fields` → RHF `setError` calls    |
| `LoopZeroFormContext`                           | Context   | Exported for advanced override                                          |

Plus types: `LoopZeroFormProps`, `LoopZeroFormAction`, `LoopZeroFieldProps`, `UseLoopZeroFieldResult`, `LoopZeroFormContextValue`, `LoopZeroFormErrorLike`, `ActionInputErrorLike`, `SetErrorCallback`.

## Roadmap

- **v0.2** — FormData wire + progressive enhancement, file uploads, `useFieldArray` integration
- **v0.3** — Standard Schema adapter (valibot/arktype alongside zod)

## License

MIT — see [LICENSE](./LICENSE).
