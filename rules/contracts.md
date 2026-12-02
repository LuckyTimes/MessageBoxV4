# Contracts (packages/contracts → `@app/contracts`)

The ONLY code shared between `web` and `api`. It defines the HTTP API shape.

## 1. Content rules

- Contains: Zod schemas for requests/responses/errors and their inferred types. Nothing else.
- NO business logic, NO framework imports (only `zod`), NO environment access, NO side effects.
- One file per resource: `src/notes.ts`, re-exported from `src/index.ts`.
- Schema and type share a name (value + type namespaces):

```ts
export const NoteResponse = z.object({ id: z.uuid(), title: z.string(), createdAt: z.iso.datetime() });
export type NoteResponse = z.infer<typeof NoteResponse>;
```

- Naming: `<Action><Resource>Request`, `<Resource>Response`, `<Resource>ListResponse`, `<Resource>Params`, `<Resource>Query`.
- Dates cross the wire as ISO-8601 strings. Money as integer minor units + currency. IDs as UUID strings.

## 2. Compatibility

- Additive changes (new optional field, new endpoint) are fine.
- Breaking changes (remove/rename field, change type, make optional → required) require a new route version
  (`/api/v2/...`) or an ADR with a migration note. In an MVP with one client, an ADR is enough.
- When apps are split into separate repos: `@app/contracts` is versioned with semver and published to the
  registry; breaking change = major version.

## 3. Build

- Built with `tsc -b` to `dist/` (ESM + `.d.ts`). `api` consumes `dist`; `web` dev uses the `development`
  export condition (source) for fast HMR.
- After changing contracts, run `make check` (it builds contracts first) and restart api (`make restart s=api`).
