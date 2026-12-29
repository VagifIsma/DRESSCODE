import { fresh, uid, type Color, type Day, type Garment, type Slot, type Vault } from './model'

function piece(
  asset: string,
  name: string,
  slot: Slot,
  color: Color,
  warmth: number,
  formal: number,
  opts: Partial<Garment> = {},
): Garment {
  return {
    id: asset,
    asset,
    name,
    slot,
    color,
    warmth,
    formal,
    rain: 'no',
    walk: true,
    fit: 'regular',
    active: false,
    covered: true,
    pattern: false,
    source: 'template',
    size: '',
    brand: '',
    favorite: false,
    status: 'ready',
    updated: 0,
    ...opts,
  }
}
export const library: Garment[] = [
  piece('bomber', 'Замшевый бомбер', 'outer', 'burgundy', 2, 2, { fit: 'loose' }),
  piece('cream', 'Джемпер в рубчик', 'top', 'ivory', 2, 2),
  piece('trousers', 'Брюки с защипами', 'bottom', 'charcoal', 2, 3, { fit: 'loose' }),
  piece('loafers', 'Кожаные лоферы', 'shoes', 'black', 1, 3, { walk: false }),
  piece('denim', 'Джинсовая куртка', 'outer', 'blue', 1, 1),
  piece('oxford', 'Рубашка в полоску', 'top', 'sky', 1, 3, { pattern: true }),
  piece('sneakers', 'Белые кеды', 'shoes', 'white', 1, 1, { active: true }),
  piece('jeans', 'Прямые джинсы', 'bottom', 'sky', 2, 1),
  piece('blazer', 'Бежевый пиджак', 'layer', 'tan', 1, 3, { fit: 'loose' }),
  piece('tank', 'Трикотажный топ', 'top', 'black', 0, 1, { active: true, fit: 'slim', covered: false }),
  piece('boots', 'Ботинки челси', 'shoes', 'black', 3, 2, { rain: 'yes' }),
  piece('skirt', 'Атласная юбка', 'bottom', 'ivory', 1, 3, { fit: 'loose' }),
  piece('wrap', 'Платье с запахом', 'one', 'black', 1, 3, { covered: false }),
  piece('ruby', 'Красное платье', 'one', 'red', 0, 3, { covered: false }),
  piece('flats', 'Туфли с ремешком', 'shoes', 'burgundy', 1, 3),
  piece('bag', 'Сумка на плечо', 'extra', 'black', 0, 2),
  piece('coat', 'Пальто из шерсти', 'outer', 'brown', 3, 3),
  piece('hoodie', 'Худи с капюшоном', 'top', 'olive', 2, 0, { active: true, fit: 'loose' }),
  piece('trainers', 'Кроссовки', 'shoes', 'grey', 1, 0, { active: true }),
  piece('sweats', 'Джоггеры', 'bottom', 'grey', 2, 0, { active: true, fit: 'loose' }),
  piece('raincoat', 'Куртка от дождя', 'outer', 'olive', 2, 1, { rain: 'yes', active: true }),
  piece('tee', 'Белая футболка', 'top', 'white', 0, 1, { active: true, covered: false }),
  piece('sandals', 'Кожаные сандалии', 'shoes', 'brown', 0, 1, { covered: false }),
  piece('shorts', 'Льняные шорты', 'bottom', 'navy', 0, 1, { active: true, covered: false }),
  piece('puffer', 'Стёганый пуховик', 'outer', 'black', 4, 1, { rain: 'yes', fit: 'loose' }),
  piece('navy', 'Тёмная водолазка', 'top', 'navy', 2, 2, { fit: 'slim' }),
  piece('scarf', 'Красный шарф', 'extra', 'red', 2, 2),
  piece('socks', 'Новогодние носки', 'extra', 'red', 1, 0, { pattern: true }),
  piece('stripe', 'Тельняшка', 'top', 'navy', 1, 1, { pattern: true }),
  piece('cardigan', 'Объёмный кардиган', 'layer', 'ivory', 2, 1, { fit: 'loose' }),
  piece('cap', 'Бейсболка', 'extra', 'green', 0, 0, { active: true }),
  piece('chinos', 'Брюки чинос', 'bottom', 'tan', 1, 2),
]
export const byAsset: Record<string, Garment> = Object.fromEntries(library.map((i) => [i.id, i]))
export function fromTemplate(i: Garment): Garment {
  // Only copy material explicitly named by the selected template. This is
  // editable and is never inferred from a personal photo or a shop's image.
  const labeled: Record<string, string> = {
    bomber: 'Замша',
    loafers: 'Кожа',
    coat: 'Шерсть',
    sandals: 'Кожа',
    shorts: 'Лён',
  }
  return { ...i, material: i.material ?? labeled[i.id], id: uid(), updated: Date.now() }
}
export function blank(slot: Slot = 'top'): Garment {
  return {
    ...piece('custom', '', slot, 'black', 1, 1, {
      rain: 'unknown',
      source: 'manual',
      fit: 'any',
      walk: slot !== 'shoes',
    }),
    asset: undefined,
    id: uid(),
    updated: Date.now(),
  }
}
const defaultAsset: Record<Slot, string> = {
  top: 'tee',
  bottom: 'trousers',
  one: 'wrap',
  shoes: 'sneakers',
  layer: 'blazer',
  outer: 'coat',
  extra: 'bag',
}
export const illustration = (i: Garment) =>
  i.asset && Object.prototype.hasOwnProperty.call(byAsset, i.asset) && byAsset[i.asset].slot === i.slot
    ? i.asset
    : defaultAsset[i.slot]
export const photos = (i: Garment) => i.photo ?? '/wardrobe/' + illustration(i) + '.webp'
export const named = (ids: string[], items: Garment[]) =>
  ids.map((id) => items.find((i) => i.id === id)).filter((i): i is Garment => !!i)
const demoLooks: { ids: string[]; day: Partial<Day>; title: string; reason: string }[] = [
  {
    ids: ['cream', 'trousers', 'loafers', 'bomber'],
    day: { occasion: 'office', second: 'dinner' },
    title: 'В офис и на ужин',
    reason: 'К вечеру станет прохладнее. Возьми с собой замшевый бомбер.',
  },
  {
    ids: ['oxford', 'jeans', 'sneakers', 'denim'],
    day: { occasion: 'walk', walking: true },
    title: 'На прогулку',
    reason: 'Для долгой прогулки подойдут кеды. Голубая полоска поддержит цвет денима.',
  },
  {
    ids: ['wrap', 'flats', 'blazer', 'bag'],
    day: { occasion: 'date' },
    title: 'На свидание',
    reason: 'Бордовые туфли добавят акцент, а объёмный пиджак можно накинуть вечером.',
  },
]
export function demo(index: number) {
  const entry = demoLooks[index]
  const v = fresh()
  const day: Day = {
    ...v.day,
    ...entry.day,
    weather: { temp: 16, later: 12, sky: 'cloud', manual: true, wind: 12 },
    selected: entry.ids,
  }
  return { ...entry, state: { ...v, day, items: library } as Vault, count: demoLooks.length }
}

// Neutral category names also work for recoloured catalogue silhouettes.
export const shapeNames: Record<string, string> = {
  bomber: 'Бомбер',
  cream: 'Джемпер',
  trousers: 'Брюки с защипами',
  loafers: 'Лоферы',
  denim: 'Джинсовая куртка',
  oxford: 'Рубашка',
  sneakers: 'Кеды',
  jeans: 'Прямые джинсы',
  blazer: 'Пиджак',
  tank: 'Топ',
  boots: 'Ботинки челси',
  skirt: 'Юбка',
  wrap: 'Платье с запахом',
  ruby: 'Летнее платье',
  flats: 'Туфли с ремешком',
  bag: 'Сумка',
  coat: 'Пальто',
  hoodie: 'Худи',
  trainers: 'Кроссовки',
  sweats: 'Джоггеры',
  raincoat: 'Куртка',
  tee: 'Футболка',
  sandals: 'Сандалии',
  shorts: 'Шорты',
  puffer: 'Пуховик',
  navy: 'Водолазка',
  scarf: 'Шарф',
  socks: 'Носки',
  stripe: 'Тельняшка',
  cardigan: 'Кардиган',
  cap: 'Кепка',
  chinos: 'Брюки чинос',
}
export const suggestedName = (template: Garment) => shapeNames[template.id] ?? template.name
export function photoSuggestion(template?: Garment): Garment {
  const base = blank(template?.slot)
  // Scores are editable defaults. Fit, long walks and waterproofing must
  // come from the wearer, even for items that resemble a catalogue entry.
  return {
    ...base,
    source: 'photo',
    name: template ? suggestedName(template) : '',
    warmth: template?.warmth ?? base.warmth,
    formal: template?.formal ?? base.formal,
    walk: template?.slot !== 'shoes',
    covered: false,
    active: false,
    pattern: template?.pattern ?? false,
    fit: 'any',
    rain: 'unknown',
  }
}
