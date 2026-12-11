# 🎉 Who is the Impostor? | Official Beta v1

**v0.2.0-beta.1 · Android + Windows**
<sub>🔐 Beta v1.1: Word selection and role assignment moved to a local Python backend. Protection against an untrusted online host is still pending.</sub>

Goodbye Alpha, hello Beta! Online multiplayer returns via Cloudflare Workers and WebSocket. Create an online room, share its four-digit code and play across different networks. Offline LAN remains available independently.

## What's new
- Online room creation and joining by code; reconnect attempts.
- Shared Android and Windows game core, Liquid Glass theme selector, SVG icons.
- Secret all-impostors round (12% chance) and developer test options.
- Screenshot protection and previous Android UI fixes retained.

## Download and test
[GitHub Releases](https://github.com/Slavashirinyan/imposter-game/releases) (assets appear after successful builds and publication).
Android: install APK. Windows: Setup or Portable EXE. For LAN, use the same network; for online, use the room code. Minimum three players.

This is a beta: live WebSocket integration, reconnect behavior and cross-platform builds still require verification. Do not assume reconnect preserves an active round. Android debug builds are not production-signed.

[Русская версия](docs/README_RU.md) · [Roadmap](docs/ROADMAP.md)

Contact: [@awukr](https://t.me/awukr), [@fexoz](https://t.me/fexoz)
