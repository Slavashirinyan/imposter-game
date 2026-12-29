# Bunkro · Beta v6.5

Патч для исходников клиента 0.5.0-beta.6. Для архива и новых наград сначала обновите отдельный сервер по его BETA65.md. Если в рабочей папке уже есть свои изменения, сохраните их отдельно и сравните отличия до замены файлов.

## Подготовка в Git Bash

До распаковки проверьте чистоту рабочей папки и создайте ветку от актуальной main.

```bash
cd ~/Desktop/imposter/imposter-game
git status --short
git switch main && git pull --ff-only origin main && git switch -c beta-v6.5
```

Распакуйте содержимое клиентского ZIP с заменой рядом с version.json. Обязательно перенесите папку .github. Затем проверьте изменения.

```bash
node tools/news.cjs
node --test tests/*.test.cjs
python -B -m unittest discover -s tests
git add -- .github/workflows/release.yml android/app/src/main shared windows/main.js windows/package.json windows/case.ico docs README.md CHANGELOG.md version.json
git diff --cached --stat
git status --short
```

Если в списке только ожидаемые файлы, сохраните изменения.

```bash
git commit -m "Bunkro Beta 6.5 - joint cases, archives and Telegram support"
git push -u origin beta-v6.5
```

В GitHub Actions запустите Beta release на ветке вручную. Проверьте APK и Windows из артефактов, в том числе обновление поверх подписанной Beta 6, вход Google, переход в Telegram, архив, голосование и обратную анимацию. Для APK сохраните прежний ключ. Убедитесь, что сборка 30 выше уже опубликованной.

## Выпуск после проверки

Слейте pull request в main. Убедитесь, что ветка содержит нужный коммит. Выполните команды из папки игры.

```bash
git switch main && git pull --ff-only origin main
git log -1 --oneline
git tag v0.5.5-beta.6 && git push origin v0.5.5-beta.6
```

Тег и версия из version.json должны совпадать с точностью до префикса v. Установленная Beta 6 понимает только одно целое число после beta. Поэтому название обновления в интерфейсе — Beta 6.5, а технический номер — 0.5.5-beta.6. Workflow готовит черновик предварительного выпуска. Проверьте содержимое и опубликуйте вручную. Оставьте оба набора файлов. Старый клиент ищет префикс Imposter. Для ручной установки выберите одну сборку с префиксом Bunkro.

В Beta 7 запланирована локализация интерфейса, обучения и словарей для RU, EN и UZ.
