# The events Worker

Cloudflare Web Analytics counts page loads and nothing else, so it cannot say who tried the ant game, opened a Learn quest, downloaded the résumé or started a message. This Worker is the second channel. The site posts a tiny event, the Worker writes it to a Workers Analytics Engine dataset, and the deploy pulls the totals into the same snapshot that fills the status bar. The page at /analytics (type *analytics* in the terminal) draws them.

Nothing here identifies a visitor. There is no cookie, no stored identifier, and the Worker keeps only the event name, a short label and the page path.

## What gets sent

| Event | Fires when |
|---|---|
| ant_open | the Nest panel opens |
| quest_open, quest_stop | a Learn quest opens, a stop is finished |
| map_zoom | the Learn map is zoomed with the wheel, once per visit |
| contact_reason, contact_send | a reason is picked on Contact, a message is started |
| mail_click, resume_download, outbound | an email link, a PDF or an outside link is clicked |

Any element with data-track="name" or data-track="name:label" counts its clicks too. A link carrying ?from=linkedin tags every event of that visit with the source.

## Deploy, once

You need a Cloudflare account that already hosts the site's Web Analytics.

```bash
cd workers/events
bunx wrangler login
bunx wrangler deploy
```

Deploy prints the Worker address. Two edits finish the wiring:

1. In scripts/events.js, set ENDPOINT to that address plus /e, for example https://portfolio-events.your-name.workers.dev/e. Commit it.
2. Add Analytics Engine read access to the token behind CF_ANALYTICS_TOKEN, which today only has Account Analytics read. The deploy reads the dataset with the SQL API.

Check it by hand:

```bash
curl -s https://portfolio-events.your-name.workers.dev/        # prints ok
curl -s -X POST -H "Origin: https://portfolio.tjakoen.com" \
  -d '{"e":"ant_open","p":"/"}' -i https://portfolio-events.your-name.workers.dev/e   # 204
```

The first real event creates the dataset. The next deploy pulls it; until then /analytics says no events yet.

## Limits worth knowing

- Analytics Engine samples under heavy load, so every count is a sum of the sample interval, never a row count. At this site's traffic that is exact in practice.
- Totals update at deploy time, like the status bar. This is a daily picture, not a live feed.
- ALLOWED_ORIGINS in wrangler.toml decides who may post. A browser that is not on the list gets a 403.
- Ad blockers that drop the endpoint make the numbers an undercount, the same caveat the page view beacon carries.
