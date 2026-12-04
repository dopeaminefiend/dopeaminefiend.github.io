#!/usr/bin/env node
/*
 * Renders every story slide to an Instagram Story video (1080x1920, 30fps MP4).
 * Animations are stepped frame by frame (fake clock for JS, paused/seeked CSS
 * animations), so output is smooth regardless of machine speed.
 *
 * Needs: dev server running (npm run dev), Playwright (npm i -D playwright &&
 * npx playwright install chromium) and ffmpeg on PATH.
 * Usage: npm run record -- [url] [seconds-per-slide]
 *   default url: http://localhost:3001/?demo=nyc   default seconds: 5
 * Output: out/money-spread-01.mp4 ... and out/money-spread-full-story.mp4
 */
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const url = process.argv[2] || 'http://localhost:3001/?demo=nyc';
const secs = Number(process.argv[3] || 5);
const FPS = 30, DT = 1000 / FPS;
const outDir = path.join(__dirname, '..', 'out');
const frameDir = fs.mkdtempSync(path.join(os.tmpdir(), 'money-spread-frames-'));
fs.mkdirSync(outDir, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 });
  await page.clock.install();
  await page.goto(url);
  await page.waitForSelector('#story:not([hidden])');
  await page.addStyleTag({ content: '.close,.foot,.summary .row-actions{display:none!important}.stage{transition:none!important}' });
  await page.evaluate(() => document.fonts.ready);
  const count = await page.locator('.slide').count();
  const clips = [];
  for (let i = 0; i < count; i++) {
    const tag = String(i + 1).padStart(2, '0');
    await page.evaluate(i => { window.__seen = new Map(); window.__t = 0; MoneySpread.show(i); }, i);
    for (let f = 0; f < Math.round(secs * FPS); f++) {
      await page.clock.runFor(DT);
      await page.evaluate(dt => {
        window.__t += dt;
        for (const a of document.getAnimations()) {
          if (!__seen.has(a)) { a.pause(); __seen.set(a, __t - (a.currentTime || 0)); }
          a.currentTime = __t - __seen.get(a);
        }
      }, DT);
      await page.screenshot({ path: path.join(frameDir, `s${tag}_${String(f).padStart(4, '0')}.png`) });
    }
    const clip = path.join(outDir, `money-spread-${tag}.mp4`);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(FPS), '-i', path.join(frameDir, `s${tag}_%04d.png`),
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', clip]);
    clips.push(clip);
    console.log(`slide ${i + 1}/${count} → ${path.relative(process.cwd(), clip)}`);
  }
  await browser.close();
  const list = path.join(frameDir, 'concat.txt');
  fs.writeFileSync(list, clips.map(c => `file '${c}'`).join('\n'));
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', path.join(outDir, 'money-spread-full-story.mp4')]);
  fs.rmSync(frameDir, { recursive: true, force: true });
  console.log(`full story → ${path.relative(process.cwd(), path.join(outDir, 'money-spread-full-story.mp4'))}`);
})();
