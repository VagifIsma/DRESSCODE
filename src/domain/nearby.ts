// Coordinates come from the public Store metadata for each Wolt venue.
// A listing alone is not proof of physical branch stock.
export const venues = [
  {
    key: 'decathlon',
    title: 'Decathlon',
    place: '28 Mall',
    lat: 40.3790625,
    lng: 49.8467654,
    sections: ['godkclr-26', 'koynklr-gofta-t-shirt-80', 'svitisortu-kisi-40'],
  },
  {
    key: 'tudorss',
    title: 'Tudors',
    place: 'Metropark',
    lat: 40.4033866,
    lng: 49.8728557,
    sections: ['paltarlar-1'],
  },
  {
    key: 'meshque-azerbaijan',
    title: 'Meshque',
    place: 'Ağa Nemətulla, 2',
    lat: 40.39325159,
    lng: 49.882396,
    sections: ['kisi-kolleksiyasi-11', 'qis-kolleksiyasi-5'],
  },
  {
    key: 'neftchi-pfk',
    title: 'Neftçi',
    place: 'C. Naxçıvanski, 54',
    lat: 40.40098238,
    lng: 49.9447089,
    sections: ['moda-3'],
  },
  {
    key: 'sabah-fanstore',
    title: 'Sabah Fanstore',
    place: 'Neftçilər prospekti',
    lat: 40.3660806,
    lng: 49.8367373,
    sections: ['paltarlar-2'],
  },
]
export type Venue = (typeof venues)[number]
export type Point = { lat: number; lng: number }
export function distance(a: Point, b: Point) {
  const rad = Math.PI / 180
  return (
    12742 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
            Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2,
        ),
      ),
    )
  )
}
export const venueUrl = (v: Venue) => 'https://wolt.com/en/aze/baku/venue/' + v.key
export type Listing = {
  name: string
  id: string
  link: string
  price: number
  quantity?: number
  asset: string
  size?: string
  image?: string
}
export type Inventory = { checked: number; items: Listing[]; partial: boolean }
const types: [RegExp, string][] = [
  [/hood|hudi|kapüş|kapus|svit(i|ı)?şort|sweatshirt/, 'hoodie'],
  [/jaket|jacket|gödək|pencəy|windbreaker/, 'raincoat'],
  [/t-shirt|tshirt|polo|t shirt|futbolka|forma|fanat|azarkeş/, 'tee'],
  [/köynək|shirt/, 'oxford'],
  [/sviter|sweater|finka|trikotaj/, 'cream'],
  [/şort|short/, 'shorts'],
  [/şalvar|pants|leqin|tayt|jogger/, 'sweats'],
  [/ayaqqabı|sneaker/, 'trainers'],
  [/don\b|dress/, 'wrap'],
  [/papaq|cap\b/, 'cap'],
  [/şərf|scarf/, 'scarf'],
  [/jilet/, 'blazer'],
]
export function parsePage(html: string, v: Venue): Listing[] {
  const script = (kind: string) =>
    html.match(new RegExp('<script[^>]*' + kind + '[^>]*>([\\s\\S]*?)</script>', 'i'))?.[1]
  const shop = JSON.parse(script('application/ld\\+json') || 'null')
  if (
    !shop?.geo ||
    shop.address?.addressCountry !== 'AZ' ||
    !Number.isFinite(shop.geo.latitude) ||
    !Number.isFinite(shop.geo.longitude) ||
    distance(v, { lat: shop.geo.latitude, lng: shop.geo.longitude }) > 0.5
  )
    throw Error('Адрес магазина изменился')
  const links = new Map<string, string>()
  for (const m of html.matchAll(
    /href="(\/en\/aze\/baku\/venue\/[a-z0-9-]+\/[^"?#/]+-itemid-([a-f0-9]{24}))"/g,
  )) {
    if (m[1].startsWith('/en/aze/baku/venue/' + v.key + '/')) links.set(m[2], 'https://wolt.com' + m[1])
  }
  const products = new Map<string, Listing>()
  const tree = JSON.parse(script('class="query-state"') || 'null')
  if (!tree?.queries || !links.size) throw Error('Витрина недоступна')
  function visit(value: unknown, depth = 0) {
    if (!value || typeof value !== 'object' || depth > 24) return
    const t = value as Record<string, unknown>
    if (
      typeof t.id === 'string' &&
      links.has(t.id) &&
      typeof t.name === 'string' &&
      typeof t.price === 'number' &&
      t.price > 0 &&
      'disabled_info' in t
    ) {
      if (
        t.disabled_info ||
        t.is_wolt_plus_only ||
        (typeof t.purchasable_balance === 'number' && t.purchasable_balance <= 0)
      )
        return
      const name = t.name.trim().slice(0, 160)
      const norm = name.toLocaleLowerCase('az')
      if (/uşaq|oğlan|qız |kids|junior|çanta|alt geyim/.test(norm)) return
      const asset = types.find(([re]) => re.test(norm))?.[1]
      if (!asset) return
      const size = name
        .toUpperCase()
        .match(/\b(?:[2-5]?X{1,3}[LS]|XS|S|M|L|XL)(?:[-/](?:XS|S|M|L|XL))?\b|ONE SIZE/)?.[0]
      const quantity =
        t.should_display_purchasable_balance === true &&
        typeof t.purchasable_balance === 'number' &&
        Number.isSafeInteger(t.purchasable_balance)
          ? t.purchasable_balance
          : undefined
      const src = Array.isArray(t.images) ? t.images[0]?.url : ''
      const proxy =
        typeof src === 'string'
          ? src.replace(
              /^https:\/\/wolt-menu-images-cdn\.wolt\.com\/menu-images\//,
              'https://imageproxy.wolt.com/menu/menu-images/',
            )
          : ''
      const image =
        /^https:\/\/imageproxy\.wolt\.com\/(?:assets\/[a-f0-9]+|menu\/menu-images\/[a-f0-9]+\/[^/?#]+)$/i.test(
          proxy,
        )
          ? proxy + '?w=280'
          : undefined
      products.set(t.id, {
        name,
        id: t.id,
        link: links.get(t.id)!,
        asset,
        size,
        price: t.price / 100,
        quantity,
        image,
      })
      return
    }
    for (const child of Object.values(t)) visit(child, depth + 1)
  }
  for (const query of tree.queries) visit(query?.state?.data)
  return [...products.values()]
}
export async function getInventory(
  v: Venue,
  read: (url: string) => Promise<string>,
): Promise<Inventory> {
  const checked = Date.now()
  const rows = await Promise.allSettled(
    v.sections.map(async (s) => parsePage(await read(venueUrl(v) + '/items/' + s), v)),
  )
  const products = new Map<string, Listing>()
  const good = rows.filter((row) => row.status === 'fulfilled')
  if (!good.length) throw Error('Витрина не ответила.')
  for (const row of good) for (const i of row.value) products.set(i.id, i)
  return { checked, items: [...products.values()], partial: good.length < rows.length }
}
