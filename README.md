# PH Money Trail

An independent project. Not a government website.

PH Money Trail follows the budget of a Philippine government office: how much the office got, how much it spent, who received it, and what it built.
It reads public records only.

The full README arrives with the last step of the first version. See `docs/decisions.md` for what the checks found.

## Push checker

Turn the hook on once after you clone the repository:

```bash
git config core.hooksPath .githooks
```

The hook runs `bun run ci` before each push. A failed step stops the push.
