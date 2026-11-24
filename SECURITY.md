# Security policy

## Supported versions

The project is pre-release. Only the `main` branch is supported.

## Reporting a vulnerability

Please report suspected vulnerabilities privately through GitHub's "Report a vulnerability" feature on the repository's Security tab, rather than opening a public issue. Include steps to reproduce and the affected version or commit.

## Scope notes

- The application is designed to run entirely in the browser with no accounts and no stored credentials.
- Models are plain JSON files. Treat model files from untrusted sources as untrusted input; they are validated against a schema on load.
- Planned features that call external services (for example SEC EDGAR) will use environment variables for configuration. Never commit real values.
