// Each Personalization card opens with an icon tile, its title and one line saying what it holds.
// The lines describe what the card really contains; nothing here promises a control the card does not have.
export const SECTION_HEADS = Object.freeze({
  'Colour and density': ['palette', 'Theme, look, accent colour, spacing and motion.'],
  'Type': ['text', 'Font family, size and weight, with a live preview.'],
  'Name and logo': ['image', 'The name and picture this app shows.'],
  'School mode': ['lock', 'A simpler mode behind a local lock.'],
  'Language and voice': ['language', 'Which language the app uses and how playful its messages are.'],
  'Narrator': ['play', 'Reads events aloud with a voice on this PC.'],
  'Attention': ['info', 'Help for staying with one task at a time.'],
  'Schedules': ['history', 'Change the look at set times.']
});

/** Select fields shown as a segmented button group. The select stays in the page as the value's source. */
export const SEGMENTED_FIELDS = new Set(['Look', 'Density', 'Motion']);

export const SECTION_HEAD_COPY = Object.freeze({
  'Theme, look, accent colour, spacing and motion.': '主題、外觀風格、強調色、間距同動態。',
  'Font family, size and weight, with a live preview.': '字體、大小同粗幼，即時預覽。',
  'The name and picture this app shows.': '呢個程式顯示嘅名同圖片。',
  'A simpler mode behind a local lock.': '有本機鎖嘅簡單模式。',
  'Which language the app uses and how playful its messages are.': '程式用邊種語言，訊息有幾搞笑。',
  'Reads events aloud with a voice on this PC.': '用呢部電腦嘅聲音讀出發生咗咩事。',
  'Help for staying with one task at a time.': '幫你一次專心做一件事。',
  'Change the look at set times.': '喺指定時間轉外觀。'
});
