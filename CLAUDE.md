# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Claude Powerline is a zero-dependency TypeScript CLI tool that renders a vim-style statusline for Claude Code. It reads JSON hook data from stdin (via Claude Code's `PreToolUse` hook), parses transcript files to calculate usage metrics, and outputs an ANSI-colored statusline to stdout.

## Common Commands

```bash
# Build
npm run build        # Production build (outputs to dist/)
npm run dev          # Watch mode for development

# Testing
npm test             # Run all tests
npm run test:watch   # Watch mode
npm run test:coverage  # Coverage report

# Linting
npm run lint         # Check code style
npm run lint:fix     # Auto-fix issues

# Manual testing (requires hook data input)
echo '{"session_id":"test","workspace":{"project_dir":"/path"},"model":{"id":"claude-3-5-sonnet","display_name":"Claude"}}' | node dist/index.js
```

## Architecture

### Data Flow

```
stdin (ClaudeHookData) -> index.ts -> PowerlineRenderer -> Segment Providers
                                           |
                        Parse transcripts -> Calculate metrics -> Render output -> stdout
```

### Key Components

**`src/index.ts`** - Entry point. Reads JSON from stdin, parses CLI args, invokes renderer.

**`src/powerline.ts`** - Core orchestrator (`PowerlineRenderer`). Coordinates providers, handles layout (auto-wrap/multi-line), applies themes.

**`src/segments/`** - Modular data providers:
- `session.ts` - Current session usage from transcript files
- `block.ts` - 5-hour billing window usage
- `today.ts` - Daily usage with caching
- `context.ts` - Context window percentage from hook data
- `metrics.ts` - Performance metrics (response time, lines changed)
- `git.ts` - Git status via shell commands
- `tmux.ts` - Tmux session detection
- `renderer.ts` - Formats each segment into ANSI-colored output

**`src/utils/claude.ts`** - Core utilities:
- `getClaudePaths()` - Resolves `~/.claude` or `~/.config/claude`
- `findTranscriptFile()` - Locates session `.jsonl` files in projects/
- `findAgentTranscripts()` - Finds agent-*.jsonl files
- `loadEntriesFromProjects()` - Loads and deduplicates entries across all projects
- `parseJsonlFile()` - Parses JSONL, uses streaming for files >1MB

**`src/config/loader.ts`** - Configuration merging with priority: CLI flags > env vars > config files > defaults. Supports project-level (`./.claude-powerline.json`), user-level (`~/.claude/claude-powerline.json`), and XDG paths.

**`src/themes/`** - Theme definitions. Each theme exports 3 variants: truecolor, ansi256, ansi (16-color).

### Design Patterns

**Lazy Provider Initialization** - Providers are instantiated as private getters in `PowerlineRenderer` to avoid initialization overhead when segments are disabled.

**Provider Pattern** - Each segment type has a corresponding Provider class that fetches raw data (e.g., `UsageProvider.getUsageInfo()`), while `SegmentRenderer` handles formatting.

**Deep Merge Configuration** - `deepMerge()` in `loader.ts` recursively merges user config with defaults, preserving nested structures.

**Deterministic Deduplication** - `loadEntriesFromProjects()` sorts entries by timestamp before deduplication to prevent race conditions from parallel file loading.

### Color System

Colors are converted dynamically based on terminal capability detection (`getColorSupport()` in `utils/colors.ts`):
- `truecolor` - Hex escape sequences (e.g., `\x1b[38;2;R;G;Bm`)
- `ansi256` - 256-color mode
- `ansi` - 16-color basic mode
- `none` - No colors (respects `NO_COLOR` env var)

Themes define colors as hex in `SegmentColor` type. The `getTheme()` function selects the appropriate variant based on `colorCompatibility` config or `COLORTERM` env var.

### Performance Considerations

- `today` segment is slowest (~250ms) due to parsing all daily transcripts. Uses `cache.ts` for subsequent calls.
- `git` segment spawns `git` commands each time (no caching) for fresh data.
- Large transcript files (>1MB) use streaming parser to avoid memory issues.

### Code Style

- **No runtime dependencies** - Use only Node.js built-in modules (`node:fs`, `node:path`, `node:process`, etc.)
- **TypeScript strict mode** - All interfaces are explicitly typed
- **Async/await** - File I/O and subprocess execution use promises
- **Error handling** - Providers return `null` on failure rather than throwing; debug output via `debug()` utility (enabled with `CLAUDE_POWERLINE_DEBUG=1`)
