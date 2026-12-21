# Круг слов — a word game for Grandma

A simple Russian word-circle crossword built as a Telegram Mini App. It has large letters and buttons for the iPad, and no coins, shop or duels.

## Files

| File | What it is |
|---|---|
| `index.html` | The page and its styles |
| `game.js` | The game logic. You don't need to edit it. |
| `levels.js` | **The levels.** This is the only file you edit to add levels. |
| `telegram-web-app.js` | Telegram's official Mini App script, stored here so the game doesn't depend on telegram.org being reachable. To update it, download it again from https://telegram.org/js/telegram-web-app.js. You rarely need to. |

## How she plays

- **Swipe** across the letters in the circle to make a word, then lift the finger.
- If swiping is hard, she can **tap** letters one at a time instead. A word that belongs in the grid fills in by itself. The **✓** button checks any other word, and **✕** clears the letters.
- **💡 Подсказка** opens one letter and costs one hint from the bank (the number on the button). The bank starts with 5 hints; each new bonus word gives +1 and each level completed for the first time gives +1. "Start the level again" doesn't pay out twice. Change the numbers at `HINTS_START`, `HINTS_PER_BONUS`, `HINTS_PER_LEVEL` in game.js.
- A level solved **without any hints** grows a golden flower ✨ in the garden.
- **🔀 Перемешать** shuffles the letters in the circle.
- **☰ Уровни** lets her pick any level or start the current level again.
- **🌳 Сад** opens her garden. The garden is made of plots, one for every 10 levels, and each finished level grows one plant on its plot. Plots follow the seasons (spring, summer, autumn, winter, then spring again) and each has its own theme: «Цветник», «Ягодник», «Урожай», «Зимний двор», «Яблоневый сад», «Огород», «Грибная поляна», «Новый год» and so on, 12 different plots in total before they repeat. Spring has falling petals, autumn falling leaves, winter snow. Two visitors come to each plot: one when it is half grown, one when it is complete. The ◀ ▶ arrows flip between plots she has reached. After each level, the win screen shows the new plant, and when a plot is complete it announces the next plot.
  To change plot themes or plants, edit the `SEASONS` list in `game.js`.
- **🌙 / ☀️** in the top right corner switches between the light and dark themes. The choice is remembered. The game starts in the light theme. In the dark theme the garden turns into a night garden with a moon and stars.
- Е and Ё count as the same letter.
- Progress is saved automatically on the device and in Telegram's cloud storage, so it follows her Telegram account to any phone, tablet or computer (it must be the same bot). Each level is stored in the cloud separately, so there's no size limit as levels are added. When the game opens, the device copy and the cloud copy are merged level by level, and the copy of each level that changed last wins. The grey line at the bottom of the ☰ Уровни menu shows the cloud status.

## Adding a level

Open `levels.js` and add a line to the list:

```js
{ words: ["САМОВАР", "СОВА", "РОСА", "РАМА", "МОРС", "СОМ", "ОСА", "ВОР"] },
```

The circle letters and the crossword grid are made automatically from the words. Put the long word first and use only its letters in the shorter words.

Optional fields:

```js
{ words: ["..."], bonus: ["СОР", "МОР"] }   // extra accepted words, not shown in the grid
{ words: ["..."], letters: "САМОВАР" }      // set the circle letters yourself
```

To check a new level, open the game in a browser and look at the console (F12). A level with a mistake, such as a word that can't be made from the circle's letters, produces a warning there.

## Testing on your computer

The page has to be served from a small local web server. Run this from the project folder:

```powershell
npx serve .
```

Then open the address it prints in your browser.

## Putting it on Telegram

1. **Host the four files (`index.html`, `game.js`, `levels.js`, `telegram-web-app.js`) on any HTTPS static host.** For a player in Russia, use **Yandex Object Storage** (Yandex Cloud static website hosting; the most reliable there) or **GitHub Pages** (free; mostly reachable from Russia as of late 2026). Avoid Cloudflare Pages, Vercel and Netlify, which are often blocked or unstable in Russia. You get a URL like `https://your-name.github.io/krug-slov/`.
2. In Telegram, open **@BotFather**:
   - Send `/newbot` and follow the steps to create a bot.
   - Send `/newapp`, choose the bot, and give it a title, description and photo. When it asks for the Web App URL, paste your hosting URL. You get a link like `t.me/YourBot/game`.
   - Optional: send `/mybots`, then choose **Bot Settings → Menu Button** and set the same URL. A "Play" button then appears in the chat with the bot.
3. Send Grandma the link. She taps it, and the game opens full screen.

To add levels later, edit `levels.js` and upload it again. Her progress on her existing levels is kept.
