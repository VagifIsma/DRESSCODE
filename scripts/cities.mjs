// Source https://download.geonames.org/export/dump/cities15000.zip (GeoNames CC BY 4.0).
import fs from 'node:fs'
const data = fs
  .readFileSync('.local/cities.txt', 'utf8')
  .trim()
  .split('\n')
  .map((l) => l.split('\t'))
const cities = data
  .sort((a, b) => Number(b[14]) - Number(a[14]))
  .flatMap((row) => {
    const [, name, ascii, aliases, lat, lon, , , country, , , , , , , , , zone] = row
    if (!name || !zone) return []
    const alt = aliases
      .split(',')
      .filter((s) => /^[А-ЯЁ][а-яёА-ЯЁ -]+$/.test(s))
      .slice(0, 6)
    return [
      [
        name,
        ascii === name ? '' : ascii,
        alt.join('|'),
        country,
        +Number(lat).toFixed(2),
        +Number(lon).toFixed(2),
        zone,
      ],
    ]
  })
fs.writeFileSync('public/cities.json', JSON.stringify(cities))
console.log(
  cities.length,
  cities.find((i) => i[0] === 'Baku'),
)
