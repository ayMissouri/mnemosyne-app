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

## Checks

```
npm run lint          # ESLint
npm run format        # Prettier, fixing files
npm run typecheck     # TypeScript
npm test              # Vitest
```

CI runs all of them, plus a build, on macOS and Windows for every push to `main`.
