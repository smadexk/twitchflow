# Архитектура TwitchFlow

```
src/
  background/   Service worker: маршрутизация сообщений, alarms, запуск движка
  automation/   AutomationEngine (оркестрация модулей, статусы, ошибки), контракт AutomationModule
  modules/      (этапы 3–4) реализации модулей: channelPoints, chests, drops, badges, ...
  content/      Content script для www.twitch.tv: определение страницы, DOM-адаптеры (этап 3)
  twitch/       HelixClient (rate limit, retry, 401), OAuth (этап 2)
  storage/      zod-схема настроек, chrome.storage-репозитории, IndexedDB-история
  logging/      Логгер с redaction секретов
  shared/       Типы, дескрипторы модулей, типизированные сообщения
  ui/           Тема Dark Cyber, общие компоненты
  popup/        Popup расширения
  dashboard/    Полная Dashboard (options page)
```

## Потоки данных

- **UI → background:** `chrome.runtime.sendMessage` с типизированным `Request` и ответом `StateSnapshot`. UI обновляется по `chrome.storage.onChanged`.
- **Планирование:** `AutomationEngine.reconcile()` пересчитывает alarms из настроек. `handleAlarm` запускает модуль, если автоматизация включена, модуль включён, не на паузе и разрешён глобальным режимом.
- **Background ↔ content (этап 3):** модуль отправляет команду во вкладку (`chrome.tabs.sendMessage`), content-адаптер выполняет действие в DOM и возвращает подтверждённое состояние.
- **История:** в IndexedDB записываются только события. В статистике считаются события с `confirmed: true`, то есть подтверждённые Twitch.

## Хранилища

| Данные | Где |
|---|---|
| Настройки (синхронизируются между устройствами) | `chrome.storage.sync`, ключ `settings.v1`, валидация zod |
| Состояние движка | `chrome.storage.local`, `engine.v1` |
| OAuth-токены (этап 2) | `chrome.storage.local` |
| История / статистика | IndexedDB `twitchflow.events` |

## Принципы

- Каждый модуль реализует `AutomationModule` и регистрируется в движке. Пока модуль не зарегистрирован, UI честно показывает «Не реализован» и причину.
- Один модуль никогда не запускается параллельно сам с собой. Каждый запуск ограничен таймаутом 60 с.
- Все Helix-запросы идут через `RateLimiter`: token bucket на 800 очков/мин, учитывает заголовки `Ratelimit-*`.
- Порт под Firefox: chrome.* API используются через тонкие порты (`KeyValueStore`, `AlarmScheduler`), поэтому подменяются на `browser.*`.
