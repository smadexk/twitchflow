# TwitchFlow

Расширение для Chromium-браузеров (Manifest V3), автоматизирующее Twitch: Channel Points, Drops, значки, серии просмотра.

**Статус:** Этап 1. Готовы анализ реализуемости, архитектура и базовый проект. Модули автоматизации пока не реализованы, и UI это прямо показывает.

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
3. Client ID будет задаваться в настройках расширения. Пароли и client secret не используются.
