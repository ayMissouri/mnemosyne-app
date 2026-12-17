# Mnemosyne

A desktop app for [Mnemosyne](https://github.com/ayMissouri/Mnemosyne): a mentor that teaches developers over many sessions while they write their own code. It runs on the learner's own Claude Code.

## Development

Needs Node 22.12 or later.

```
npm install
npm run dev
```

`npm install` also downloads Electron itself for your platform, so the first install may take a minute.

`npm run build` bundles the app into `out/`, and `npm start` runs that build.

## The Mnemosyne plugin

The app ships a copy of the latest [Mnemosyne plugin](https://github.com/ayMissouri/Mnemosyne) release in `plugin/`, and every chat loads its skill. The release it holds is `mnemosynePlugin.version` in `package.json`.

Release builds will run `npm run update-plugin` before packaging, so each release ships the newest plugin without a workflow of its own.

To update it locally:

```
npm run update-plugin   # move to the latest plugin release
npm run sync-plugin     # restore plugin/ to the release in package.json
```

Both need `git` on your `PATH`.

## Checks

```
npm run lint          # ESLint
npm run format        # Prettier, fixing files
npm run typecheck     # TypeScript
npm test              # Vitest
```

CI runs all of them, plus a build, on macOS and Windows for every push to `main`.

## Preview builds

The **Preview build** workflow packages the app for macOS (Apple Silicon) and Windows, runs the smoke tests against each packaged app, and attaches the installers to the run. `npm run package` does the same for your own machine, into `release/`.

Preview builds are not signed with a developer certificate yet, so each system warns on first launch:

- **macOS:** open the `.dmg` and drag Mnemosyne to Applications. If macOS says it cannot check the app, open **System Settings → Privacy & Security**, scroll to Security and click **Open Anyway**.
- **Windows:** run the installer. If SmartScreen says it protected your PC, click **More info**, then **Run anyway**.
