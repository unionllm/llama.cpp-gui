# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 0.1.x (latest) | ✅ Active development |
| Older versions | ❌ Not supported |

## Reporting a Vulnerability

If you discover a security vulnerability, **please do not open a public issue**. Report it privately:

1. Create a security advisory in the GitHub repository (enable "private reporting" option)
2. Or email darwing@outlook.com

## Response Timeline

- **48 hours**: Acknowledgment of receipt
- **7 days**: Assessment and fix plan
- **Fix released**: Announcement in Release Notes (with your consent)

## Security Measures

UnioLLM implements the following security measures:

- **CSP (Content Security Policy)** — Restricts script execution sources to prevent XSS
- **Shell Permission Whitelist** — Only allows execution of known safe paths
- **Subprocess Cleanup** — Forces termination of child processes on exit (Windows Job Object)
- **No Telemetry** — Does not collect any user data by default
- **Markdown Rendering Safety** — Disables external image loading, restricts link targets

## Best Practices

- Always download from official GitHub Releases
- Keep your installation updated to the latest version
- Report any security concerns through the channels above
