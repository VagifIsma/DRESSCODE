import sharp from 'sharp'
import {chromium,expect} from '@playwright/test'
const root='.local/qa-vision/'
async function generate(front,w){
const svg='<svg width="480" height="800" xmlns="http://www.w3.org/2000/svg"><rect width="480" height="800" fill="white"/><g fill="#31262d"><ellipse cx="240" cy="91" rx="35" ry="45"/><rect x="220" y="118" width="40" height="48"/><rect x="'+(240-w)+'" y="143" width="'+2*w+'" height="330" rx="23"/><rect x="198" y="431" width="40" height="317" rx="11"/><rect x="242" y="431" width="40" height="317" rx="11"/></g></svg>'
await sharp(Buffer.from(svg)).png().toFile(root+front+'.png')
}
await generate('front',72)
await generate('side',48)
const pieces=['oxford','cream','trousers','loafers']
const stack=await Promise.all(pieces.map(async(piece,i)=>({input:await sharp('public/wardrobe/'+piece+'.webp').resize(450,450,{fit:'contain',background:'#ffffff'}).png().toBuffer(),left:25+(i%2)*500,top:25+Math.floor(i/2)*500})))
await sharp({create:{width:1000,height:1000,channels:3,background:'#ffffff'}}).composite(stack).jpeg().toFile(root+'stack.jpg')
const b=await chromium.launch()
async function session(path){
const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'en-US',timezoneId:'Asia/Baku'})
const p=await c.newPage()
p.setDefaultTimeout(6000)
p.on('pageerror',e=>console.log('ERROR',e))
p.on('request',r=>{if(r.method()!=='GET')console.log('non-get',r.method(),r.url())})
const button=name=>p.getByRole('button',{name,exact:typeof name==='string'})
const click=name=>button(name).click()
const snap=async name=>{
await p.waitForTimeout(400)
await p.screenshot({path:root+name+'.png'})
console.log(name, (await p.locator('body').innerText()).replaceAll('\n','|').slice(-1250))
}
await p.goto('http://127.0.0.1:4173/')
await button('Add from photo').waitFor()
if(path==='scan'){
await snap('01-home')
await click('Profile')
await click(/Sizes and measurements/)
await snap('02-size')
await click(/Measure from two photos/)
await p.getByRole('switch',{name:/I’m at least 18/}).click()
await p.getByLabel('Measured height, cm').fill('174')
for(const [label,key] of [['Front','front'],['Side','side']]){
const [file]=await Promise.all([p.waitForEvent('filechooser'),click(label)])
await file.setFiles(root+key+'.png')
await button('Delete '+label.toLowerCase()+' photo').waitFor({timeout:20000})
}
await p.getByRole('switch',{name:/checked the outline/}).click()
await snap('03-dimensions')
await click('Use measurements')
await snap('04-form')
await click('Save')
await click('Today')
await snap('05-after')
await click('Choose my items')
await snap('06-catalog')
}else{
await click('Add from photo')
await snap('07-'+path+'-intro')
const files=path==='body'?[root+'front.png']:path==='pile'?[root+'stack.jpg']:pieces.map(x=>'public/wardrobe/'+x+'.webp')
const started=Date.now()
await p.getByLabel('Item photos',{exact:true}).setInputFiles(files)
await expect(p.locator('.draft-link')).toHaveCount(files.length,{timeout:35000}).catch(()=>console.log('no drafts'))
console.log(path,'elapsed',Date.now()-started)
await snap('08-'+path+'-draft')
if(path==='pile' && await button(/Split into/).count()){
await click(/Split into/)
await expect(p.locator('.draft-link')).toHaveCount(4,{timeout:60000})
await snap('10-pile-finished')
console.log('check states',await p.locator('.queue-entry').evaluateAll(nodes=>nodes.map(n=>({text:n.innerText,selected:n.querySelector('[aria-pressed]')?.getAttribute('aria-pressed')}))))
await p.locator('.queue-entry').last().scrollIntoViewIfNeeded()
await snap('11-pile-finished')
await click(/^Add to wardrobe · /)
await snap('12-pile-partial')
if (await button('Pleated trousers').count()) {
await click('Pleated trousers')
await click(/^Add to wardrobe · /)
await snap('13-pile-final')
}
}
if(path==='separate'){
await p.locator('.queue-entry').last().scrollIntoViewIfNeeded()
await snap('09-separate-end')
}
}
await c.close()
}
for(const path of ['pile'])await session(path).catch(e=>console.log(path,'failed',e))
await b.close()
