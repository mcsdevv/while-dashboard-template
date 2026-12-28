# While Dashboard

Bidirectional, real-time sync between Notion calendar databases and Google Calendar.

## Quick Start

1. Copy `.env.example` to `.env.local` and set your environment variables (including your Upstash Redis `KV_REST_API_URL` / `KV_REST_API_TOKEN`)
2. Install dependencies and build: `pnpm install && pnpm build`
3. Start the app: `pnpm start`
4. Complete setup wizard at `/setup`
5. Schedule the cron endpoints below with your server's scheduler, then start syncing!

## Prerequisites

- **Google Cloud Project** with Calendar API enabled ([Guide](https://while.so/docs/setup/google))
- **Notion Integration** ([Guide](https://while.so/docs/setup/notion))
- **Redis storage** (an [Upstash](https://upstash.com) database for sync state and settings)

## Local Development

```bash
# Install dependencies
pnpm install

# Copy environment template
cp .env.example .env.local

# Start dev server
pnpm dev
```

## Environment Variables

See `.env.example` for all configuration options.

| Variable | Required | Description |
|----------|----------|-------------|
| `GOOGLE_CLIENT_ID` | Yes | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Yes | Google OAuth client secret |
| `NEXTAUTH_SECRET` | Yes | Session encryption key |
| `AUTHORIZED_EMAILS` | Yes | Allowed email patterns (e.g., `*@company.com`) |
| `CRON_SECRET` | Yes | Shared secret for cron jobs (`openssl rand -base64 32`) |
| `SETTINGS_ENCRYPTION_KEY` | Recommended | 32-byte base64 key for credential encryption (`openssl rand -base64 32`) |

## Scheduled jobs

Point your server's scheduler (cron, systemd timer, etc.) at these endpoints daily, with header `Authorization: Bearer $CRON_SECRET`:

- `03:00` — `/api/cron/sync-notion` (fallback sync)
- `12:00` — `/api/cron/renew-webhook` (Google webhook renewal)

## Documentation

Full documentation: [while.so/docs](https://while.so/docs)

## License

MIT License - see [LICENSE](LICENSE) for details.

---

*This is a standalone deployment template. For the full monorepo with marketing site and development tools, see [github.com/mcsdevv/while](https://github.com/mcsdevv/while).*
