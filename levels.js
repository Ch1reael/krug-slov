/*
  ============================================================
   LEVELS — edit this file to add or change levels
  ============================================================

  Each level is a line like this:

      { words: ["КОТ", "ТОК", "КТО"] },

  That's it. The game does the rest by itself:
    • the letters in the circle are worked out from the words;
    • the crossword grid is laid out automatically;
    • Е and Ё count as the same letter (you can still write Ё in a word,
      and it will show as Ё in the grid).

  Tips:
    • Words must have at least 3 letters.
    • Easiest approach: take one long word (e.g. "САМОВАР") and list
      shorter words made from its letters ("СОВА", "РОСА", "СОМ"...).
    • 4–9 words per level works best. If some word doesn't fit into the
      grid, it still counts as a "bonus word" when found.

  Optional extras:
    • letters: "САМОВАР"   — set the circle letters explicitly
                             (otherwise they're calculated from the words).
    • bonus: ["СОР", "МОР"] — extra words that are accepted and praised,
                             but are not shown in the grid.

  Levels are played in the order listed here. You can add a new level
  anywhere; progress on other levels is kept.
*/

window.LEVELS = [
  { words: ["РЫБАК", "КРАБ", "БРАК", "БЫК", "РАК", "БАК", "БАР"] },
  { words: ["СТАНОК", "ТОСКА", "СОТКА", "ТАНК", "СТОН", "СТАН", "КОТ", "НОС", "СОК"] },
  { words: ["ПОДУШКА", "ПУШКА", "ДУША", "ПАУК", "ДУШ", "ПОД", "КОД", "ДОК", "ШОК"] },
  { words: ["КРАСОТА", "ТОСКА", "СОРТ", "РОСТ", "ТОРС", "ТАРА", "КОРА", "РОСА", "АРКА"] },
  { words: ["ЛОПАТКА", "ЛОПАТА", "ПАЛКА", "ПОЛКА", "ЛАПА", "ПЛОТ", "КОТ", "ПОТ"] },
  { words: ["ПИРОЖОК", "ПОРОК", "РОЖОК", "КОРЖ", "ОКОП", "ЖИР", "ПИР", "РОК"] },
  { words: ["ПАРОВОЗ", "ПРОЗА", "РОЗА", "ПОРА", "ВОЗ", "ЗОВ", "ПАР", "ВОР", "РОВ"] },
  { words: ["КОРЗИНА", "НОРКА", "РОЗА", "КОЗА", "ЗОНА", "НОРА", "ИКРА", "ЗНАК", "КРАН"] },
  { words: ["КАРАНДАШ", "ШАРАДА", "ДРАКА", "КРАН", "КАША", "РАНА", "ШАР", "ДАР", "РАК"] },
  { words: ["КОСТЁР", "СЕКТОР", "КРОТ", "ТРОС", "СОРТ", "РОТ", "КОТ", "СОК", "ТОК"] },
  { words: ["ВЕТЕРОК", "ВЕТЕР", "ВЕКО", "КРОТ", "ВЕК", "КОТ", "ВОР", "РОВ"] },
  { words: ["КОЛОБОК", "ОКОЛО", "БЛОК", "БОК", "ЛОБ", "КОЛ", "КОК"] },
  { words: ["САМОВАР", "СОВА", "РОСА", "РАМА", "МОРС", "СОМ", "ОСА", "ВОР"] },
  { words: ["ШОКОЛАД", "КОЛОДА", "ШКОЛА", "ЛОДКА", "ШОК", "КОД", "КОЛ", "ЛАД"] },
  { words: ["ПОДАРОК", "ПОРОК", "ПАРК", "КОРА", "ПОРА", "КОД", "ДАР", "ПАР", "РОК"] },
  { words: ["ЛИМОНАД", "ДОЛИНА", "ЛИМОН", "МОДА", "МИНА", "ИДОЛ", "ДОМ", "ДНО", "ЛОМ"] },
  { words: ["КАПУСТА", "ТАКСА", "ПАСТА", "КАСТА", "ПАУК", "СТУК", "КУСТ", "ПУСК", "СУП", "АКТ"] },
  { words: ["ПРАЗДНИК", "КАПРИЗ", "ПРИЗ", "ЗНАК", "ИКРА", "КРАН", "ПАРК", "ПИР", "ДАР"] },
  { words: ["АПЕЛЬСИН", "ПЕНАЛ", "ЛИСА", "ПИЛА", "СИЛА", "ЛИПА", "ПЛАН", "ПЕНА", "ЛЕНЬ", "САНИ", "ЛЕС", "ПЁС"] },
  { words: ["БАБУШКА", "ШУБКА", "БАБКА", "ШУБА", "КАША", "БАБА", "БУК"] },
];
