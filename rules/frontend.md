# Frontend (apps/web, React 19 + Vite 8)

Templates: `templates/patterns/frontend-feature/`.

## 1. Layers (Feature-Sliced Design, simplified)

| Layer       | Purpose                                         | May import                       |
|-------------|-------------------------------------------------|----------------------------------|
| `app/`      | providers, router, error boundary, global CSS   | pages, features, shared          |
| `pages/`    | one folder per route, composes features         | features, shared                 |
| `features/` | a user capability: UI + hooks + api calls       | shared, `@app/contracts`         |
| `shared/`   | api client, ui primitives, lib, config          | `@app/contracts` only            |

- Each `pages/<x>/`, `features/<x>/` and `shared/<segment>/` (`api`, `ui`, `lib`, `config`) has `index.ts` = public API.
  Import via `#pages/<x>`, `#features/<x>`, `#shared/<segment>` — never deeper (lint-enforced).
- Inside a slice use relative imports (`../model/use-x`). `app/` imports pages via `#pages/<x>`.
- Feature → feature imports are forbidden. Need shared logic → move it down to `shared/` (only if truly generic)
  or compose both features in the page.
- Aliases are Node subpath imports from `apps/web/package.json#imports` (no tsconfig `paths`).
- CSS Modules: `import styles from './X.module.css'` (the only allowed default import style); `styles.name`.

Feature folder:

```
features/create-note/
├── index.ts                 # export { CreateNoteForm } from './ui/CreateNoteForm';
├── ui/CreateNoteForm.tsx
├── model/use-create-note.ts # TanStack Query mutation/query hooks
└── api/create-note.ts       # calls shared/api client, parses response with contract schema
```

## 2. Components

- Function components only. One exported component per file; file name = component name.
- Props: `type <Name>Props = { ... }`, destructure in signature. No `React.FC`.
- Components are presentational by default; data access lives in `model/` hooks.
- No business rules in components. Derive values instead of syncing state with effects.
- `useEffect` only for synchronizing with external systems — never for data fetching or derived state.
- Keys: stable ids, never array index for dynamic lists.
- Accessibility: semantic elements (`button`, `label`, `form`), every input has a label.

## 3. State

| Kind                 | Tool                                 |
|----------------------|--------------------------------------|
| Server state         | TanStack Query (`useQuery`, `useMutation`) |
| URL state            | router search params                 |
| Local UI state       | `useState` / `useReducer`            |
| Cross-page app state | React context in `app/` (rare, ADR)  |

No Redux/Zustand/MobX without an ADR.

## 4. API access

- Only `shared/api/http-client.ts` calls `fetch`. Base URL from `import.meta.env.VITE_API_URL` (default `/api`).
- Every response is parsed with the matching Zod schema from `@app/contracts` — never trust `as`.
- Query keys: `['notes', 'list', params]` style, defined next to the hook as a `const` factory.

## 5. Styling

- CSS Modules (`Component.module.css`) next to the component. No CSS-in-JS, no UI framework without an ADR.
- Design tokens as CSS custom properties in `app/styles/tokens.css`.

## 6. Env and build

- Only `VITE_*` variables reach the browser; never put secrets there.
- Dev server runs in Docker on `0.0.0.0:5173`, proxies `/api` → `http://api:3000`.
- `server.allowedHosts` includes `.trycloudflare.com` so the demo tunnel works (Vite blocks unknown hosts).

## 7. Forbidden in apps/web

Importing anything from `apps/api`, `fetch` outside `shared/api`, `any`, default exports, feature→feature imports,
`dangerouslySetInnerHTML` without sanitization and an ADR, `localStorage` for tokens.
