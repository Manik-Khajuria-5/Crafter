---
name: react-structure
description: How to split screens, state and data in this Vite and React template. Read before adding a new screen or shared state.
roles: coder, uiExpert, debugger
---

# React structure

- One component per file in `src/components`. Screens go in `src/screens` and are wired in `src/App.tsx`.
- Keep state in the lowest component that needs it. Lift it only when two siblings share it.
- Put shared types in `src/types.ts` and pure helpers in `src/lib`.
- Derive values during render. Do not copy props into state and do not sync state with effects.
- Save user data with one `useLocalStorage` hook in `src/lib`. Validate what you read back, because old data may have another shape.
- Give list items a stable `id`. Never use the array index as a key when items can move.
- Export named components. Keep the props type next to the component.
