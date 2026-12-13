**[Русский](README.md) | English**

> **Fork** [chizhikovnikita/orca-plugin-agent-profiles](https://github.com/chizhikovnikita/orca-plugin-agent-profiles), derived from [eRom/orca-plugin-agent-profiles](https://github.com/eRom/orca-plugin-agent-profiles). For a reviewed revision, follow the [installation and verification guide](docs/security/SECURE_INSTALLATION.md). Replace `<reviewed-40-hex-commit>` with the full approved SHA.
> [Security audit and remaining risks](docs/security/ORCA_PLUGINS_SECURITY_AUDIT.md) · [SBOM](docs/security/sbom/bom.cdx.json)

# Agent Profiles

[Русский README](README.md) · [Localization guide](LOCALIZATION.en.md)

**Launch Orca's coding agents with saved profiles: model, effort, extra arguments and, for Claude, a third-party provider such as Ollama or OpenRouter.**

![Orca](https://img.shields.io/badge/Orca-%E2%89%A51.4.259-blue) ![macOS and Windows](https://img.shields.io/badge/platform-macOS%20%7C%20Windows-lightgrey) ![License: MIT](https://img.shields.io/badge/license-MIT-green)

[Install](#install) · [Features](#features) · [Language](#interface-language) · [Routing](#how-routing-works) · [Access](#what-it-can-access) · [Limits](#requirements-and-limits) · [Development](#development)

![The Agents panel: one group per enabled agent, each profile showing its model, effort and provider, beside the command a Claude profile launches through Ollama](media/cover.png)

Orca lets you pick an agent, but every launch starts from the same command. Agent Profiles adds an **Agents** panel where each agent you enabled in Orca gets its own group of profiles: *Opus on high effort*, *DeepSeek through Ollama*, *Codex with a custom config*. Select ▷ to launch a profile in the active workspace. Profiles with providers show a confirmation first.

## Install

Open **Settings → Plugins → Add plugin → From a Git URL** and paste `https://github.com/chizhikovnikita/orca-plugin-agent-profiles.git#<reviewed-40-hex-commit>`.

Or from the command line:

```sh
orca plugin install 'https://github.com/chizhikovnikita/orca-plugin-agent-profiles.git#<reviewed-40-hex-commit>'
```

Orca shows the access the plugin asks for (see [What it can access](#what-it-can-access)) and enables it once you approve. The panel then appears in the right sidebar under the robot icon.

## Features

- **One group per enabled agent**, sorted alphabetically. A chevron collapses or expands a group, and the collapsed state is remembered across Orca restarts. The groups follow Orca's theme, custom themes included.
- **Profiles** show an avatar or a monogram, the name, a "model · effort · provider" summary, and a badge on the last profile launched. ▷ launches, ✎ edits.
- **The form adapts to the agent**: model and effort fields appear only when the agent accepts them (Claude, Codex, Grok, Antigravity, Pi, CodeBuddy and others), extra arguments always.
- **Providers for Claude**: a base URL, a token and extra environment variables, shared between profiles. Any Anthropic-compatible endpoint works (Ollama, OpenRouter, a local gateway).
- **Favorites in the status bar**: ☆ pins up to five profiles. Launch a favorite without a provider from its status bar item or the corresponding *Agents: launch favorite* command. A favorite whose agent you disable in Orca keeps its slot. Enable the agent again to unpin it.
- **Relaunch the last profile** without a provider with `Mod+Alt+L` or *Agents: relaunch last profile*. For a profile with a provider, use the confirmation in the Agents panel.
- **Avatars**: bundled agent icons and model brand icons, picked in the profile form.

## Interface language

Agent Profiles starts in Russian. Before you select a language, a French Orca interface still opens the panel in French. After changing Orca’s language, reopen the panel to apply that automatic choice.

Choose **Русский** or **English** at the top of the panel. The explicit choice applies immediately and survives reopening the panel, restarting Orca and changing Orca’s language. An open profile or provider form keeps its draft and validation errors. The choice also updates favorite tooltips in the status bar and messages from the launch commands and worker. Orca reads the panel title, command names and catalog descriptions from the static manifest.


## How routing works

When you launch a profile, the plugin's `agent.launch.before` hook rewrites the agent's command: it removes any model or effort flag already set in Orca's settings, then adds the profile's own flags and extra arguments. An effort left on *Orca's default* leaves the command untouched.

For a Claude profile with a provider, select ▷ in the Agents panel, review the provider name and base URL, then confirm **Launch**. Confirm each launch. Favorites and relaunch commands direct you to the panel for profiles with providers. Model names carry no routing instructions for native Orca launches, CLI commands or automation.

The saved provider base URL controls routing. The launch is refused if the provider name, endpoint or active workspace differs from the confirmation.

### Tokens

A token written as `$NAME` (for example `$OPENROUTER_API_KEY`) is never read by the plugin. It becomes an assignment at the head of the command, expanded by the terminal's shell, which reads your `~/.zshenv`: the key never passes through the plugin or Orca. If the variable is missing, the shell refuses to start Claude and names it.

On Windows, the assignment is written for PowerShell (`$env:NAME`), and the variable must exist in your Windows account's environment variables. After adding one, sign out of Windows and back in: Orca's terminals come from a background process that keeps running when you restart Orca, with the variables it started with.

Use a `$NAME` reference for tokens. The nonsecret `ollama` placeholder remains available. Replace legacy literal tokens and rotate them if exposed. Old copies may remain in backups. Do not store secrets in extra variables, URLs or arguments. Remote providers require HTTPS. Local HTTP is limited to loopback.

## What it can access

Orca labels this plugin **Full access**: it runs its own worker process on your machine with your user's rights. Here is exactly what it does with that.

| Capability | Why |
| --- | --- |
| `workspace:read` | Know the active workspace to launch a profile in it. |
| `workspace:write` | Focus the terminal of the agent it just launched (Orca opens it in the background otherwise). |
| `agent:launch` | Launch agents from the panel and rewrite their command in the launch hook. |
| `storage:own` | Keep profiles, providers and panel state in the plugin's own storage. |

Beyond Orca's API, the worker:

- **reads** Orca's settings database (`profiles/<id>/profile-state.db` in `~/Library/Application Support/orca` on macOS, `%APPDATA%\orca` on Windows) to know which agents you enabled and, on Windows, which shell Orca's terminals use. It never writes to it.
- **runs one command on macOS**: a single `zsh -ilc` that looks up each known agent's executable with your real `PATH`. On Windows it runs nothing: it searches the `PATH` Orca gives it, with the extensions of `PATHEXT`.
- **makes no network request** and collects no data.

## Requirements and limits

- **macOS and Windows**. Linux is not tested.
- **Orca 1.4.259 or later**. On macOS, `zsh` as the login shell for agent detection: if it fails or takes more than 15 seconds, the plugin falls back to the worker's `PATH`, which is less complete.
- **On Windows, providers need PowerShell** as the terminal shell in Orca's settings (the default). With Command Prompt, profiles still set the model, effort and arguments, but a profile with a provider is refused with a message. Git Bash and WSL, as the terminal shell, are handled like macOS.
- **On Windows, WSL and SSH workspaces** run the agent in a Linux shell, but the plugin follows the terminal shell set in Orca's settings: a profile with a provider launched there will fail to start. Use it in local workspaces.
- **No plugin API lists Orca's enabled agents**, so the plugin reads Orca's internal settings format. If that format changes, it falls back to showing every installed agent instead of failing.
- **Toggling an agent** in Settings > Agents is not picked up live: press ⟳ in the panel.
- **The agent table** (commands, model and effort flags) is bundled in `src/agents.ts` and must be updated when Orca adds or changes an agent.
- **No prompt at launch**: Orca does not pass a prompt given by a plugin to the agent.
- **Resumed and restored sessions are not routed**: Orca does not send them through the launch hook, so they start without the profile.
- **Concurrent launches of the same agent** can race within the 15-second window while Orca delivers the confirmed profile to its launch hook. Orca's hook supplies no identifier tying it to a particular launch request.
- **Late hooks** deny the matching launch after 15 seconds. If Orca skips the hook entirely, the warning comes after the terminal starts. Close it before entering any prompt and check the active account. Avoid parallel launches of the same agent.

## Development

From the repository root, run the offline suites with Node.js 24 or later.

```sh
node --test scripts/test-pure.mjs
git diff --check
```

The offline runner executes the catalogue, copy, icon, inventory, launch and store suites with test fixtures. For generated Orca types, full panel and worker tests, and host-level checks, use an isolated test profile in a VM. See the [security installation guide](docs/security/SECURE_INSTALLATION.md#сборка-и-тестирование-в-вм) and [localization guide](LOCALIZATION.en.md). Changes to reviewed inputs require independent review before the security metadata can be refreshed.

## Credits

- Agent icons come from [Orca](https://github.com/stablyai/orca) (MIT), see [`agent-icons/SOURCES.md`](agent-icons/SOURCES.md).
- Model avatars come from [Lobe Icons](https://github.com/lobehub/lobe-icons) (MIT), see [`avatars/SOURCES.md`](avatars/SOURCES.md). Brand icons are trademarks of their respective owners and only identify a provider or model.

Agent Profiles is a community plugin, not made or endorsed by Stably or by any of the agent vendors.

## License

[MIT](LICENSE)
