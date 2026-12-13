// Real Chrome regression for the standalone 2027 City Cup website.
// Run from /2027: node .qa/site-smoke.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "2027-citycup-"));
const browser = spawn(chromePath, [
  "--headless=new", "--no-first-run", "--no-default-browser-check",
  "--disable-extensions", "--allow-file-access-from-files",
  "--remote-allow-origins=*", "--remote-debugging-port=0",
  "--user-data-dir=" + profile, "about:blank"
], { stdio: "ignore", windowsHide: true });
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const pending = new Map();
let socket;
let seq = 0;
const names = ["index", "announcements", "event-info", "schedule",
  "goal-leaderboard", "regulations", "venue-map", "partners", "about"];

try {
  const portFile = path.join(profile, "DevToolsActivePort");
  for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await sleep(100);
  if (!fs.existsSync(portFile)) throw Error("Chrome DevTools did not start");
  const port = fs.readFileSync(portFile, "utf8").split(/\r?\n/)[0];
  const pages = await (await fetch("http://127.0.0.1:" + port + "/json")).json();
  const page = pages.find(item => item.type === "page");
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  socket.addEventListener("message", event => {
    const response = JSON.parse(event.data);
    if (!response.id || !pending.has(response.id)) return;
    const request = pending.get(response.id);
    pending.delete(response.id);
    if (response.error) request.reject(Error(response.error.message));
    else request.resolve(response.result || {});
  });
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await call("Runtime.evaluate", {
      expression, returnByValue: true, awaitPromise: true
    });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.text);
    return result.result.value;
  };
  const navigate = async (name, suffix = "") => {
    await call("Page.navigate", { url: pathToFileURL(path.join(root, name + ".html")).href + suffix });
    for (let i = 0; i < 75; i++) {
      if (await evaluate("document.readyState") === "complete") break;
      await sleep(80);
    }
    await sleep(70);
  };
  const screenshot = async (name) => {
    const { data } = await call("Page.captureScreenshot", {
      format: "png", captureBeyondViewport: false
    });
    fs.writeFileSync(path.join(root, ".qa", name), Buffer.from(data, "base64"));
  };

  await call("Page.enable");
  await call("Runtime.enable");

  // Check that locally referenced files exist, including href fragments.
  if (fs.existsSync(path.join(root, "teams.html"))) throw Error("Removed teams page still exists");
  for (const name of names) {
    const html = fs.readFileSync(path.join(root, name + ".html"), "utf8");
    for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      const url = match[1].replaceAll("&amp;", "&");
      if (/^(?:https?:|tel:|mailto:|#)/.test(url)) continue;
      const filename = decodeURIComponent(url.split(/[?#]/)[0]);
      if (!fs.existsSync(path.join(root, filename))) throw Error("Missing local asset " + name + ": " + filename);
    }
    if (html.includes("sealine-website.cloudfunctions.net/public115")) {
      throw Error("Accidental 115 season dependency: " + name);
    }
    if (html.includes('href="teams.html"')) throw Error("Removed teams link still exists in "+name);
  }

  for (const width of [1440, 390, 320]) {
    await call("Emulation.setDeviceMetricsOverride", {
      width, height: 900, deviceScaleFactor: 1, mobile: width < 760
    });
    for (const name of names) {
      await navigate(name);
      const result = await evaluate("(() => ({width:innerWidth, scroll:document.documentElement.scrollWidth, body:document.body.scrollWidth, h1:document.querySelector('h1')?.textContent, nav:document.querySelectorAll('nav .nav-links a').length, mainLink:document.querySelector('nav .nav-links .return-home-link')?.getAttribute('href'), removed:document.querySelector('nav .nav-links a[href=\"teams.html\"]')!==null, css:!!document.styleSheets.length}))()");
      if (result.width !== width || result.scroll > width + 1 || result.body > width + 1 ||
        result.nav !== 10 || result.mainLink !== "https://www.ctfatw.com/" || result.removed || !result.css || (name !== "index" && !result.h1)) {
        throw Error("Bad layout: " + width + "px " + name + " " + JSON.stringify(result));
      }
      if (width === 390 && name === "index") {
        const hero = await evaluate("document.querySelector('.hero-poster').naturalWidth");
        if (hero !== 1810) throw Error("Main artwork did not load");
        const removedFacts = await evaluate("(() => ({tiles:document.querySelectorAll('.home-facts,.fact').length,labels:[...document.querySelectorAll('.fact')].map(x=>x.textContent),countdown:!!document.querySelector('[data-countdown]')}))()");
        if (removedFacts.tiles || !removedFacts.countdown) throw Error("Homepage summary tile removal failed: "+JSON.stringify(removedFacts));
        if (!await evaluate('document.querySelector(\'a[href="announcements.html#notice-dinner"]\') !== null')) throw Error("Homepage dinner announcement link missing");
        await screenshot("home-390.png");
      }
      if (width === 1440 && name === "index") {
        await screenshot("home-1440.png");
      }
      if (width === 390 && name === "schedule") {
        await evaluate("document.querySelector('[data-age=u11]').click()");
        if (await evaluate("document.querySelector('[data-active-group]').textContent") !== "U11") throw Error("Age picker failed");
        if (await evaluate("document.querySelector('[data-group-venue]').textContent") !== "朝馬足球場A") throw Error("U11 venue failed");
        await evaluate("document.querySelector('[data-age=u10]').click()");
        if (await evaluate("document.querySelector('[data-group-venue]').textContent") !== "西屯11人制") throw Error("U10 venue failed");
        await evaluate("document.querySelector('[data-age=u8]').click()");
        if (await evaluate("document.querySelector('[data-group-venue]').textContent") !== "西屯8人制") throw Error("U8 venue failed");
        await evaluate("document.querySelector('[data-tab=groups]').click()");
        if (await evaluate("document.getElementById('tab-panel-groups').hidden")) throw Error("Group tab failed");
        await evaluate("document.querySelector('[data-tab=matches]').click()");
        await evaluate("document.querySelector('[data-day=\"2027-01-03\"]').click()");
        if (await evaluate("document.querySelector('[data-day=\"2027-01-03\"]').getAttribute('aria-pressed')") !== "true") throw Error("Date selector failed");
        await screenshot("schedule-390.png");
      }
      if (width === 390 && name === "venue-map") {
        const venues = await evaluate("Array.from(document.querySelectorAll('.venue-card')).map(card=>[card.querySelector('h2').textContent,card.textContent])");
        const expected = [["西屯11人制","U10"],["西屯8人制","U6、U8"],["朝馬足球場A","U11、U12"]];
        if (venues.length !== 3 || !expected.every(([title,group]) => venues.some(([name,text]) => name===title&&text.includes(group)))) throw Error("Incorrect venue assignments: "+JSON.stringify(venues));
        if (await evaluate("document.querySelector('iframe, .map-embed') !== null")) throw Error("Embedded Google map must be absent");
      }
      if (width === 390 && name === "partners") {
        const logos = await evaluate("Array.from(document.querySelectorAll('.partner-logo-wrap img')).map(img=>({src:img.getAttribute('src'),width:img.naturalWidth}))");
        if (logos.length !== 3 || logos.some(item => item.width < 60 || !item.src.startsWith('assets/partners/'))) {
          throw Error("Organization logos were missing: "+JSON.stringify(logos));
        }
        if (await evaluate("document.querySelectorAll('.partner-card').length") !== 6) throw Error("Missing organizers");
        await screenshot("partners-390.png");
      }
      if (width === 390 && name === "announcements") {
        const dinner = await evaluate("(() => {const a=document.getElementById('notice-dinner');return {first:!!a&&a===document.querySelector('.announcement-list .announcement-card'),text:a?.innerText||'',times:[...(a?.querySelectorAll('time')||[])].map(t=>t.dateTime)}})()");
        const required = ["臺中城市盃晚宴","12 位","500 元","竹林土雞城海鮮餐廳","竹林婚宴會館","中山路 32-8 號","LINE 群組記事本","海線足球協會/U6,U8-共計24位"];
        if (!dinner.first || !required.every(term => dinner.text.includes(term)) || !dinner.times.includes("2027-01-02T18:00:00+08:00") || !dinner.times.includes("2026-12-20")) {
          throw Error("Dinner announcement incomplete: "+JSON.stringify(dinner));
        }
        await screenshot("announcements-390.png");
      }
    }
    console.log("PASS " + width + "px: all nine pages, new main-site link, no horizontal overflow");
  }

  await call("Emulation.setDeviceMetricsOverride", {
    width: 390, height: 900, deviceScaleFactor: 1, mobile: true
  });
  await navigate("index");
  await evaluate("document.querySelector('.menu-toggle').click()");
  if (await evaluate("document.querySelector('.menu-toggle').getAttribute('aria-expanded')") !== "true") throw Error("Mobile menu open failed");
  await evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
  if (await evaluate("document.querySelector('.menu-toggle').getAttribute('aria-expanded')") !== "false") throw Error("Mobile menu Escape failed");
  if (!Number.isInteger(Number(await evaluate("document.querySelector('[data-countdown-days]').textContent")))) throw Error("Countdown not initialized");
  console.log("PASS navigation menu, countdown, controls, local assets and 115 data isolation");
} finally {
  socket?.close();
  browser.kill();
}
