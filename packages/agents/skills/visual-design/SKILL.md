---
name: visual-design
description: Colour, type and spacing choices that make an app look designed. Read before styling a screen or picking a theme.
roles: uiExpert
---

# Visual design

## Set the theme first
- Define colours as CSS variables in `src/index.css` and use them through Tailwind. Never scatter raw hex values in components.
- You need a background, a surface, text, muted text, a border, one accent and a danger colour. One accent is enough.
- Tint the greys slightly towards the accent so the screen feels like one family.
- Text needs a contrast of at least 4.5 to 1, and large text 3 to 1.

## Type
- Use at most two font families and four sizes per screen. Show rank with weight and colour before size.
- Keep text lines under 70 characters. Use tabular numbers wherever digits line up.

## Space
- Use the Tailwind scale only. Put more space between groups than inside them.
- Choose one corner radius and one shadow style and use them everywhere.

## Content
- Write real labels and realistic sample data that fits the app's subject. Never use lorem ipsum.
- Every list needs an empty state that tells the user what to do next.

## Avoid
- Purple gradients, glass cards and emoji used as icons, unless the user asks for them.
- Centering everything, or boxing every element in its own card.
