import {chromium} from 'playwright'
const b=await chromium.launch()
const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ru-RU',timezoneId:'Asia/Baku'})
p.setDefaultTimeout(9500)
const click=name=>p.getByRole('button',{name,exact:typeof name==='string'}).click()
const shot=async name=>{await p.waitForTimeout(500);await p.screenshot({path:'.local/qa-vision/'+name+'.png'})}
try{
await p.goto('http://127.0.0.1:4173/')
await click('Выбрать свои вещи')
for(const item of ['Замшевый бомбер','Джемпер в рубчик','Брюки с защипами','Кожаные лоферы','Рубашка в полоску','Белые кеды','Прямые джинсы','Худи с капюшоном','Трикотажный топ','Кроссовки'])await click(item)
await click('Собрать образ')
await p.getByText('Из гардероба',{exact:true}).waitFor()
for(const row of [['S',155,85,66,90],['XL',192,114,106,117]]){
await click('Профиль')
await click(/Размеры и мерки/)
for(const [i,name] of ['Одежда','Рост','Грудь','Талия','Бёдра'].entries())await p.getByLabel(name,{exact:true}).fill(String(row[i]))
await shot(row[0]+'-profile')
await click('Сохранить')
await click('Сегодня')
await p.reload()
await p.getByText('Из гардероба',{exact:true}).waitFor()
for(const n of [1,2,3]){
await shot(row[0]+'-look-'+n)
console.log(row,n,await p.locator('.cutout').evaluateAll(xs=>xs.map(x=>x.title)))
if(n<3)await click('Следующий образ')
}
}
}finally{await b.close()}
