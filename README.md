<div align="center">

# ⏏️ pi-double-esc

**Prevent accidental Escape aborts in [pi](https://github.com/earendil-works/pi-coding-agent)**

_Require a second Escape press within 500ms to confirm any abort action._

[![pi extension](https://img.shields.io/badge/pi-extension-blueviolet)](https://github.com/earendil-works/pi-coding-agent)
[![license](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

<img alt="double-esc hint" src="./media/esc.jpg" width="800">

</div>

---

## What It Does

When the LLM is streaming a response:

- **First Escape press**: Shows an `esc again to abort` hint on the editor border — does **not** abort
- **Second Escape** within the debounce window: Actually aborts the streaming response
- If the debounce window expires, the hint clears and escape resets

When the LLM is **not** streaming, Escape works normally (immediate) — no debounce applied. Autocomplete dismissal always works on a single Escape.

## Installation

### Option 1: Install via pi package (Recommended)

Install directly from GitHub as a pi package:

```bash
pi install https://github.com/monotykamary/pi-double-esc@main
```

Or add to your `settings.json`:

```json
{
  "packages": [
    "https://github.com/monotykamary/pi-double-esc@main"
  ]
}
```

### Option 2: Global Installation

Copy the extension to pi's global extensions directory:

```bash
cp double-esc.ts ~/.pi/agent/extensions/
```

### Option 3: Project-Local Installation

Copy to your project's `.pi/extensions/` directory:

```bash
mkdir -p .pi/extensions
cp double-esc.ts .pi/extensions/
```

### Option 4: Quick Test

```bash
pi -e ./double-esc.ts
```

## Configuration

Set the `PI_DOUBLE_ESC_MS` environment variable to change the debounce timeout (default: 1500ms):

```bash
PI_DOUBLE_ESC_MS=2000 pi
```

## How It Works

The extension decorates pi's current editor instead of replacing it:

1. At each session start, after every extension's `session_start` handler has run, it reads the current editor factory with `ctx.ui.getEditorComponent()`.
2. It creates that editor, or a `CustomEditor` when no extension installed one.
3. It decorates the editor's input and render methods with double-Escape behavior.
4. While streaming, the first Escape shows a visual hint and starts a debounce timer.
5. A second Escape within the window passes Escape to the current editor, which aborts the response.
6. Any other keypress or timeout expiry dismisses the hint.

This design preserves behavior from other editor extensions, whether they load before or after `pi-double-esc`. The debounce logic lives in `src/double-esc-logic.ts` as pure functions for testability.

## Development

```bash
npm install          # install dev dependencies
npm test            # run tests
npm run typecheck   # type check
npm run lint:dead   # check for unused exports
```

## License

MIT

## Pi 1.0 compatibility (1.0.16)

Tested against Pi **1.3.0** with exact SDK development pins and wildcard host peers.
Editor composition, autocomplete Escape, timer cleanup and shutdown restoration remain intact.

Run `bun run test:host` for the offline real-host regression. Set `PI1_HOST_PACKAGE` to an installed Pi package directory and `PI1_HOST_ENTRY=bundle` to test its bundled CLI runtime.

## Pi 0.99 compatibility (1.0.15)

Preserves single-Escape autocomplete dismissal, restores editor methods/factories and clears debounce timers on shutdown. Non-TUI sessions are untouched; cached render output is not mutated.

Tested with Pi 0.99.0. Host-provided Pi packages are wildcard peers, not bundled dependencies; development uses exact 0.99.0 versions.
