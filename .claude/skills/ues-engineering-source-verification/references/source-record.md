# Source and assumption records

Put the record next to its use: in the item's report in `prototype/docs/`, with a short pointer comment in the code. Do not change governance registers for this.

## Source record
```
Claim:        one sentence
Value/unit:   … (conditions: …; valid range: …)
Source:       author or organisation, title, edition/date, page or section, link
Opened on:    YYYY-MM-DD   (by reading the source itself: yes/no)
Second check: source or "none found"
Class:        A | B | C, and why
Used in:      file and symbol
```

## Assumption record
```
Assumption:   …
Reason:       why it is needed and what was not found
Effect:       what in the app depends on it
Class:        C
Replace when: which source or decision would settle it
```

## Code comment
```js
// Class B. Source: <short reference>, see docs/<report>.md §<n>. Valid for <range>.
// ILLUSTRATIVE (Class C): placeholder, not taken from a source.
```

## Copyright
Record facts and a reference. Do not copy tables, figures or long passages from standards or manuals, even when they are easy to find online.
