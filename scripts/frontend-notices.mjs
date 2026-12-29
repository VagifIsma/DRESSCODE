import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
const notices = [
  'Карта Баку · © OpenStreetMap contributors · https://www.openstreetmap.org/copyright · Geofabrik Azerbaijan · изменённая выборка baku.json распространяется по ODbL 1.0 https://opendatacommons.org/licenses/odbl/1-0/',
  'DRESSCODE · Ресурсы и библиотеки',
  'Данные городов и часовых поясов — GeoNames, https://www.geonames.org/ · CC BY 4.0 https://creativecommons.org/licenses/by/4.0/. Использована выборка cities15000. Оставлены названия и варианты написания, страны, центры городов с координатами до сотых и часовые пояса.',
  'По запросу доступны сводки прогноза погоды с Open-Meteo, https://open-meteo.com/. Показатели сведены к условиям до выбранного часа.',
  'CLIP ViT-B/32 · https://huggingface.co/Xenova/clip-vit-base-patch32 · https://github.com/openai/CLIP',
  'U²-Net · https://github.com/xuebinqin/U-2-Net · u2netp.onnx from https://github.com/danielgatis/rembg/releases/tag/v0.0.0',
]
for (const name of ['CLIP', 'ORT', 'U2NET']) {
  const file = 'public/models/LICENSE-' + name + '.txt'
  notices.push(file + '\n' + (await readFile(file, 'utf8')))
}
const packages = [
  '@fontsource-variable/manrope',
  '@fontsource/prata',
  'react',
  'react-dom',
  'scheduler',
  'lucide-react',
  'leaflet',
  'idb',
  'image-size',
  'zod',
  'flatbuffers',
  'long',
  'protobufjs',
  ...[
    'app',
    'geolocation',
    'camera',
    'core',
    'filesystem',
    'keyboard',
    'status-bar',
    'share',
    'ios',
    'android',
  ].map((k) => '@capacitor/' + k),
  ...['window', 'core', 'precaching', 'routing', 'strategies', 'cacheable-response'].map(
    (k) => 'workbox-' + k,
  ),
]
const groups = new Map()
for (const name of packages) {
  const root = join('node_modules', name)
  const meta = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  const license = (await readFile(join(root, 'LICENSE'), 'utf8')).trim()
  groups.set(license, [...(groups.get(license) || []), name + ' ' + meta.version])
}
for (const [license, names] of groups) notices.push(names.join(', ') + '\n' + license)
await writeFile('public/licenses.txt', notices.join('\n\n') + '\n')
