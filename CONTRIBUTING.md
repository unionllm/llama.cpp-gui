# Contributing to UnioLLM

Thank you for considering contributing to UnioLLM!

## Code of Conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md). All participants must adhere to it.

## How to Contribute

### Reporting Bugs

- Open a [GitHub Issue](https://github.com/uniollm/uniollm/issues) using the bug report template
- Clearly describe steps to reproduce, expected behavior, and actual behavior
- Attach logs (located in `%LOCALAPPDATA%/uniollm/logs/`)
- Include system information (Windows version, GPU model, driver version)

### Suggesting Features

- Search existing issues to avoid duplicates
- Clearly describe the use case and expected behavior
- Include reference examples from other tools if applicable

### Pull Requests

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/my-feature`
3. Commit your changes: `git commit -m "feat: add my feature"`
4. Push to the branch: `git push origin feat/my-feature`
5. Open a Pull Request

#### Branch Naming

- `feat/` — new feature
- `fix/` — bug fix
- `refactor/` — code refactoring
- `docs/` — documentation
- `chore/` — build/tooling

#### Commit Convention

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add GPU temperature display
fix: correct model path encoding on Windows
docs: update README with comparison table
refactor: extract download worker into separate module
```

## Development Setup

```bash
# Install dependencies
npm install

# Start Tauri dev mode (hot reload)
npm run tauri:dev

# TypeScript type check
npx tsc --noEmit

# Rust lint
cd src-tauri && cargo clippy

# Production build
npm run tauri:build
```

## Code Style

### TypeScript / React
- Strict TypeScript mode
- Functional components + Hooks, no class components
- Zustand for global state, prop drilling max 2 levels
- Use `useI18n` `t()` for all user-facing strings

### Rust
- Rust 2021 edition
- All `#[tauri::command]` functions should have proper error handling
- Use `serde` `rename_all = "camelCase"` for frontend-backend type alignment

### UI
- MUI v9 components with `sx` prop styling
- Test all three themes: Dark, Light, Matrix
- Responsive layout adapting to window resize

## Pull Request Checklist

- [ ] TypeScript compiles: `npx tsc --noEmit`
- [ ] Production build passes: `npm run build`
- [ ] Rust compiles without warnings: `cd src-tauri && cargo clippy`
- [ ] Code follows the project's commit convention
- [ ] Tested on Dark, Light, and Matrix themes
- [ ] Verified both Chinese and English interfaces

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
