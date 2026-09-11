---
name: responsive-layout
description: Layouts that work from a 360 px phone to a wide desktop. Read before building page layout, navigation or tables.
roles: uiExpert, coder
---

# Responsive layout

- Start with the phone layout and add `sm:`, `md:` and `lg:` changes on top.
- Use flex for one direction and grid for two. Use `gap`, not margins, between siblings.
- Add `min-w-0` to flex children that hold long text, then `truncate` or let it wrap.
- The page never scrolls sideways. Wide tables and code scroll inside their own container.
- Touch targets are at least 44 px tall.
- On a phone, move side navigation to a bottom bar or a menu button.
- Limit content width with `max-w-*` and center it with `mx-auto`.
