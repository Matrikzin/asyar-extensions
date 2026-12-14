# Contributing to Asyar Extensions

Thanks for contributing to [Asyar](https://asyar.org)! This repository works like `raycast/extensions`: contributors fork the repo, develop under `extensions/<name>/`, and submit a Pull Request for review.

## Directory Structure

Each extension lives in its own folder under `extensions/`:

```text
extensions/
└── my-extension/
    ├── assets/          # Icons and screenshots
    ├── src/             # Extension source & tests
    ├── manifest.json    # Extension metadata, commands, permissions
    ├── package.json     # Scripts: build, test:run, typecheck
    ├── README.md        # Store page documentation
    ├── tsconfig.json
    └── vite.config.ts
```

- Use a short, descriptive lowercase folder name (e.g. `my-extension`, not `org.asyar.my-extension`).
- Set a unique reverse-DNS `id` in `manifest.json` (e.g. `com.github.yourname.my-extension`).

## Local Development

```bash
# 1. Install workspace dependencies from the repo root
pnpm install

# 2. Link your extension into Asyar (dev build)
cd extensions/my-extension
pnpm exec asyar link --dev

# 3. Run in watch mode while developing
pnpm dev
```

## Before Opening a Pull Request

Run these checks for your extension (or across the whole repo):

```bash
pnpm format
pnpm --filter <package-name> typecheck
pnpm --filter <package-name> test:run
pnpm --filter <package-name> build
```

You can also verify the packaged `.asyar` bundle locally with:

```bash
cd extensions/my-extension
pnpm exec asyar pack
```

_(Remember to remove any generated `.asyar` file or keep it untracked before committing.)_

## Review & Release

- CI automatically runs `format:check`, `typecheck`, `test:run`, and `build` on every Pull Request for changed extensions.
- Maintainers review PRs for manifest correctness, permissions, and code quality before merging to `main`.

## Localization & Translations

Extensions that support multiple languages store their translation catalogs under `extensions/<name>/src/locales/<lang>.json` and register them in `extensions/<name>/src/i18n.ts` via `createTranslator` from `asyar-sdk/i18n`.

When adding a new language to Asyar (or updating translations for the default bundled extensions — `clipboard-history`, `create-extension`, `notes`, `portals`, `raycast-import`, `scripts`, `snippets`, `url-opener`, `usage-stats`, and `window-layouts`):

1. Copy `extensions/<name>/src/locales/en.json` to `extensions/<name>/src/locales/<lang>.json` (keeping the exact key structure and `{placeholder}` names) and translate all leaf strings.
2. Import and register the new catalog in `extensions/<name>/src/i18n.ts`.
3. Run `pnpm format`, `pnpm test:run`, and `pnpm typecheck` from the repo root before opening your PR.

Host launcher and native Rust strings live in the main [`asyar`](https://github.com/Xoshbin/asyar) repository — see [How to Add and Maintain Translations](https://github.com/Xoshbin/asyar/blob/main/docs/how-to/add-translations.md) for the host-side steps.
