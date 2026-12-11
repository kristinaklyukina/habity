---
version: alpha
name: Warm Paper Habits
description: Светлая тёплая дизайн-система трекера привычек для студентов и молодых людей 16–25. Кремовая бумага, эспрессо-текст, шалфейный акцент и редакционная антиква Lora.
---

# Дизайн-система трекера привычек

## Overview

Продукт — спокойный ежедневный трекер для студентов и молодых людей 16–25: пять базовых привычек, одна отметка «выполнено», серия и рекорд, добавление и архив. Интерфейс должен считываться за 10–15 секунд в день и не превращаться в игру, отчёт или панель управления.

Характер: **тёплая бумага, тихая редакционность, один акцент**. Это не «фитнес-приложение» и не «продуктивность с конфетти». Ощущение — личный бумажный дневник, который аккуратно лежит на столе: мягкие формы, крупный воздух, спокойная антиква в заголовках, шалфейный цвет только там, где есть действие или прогресс.

Образец задаёт настроение, а не готовый экран. Из него берём тёплую нейтральную гамму, контрастную антикву, шалфейный акцент, терракотовые акценты-достижения, крупные скругления и низкую плотность. Не берём функции и элементы, которых нет в PRD.

| В образце | В целевой системе |
|---|---|
| Тёмный экран, почти чёрные карточки | Светлая бумага: фон `#F4EEE2`, поверхности `#FCF8EF` |
| Кремовый текст | Эспрессо-текст `#241C16` |
| Пыльный шалфей `#A3B289` | Глубокий шалфей `#5E7348` для действий, `#E7EDDA` и `#B7C79B` для состояний |
| Терракотовые кольца прогресса | Терракота только для рекорда; колец и процентов нет |
| Контрастная антиква в заголовках | Lora в заголовках экранов и названиях привычек |
| Пилюли и крупные скругления | Пилюли для действий, 20–24px для карточек |
| Золотая рамка телефона, промо-заголовок | Не переносим: это упаковка мокапа, а не интерфейс |
| Вкладки Events/Lists, неделя, поиск, сортировка, фильтры, «+»-FAB, проценты | Не переносим: функции вне объёма PRD |

Границы системы:

- только светлая тема; тёмная тема не входит в эту версию и в этот DESIGN.md;
- тексты, `aria-label`, сценарий, `localStorage` и расчёты серий не меняются;
- визуальная пересборка допускается внутри существующих экранов, но не добавляет экранов, вкладок и элементов управления;
- вариант A сохраняется по смыслу: строки-карточки и квадратный чекбокс; варианты B/C не вводятся;
- анимации — только служебные переходы цвета и ширины, без появления, конфетти и bounce.

## Colors

Палитра построена на тёплых нейтралях и одном смысловом акценте. Пропорция: примерно 70% — бумага и поверхности, 20% — чернила, 10% — шалфей, терракота и служебные цвета.

- **Бумага.** `background` `#F4EEE2` — тёплый кремовый холст; `surface` `#FCF8EF` — карточки и поля; `surface-sunken` `#F7F1E5` — вложенные и пустые блоки; `surface-veil` `#FCF8EFEB` — только нижняя панель с blur.
- **Чернила.** `ink` `#241C16` — основной текст; `ink-muted` `#6D6155` — подписи и мета; `ink-faint` `#75685B` — только плейсхолдеры и необязательные подсказки.
- **Шалфей (primary).** `primary` `#5E7348` — заливка главной кнопки, прогресс, отмеченный чекбокс; `primary-hover` `#51653D` и `primary-pressed` `#475A36` — состояния; `primary-deep` `#3F5030` — текст на `primary-soft`; `primary-soft` `#E7EDDA` — выполненные строки и активная вкладка; `primary-pastel` `#B7C79B` — плашка «всё выполнено» и кнопка на тёмном тосте; на светлом фоне как заливку кнопок не используем.
- **Терракота (record).** `clay-deep` `#8E4A2F` — только значение рекорда; `clay-soft` `#F2DFD2` — фон встроенного подтверждения. Терракота никогда не означает действие.
- **Служебные.** `danger` `#A23E36` и `danger-soft` `#F6E0DC` — только ошибки и необратимое удаление; `warning-soft` `#F6E8CC` и `warning-ink` `#7A5316` — восстановление данных; `on-dark` `#F8F1E4` — текст и иконки на эспрессо, шалфее и красном.
- **Границы.** `border` `#E4D9C7` — декоративные волосяные линии карточек; `border-control` `#94836B` — границы полей и чекбоксов, где граница обязана читаться.

Контраст проверен по WCAG AA:

- `ink` на `background` — 14,5:1, на `surface` — 15,8:1;
- `ink-muted` на `surface` — 5,7:1; `ink-faint` — 5,1:1;
- `on-dark` на `primary` — 4,65:1; `primary` на `surface` — 4,9:1;
- `primary-deep` на `primary-soft` — 7,3:1;
- `clay-deep` на `surface` — 6,3:1;
- `danger` на `surface` — 6,0:1, на `danger-soft` — 5,1:1;
- `warning-ink` на `warning-soft` — 5,6:1;
- `border-control` на `surface` — 3,5:1, это минимум для границ элементов управления.

```yaml
colors:
  background: "#F4EEE2"
  surface: "#FCF8EF"
  surface-sunken: "#F7F1E5"
  surface-veil: "#FCF8EFEB"
  ink: "#241C16"
  ink-muted: "#6D6155"
  ink-faint: "#75685B"
  border: "#E4D9C7"
  border-control: "#94836B"
  primary: "#5E7348"
  primary-hover: "#51653D"
  primary-pressed: "#475A36"
  primary-deep: "#3F5030"
  primary-soft: "#E7EDDA"
  primary-pastel: "#B7C79B"
  clay-deep: "#8E4A2F"
  clay-soft: "#F2DFD2"
  danger: "#A23E36"
  danger-soft: "#F6E0DC"
  warning-soft: "#F6E8CC"
  warning-ink: "#7A5316"
  on-dark: "#F8F1E4"
```

Запрещено: чистый чёрный и белый, лавандовый и фиолетовый из прежней палитры, яркий красный, градиенты, неон, золото в интерфейсе. Золотая рамка на образце — часть промо-мокапа; в продукте её нет.

## Typography

Два шрифта, две роли, без исключений:

- **Lora** — только заголовки экранов и названия привычек. Антиква с кириллицей, вес 500–600. Она даёт «дневниковую» интонацию, но не годится для мелкого интерфейсного текста.
- **Inter** — весь служебный текст: даты, мета, кнопки, поля, подписи, числа. Веса 400–600, число — табличные цифры.

Шрифты кладём в проект файлами woff2 (латиница + кириллица), без внешнего CDN. Запасной стек: Lora → Georgia → serif; Inter → системный sans. Это важно для офлайн-демо и для одинакового вида на macOS, Windows и Android.

Правила набора:

- заголовок экрана — 32px Lora 600, на 320px — 28px; перенос по словам, без обрезки;
- название привычки — 18px Lora 500; длинное название переносится целиком, до 60 символов, без многоточия;
- основной текст — 16px Inter 400, межстрочный 1,5; 14px — только мета, подсказки и тосты;
- подписи-надзаголовки — 12px Inter 600, uppercase, трекинг 0,1em; только короткие метки («Прогресс дня», «В архиве»), не целые фразы;
- кнопки и вкладки — 15px Inter 600; без uppercase и без разрядки;
- числа прогресса, серии, рекорда и таймера — табличные цифры (`tnum`), чтобы значение не «прыгало»;
- отрицательный трекинг — только у крупных заголовков; в тексте и кнопках — 0;
- курсив, подчёркивание и веса 700+ не используем; зачёркивание (`line-through`) — только для названий выполненных привычек.

```yaml
typography:
  display:
    fontFamily: "Lora, Georgia, 'Times New Roman', serif"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: -0.015em
  display-sm:
    fontFamily: "Lora, Georgia, 'Times New Roman', serif"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.01em
  title:
    fontFamily: "Lora, Georgia, 'Times New Roman', serif"
    fontSize: 20px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: 0
  habit:
    fontFamily: "Lora, Georgia, 'Times New Roman', serif"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: 0
  body:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  body-sm:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0
  caption:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: 0
  label:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: 0.1em
  button:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: 0.01em
  number:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: 0.01em
    fontFeature: '"tnum" 1'
```

## Layout

Мобильный-first, одна колонка, максимум **480px**. На широком экране приложение остаётся узкой «страницей» по центру, а не растягивается на весь браузер.

- базовый шаг — 4px; шкала 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48 / 64;
- боковой отступ — 20px, на ширине до 360px — 16px;
- шапка: 28px сверху, 18px снизу; между секциями — 32px;
- карточки: внутренний отступ 20px; между карточками — 12px; между строками привычек — 10px;
- строка привычки — минимум 72px, поле ввода и главная кнопка — 48px, вторичная кнопка — 44px, текстовая — 40px;
- нижняя панель — 64px + `env(safe-area-inset-bottom)`; контент получает нижний отступ 96px, чтобы последняя строка не уходила под панель;
- касаемая область — не меньше 44×44px; у компактных текстовых кнопок визуальная высота 40px, но зона нажатия расширяется до 44px; чекбокс 26px — только визуальный размер, кликается вся строка;
- длинные названия переносятся по словам, без обрезки и без горизонтальной прокрутки; проверка обязательна на 320px и 390px;
- основной текст не выключаем по ширине и не центрируем; центр — только в пустых состояниях.

```yaml
spacing:
  base: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 20px
  xl: 24px
  2xl: 32px
  3xl: 40px
  4xl: 48px
  5xl: 64px
  gutter: 20px
  gutter-compact: 16px
  content-max: 480px
  touch: 44px
  row-gap: 10px
  card-gap: 12px
  section-gap: 32px
  tabbar-height: 64px
```

## Elevation & Depth

Глубина — **тональные слои и волосяные границы**, а не тени. Фон, поверхность и утопленная поверхность различаются цветом на несколько процентов; карточка и строка дополнительно получают рамку 1px `border`. Этого достаточно, чтобы отделить слои на кремовом фоне.

- карточки, строки, поля и пустые состояния — **без тени**;
- нижняя панель — единственная «полупрозрачная» поверхность: `surface-veil` (92% непрозрачности), blur 12px и линия 1px сверху; это не стеклянная карточка, а функциональная фиксация навигации;
- тост — единственный элемент с заметной тенью: `0 12px 32px rgba(36, 28, 22, 0.18)`, потому что он перекрывает контент;
- фокус — видимое кольцо 2px `primary` с отступом 2px; на тёмном тосте — 2px `on-dark`;
- внутренние тени, неоморфизм, свечения и градиенты запрещены;
- движение: 120–160 мс `ease-out` только для цвета, прозрачности и ширины прогресса; появление/исчезновение, пружины и bounce не используем; при `prefers-reduced-motion: reduce` переходы отключаются.

## Shapes

Форма — **мягкая архитектура без острых углов**. Крупные радиусы у поверхностей, пилюли у действий, один квадратный чекбокс как осознанный контраст.

- карточки, прогресс-блок, пустое состояние — 24px;
- строка привычки, тост и праздничная плашка — 20px;
- поле ввода, предупреждения, подтверждение — 16px;
- чекбокс — 8px (квадрат со скруглением, не круг);
- кнопки и вкладки — полная пилюля;
- верхние углы нижней панели — 24px;
- границы: 1px у карточек и полей, 1,5px у чекбокса, 2px только у фокуса;
- полное скругление используем у кнопок, вкладок и полосы прогресса; карточку-пилюлю не делаем;
- смешивать разные радиусы в одном компоненте, делать асимметричные углы и «срезанные» углы запрещено.

```yaml
rounded:
  xs: 8px
  sm: 12px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Components

### Шапка и экран

Шапка — без надзаголовка и без иконок: только название экрана Lora 32px `ink` и дата Inter 14px `ink-muted`. На 320px название — 28px. Никаких кнопок настроек, «домой» и меню из образца.

### Прогресс дня

Карточка 24px, отступ 20px. Сверху — метка `label` (uppercase, `ink-muted`) и счётчик `number` (`primary`, табличные цифры). Ниже — полоса 8px: трек `primary-soft`, заливка `primary`, оба радиуса `full`. Кольца, проценты и секторные диаграммы не используем: прогресс бинарный и линейный.

### Строка привычки и чекбокс

Строка — карточка 20px, минимум 72px, отступ 16px, фон `surface`, рамка 1px `border`. Слева чекбокс 26px с радиусом 8px и рамкой 1,5px `border-control`; справа — мета: «3 дня», «Без серии», «рекорд 5» через интерпункт. Название — Lora 18px, занимает всё свободное место и переносится.

Выполненная строка: фон `primary-soft`, название `ink-muted` и зачёркнуто (`line-through`, цвет линии — как у текста). Статус читают чекбокс, шалфейный фон и зачёркнутое название. Чекбокс отмечен: заливка `primary`, галочка `on-dark`. Нажатие — `surface-sunken`. Фокус — кольцо вокруг всей строки, не только вокруг чекбокса. Вся строка кликабельна; отдельный `aria-label` чекбокса сохраняется.

### Кнопки

- **Главная** — 48px, пилюля, `primary` + `on-dark`; hover `primary-hover`, pressed `primary-pressed`, disabled `primary-soft` + `ink-muted`. В компактном подтверждении — 44px. Одна главная кнопка на экран.
- **Вторичная** — 44px, прозрачная, текст `ink`, рамка 1px `border-control`; для «Вернуть», «Отмена», «Открыть архив».
- **Тихо-текстовая** — 40px, без рамки, `ink-muted`; для «Убрать».
- **Опасная** — 44px, `danger` + `on-dark`; только необратимые: «Да, удалить» и «Заменить» (сброс демо). **Опасная-текстовая** — 40px, `danger`, без заливки; для «Удалить» в архиве и «Сбросить демо-данные».
- Текст кнопок — из PRD, в предложении, без uppercase, без иконок. Иконка допустима только галочка, шеврон и «+» в текстовой ссылке. У кнопок высотой 40px зона нажатия — 44px за счёт прозрачного паддинга.

### Поле добавления

Поле на всю ширину, 48px, радиус 16px, фон `surface`, рамка 1px `border-control`, плейсхолдер `ink-faint`. Фокус — 2px `primary`. Кнопка «Добавить» — под полем, на всю ширину. Ошибка дубликата — 13px `danger` под полем, с отступом 6px; поле не перекрашивается в красный, сообщение остаётся текстом.

### Вкладки

Две вкладки, панель 64px, равные колонки, активная — `primary-soft` + `primary-deep`, неактивная — `ink-muted`. Высота вкладки 44px, радиус `full`. Иконок нет. Активное состояние — заливка, а не только цвет текста.

### Плашки и предупреждения

- «Все привычки выполнены» — `primary-pastel` + `ink`, 20px, отступ 16px; без иконок и конфетти.
- Восстановление данных — `warning-soft` + `warning-ink`, 16px; кнопка «Понятно» — вторичная 44px.
- Ошибка записи — `danger-soft` + `danger`, 16px; кнопка «Повторить» — вторичная 44px. Плашка липнет к верху, но не перекрывает шапку.
- «Новый день» — `primary-soft` + `primary-deep`, 16px, 14px текст.

### Пустые состояния и архив

Пустое состояние — `surface-sunken`, рамка 1px dashed `border`, радиус 24px, отступ 32px, центр. Заголовок — Lora 20px, описание — 14px `ink-muted`, действие — главная кнопка. Это единственное место, где текст центрируется.

Архив — тихая зона: переключатель 44px с dashed-рамкой, подпись 14px, пояснение 13px. Строки архива — `surface-sunken`, dashed-рамка, название `ink-muted`, действия «Вернуть» и «Удалить» без заливки. После «Убрать» архив раскрывается сам; фокус остаётся на переключателе.

### Подтверждение и тост

Подтверждение — встроенная панель `clay-soft`, радиус 16px, отступ 12px; текст 14px, кнопки 44px. «Да, убрать» — главная 44px; «Да, удалить» и «Заменить» — опасная 44px; «Отмена» — вторичная 44px. Escape закрывает панель, фокус возвращается на кнопку, открывшую её; системные диалоги не используем.

Тост удаления — `ink` + `on-dark`, радиус 20px, отступ 16px, тень; кнопка «Вернуть» — `primary-pastel` + `ink`, 40px. Таймер 10 секунд — табличные цифры, одно удаление за раз. Тост стоит над нижней панелью и не перекрывает её.

### Фокус и доступность

Кольцо фокуса видно всегда, в том числе на кнопках-пилюлях и строках: 2px `primary`, offset 2px. На тёмных поверхностях — 2px `on-dark`. Контраст текста — не ниже 4,5:1, границ элементов управления — не ниже 3:1. Touch-target — 44px; у компактных кнопок — за счёт прозрачной зоны нажатия. `prefers-reduced-motion` уважается.

```yaml
components:
  app:
    backgroundColor: "{colors.background}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "{spacing.gutter}"
  screen-title:
    textColor: "{colors.ink}"
    typography: "{typography.display}"
  screen-title-compact:
    textColor: "{colors.ink}"
    typography: "{typography.display-sm}"
  screen-subtitle:
    textColor: "{colors.ink-muted}"
    typography: "{typography.body-sm}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "{spacing.lg}"
  progress-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
    padding: "{spacing.lg}"
  progress-label:
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
  progress-count:
    textColor: "{colors.primary}"
    typography: "{typography.number}"
  progress-track:
    backgroundColor: "{colors.primary-soft}"
    rounded: "{rounded.full}"
    height: "8px"
  progress-fill:
    backgroundColor: "{colors.primary}"
    rounded: "{rounded.full}"
  habit-row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.habit}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
  habit-row-done:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.ink-muted}"
  habit-row-pressed:
    backgroundColor: "{colors.surface-sunken}"
  habit-title:
    textColor: "{colors.ink}"
    typography: "{typography.habit}"
  habit-meta:
    textColor: "{colors.ink-muted}"
    typography: "{typography.caption}"
  record:
    textColor: "{colors.clay-deep}"
    typography: "{typography.caption}"
  checkbox:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xs}"
    size: "26px"
  checkbox-checked:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-dark}"
    rounded: "{rounded.xs}"
    size: "26px"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-dark}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    height: "48px"
    padding: "{spacing.lg}"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-primary-pressed:
    backgroundColor: "{colors.primary-pressed}"
  button-primary-disabled:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.ink-muted}"
  button-primary-sm:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-dark}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    height: "44px"
    padding: "{spacing.md}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    height: "44px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    height: "40px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.on-dark}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    height: "44px"
  button-danger-text:
    backgroundColor: "transparent"
    textColor: "{colors.danger}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    height: "40px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "{spacing.md}"
  tabbar:
    backgroundColor: "{colors.surface-veil}"
    height: "64px"
  tab:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    height: "44px"
  tab-active:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.primary-deep}"
  banner:
    backgroundColor: "{colors.primary-pastel}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
  alert-warning:
    backgroundColor: "{colors.warning-soft}"
    textColor: "{colors.warning-ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
  alert-danger:
    backgroundColor: "{colors.danger-soft}"
    textColor: "{colors.danger}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
  empty-state:
    backgroundColor: "{colors.surface-sunken}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "{spacing.2xl}"
  archive-toggle:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    height: "44px"
  confirm-panel:
    backgroundColor: "{colors.clay-soft}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "{spacing.sm}"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-dark}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
  toast-action:
    backgroundColor: "{colors.primary-pastel}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    height: "40px"
```

## Do's and Don'ts

- **Do** держать шалфей для действия, выбора и прогресса; терракотовый текст — только для рекорда, терракотовый фон — только для подтверждения; красный — только для ошибки, окончательного удаления и сброса демо-данных.
- **Do** использовать Lora только в заголовках экранов и названиях привычек, Inter — во всём остальном.
- **Do** сохранять крупные радиусы, 1px-границы и тональные слои: иерархия строится цветом поверхности, а не тенью.
- **Do** оставлять тексты PRD дословно, в предложении; короткие метки — единственное место для uppercase.
- **Do** проверять 320px и 390px, длинное название на 60 символов, фокус с клавиатуры, Escape и возврат фокуса.
- **Do** сохранять 44px touch-target и контраст AA; `border-control` — для всего, что должно быть заметно как элемент управления.
- **Don't** использовать чистый `#000`/`#fff`, лаванду, фиолетовый, яркий красный, градиенты, неон, стеклянные карточки и тяжёлые тени.
- **Don't** добавлять второй акцент, конкурирующий с шалфеем; не красить терракотой кнопки и ссылки; не использовать красный для «Убрать» — это обратимое действие.
- **Don't** набирать антиквой тело, поля, кнопки, подписи и длинные тексты; не использовать курсив и веса 700+.
- **Don't** зачёркивать невыполненные привычки и использовать зачёркивание вне названий выполненных: сигнал статуса — чекбокс, шалфейный фон и зачёркнутое название.
- **Don't** переносить из образца вкладки Events/Lists, недельную полосу и календарь, поиск, сортировку, фильтры, меню, иконки-эмодзи, теги, кольца и проценты, секцию «Other days», «+»-FAB, промо-заголовок и рамку телефона.
- **Don't** добавлять экраны, функции, тёмную тему и анимации появления; не менять сценарий, `localStorage` и расчёты серий.
- **Don't** центрировать основной текст и не выключать его по ширине; центр — только в пустом состоянии.
- **Don't** делать тени у карточек и строк; единственная тень — тост; нижняя панель отделяется границей и blur, без тени.
- **Don't** использовать границы толще 1px, кроме чекбокса (1,5px) и фокуса (2px).

Критерии визуальной приёмки: на 320px и 390px нет горизонтальной прокрутки; длинное название видно целиком; контраст текста и границ соответствует AA; фокус видим на всех интерактивных элементах; в интерфейсе нет ни одного элемента из списка «не переносим»; тексты и поведение совпадают с PRD.
