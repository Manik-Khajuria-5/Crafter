---
name: forms
description: Accessible form inputs, validation and submit states. Read before building anything the user types into.
roles: coder, uiExpert
---

# Forms

- Use a real `form` with `onSubmit`, so Enter works. Call `preventDefault`.
- Every input has a visible `label`. A placeholder is not a label.
- Validate on submit, then on change once an error is showing.
- Put the error under its field, link it with `aria-describedby` and set `aria-invalid`.
- Disable the submit button only while saving, and change its text to say so.
- Keep what the user typed when saving fails.
- Pick the input type that fits: `email`, `number`, `date`, `tel`.
