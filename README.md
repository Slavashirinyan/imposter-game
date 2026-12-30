# Bunkro · Beta v7

[Developer channel](https://t.me/bunkro) · Founded by @awukr · Original game by @fexoz.

[Русский](docs/README_RU.md) · [O‘zbekcha](docs/README_UZ.md) · **Android + Windows** · 3–12 · LAN + Online

<!-- news -->
**v0.6.0-beta.7** · Three languages, two optional roles and a redesigned profile.
<!-- end -->

[**Download**](https://github.com/Slavashirinyan/imposter-game/releases) · [Roadmap](docs/ROADMAP.md) · [Changelog](./CHANGELOG.md)

![Bunkro 6.5](docs/Bunkro65.jpg)

A word game for 3–12 players. Most players see a secret word. Everyone gives a clue in turn, and the impostor tries to blend in. Discuss the clues and vote. A caught impostor can still win by guessing the word. In 12% of classic rounds everyone is an impostor and receives the same hint.

## Beta 7

Choose an interface language in **Settings**. The host sets a separate word language for the whole room. Both support Russian, English and Uzbek. Previous newspaper issues and some service messages are in Russian.

**Classic** is the default. With five players, try a Jester who needs a majority of the other votes but loses a unanimous vote. Or add a Twin who receives a similar word without knowing it. The host can pick one of these two roles or let the game choose between them, and adjust its chance per round. All players need Beta 7 for special roles.

Share the online room link or QR code. Paste the link in the code field. After the match, check the case report and start a rematch. [Release guide](docs/BETA7.md)

## First assignment

Open **Settings → Play tutorial** to play seven short chapters with four bots. Try both roles offline and resume from a chapter boundary. Practice earns no XP.

1. Sign in through **Profile** to use friend invitations.
2. Select **Friends**, search by ID or exact @handle and send a request.
3. In the online lobby choose **Invite friends**. Your friend has two minutes to accept in the open game.

Manage requests and visibility in your profile. Find recent players in Friends. Friends can view your optional 32 × 32 portrait when your card is visible. Lobby photos are opt-in.

**News** stores past issues offline. Editorial notices refresh online. Disable automatic opening in Settings.

Choose Bunkro-Android.apk on Android or Setup / Portable on Windows. Debug APKs from Actions install separately.

## Your case file

Open **Profile** at the top left. Play without a profile, create a guest file on one device, or sign in with Google in the system browser. The first link keeps your guest ID and progress. If your Google account already has a file, the app asks before discarding guest progress. The two histories cannot be merged.

- Choose one of eight portraits and six basic frames. Google-linked players can reserve a unique handle. Tap a lobby portrait to inspect the public card. You can hide yours in the editor.
- See the last 20 credited games, wins by role, voting accuracy, streaks, XP and twelve achievements. Choose up to three to display. LAN and anonymous play remain available without rewards.
- Check sessions, sign out other devices or delete the profile from **Account**. Guest access expires after 180 days or can be lost on reinstall. Link it beforehand.

Archive features require the current server and a Google-linked profile. Telegram linking is optional. The bot stores your Telegram ID to match support requests with your profile. Unlink it in the Archive. Unlinking keeps previous tickets. [Privacy and scoring](docs/BETA5.md)

## Playing the game

- The menu is a detective’s desk. Pick Online or Local, enter your name and create or join a room. The game remembers your name and mode on this device.
- Tap the sealed envelope to see your role. It closes when you change phase, open chat or settings, or leave the game window.
- Follow clues in the case notes, pick a suspect on the ballot and see the final verdict with the word and the impostors.
- Choose Classic, Night Shift, Noir or Archive in Settings. Motion, blur and automatic optimization remain adjustable. Music starts muted. Menu music, sound effects and Android haptics have separate controls.
- Start with **How to play** in the menu. Two Easter eggs are hidden in the photos.

## Install or update

[Published builds on GitHub Releases](https://github.com/Slavashirinyan/imposter-game/releases) · [Roadmap](docs/ROADMAP.md)

Choose the Android APK, Windows Setup or Windows Portable from the release you want. The version above identifies the source tree. Downloadable files appear when a release is published.

Beta v3 and later check GitHub Releases on startup. You can also check in Settings. Downloads require confirmation and the app verifies the file before launching the installer. Telegram linking is optional for support and notifications.

## Play with friends

- **LAN** — Connect the devices to the same Wi-Fi network or hotspot. One player hosts and accepts the others into the room. LAN works without internet access.
- **Online** — Create a room and share its four-digit code. Friends can join from another network using the code and a nickname.

The online server assigns roles, checks votes and runs the timers. Each player receives a personal view of the round, including the host. If the connection drops, the game tries to restore the same player and role. The room waits up to two minutes for a disconnected host.

On startup, the game checks GitHub for new words and hints. Offline play uses a saved dictionary or the bundled word list. Updates take effect between rounds. Android and Windows share the game interface, including theme selection and screen-capture protection for an open role card.

[All releases](https://github.com/Slavashirinyan/imposter-game/releases/) · [Roadmap](docs/ROADMAP.md) · [Dictionary guide (Russian)](docs/DICTIONARY.md) · [@awukr](https://t.me/awukr) · [@fexoz](https://t.me/fexoz)
