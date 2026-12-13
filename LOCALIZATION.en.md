# Agent Profiles localization

[Руководство по локализации](LOCALIZATION.md) · [README](README.en.md)

## Language and persistence

A fresh worker uses `ru`. With no explicit choice, a panel announcement from French Orca (`fr` and regional variants) selects `fr`. Other Orca locales select `ru`. Orca supplies the host locale when opening the panel. Reopen the panel after changing Orca’s language.

The **Русский** and **English** buttons save only `ru` or `en` in the plugin-owned `interfaceLanguage` key. This explicit choice has precedence and is read when the worker starts, even before a panel mounts. French remains available through the automatic French setting for users who haven’t picked a plugin language. `ui.locale` caches the automatic language so commands work before the panel opens. An old automatic `en` value resolves to `ru` and does not become an explicit choice. Language keys are independent of `store.v2` and `collapsedAgents`.

Once the preference is saved, the worker publishes `language.changed` and refreshes the favorite tooltips. The panel updates its language atom. Profile drafts, provider drafts and pending confirmations retain their existing state. Plugin-authored feedback carries a typed key and arguments until rendering. Host diagnostics retain their original text.

## Inventory of user-visible text

| Surface | Source and handling |
| --- | --- |
| Language control, agent groups, badges, counts, empty and loading states, retry labels, errors and action tooltips | `src/copy.ts`, rendered by `src/panel.tsx` and `src/panel-copy.ts`. Sorting uses the active UI language for names. |
| Profile form labels and placeholders, avatar option labels, effort levels and values in summaries, provider form labels, validation and deletion messages | `src/copy.ts` and the two form modules. `src/store.ts` supplies typed validation feedback. |
| Favorite slot and relaunch results, status bar tooltips, launch confirmation, routing diagnostics, hook refusals and shell missing-variable diagnostics | `src/copy.ts`, `src/panel.tsx`, `src/worker.ts` and `src/launch.ts`. The pinned names are the saved profile names. |
| Panel and command titles, catalog description, screenshot alt text and captions | Literal fields in `orca-plugin.json`. The host reads these at registration or in its catalog, outside the panel and worker language setting. Keep stable IDs, shortcut, and asset paths. Screenshots are snapshots. |
| Agent brands, model IDs, provider and profile names, avatar stems, paths, URLs, token references, flags, argument values and raw host and shell messages | Displayed as original data. Translate a surrounding label or explanation in `copy.ts` when present. Internal log IDs and machine diagnostics remain available for support. |
| README and localization instructions | [English README](README.en.md), [Russian README](README.md), and both versions of this guide. Security audits, licenses and asset provenance retain their original text. |

## Translation conventions

Keep all runtime entries in the typed `Messages` dictionaries in `src/copy.ts`. Maintain key parity and keep user data in arguments. Handle singular and plural forms, including Russian counts such as 1, 2, 5, 11 and 21. Keep the two selector labels as endonyms. Keep user-supplied values, flags and shell syntax intact. The POSIX missing-variable message is embedded in an expansion and must not contain a double quote, closing brace, dollar sign, backtick or backslash. PowerShell uses the existing quoting function.

| English | Russian |
| --- | --- |
| Agent | Агент |
| Subagent | Субагент |
| Executor | Исполнитель |
| Team | Команда |
| Task | Задача |
| Launch | Запуск |
| Session | Сессия |
| Provider | Поставщик |
| Model | Модель |
| Reasoning effort | Уровень рассуждений |
| Agent profile | Профиль агента |
| Workspace | Рабочая область |
| Git worktree | Рабочее дерево Git |
| Progress | Прогресс выполнения |
| Settings | Настройки |

## Verification

Run the offline suites from the repository root with Node.js 24 or later using `node --test scripts/test-pure.mjs`. The assertions cover dictionary parity, safe shell text, pluralization, language resolution and the existing pure profile and argument rules.

In an isolated Orca VM, check first use, French Orca, preference persistence after a worker restart and switching language in both open forms and a pending launch confirmation. Verify input and selection values, existing errors, favorite slot text and tooltips, and command and hook refusals using fixtures. Follow [secure installation](docs/security/SECURE_INSTALLATION.md) for Orca’s test runner and generated types. Refresh integrity metadata only after independent review of the modified inputs.
