<img src="outputs/icon.png" width="96" alt="Tokenpals icon">

# Tokenpals

*Formerly Dot Monitor. Updating keeps your settings and history.*

![Windows build](https://github.com/pil4code/tokenpals/actions/workflows/windows.yml/badge.svg)
[![Latest release](https://img.shields.io/github/v/release/pil4code/tokenpals)](https://github.com/pil4code/tokenpals/releases/latest)

See where your Codex and Claude Code tokens go. Tokenpals reads usage on your Windows PC and gives you a dashboard, a tray summary and optional Discord Rich Presence.

**[Download for Windows x64](https://github.com/pil4code/tokenpals/releases/latest/download/Tokenpals-Setup.exe)** · [Release notes](https://github.com/pil4code/tokenpals/releases/latest) · [Roadmap](ROADMAP.md) · [Report a bug or request a feature](https://github.com/pil4code/tokenpals/issues/new/choose)

[![Codex and Claude together with demo activity](https://github.com/pil4code/tokenpals/releases/download/v2.3.0/overview-both.png)](https://github.com/pil4code/tokenpals/releases/download/v2.3.0/overview-both.png)

| Codex with Dot | Claude with Clawd |
| --- | --- |
| [![Codex overview with demo activity](https://github.com/pil4code/tokenpals/releases/download/v2.3.0/overview-codex.png)](https://github.com/pil4code/tokenpals/releases/download/v2.3.0/overview-codex.png) | [![Claude overview with demo activity](https://github.com/pil4code/tokenpals/releases/download/v2.3.0/overview-claude.png)](https://github.com/pil4code/tokenpals/releases/download/v2.3.0/overview-claude.png) |

## Install

1. Download the installer above. It includes Node.js and installs for your Windows account. The installer is unsigned. A SHA-256 checksum is available on the release page.
2. Run setup and open Tokenpals. Windows needs .NET Framework 4.8 and the [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). Initial indexing can take a minute on a large history.
3. Use **Settings** for sign-in startup, tray behavior, completion alerts, themes and daily update checks. Right-click the Tokenpals icon in the tray for a quick summary or to exit. Quit any previous standalone Discord helper before enabling sharing.

## Switch between Codex, Claude and Both

Use the large buttons at the top. **Codex** shows Dot and **Claude** shows Clawd. The switch changes the mascot, colors, usage, tray summary, Wrapped card and Discord activity, and Tokenpals remembers your choice. Each side keeps its own theme, accent, glow and Discord application ID.

Turn on **Settings → Windows → Switch to the tool I’m using** to change sides automatically. The side with your newest prompt is shown. If you pick a side yourself, it stays until your next prompt.

**Both** adds the two sides together. You get combined totals, a chart split by tool, and a card that shows how Dot and Clawd compare. Discord shows both pals together with combined usage.

Claude usage comes from Claude Code logs on this PC. Chats on claude.ai are not included. Claude Code does not log plan limits, so limit forecasts are only available for Codex.

## Keep your pal on top

Turn on **Compact window** from the tray menu or **Settings** for a small always-on-top window with Dot or Clawd, their status and today’s tokens and estimated cost. Drag it anywhere, double-click it to open the dashboard, or right-click it for options. It remembers its place. In **Both**, it shows both pals.

## Desktop pets

![Dot and Clawd sitting on a window](https://github.com/pil4code/tokenpals/releases/download/v2.3.0/pets.png)

Turn on **Desktop pets** from the tray menu or **Settings** and your pal stands on the taskbar. It works when your tool works, naps after five quiet minutes and celebrates when a task finishes. Click it for today’s usage, double-click it for the dashboard, or drag it and let go to put it on the taskbar or on top of any window. It moves along with the window, drops down when the window is covered or minimized, and hops back when it returns. Pets hide on a monitor that shows a full-screen app.

![Clawd asking for permission, and Dot and Clawd giving a high-five](https://github.com/pil4code/tokenpals/releases/download/v2.3.0/friends.png)

Stroke your pal with the mouse for hearts, or throw it. In **Both**, Dot and Clawd chat, high-five and nap side by side when they sit close together.

**When a tool needs you**, its pal waves and says so. Click it to go to that window. This works when Claude Code asks for permission or has a question, and when Codex has a question. Codex does not log permission requests, so those are not shown. Without pets you get a Windows notification. Turn it off with **Settings → Windows → Tell me when a tool needs me**.

## Levels and wardrobe

[![Wardrobe with levels, hats and laptops](https://github.com/pil4code/tokenpals/releases/download/v2.3.0/wardrobe.png)](https://github.com/pil4code/tokenpals/releases/download/v2.3.0/wardrobe.png)

Each pal levels up from the days you use its tool. An active day gives 10 XP, plus up to 10 more for your streak. Tokens don’t count, so spending more never helps. Levels unlock hats, laptops and dashboard backgrounds in **Settings**, from a cap at level 2 to deep space at level 11. Hats and laptops also show on the desktop pets and compact window, but not on Discord. Pals dress up for Halloween, December and New Year on their own, unless you turn off **Seasonal outfits**.

## Explore

| [Insights](https://github.com/pil4code/tokenpals/releases/download/v2.3.0/insights-codex.png) | [Discord](https://github.com/pil4code/tokenpals/releases/download/v2.3.0/discord-both.png) |
| --- | --- |
| ![Insights preview for Codex](https://github.com/pil4code/tokenpals/releases/download/v2.3.0/insights-codex.png) | ![Discord preview for Codex and Claude together](https://github.com/pil4code/tokenpals/releases/download/v2.3.0/discord-both.png) |
| Compare projects, models, reasoning levels and hourly activity. See your busiest day, unlocked milestones and estimated cache savings. | Choose cards and captions, preview each state, set a rotation interval and hide activity when idle. |

Screenshots use synthetic data. Calendar comparisons show the current partial day, week or month against the previous full period. The monthly projection extrapolates from the current month’s pace. Folder names are grouped locally. Identical folder names share one row.

## Share with Discord

Create an application named Codex in the [Discord Developer Portal](https://discord.com/developers/applications). In Tokenpals open **Discord**, paste the public application ID, choose your cards, enable sharing and save. Keep Discord desktop running. No client secret or bot token is needed.

Claude usage shares through the same application and appears as Claude. You can also save a separate application ID while **Claude** is selected.

| Working | Thinking | Ready |
| --- | --- | --- |
| ![Dot working](outputs/working.gif) | ![Dot thinking](outputs/thinking.gif) | ![Dot resting](outputs/ready.gif) |

| Working | Thinking | Ready |
| --- | --- | --- |
| ![Clawd working](outputs/clawd-working.gif) | ![Clawd thinking](outputs/clawd-thinking.gif) | ![Clawd resting](outputs/clawd-ready.gif) |

This independent community project has no affiliation with OpenAI, Anthropic or Discord.

## Build from source

1. Install [Node.js 24 LTS](https://nodejs.org/), the [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) and .NET Framework 4.8. Codex or Claude Code needs to have run locally for activity to appear.
2. [Download the source ZIP](https://github.com/pil4code/tokenpals/archive/refs/heads/main.zip), extract it and open Windows PowerShell in the folder containing `build.ps1`. Review the script, then run `powershell -ExecutionPolicy Bypass -File .\build.ps1`. It downloads a pinned WebView2 SDK from NuGet, checks its SHA-256 digest, creates local settings and compiles the desktop app. Close Tokenpals before rebuilding.
3. Open **outputs/Tokenpals.exe**. The desktop app runs a local Node process and displays the dashboard in WebView2.

To package the installer, install Inno Setup and run `powershell -ExecutionPolicy Bypass -File .\package.ps1 -Compiler 'path\to\ISCC.exe'`. The script starts the packaged app once to test it. It expects a Windows Node distribution with its LICENSE next to node.exe.

## Data and privacy

The dashboard reads local Codex sessions and archives, including compressed logs, from CODEX_HOME or the current user's .codex directory. It caches summaries of current and archived logs under LocalAppData/DotMonitor, with folder labels, model names and hashed file names but no prompt text. Claude Code logs are read from CLAUDE_CONFIG_DIR or the current user's .claude directory. The status files in its sessions folder show when a session is waiting for you. Claude Code deletes old logs, so numeric totals, folder labels and hashed file names are kept in the same cache. The calendar uses local dates. Account totals can differ. An optional ignored profile-record.json beside the executable accepts a numeric longestStreak field for a manually saved profile record.

Discord sharing is off on new installs. Project names, prompts and source code stay local. Automatic update checks contact GitHub for release metadata and can be disabled. Installing an update requires approval and a matching GitHub asset checksum. Settings stay beside the executable. Uninstalling may leave settings and local caches on disk.

Claude costs use the [standard Claude API prices](https://platform.claude.com/docs/en/about-claude/pricing) for each model, including cache writes and reads. Codex costs use [GPT-6.3 Astra standard API rates](https://developers.openai.com/api/docs/models/gpt-6.3-astra) across all models as an estimate. They do not reflect subscription charges. Discord receives rotating aggregate usage stats, the model, reasoning effort, status, timer and public animation URLs when the helper runs. Keep your settings.json private.

## Development

- Run `node work/check.cjs` for pricing and simulated Discord checks.
- Run `node work/test-app.cjs` for an isolated settings and analytics test. Run `node work/test-data.cjs` for damaged files and unusual log lines. Run `node outputs/monitor.cjs --test` for local history validation. This writes an ignored usage sample. Run `node work/render.cjs` with Chrome installed for a synthetic preview. Add a tab and `claude` for the Claude side, such as `node work/render.cjs overview claude`.
- Regenerate artwork with `python work/dot.py` and `python work/clawd.py`, then `python work/pals.py` for the dashboard, pets and wardrobe, `python work/duo.py` for the shared Discord animations and `python work/icon.py` for the app icon, from the repository root with Pillow installed.

## License and artwork

The [MIT license](LICENSE) covers the project code and documentation. Dot pixel animations were created for pil4code’s Tokenpals with Codex, based on the ChatGPT Dot avatar. The app icon shows Dot and Clawd and was drawn for this project with Claude. The artwork is credited separately and excluded from the MIT grant. The Clawd animations are fan art of Anthropic's Claude Code mascot, drawn for this project with Claude, and are also excluded from the MIT grant. You can use the bundled artwork when running Tokenpals. Third-party components retain their own licenses.
## Weekly cards and usage forecasts

Press **Ctrl + Shift + F9** anywhere while Tokenpals is running to bring it forward. Press again while focused to hide it in the tray. **Settings → Windows → Global shortcut** lets you choose Ctrl + Shift with F6 through F11 or turn it off. Changes save immediately for your Windows user. If another app owns a key, your previous binding stays active.

Single-click the Windows tray icon for live totals and Discord status. Double-click to open the dashboard or right-click for the menu. In **Settings**, preview and save Dot's dashboard color. Mint unlocks after one prompt, Rose after 100, Solar after a seven-day streak and Nova after one billion tokens. Unlocks follow available history.

Open **Wrapped** to save a PNG for the most recent seven local calendar days, including today. Review the top model and estimated cost before sharing. The GitHub SVG shows only the date, weekly tokens, prompts, active days and relative daily bars.

Add `tokenpals.svg` to your GitHub profile repository and put `![Codex activity](./tokenpals.svg)` in its README. For automatic local refreshes, schedule this PowerShell command (use `Programs\Dot Monitor` if you first installed it under that name) in Windows Task Scheduler with your profile checkout as the working directory. It replaces `tokenpals.svg` there. Review and push changes to publish them.

```powershell
$app = Join-Path $env:LOCALAPPDATA 'Programs\Tokenpals'
& "$app\node.exe" "$app\monitor.cjs" --profile
```

Add `--claude` to the command for a Claude card.

**Insights** estimates when each logged Codex limit might run out assuming the observed pace continues. Missing readings, stale samples and expired windows cannot give a reliable ETA. A changing workload or reset can change the estimate.
