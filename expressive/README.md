# Expressive profile generator

Adapted from [AlexJamesHQ/AlexJamesHQ](https://github.com/AlexJamesHQ/AlexJamesHQ). The original copyright and MIT license are included in `LICENSE-AlexJamesHQ.txt`. The layout, palette, per-project motifs, and motion in `src/utils/svgBuilder.ts` are customised for Xbibz Official.

`profile.json` is the single source of truth: profile text, links, tech stack, and the selected project repos (with optional description overrides) all live there. Renaming a repo means editing one line in `projects.repos`; `scripts/update_stats.py` skips a missing repo with a warning instead of failing the whole run, and `scripts/generate.ts` deletes stale project cards left behind by a rename.

The workflow `.github/workflows/expressive-profile.yml` refreshes public repository, language, contribution, and streak data every six hours, on manual dispatch, and whenever the generator inputs change. If the contribution service is unavailable, the previous calendar is kept instead of inventing statistics. Language totals count bytes in non-fork public repositories; stars include public forks. Contribution and streak data come from github-contributions-api.jogruber.de and cover the current UTC calendar year.

To regenerate locally from the `expressive` directory, install dependencies with `npm ci`, provide a GitHub token as `GITHUB_TOKEN` to `python3 scripts/update_stats.py`, and run `npm run generate`. Never commit the token. `README.md` at the repo root is generated — do not edit it by hand.
