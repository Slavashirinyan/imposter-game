# Who is the Impostor? · Beta v5

**The Identity Update** · `v0.4.0-beta.5` · Android and Windows · [Русская версия](docs/README_RU.md)

A word game for 3–12 players. Most players see a secret word. Everyone gives a clue in turn, and the impostor tries to blend in. Discuss the clues and vote. A caught impostor can still win by guessing the word. In 12% of rounds everyone is an impostor and receives the same hint.

![The case file, voting and results screens in Russian](docs/Beta4.jpg)

## Your case file

Open **Досье** at the top left. Play without a profile, create a guest file on one device, or sign in with Google in the system browser. The first link keeps your guest ID and progress. If your Google account already has a file, the app asks before discarding guest progress. The two histories cannot be merged.

- Choose one of eight portraits and four frames. Google-linked players can reserve a unique handle. Tap a lobby portrait to inspect the public card. You can hide yours in the editor.
- See the last 20 credited games, wins by role, voting accuracy, streaks, XP and six achievements. These details stay private. LAN and anonymous play remain available without rewards.
- Check sessions, sign out other devices or delete the profile from **Вход**. Guest access expires after 180 days or can be lost on reinstall. Link it beforehand.

Profile features require the v5 server and Google sign-in requires operator configuration. [Privacy and scoring](docs/BETA5.md)

## Playing the game

- The menu is a detective’s desk. Pick Online or Local, enter your name and create or join a room. The game remembers your name and mode on this device.
- Tap the sealed envelope to see your role. It closes when you change phase, open chat or settings, or leave the game window.
- Follow clues in the case notes, pick a suspect on the ballot and see the final verdict with the word and the impostors.
- Choose Classic, Night Shift, Noir or Archive in Settings. Motion, blur and automatic optimization remain adjustable. Music starts muted. Menu music, sound effects and Android haptics have separate controls.
- Start with **How to play** in the menu. Two Easter eggs are hidden in the photos.

## Install or update

[Published builds on GitHub Releases](https://github.com/Slavashirinyan/imposter-game/releases) · [Roadmap](docs/ROADMAP.md)

Choose the Android APK, Windows Setup or Windows Portable from the release you want. The version above identifies the source tree. Downloadable files appear when a release is published. The interface currently uses Russian.

Beta v3 and later check GitHub Releases on startup. You can also check in Settings. Downloads require confirmation and the app verifies the file before launching the installer. Telegram sign-in is for developer tools only.

## Play with friends

- **LAN** — Connect the devices to the same Wi-Fi network or hotspot. One player hosts and accepts the others into the room. LAN works without internet access.
- **Online** — Create a room and share its four-digit code. Friends can join from another network using the code and a nickname.

The online server assigns roles, checks votes and runs the timers. Each player receives a personal view of the round, including the host. If the connection drops, the game tries to restore the same player and role. The room waits up to two minutes for a disconnected host.

On startup, the game checks GitHub for new words and hints. Offline play uses a saved dictionary or the bundled word list. Updates take effect between rounds. Android and Windows share the game interface, including theme selection and screen-capture protection for an open role card.

[All releases](https://github.com/Slavashirinyan/imposter-game/releases/) · [Roadmap](docs/ROADMAP.md) · [Dictionary guide (Russian)](docs/DICTIONARY.md) · [@awukr](https://t.me/awukr) · [@fexoz](https://t.me/fexoz)
