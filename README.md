# TwitchFlow

Расширение для Chromium-браузеров (Manifest V3), автоматизирующее Twitch: Channel Points, Drops, значки, серии просмотра.

**Статус:** Этап 2 (в работе). Готовы аккаунты, настройки по аккаунтам, глобальные режимы и подготовленный OAuth. Модули автоматизации пока не реализованы, и UI это прямо показывает.

### Аккаунты без Client ID

Расширение читает только публичную cookie `login` сайта twitch.tv (auth-cookie не читаются) и автоматически добавляет аккаунт, под которым вы вошли в этом профиле браузера. При выходе из Twitch UI это показывает. Настройки хранятся отдельно для каждого аккаунта. При удалении аккаунта удаляются его настройки и история, а OAuth-токен отзывается.

- [Анализ реализуемости](docs/FEASIBILITY.md)
- [Архитектура](docs/ARCHITECTURE.md)

## Сборка

Требуется Node.js 20+.

```bash
npm install
npm run typecheck
npm test
npm run build        # результат в dist/
```

## Установка в Chrome / Edge

1. Откройте `chrome://extensions` (или `edge://extensions`) и включите «Режим разработчика».
2. Нажмите «Загрузить распакованное» и выберите папку `dist/`.

## Настройка Twitch OAuth (этап 2)

1. Зарегистрируйте приложение на https://dev.twitch.tv/console/apps (категория: Browser Extension, тип клиента: Public).
2. OAuth Redirect URL: `https://<ID расширения>.chromiumapp.org/`. ID указан в `chrome://extensions`.
3. Вставьте Client ID в Dashboard → Settings (там же показан точный Redirect URL). Client ID не секрет: его может зарегистрировать любой человек с 2FA и передать вам. Пароли и client secret не используются.
