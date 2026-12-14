# Cutoff

Cutoff lets Grade 12 students see what averages Ontario applicants received offers with in the 2025–26 cycle. Enter your Top 6 average and every program shows whether you're above the median, within the range, or a reach. Search by program or school, save a shortlist, and share your results with a link. The numbers are self-reported by students and unofficial, so always check each university's own requirements.

## Open source code, private data
The code is MIT licensed (see `LICENSE`). The real dataset is **not** in this repo and is not licensed for reuse. It lives in Cloudflare KV and the server function reads it from there. Without it, the site runs on made-up sample data (`src/data.sample.json`), so you can still run and modify the code.

The function (`functions/api/programs.js`) returns rounded numbers only, hides numbers for programs with fewer than 3 offers, limits a search to 96 results, and rate limits each visitor. This slows copying but cannot make it impossible, because anything shown on screen can be copied by hand.

## Deploy on Cloudflare Pages (free)
1. Cloudflare dashboard, Workers & Pages, Create, Pages, Connect to Git, choose this repo. Build command: empty. Build output directory: `public`.
2. Create a KV namespace (Storage & Databases, KV) and name it `cutoff-data`.
3. In your Pages project, Settings, Bindings, add a KV namespace binding named `PROGRAMS` pointing to it. Redeploy.
4. Upload the real data from your own computer: `npx wrangler kv key put --namespace-id=YOUR_NAMESPACE_ID data --path=private-data.json --remote`
5. Security, WAF, Rate limiting rules: add a rule for `/api/*` (for example 30 requests per 10 seconds per IP, then block).

Do not use Netlify Drop or GitHub Pages. They only host static files, so the function would not run.

## Updating the data
Put a new CSV export next to `build_data.py` as `data.csv`, run `pip install pandas numpy`, then `python3 build_data.py`. Upload the new `src/data.json` to KV (step 4, using that file). Never commit the CSV or `src/data.json`.

## Credit
Data comes from a student-run admissions spreadsheet. Add a credit and link here.
