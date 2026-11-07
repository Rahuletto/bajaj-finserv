# Full Stack Engineering Challenge
## Bajaj Finserv

### Objective
> Build and host a REST API (POST /bfhl) that accepts an array of node strings, processes hierarchical
relationships, and returns structured insights. Also build a frontend that lets users interact with the API.


### Uses
- NextJS
- Mermaid

For backend we using NextJS's api feature

Hosted on Vercel
https://graph-marban.vercel.app/

### Development

Dependencies are managed with bun (`bun.lock`). Linting and formatting are handled by
oxlint and oxfmt:

- `bun run lint` — lint with oxlint (correctness: error, suspicious: warning)
- `bun run lint:next` — run the previous ESLint setup (kept for compatibility)
- `bun run lint:fix` — apply oxlint autofixes
- `bun run format` — format with oxfmt (print width 100)
- `bun run format:check` — check formatting without writing files
