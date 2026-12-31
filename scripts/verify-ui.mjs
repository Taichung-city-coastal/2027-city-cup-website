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
  // Use the deterministic fallback here; check-schedule.cjs --live separately
  // verifies the current sheet against every preliminary and playoff match.
  await call("Network.enable");
  await call("Network.setBlockedURLs", {urls:["*docs.google.com/spreadsheets/*"]});
  const expected = {u6:[10,10],u8:[16,32],u10:[24,40],u11:[12,30],u12:[12,22]};
  const assertNumbers = (actual, start, end, label) => {
    const wanted = Array.from({length:end-start+1}, (_,i)=>i+start);
    if (JSON.stringify(actual.sort((a,b)=>a-b)) !== JSON.stringify(wanted)) {
      throw Error(label + " missing/repeated chart numbers: " + JSON.stringify(actual));
    }
  };
  const poolCheck = (age) => evaluate(`(() => {
    return [...document.querySelectorAll(".cup-pool-graph svg")].map(svg=>{
      const labels=[...svg.querySelectorAll("g[data-match-number]")];
      const lines=[...svg.querySelectorAll(".cup-pool-line")];
      const boxes=labels.map(g=>g.querySelector("rect").getBoundingClientRect());
      let collisions=0;
      for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
        const a=boxes[i],b=boxes[j];
        if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
           Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)collisions++;
      }
      const matches=labels.map(g=>Number(g.dataset.matchNumber));
      const lineIds=lines.map(line=>Number(line.dataset.matchNumber));
      const oneToOne=matches.length===lineIds.length &&
        matches.every(id=>lineIds.filter(x=>x===id).length===1);
      const placements=labels.every(g=>{
        const line=lines.find(line=>line.dataset.matchNumber===g.dataset.matchNumber);
        const bg=g.querySelector("rect").getBBox();
        if(!line)return false;
        const length=line.getTotalLength();
        const codes=[...svg.querySelectorAll(".cup-pool-code")];
        const endpoints=[line.getPointAtLength(0),line.getPointAtLength(length)];
        const connects=[g.dataset.homeSlot,g.dataset.awaySlot].every(slot=>{
          const code=codes.find(c=>c.textContent===slot);
          return code&&endpoints.some(p=>Math.hypot(p.x-Number(code.getAttribute("x")),
            p.y-Number(code.getAttribute("y"))+5)<1);
        });
        return connects&&Array.from({length:101},(_,i)=>line.getPointAtLength(length*i/100))
          .some(p=>p.x>=bg.x&&p.x<=bg.x+bg.width&&p.y>=bg.y&&p.y<=bg.y+bg.height);
      });
      const scorePlacement=labels.every(g=>{
        const score=g.querySelector(".cup-pool-match-result"), no=g.querySelector(".cup-pool-match-no");
        if(!score)return true;
        const number=Number(g.dataset.matchNumber);
        const row=window.CityCupTournament.matchById(${JSON.stringify(age)},number);
        const rematch=(window.CityCupTournament.REMATCH[${JSON.stringify(age)}]||[])
          .flatMap(pool=>pool.matches).find(m=>m[0]===number);
        const reversed=rematch&&row.home===g.dataset.awaySlot&&row.away===g.dataset.homeSlot;
        const expected=reversed?row.awayScore+":"+row.homeScore:row.homeScore+":"+row.awayScore;
        return score.textContent===expected&&
          Number(score.getAttribute("y"))>Number(no.getAttribute("y"))&&
          score.getAttribute("x")===no.getAttribute("x");
      });
      return {collisions,matches,oneToOne,placements,scorePlacement,
        scores:svg.querySelectorAll(".cup-pool-match-result").length};
    });
  })()`);
  const checkPoolLines = (pools,label) => {
    if(pools.some(p=>!p.oneToOne||!p.placements||!p.scorePlacement||p.collisions)) {
      throw Error("Pool line/label/score placement failed: "+label+" "+JSON.stringify(pools));
    }
  };
  const addScores = (age, preliminary) => evaluate(`(() => {
    for(const row of window.CityCupTournament.fixtures.filter(row=>row.group.toLowerCase()===${JSON.stringify(age)})){
      if(row.matchNo<=${preliminary}){
        const roster=Object.values(window.CITY_CUP_GROUPS[row.group]).find(names=>names.includes(row.home));
        const normal=roster.indexOf(row.home)<roster.indexOf(row.away);
        row.homeScore=normal?3:1; row.awayScore=normal?1:3;
      }else if((window.CityCupTournament.REMATCH[${JSON.stringify(age)}]||[]).some(pool=>pool.matches.some(match=>match[0]===row.matchNo))){
        row.homeScore=row.matchNo%3;row.awayScore=row.matchNo%2;
        if(row.matchNo%2===0){
          [row.home,row.away]=[row.away,row.home];
          [row.homeScore,row.awayScore]=[row.awayScore,row.homeScore];
        }
      }else{
        row.homeScore=0;row.awayScore=0;row.homePk=3;row.awayPk=4;
      }
    }
    window.CityCupScheduleRefresh();
    return true;
  })()`);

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
      const [preliminary,total] = expected[age];
      const unplayed = await poolCheck(age);
      assertNumbers(unplayed.flatMap(x=>x.matches),1,preliminary,width+" "+age+" groups");
      checkPoolLines(unplayed,width+" "+age+" groups");
      await addScores(age,preliminary);
      const scored = await poolCheck(age);
      assertNumbers(scored.flatMap(x=>x.matches),1,preliminary,width+" "+age+" scored groups");
      checkPoolLines(scored,width+" "+age+" scored groups");
      if(scored.some(x=>x.collisions||x.scores!==x.matches.length)) throw Error("Scored pool labels overlap/missing "+age);
      if(age!=="u6"){
        await visit(age,"bracket");
        await addScores(age,preliminary);
        const pools=await poolCheck(age);
        checkPoolLines(pools,width+" "+age+" rematches");
        const colors=await evaluate(`(() => {
          const routes=[...document.querySelectorAll('.cup-bracket-route')];
          const finals=routes.filter(p=>p.classList.contains('is-final-route'));
          const placements=routes.filter(p=>p.classList.contains('is-placement-dashed'));
          if(!routes.length)return true;
          return finals.length>0&&placements.length>0&&finals.every(p=>!p.classList.contains('is-placement-dashed')&&getComputedStyle(p).stroke!==getComputedStyle(placements[0]).stroke)&&("u11"!==${JSON.stringify(age)}||[28,30].every(id=>finals.filter(p=>Number(p.dataset.targetMatch)===id).length===2)&&[27,29].every(id=>placements.filter(p=>Number(p.dataset.targetMatch)===id).length===2));
        })()`);
        if(!colors)throw Error("Final and placement route colors missing "+age);
        const bracket=await evaluate(`[...document.querySelectorAll(".cup-bracket-match")].map(x=>({
          number:Number(x.dataset.matchNumber), score:!!x.querySelector(".cup-bracket-score"),
          pk:!!x.querySelector(".cup-bracket-penalty"), top:parseFloat(x.style.top)
        }))`);
        assertNumbers([...pools.flatMap(x=>x.matches),...bracket.map(x=>x.number)],preliminary+1,total,width+" "+age+" playoffs");
        if(pools.some(x=>x.collisions||x.scores!==x.matches.length)||bracket.some(x=>!x.score||!x.pk||x.top<0)){
          throw Error("Scored playoff labels or PK missing: "+width+" "+age);
        }
        const totals=await evaluate(`(() => {
          const data=window.CityCupTournament;
          return (data.REMATCH[${JSON.stringify(age)}]||[]).map((pool,index)=>{
            const expected=Object.fromEntries(pool.slots.map(slot=>[slot,[0,0,0,0,0,0,0]]));
            for(const [number] of pool.matches){
              const row=data.matchById(${JSON.stringify(age)},number);
              const h=expected[row.home],a=expected[row.away],hs=row.homeScore,as=row.awayScore;
              h[0]++;a[0]++;h[4]+=hs;h[5]+=as;a[4]+=as;a[5]+=hs;
              if(hs===as){h[2]++;a[2]++;h[6]++;a[6]++;}
              else if(hs>as){h[1]++;a[3]++;h[6]+=3;}
              else{a[1]++;h[3]++;a[6]+=3;}
            }
            const card=document.querySelectorAll(".cup-pool-card")[index];
            return [...card.querySelectorAll("tbody tr")].every(tr=>{
              const cells=[...tr.cells].map(td=>td.textContent),x=expected[cells[0]];
              return x && [String(x[0]),String(x[1]),String(x[2]),String(x[3]),x[4]+":"+x[5],String(x[6])]
                .every((value,i)=>value===cells[i+2]);
            });
          });
        })()`);
        if(totals.some(x=>!x)) throw Error("Rematch totals do not agree with individual match results: "+age);
        if(age==="u11"){
          if(process.argv.includes("--capture")){
            const rect=await evaluate(`(() => {
              const r=document.querySelector(".cup-pool-graph svg").getBoundingClientRect();
              return {x:r.left+scrollX,y:r.top+scrollY,width:r.width,height:r.height,scale:1};
            })()`);
            const shot=await call("Page.captureScreenshot",{format:"png",captureBeyondViewport:true,clip:rect});
            fs.mkdirSync(path.join(root,".qa"),{recursive:true});
            fs.writeFileSync(path.join(root,".qa","u11-match-lines-"+width+".png"),Buffer.from(shot.data,"base64"));
          }
          // Simulate a temporary change in sheet opponents, then restore the
          // official single round-robin. Every line and score follows its row.
          await evaluate(`(() => {
            const t=window.CityCupTournament;
            Object.assign(t.matchById("u11",25),{home:"D3",away:"A3",homeScore:2,awayScore:1});
            Object.assign(t.matchById("u11",26),{home:"C3",away:"B3",homeScore:0,awayScore:2});
            window.CityCupScheduleRefresh();
          })()`);
          checkPoolLines(await poolCheck(age),width+" U11 repeated pairings");
          await evaluate(`(() => {
            const t=window.CityCupTournament;
            Object.assign(t.matchById("u11",25),{home:"B3",away:"A3",homeScore:2,awayScore:1});
            Object.assign(t.matchById("u11",26),{home:"C3",away:"D3",homeScore:0,awayScore:2});
            window.CityCupScheduleRefresh();
          })()`);
          checkPoolLines(await poolCheck(age),width+" U11 corrected live pairings");
          const changed=await evaluate(`[25,26].map(id=>{
            const g=document.querySelector('.cup-pool-graph g[data-match-number="'+id+'"]');
            return [g.dataset.homeSlot,g.dataset.awaySlot,g.querySelector('.cup-pool-match-result').textContent];
          })`);
          if(JSON.stringify(changed)!==JSON.stringify([["B3","A3","2:1"],["C3","D3","0:2"]])){
            throw Error("Corrected U11 pairings did not appear on the chart: "+JSON.stringify(changed));
          }
        }
        console.log("PASS",width,age,"all",total-preliminary,"playoff labels and scores");
      }
      if(age==="u11"){
        await visit(age,"bracket");
        const result=await evaluate(`(() => {
          const t=window.CityCupTournament;
          for(const row of t.fixtures.filter(r=>r.group.toLowerCase()==="u11")){
            Object.assign(row,{homeScore:null,awayScore:null,homePk:null,awayPk:null});
            if(row.matchNo>=15&&row.matchNo<=18)Object.assign(row,{homeScore:1,awayScore:row.matchNo-11});
          }
          window.CityCupScheduleRefresh();
          return ["W15","W16","W17","W18","L15","L16","L17","L18"].every(ref=>document.querySelector('.cup-bracket-glow[data-source-ref="'+ref+'"]'));
        })()`);
        if(!result)throw Error("U11 unresolved team names blocked advancement");
        console.log("PASS",width,"U11 advancement with incomplete preliminaries");
      }
      if(age==="u10"){
        await visit(age,"groups");
        await addScores(age,preliminary);
        const pk=await evaluate(`(() => {
          const row=window.CityCupTournament.matchById("u10",1);
          Object.assign(row,{homeScore:1,awayScore:1,homePk:4,awayPk:3});
          window.CityCupScheduleRefresh();
          return document.querySelector('.cup-pool-graph g[data-match-number="1"] .cup-pool-match-penalty')?.textContent;
        })()`);
        if(pk!=="PK 4:3")throw Error("Group PK missing: "+pk);
        checkPoolLines(await poolCheck(age),width+" group PK");
        await visit(age,"bracket");
        await addScores(age,preliminary);
        const advance=await evaluate(`(() => {
          const t=window.CityCupTournament;
          for(const row of t.fixtures.filter(r=>r.group.toLowerCase()==="u10"&&r.matchNo>24&&r.matchNo!==29)){
            row.homeScore=null;row.awayScore=null;row.homePk=null;row.awayPk=null;
          }
          window.CityCupScheduleRefresh();
          return !!document.querySelector('.cup-bracket-glow[data-source-ref="W29"][data-target-match="35"]') &&
            !document.querySelector('.cup-bracket-match[data-match-number="35"] .cup-bracket-score');
        })()`);
        if(!advance)throw Error("Winner advancement missing before next score");
        await sleep(2600);
        const animated=await evaluate(`(() => {const p=document.querySelector('.cup-bracket-glow[data-source-ref="W29"][data-target-match="35"]');return p&&p.style.strokeDashoffset==="0"&&p.style.opacity==="1";})()`);
        if(!animated)throw Error("Winner route animation did not finish");
        console.log("PASS",width,"group PK and winner advancement before next match");
      }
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
