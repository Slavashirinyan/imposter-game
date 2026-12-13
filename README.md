# Who is the Impostor? · Beta v3

**v0.2.2-beta.3 · Android and Windows** · [Русская версия](docs/README_RU.md)

> **Beta v3 is out. Next stop — Pre-release.**
>
> We’ll start with player profiles. Custom avatars, friends, invites without room codes, and English and Uzbek translations are also on the roadmap.

A word game for 3–12 players. Most players see the same secret word. The impostor has to blend in while everyone takes turns giving clues, then the group votes. In 12% of rounds, everyone is an impostor and receives the same hint.

## Download Beta v3

[Android APK](https://github.com/Slavashirinyan/imposter-game/releases/download/v0.2.2-beta.3/Imposter-Android.apk) · [Windows Setup](https://github.com/Slavashirinyan/imposter-game/releases/download/v0.2.2-beta.3/Imposter-Windows-Setup.exe) · [Windows Portable](https://github.com/Slavashirinyan/imposter-game/releases/download/v0.2.2-beta.3/Imposter-Windows-Portable.exe)

**Upgrading from Beta v2?** Install Beta v3 manually. You’ll be able to download future updates from the game.

## What’s new in Beta v3

- When you’re online, the game checks GitHub Releases at startup. Download the update right away or check again later in Settings.
- A progress bar tracks the download. The game checks the file size and SHA-256 digest. Android also verifies the APK signature and asks you to confirm installation.
- The developer panel now requires a one-time code from Telegram. You don’t need Telegram to play.
- Two Easter eggs are hidden in the main menu. Keep an eye on the detective.

## Play with friends

- **LAN:** Connect the devices to the same Wi-Fi network or hotspot. One player hosts and accepts the others into the room. LAN works without internet access.
- **Online:** Create a room and share its four-digit code. Friends can join from another network using the code and a nickname.

The online server assigns roles, checks votes and runs the timers. Each player receives a personal view of the round, including the host. If the connection drops, the game tries to restore the same player and role. The room waits up to two minutes for a disconnected host.

On startup, the game checks GitHub for new words and hints. Offline play uses a saved dictionary or the bundled word list. Updates take effect between rounds. Android and Windows share the game interface, including theme selection and screen-capture protection for an open role card.

[All releases](https://github.com/Slavashirinyan/imposter-game/releases/) · [Roadmap](docs/ROADMAP.md) · [Dictionary guide (Russian)](docs/DICTIONARY.md) · [@awukr](https://t.me/awukr) · [@fexoz](https://t.me/fexoz)
