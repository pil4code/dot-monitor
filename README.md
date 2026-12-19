# Dot Monitor

![Dot working](outputs/working.gif) ![Dot thinking](outputs/thinking.gif) ![Dot resting](outputs/ready.gif)

A Windows desktop dashboard and optional Discord Rich Presence companion for Codex. Track token volume, estimated API cost, coding time, edits, daily activity and streaks. Dot changes animation as you work.

## Run on Windows x64

1. Install Node.js 22.23 or newer with Zstandard support, the Microsoft Edge WebView2 Runtime and .NET Framework 4.8.
2. From this repository in Windows PowerShell run `.\build.ps1`. The script downloads a pinned WebView2 SDK from NuGet, checks its SHA-256 digest, creates local settings and compiles the desktop app. Close Dot Monitor before rebuilding.
3. Open **outputs/Dot Monitor.exe**. The desktop app runs a local Node process and displays the dashboard in WebView2.

For optional Discord sharing, start Discord desktop and run **outputs/Start.cmd**. Supply a public Discord Application ID from the [Developer Portal](https://discord.com/developers/applications). Never enter a secret. To run silently at sign-in after setup, put a shortcut to node.exe in your Windows Startup folder with the absolute path to presence.cjs in quotes followed by --background as its arguments.

## Data and privacy

The dashboard reads local Codex sessions and archives, including compressed logs, from CODEX_HOME or the current user's .codex directory. It caches archive summaries under LocalAppData/DotMonitor. The calendar uses local dates. Account totals can differ. An optional ignored outputs/profile-record.json accepts a numeric longestStreak field for a manually saved profile record.

Costs use [GPT-6.3 Astra standard API rates](https://developers.openai.com/api/docs/models/gpt-6.3-astra) across all models as an estimate. They do not reflect subscription charges. Discord receives rotating aggregate usage stats, the model, reasoning effort, status, timer and public animation URLs when the helper runs. Keep your settings.json private.

## Development

- Run `node work/check.cjs` for pricing and simulated Discord checks.
- Run `node outputs/monitor.cjs --test` for local history validation. This writes an ignored usage sample. Run `node work/render.cjs` with Chrome installed to preview it locally.
- Regenerate artwork with `python work/dot.py` from the repository root with Pillow installed.
