import {chromium} from 'playwright'
const b=await chromium.launch()
const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'en-US',timezoneId:'Asia/Baku'})
p.setDefaultTimeout(9500)
const click=name=>p.getByRole('button',{name,exact:typeof name==='string'}).click()
const shot=async name=>{await p.waitForTimeout(500);await p.screenshot({path:'.local/qa-vision/'+name+'.png'})}
try{
await p.goto('http://127.0.0.1:4173/')
await click('Choose my items')
for(const item of ['Suede bomber','Ribbed sweater','Pleated trousers','Leather loafers','Striped shirt','White sneakers','Straight-leg jeans','Hooded sweatshirt','Knit top','Running shoes'])await click(item)
await click('Build an outfit')
await p.getByText('From your wardrobe',{exact:true}).waitFor()
for(const row of [['S',155,85,66,90],['XL',192,114,106,117]]){
await click('Profile')
await click(/Sizes and measurements/)
for(const [i,name] of ['Clothing','Height','Chest','Waist','Hips'].entries())await p.getByLabel(name,{exact:true}).fill(String(row[i]))
await shot(row[0]+'-profile')
await click('Save')
await click('Today')
await p.reload()
await p.getByText('From your wardrobe',{exact:true}).waitFor()
for(const n of [1,2,3]){
await shot(row[0]+'-look-'+n)
console.log(row,n,await p.locator('.cutout').evaluateAll(xs=>xs.map(x=>x.title)))
if(n<3)await click('Next outfit')
}
}
}finally{await b.close()}
