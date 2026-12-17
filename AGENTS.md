<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:kinotype-knowledge-graph-rules -->

## Mandatory Knowledge Graph Workflow (codebase-memory-mcp + graphify)

These rules are **always on** and apply to every prompt in this repository. Do not skip them.

1. **Before any structural exploration or code edit** — query `codebase-memory-mcp` first instead of blind grep / reading whole files:
   - Start with `list_projects` / `index_status` (project name: derived from `D:\project\kinotype`).
   - Use `search_graph`, `trace_path` (callers/callees), `get_code_snippet`, `get_architecture`, `detect_changes`, and `check_index_coverage`.
   - Use MCP tools when connected; otherwise fall back to the CLI: `codebase-memory-mcp cli <tool> --flag value`.
   - Fall back to grep/file reads only for text-level details or when `check_index_coverage` reports gaps.
2. **Before architectural changes, refactors, or new features** — consult `graphify`:
   - Read `graphify-out/GRAPH_REPORT.md` (subsystems, god nodes).
   - Use `graphify query "<question>"`, `graphify explain "<node>"`, `graphify affected "<node>"`, `graphify path "A" "B"`, `graphify god-nodes` to understand boundaries, hubs, and impact radius.
3. **After structural code changes** (new/moved/deleted files, changed exports or call relationships) — refresh both indexes before finishing:
   - `codebase-memory-mcp cli index_repository --repo-path D:\project\kinotype --mode fast`
   - `graphify update .` (run inside `D:\project\kinotype`)
4. `graphify-out/` and `.codebase-memory/` are local-only artifacts (git-ignored). Never commit them.
5. Still run `pnpm test`, `pnpm typecheck`, `pnpm lint`, and `pnpm build` before committing, and report only verified results.

<!-- END:kinotype-knowledge-graph-rules -->
