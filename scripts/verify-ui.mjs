import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const chrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "2027-cup-ui-"));
const browser = spawn(chrome, [
  "--headless=new", "--no-first-run", "--no-default-browser-check",
  "--disable-extensions", "--allow-file-access-from-files",
  "--remote-allow-origins=*", "--remote-debugging-port=0",
  "--user-data-dir=" + profile, "about:blank"
], { stdio: "ignore", windowsHide: true });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const pending = new Map();
let socket, serial = 0;

try {
  const portFile = path.join(profile, "DevToolsActivePort");
  for (let i = 0; !fs.existsSync(portFile) && i < 90; i++) await sleep(100);
  if (!fs.existsSync(portFile)) throw Error("Chrome did not start");
  const port = fs.readFileSync(portFile, "utf8").split(/\r?\n/)[0];
  const pages = await (await fetch("http://127.0.0.1:" + port + "/json")).json();
  socket = new WebSocket(pages.find((item) => item.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve) => socket.addEventListener("open", resolve, { once: true }));
  socket.addEventListener("message", (event) => {
    const response = JSON.parse(event.data);
    const action = pending.get(response.id);
    if (!action) return;
    pending.delete(response.id);
    response.error ? action.reject(Error(response.error.message)) : action.resolve(response.result);
  });
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++serial;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.text);
    return result.result.value;
  };
  const visit = async (age, tab) => {
    await call("Page.navigate", {
      url: pathToFileURL(path.join(root, "schedule.html")).href +
        "?group=" + age + "&tab=" + tab
    });
    for (let i = 0; i < 50; i++) {
      if (await evaluate("document.readyState") === "complete") break;
      await sleep(50);
    }
    await sleep(250);
  };
  await call("Page.enable");
  await call("Runtime.enable");

  for (const width of [390, 1280]) {
    await call("Emulation.setDeviceMetricsOverride", {
      width, height: 900, deviceScaleFactor: 1, mobile: width < 760
    });
    for (const age of ["u6", "u8", "u10", "u11", "u12"]) {
      await visit(age, "groups");
      const check = await evaluate('(() => {' +
        'const rows=[...document.querySelectorAll(".cup-pool-graph svg")].map(svg=>{' +
        'const boxes=[...svg.querySelectorAll("g[data-match-number] rect")].map(x=>x.getBoundingClientRect());' +
        'let collisions=0;for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){' +
        'const a=boxes[i],b=boxes[j];if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&' +
        'Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)collisions++;}' +
        'return {matches:boxes.length,collisions,labels:[...svg.querySelectorAll("g[data-match-number] text.cup-pool-match-no")].map(x=>x.textContent)};});' +
        'return {rows,hideDay:document.querySelector("[data-day=\\"2027-01-01\\"]").hidden,' +
        'hideBracket:document.querySelector("[data-tab=\\"bracket\\"]").hidden,' +
        'horizontalOverflow:document.documentElement.scrollWidth>innerWidth+1};})()');
      if (check.rows.some((x) => x.collisions || x.labels.some((label) => !/^\(\d+\)$/.test(label))) ||
          check.horizontalOverflow || check.hideDay !== (age === "u6") ||
          check.hideBracket !== (age === "u6")) {
        throw Error("Group geometry failed: " + width + " " + age + " " + JSON.stringify(check));
      }
      console.log("PASS", width, age, "pool games", check.rows.map((x) => x.matches).join("/"));
      await visit(age, "matches");
      const teamsCheck = await evaluate('(() => {' +
        'const card=document.querySelector(".fixture-card"), teams=card?.querySelector(".fixture-teams");' +
        'const home=teams?.querySelector(".fixture-team-home"),away=teams?.querySelector(".fixture-team-away");' +
        'const vs=teams?.querySelector(".fixture-vs");' +
        'if(!card||!home||!away||!vs)return {valid:false};' +
        'const rect=x=>x.getBoundingClientRect(),center=x=>rect(x).left+rect(x).width/2;' +
        'return {valid:true,centerError:Math.abs((center(home)+center(away))/2-center(vs)),' +
        'homeVisible:rect(home).width>30 && home.scrollWidth<=home.clientWidth+2,' +
        'awayVisible:rect(away).width>30 && away.scrollWidth<=away.clientWidth+2,' +
        'overflow:document.documentElement.scrollWidth>innerWidth+1};})()');
      if (!teamsCheck.valid || teamsCheck.centerError > 3 || !teamsCheck.homeVisible ||
          !teamsCheck.awayVisible || teamsCheck.overflow) {
        throw Error("Fixture team alignment failed: " + width + " " + age + " " + JSON.stringify(teamsCheck));
      }
      console.log("PASS", width, age, "fixture teams centered");
    }
  }
} finally {
  socket?.close();
  browser.kill();
}
