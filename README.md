# bb-plugin-agy-rotator

Плагин для **bb** с боковой панелью для быстрого переключения аккаунтов Antigravity (`antigravity-tools.exe`) и автоматической перезагрузки `provider-acp`.

## Возможности
- Отображение аккаунтов из `~/.antigravity_tools/accounts.json` (без чтения/передачи токенов в UI).
- Индикация активного аккаунта по целям `AGY`, `IDE`, `Classic`.
- Переключение в один клик на выбранный аккаунт или по кругу («Следующий»).
- Автоматический вызов `bb plugin reload provider-acp` после переключения.

## Установка в bb

```bash
bb plugin install https://github.com/nikitos7626/agy-rotator --yes
```

Или по тегу релиза:

```bash
bb plugin install git:https://github.com/nikitos7626/agy-rotator.git@^0.1.0 --yes
```

## Локальная разработка и проверки
```bash
npm install
npm run typecheck
npm test
bb plugin build .
bb plugin install . --yes
```
