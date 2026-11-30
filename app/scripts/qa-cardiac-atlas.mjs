/**
 * Browser acceptance criteria for the Unified Cardiac Atlas (Issue #39).
 * Captures ACTUAL running 3D canvases. Fails if mobile mounts two GPU scenes,
 * or the desktop split view is not two real side-by-side rendered canvases.
 */
import { chromium, expect } from '@playwright/test';
import sharp from 'sharp';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
const out=path.resolve('qa-output/cardiac-atlas');
await fs.mkdir(out,{recursive:true});
const server=spawn('python3',['-m','http.server','8899','--bind','127.0.0.1','--directory',path.resolve('dist/pub')],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let browser;
// StudioCanvas uses role=group for interactive anatomy; require a real visible canvas, not a fallback.
const anatomy=(page,name)=>page.getByRole('group',{name,exact:true}).locator('canvas');
async function assertRendered(page,canvas,label){
  await expect(canvas).toBeVisible({timeout:35000});
  // Match the existing heart-study QA: capture the composited viewport, then crop
  // to the actual canvas. Element screenshots wait for stable layout/animation
  // frames and can deadlock under software WebGL even when the page renders.
  // Do not count red pixels from ECG traces, controls or other panes.
  let samples=0;
  await expect.poll(async()=>{
    const box=await canvas.boundingBox();
    const viewport=page.viewportSize();
    if(!box||!viewport||box.width<20||box.height<20)return 0;
    const left=Math.max(0,Math.ceil(box.x)),top=Math.max(0,Math.ceil(box.y));
    const right=Math.min(viewport.width,Math.floor(box.x+box.width));
    const bottom=Math.min(viewport.height,Math.floor(box.y+box.height));
    if(right-left<20||bottom-top<20)return 0;
    const screenshot=await page.screenshot({fullPage:false,animations:'allow',scale:'css',timeout:45000});
    const after=await canvas.boundingBox();
    if(!after||['x','y','width','height'].some(k=>Math.abs(after[k]-box[k])>2))return 0;
    const {data,info}=await sharp(screenshot).extract({left,top,width:right-left,height:bottom-top}).removeAlpha().raw().toBuffer({resolveWithObject:true});
    let red=0;
    for(let i=0;i<data.length;i+=info.channels*4){if(data[i]>90&&data[i]>data[i+1]*1.28&&data[i]>data[i+2]*1.2)red++;}
    samples=red;
    return red;
  },{timeout:90000,intervals:[1000,2000,3000,5000],message:label+' must render visible heart-coloured pixels within its own canvas'}).toBeGreaterThan(300);
  console.log(label,'rendered heart-coloured pixel samples:',samples);
}
try{
  await sleep(1000);
  browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--enable-unsafe-swiftshader']});
  for(const d of [{name:'desktop',width:1440,height:900},{name:'tablet',width:820,height:1180},{name:'mobile',width:390,height:844}]){
    const cx=await browser.newContext({viewport:{width:d.width,height:d.height},deviceScaleFactor:1});
    const page=await cx.newPage();
    page.setDefaultTimeout(60000);
    const issues=[];
    page.on('pageerror',e=>issues.push(e.message));
    page.on('console',msg=>{if(msg.type()==='error'&&/Shader Error|WebGLProgram|VALIDATE_STATUS/i.test(msg.text())) issues.push(msg.text());});
    try {
    await page.goto('http://127.0.0.1:8899/?module=heart',{waitUntil:'domcontentloaded',timeout:30000});
    const panel=page.getByRole('region',{name:'Unified 3D cardiac atlas'});
    await expect(panel).toBeAttached({timeout:30000});
    if(d.name!=='desktop'){
      // Lessons visible by default while WebGL is unmounted.
      await expect(page.locator('.heart-atlas-viewport canvas')).toHaveCount(0);
      await panel.getByRole('button',{name:'3D split view'}).click();
      await page.getByRole('button',{name:'Scene',exact:true}).first().click();
      await assertRendered(page,anatomy(page,'Interactive intact 3D cardiac anatomy'),d.name+' whole');
      if(await page.locator('.heart-atlas-viewport canvas').count()!==1)throw Error('Mobile split must mount exactly one 3D canvas');
      await page.screenshot({path:path.join(out,`atlas-${d.name}-whole.png`),fullPage:false,timeout:45000});
      await page.getByRole('button',{name:/^(Lessons|Controls|Questions)$/}).first().click();
      await panel.getByRole('button',{name:'Conduction',exact:true}).click();
      await page.getByRole('button',{name:'Scene',exact:true}).first().click();
      await assertRendered(page,anatomy(page,'Interactive 3D cutaway heart and electrical conduction'),d.name+' conduction');
      if(await page.locator('.heart-atlas-viewport canvas').count()!==1)throw Error('Mobile conduction mode must mount exactly one 3D canvas');
      await page.waitForFunction(() => !!window.__heartFlowScene?.getObjectByName('bulk-blood-svc'), null, { timeout: 35000 });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.screenshot({path:path.join(out,`atlas-${d.name}-conduction.png`),fullPage:false,timeout:45000});
    }else{
      await expect(panel).toBeVisible();
      await panel.getByRole('button',{name:'Whole heart'}).click();
      await assertRendered(page,anatomy(page,'Interactive intact 3D cardiac anatomy'),d.name+' whole');
      await page.waitForTimeout(1500);
      await page.screenshot({path:path.join(out,'atlas-desktop-whole.png'),fullPage:false,timeout:45000});
      await panel.getByRole('button',{name:'3D split view'}).click();
      const views=page.locator('.heart-atlas-views.is-dual .heart-atlas-viewport');
      await expect(views).toHaveCount(2);
      const canvases=views.locator('canvas');
      await expect(canvases).toHaveCount(2,{timeout:30000});
      const rects=await Promise.all([views.nth(0).boundingBox(),views.nth(1).boundingBox()]);
      if(!rects[0]||!rects[1]||rects[1].x<rects[0].x+rects[0].width-3)throw Error('Split view is not two side-by-side real 3D panes');
      await assertRendered(page,anatomy(page,'Interactive intact 3D cardiac anatomy'),d.name+' split whole');
      await assertRendered(page,anatomy(page,'Interactive 3D cutaway heart and electrical conduction'),d.name+' split conduction');
      await page.screenshot({path:path.join(out,'atlas-desktop-split.png'),fullPage:false,timeout:45000});
      await panel.locator('summary').filter({hasText:'Anatomy layers'}).click();
      await panel.getByRole('checkbox',{name:/Pericardial sac/}).check();
      await expect(panel.getByLabel('Pericardial sac opacity')).toBeVisible();
      await page.screenshot({path:path.join(out,'atlas-desktop-pericardial-surface.png'),fullPage:false,timeout:45000});
      // MI Locator must preserve functionality and identify the actual source.
      await panel.getByRole('button',{name:/Explore MI Locator/}).click();
      await expect(page.getByRole('main', { name: 'MI Locator' })).toBeVisible({ timeout: 35000 });
      await expect.poll(() => page.evaluate(() => window.__mi?.shared?.()), { timeout: 110000 }).toBe(true);
      await page.screenshot({ path: path.join(out, 'atlas-desktop-mi-locator.png'), timeout: 45000 });
    }
    if(issues.length)throw Error(d.name+' WebGL/browser errors: '+issues.join('; '));
    } catch(e) {
      await page.screenshot({path:path.join(out,`atlas-${d.name}-failure.png`),timeout:15000}).catch(()=>{});
      console.error(d.name, 'browser issues:', issues);
      throw e;
    } finally { await cx.close(); }
  }
}finally{await browser?.close();server.kill('SIGTERM');}
