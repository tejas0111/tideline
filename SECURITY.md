# Security policy

Please report security and privacy issues privately. On the [repository Security tab](https://github.com/tejas0111/tideline/security), choose **Report a vulnerability** if available. Otherwise, ask the maintainer to open a private GitHub security advisory and invite you. Keep technical details out of public issues and pull requests.

Include the affected commit, browser, OS, signal mode, steps to reproduce and impact. Use synthetic data where possible. Omit API keys, camera images, personal reading material, session charts and recorded signals.

## Local data boundaries

The hosted demo generates synthetic signals. In local camera mode the browser sends frames to the loopback bridge, which returns derived signals. Keep the bridge local and the Presage key in the bridge environment. SDK telemetry is disabled; the SDK still authenticates with Presage.

Unexpected capture, access to another session, or unintended storage or sharing of data are security concerns. See [Privacy](docs/privacy.md) for retention and optional exports.
