# Android · постоянный ключ Beta v2

Если у вас уже есть оригинальный закрытый ключ прошлой версии, сохраните его и используйте тот же сертификат для совместимых обновлений. Этот комплект настроен на PKCS12 с alias imposter и одинаковым паролем ключа и контейнера. Для существующего ключа с другим alias адаптируйте keyAlias в android/app/build.gradle.

Для нового ключа установите JDK 17 и из корня клиента запустите:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\New-AndroidReleaseKey.ps1
```

Введите пароль по запросу keytool. Сделайте резервную копию файла из %USERPROFILE%\ImposterSigning на отдельный приватный носитель. Сохраните пароль в менеджере паролей. Не отправляйте ключ и пароль в чат или Git.

Для GitHub Actions в Settings → Secrets and variables → Actions добавьте два repository secrets: IMPOSTER_KEYSTORE_PASSWORD и IMPOSTER_KEYSTORE_BASE64. Чтобы скопировать значение второго на своём ПК:

```powershell
Set-Clipboard ([Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\ImposterSigning\imposter-release.p12")))
```

После вставки очистите буфер обмена. Base64 содержит весь закрытый ключ. На общем ПК не используйте историю буфера.

Когда код будет отправлен в GitHub с вашего разрешения, ручной запуск Beta release соберёт Android APK, Windows Portable и Setup для проверки. Публикация черновика доступна при отправке тега. Windows собирается без подписи. Проверяйте обновления именно между двумя APK, подписанными этим постоянным ключом. Для перехода с APK, подписанного другим сертификатом, потребуется удалить старую установку, что удалит её локальные данные.
