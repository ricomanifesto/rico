# Security Policy

## Reporting a Vulnerability

Do not report security vulnerabilities through public GitHub Issues, Discussions, pull requests, or comments.

Use either of these private reporting channels:

1. **GitHub Private Vulnerability Reporting:** Submit a private advisory via [Report a vulnerability](https://github.com/ricomanifesto/rico/security/advisories/new) on this repository's Security tab.
2. **Email:** Send a report to [security@ricomanifesto.com](mailto:security@ricomanifesto.com) with `Rico Manifesto security report` in the subject line. If sensitive evidence requires additional precautions, send a brief summary first to coordinate transfer.

Include the following when possible:

- The affected URL, page, file, or commit SHA
- The affected component and browser or runtime environment
- Reproduction steps or a minimal proof of concept using sample data
- The expected behavior and observed security impact
- Any known workarounds or mitigations

Do not include real API keys, tokens, session cookies, personal data, or credentials in your report. Use redacted placeholders or disposable synthetic values.

## Scope

This policy covers [ricomanifesto.com](https://ricomanifesto.com/), static pages, standalone Markdown twins, `/llms.txt`, the RSS feed, and repository build and verification tooling.

For security issues in a linked sibling project or service, follow that project's own security disclosure policy.

## What to Expect

The maintainer reviews reports on a best-effort basis, determines scope, and coordinates remediation and disclosure when appropriate. Please allow reasonable time for investigation and deployment before publishing details that could put visitors or live services at risk.

Security fixes are prepared against the `main` branch and rolled forward to production; fixes are not guaranteed for older commits or historical snapshots.

For reproducible non-security bugs in this repository, open an issue in [GitHub Issues](https://github.com/ricomanifesto/rico/issues).
