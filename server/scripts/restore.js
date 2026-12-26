// Runs the nightly restore now, on the Worker that `pnpm dev` started. The
// dev script starts wrangler with --test-scheduled, which lets this URL
// call the Worker's scheduled handler, as the cron trigger does in
// production. The result shows in the terminal of `pnpm dev`.
const url = 'http://localhost:8787/cdn-cgi/handler/scheduled?cron=5+0+*+*+*'

try {
  const response = await fetch(url)
  if (!response.ok) {
    console.error(`The Worker answered ${response.status}.`)
    process.exitCode = 1
  } else {
    console.log('Restore ran. See the terminal of `pnpm dev` for the result.')
  }
} catch {
  console.error('The Worker is not running. Start it with `pnpm dev` first.')
  process.exitCode = 1
}
