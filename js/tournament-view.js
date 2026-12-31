(function () {
  "use strict";
  const data = window.CityCupTournament;
  if (!data) return;
  const NS = "http://www.w3.org/2000/svg";
  let activeCleanup = () => {};
  const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = String(text);
    return e;
  };
  const svg = (tag, attrs, text) => {
    const e = document.createElementNS(NS, tag);
    Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, String(v)));
    if (text !== undefined) e.textContent = String(text);
    return e;
  };
  const spots = {
    3: [[200, 25], [70, 230], [330, 230]],
    4: [[65, 38], [335, 38], [65, 235], [335, 235]],
    5: [[200, 14], [50, 104], [106, 245], [294, 245], [350, 104]]
  };
  const edgeLabels = {
    3: {
      "0_1": [119, 118], "0_2": [281, 118], "1_2": [200, 228]
    },
    4: {
      "0_1": [200, 38], "0_2": [65, 136], "0_3": [155, 103],
      "1_2": [245, 103], "1_3": [335, 136], "2_3": [200, 235]
    },
    5: {
      "0_1": [126, 59], "0_2": [150, 136], "0_3": [250, 136],
      "0_4": [274, 59], "1_2": [72, 177], "1_3": [170, 187],
      "1_4": [200, 104], "2_3": [200, 245], "2_4": [230, 187],
      "3_4": [328, 177]
    }
  };
  const scored = data.hasScore;
  const pair = (a, b) => [a, b].sort((x, y) => x - y).join("_");
  const scoreText = (goals, penalty) => goals.join(":") +
    (penalty ? " (PK " + penalty.join(":") + ")" : "");

  function graph(slots, matches) {
    const holder = make("div", "cup-pool-graph");
    const positions = spots[slots.length];
    if (!positions) return holder;
    const picture = svg("svg", {
      viewBox: "0 0 400 275", role: "img", "aria-label": slots.join("、") + " 循環對戰圖"
    });
    const byPair = new Map();
    matches.forEach((m) => {
      const key = pair(m.i, m.j);
      if (!byPair.has(key)) byPair.set(key, []);
      byPair.get(key).push(m);
    });
    const labels = [];
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        const a = positions[i], b = positions[j];
        const records = byPair.get(pair(i, j)) || [];
        if (!records.length) continue;
        records.sort((a, b) => a.number - b.number).forEach((record, index) => {
          if (!record.number) return;
          const attrs = {
            "data-match-number": record.number,
            class: "cup-pool-line" + (record.score ? " has-score" : "")
          };
          let [x, y] = edgeLabels[slots.length][pair(i, j)];
          if (records.length === 1) {
            picture.append(svg("line", {...attrs, x1:a[0], y1:a[1], x2:b[0], y2:b[1]}));
          } else {
            // Repeated pairings get separate curved lines and labels located
            // on their own curve, rather than sharing or covering an edge.
            const dx = b[0] - a[0], dy = b[1] - a[1];
            const length = Math.hypot(dx, dy);
            const bend = (index - (records.length - 1) / 2) * 96;
            const cx = (a[0] + b[0]) / 2 - dy / length * bend;
            const cy = (a[1] + b[1]) / 2 + dx / length * bend;
            const t = .32 + index / (records.length - 1) * .36, u = 1 - t;
            x = u * u * a[0] + 2 * u * t * cx + t * t * b[0];
            y = u * u * a[1] + 2 * u * t * cy + t * t * b[1];
            picture.append(svg("path", {...attrs, fill:"none",
              d:"M " + a.join(" ") + " Q " + cx + " " + cy + " " + b.join(" ")}));
          }
          const label = svg("g", {"data-match-number": record.number,
            "data-home-slot": slots[record.i], "data-away-slot": slots[record.j]});
          label.append(svg("title", {}, "第 " + record.number + " 場：" +
            slots[record.i] + " vs " + slots[record.j] +
            (record.fullScore ? " " + record.fullScore : "")));
          const pk = record.fullScore?.match(/\(PK ([0-9]+:[0-9]+)\)/)?.[1];
          const labelHeight = pk ? 48 : record.score ? 38 : 27;
          const labelWidth = pk ? Math.max(50, 14 + pk.length * 6) : 50;
          label.append(svg("rect", {
            x: x - labelWidth / 2, y: y - labelHeight / 2, width: labelWidth, height: labelHeight,
            rx: 8, class: "cup-pool-match-bg"
          }));
          label.append(svg("text", {
            x, y: y + (pk ? -10 : record.score ? -2 : 4), class: "cup-pool-match-no"
          }, "(" + record.number + ")"));
          if (record.score) label.append(svg("text", {
            x, y: y + (pk ? 4 : 13), class: "cup-pool-match-result"
          }, record.score));
          if (pk) label.append(svg("text", {x, y: y + 17, class: "cup-pool-match-penalty"}, "PK " + pk));
          labels.push(label);
        });
      }
    }
    picture.append(...labels);
    positions.forEach(([x, y], i) => {
      picture.append(svg("circle", {cx: x, cy: y, r: 18, class: "cup-pool-point"}));
      picture.append(svg("text", {x, y: y + 5, class: "cup-pool-code"}, slots[i]));
    });
    holder.append(picture);
    return holder;
  }

  function table(slots, records, names, complete) {
    const wrap = make("div", "cup-pool-table-wrap");
    const t = make("table", "cup-pool-table");
    const head = make("thead"), hrow = make("tr");
    ["籤位", "球隊", "賽", "勝", "和", "負", "得失", "積分"].forEach((label) =>
      hrow.append(make("th", "", label)));
    head.append(hrow);
    t.append(head);
    const body = make("tbody");
    const ordered = records;
    ordered.forEach((r) => {
      const tr = make("tr");
      [r.label, names[r.label] || "待小組排名", r.played, r.wins, r.draws, r.losses,
       r.gf + ":" + r.ga, r.points].forEach((value, i) => {
        const c = make(i === 1 ? "th" : "td", i === 7 ? "cup-pool-points" : "", value);
        if (i === 1) c.setAttribute("scope", "row");
        tr.append(c);
      });
      body.append(tr);
    });
    t.append(body);
    wrap.append(t);
    return wrap;
  }

  function poolCard(title, slots, games, names, records, progress, complete, unresolved = false) {
    const card = make("article", "cup-pool-card");
    const top = make("div", "cup-pool-card-head");
    top.append(make("h4", "", title), make("span", "", "已完賽 " + progress + " 場"));
    card.append(top, graph(slots, games), table(slots, records, names, complete));
    if (games.some((game) => game.number)) {
      const details = make("details", "cup-pool-games");
      details.append(make("summary", "", "查看本組對戰場次"));
      const list = make("div", "cup-pool-games-list");
      [...games].sort((a, b) => a.number - b.number).forEach((game) => {
        const item = make("div", "cup-pool-games-row");
        item.append(
          make("span", "", "第 " + game.number + " 場"),
          make("strong", "", slots[game.i] + " vs " + slots[game.j])
        );
        if (game.score) item.append(make("span", "", game.fullScore || game.score));
        list.append(item);
      });
      details.append(list);
      card.append(details);
    }
    if (!complete) card.append(make("p", "cup-pool-hint", "成績未齊，排名及晉級尚待確認。"));
    else if (unresolved) card.append(make("p", "cup-pool-hint", "同分排名尚待大會確認。"));
    return card;
  }

  function preliminary(age) {
    const wrap = make("section", "cup-tournament-section");
    wrap.append(make("h3", "cup-tournament-title", "預賽小組與積分"));
    wrap.append(make("p", "cup-tournament-subtitle",
      "勝 3 分、和 1 分、敗 0 分；全組踢完後依對戰、PK 與淨勝球等規則確認排名。"));
    const grid = make("div", "cup-pool-grid");
    for (const letter of Object.keys(data.PRELIM[age] || {})) {
      const s = data.standings(age, letter);
      const slots = s.group.teams.map((_, i) => letter + (i + 1));
      const names = Object.fromEntries(slots.map((code, i) => [code, s.group.teams[i]]));
      const records = s.entries.map((stat) => ({...stat,
        label: slots[s.group.teams.indexOf(stat.name)]}));
      const games = s.games.map(({a, b, row}) => ({
        i: a, j: b, number: row.matchNo,
        score: scored(row) ? row.homeScore + ":" + row.awayScore : "",
        fullScore: scored(row) ? scoreText([row.homeScore, row.awayScore],
          row.homeScore === row.awayScore && Number.isInteger(row.homePk) && Number.isInteger(row.awayPk) &&
          row.homePk >= 0 && row.awayPk >= 0 ? [row.homePk, row.awayPk] : null) : ""
      }));
      grid.append(poolCard(letter + " 組", slots, games, names, records,
        s.finished + " / " + s.expected, s.complete,
        s.complete && Object.keys(s.ranks).length !== slots.length));
    }
    wrap.append(grid);
    return wrap;
  }

  function rematches(age) {
    const pools = data.REMATCH[age] || [];
    if (!pools.length) return null;
    const section = make("section", "cup-tournament-section");
    section.append(make("h3", "cup-tournament-title", "複賽循環小組"));
    section.append(make("p", "cup-tournament-subtitle", "依正式賽程顯示複賽對戰；籤位隊名隨預賽排名確定後帶入。"));
    const names = data.qualifiers(age), grid = make("div", "cup-pool-grid");
    for (const pool of pools) {
      const stats = pool.slots.map((label) => ({
        label, played:0, wins:0, draws:0, losses:0, gf:0, ga:0, points:0
      }));
      const scoredGames = [];
      const key = (name) => String(name || "").normalize("NFKC").replace(/\s+/g, "").toLowerCase();
      const slotFor = (name) => {
        const value = key(name);
        const candidates = pool.slots.filter(slot => key(slot) === value ||
          (names[slot] && key(names[slot]) === value));
        return candidates.length === 1 ? candidates[0] : null;
      };
      const games = pool.matches.map(([number, plannedA, plannedB]) => {
        const row = data.matchById(age, number);
        // The pool and match numbers are fixed, but the official sheet may
        // correct a pairing. Use its identifiable slots instead of an old
        // hard-coded opponent, while preserving the original direction for an
        // unchanged pairing.
        const home = slotFor(row?.home), away = slotFor(row?.away);
        const changedPair = home && away && home !== away &&
          !(home === plannedA && away === plannedB) && !(home === plannedB && away === plannedA);
        const a = changedPair ? home : plannedA, b = changedPair ? away : plannedB;
        const i = pool.slots.indexOf(a), j = pool.slots.indexOf(b);
        const first = stats[i], second = stats[j];
        const score = data.orientedScore(row, [a, b], [names[a], names[b]]);
        let result = "", fullScore = "";
        if (score) {
          const [h, v] = score.goals;
          first.played++; second.played++;
          first.gf += h; first.ga += v; second.gf += v; second.ga += h;
          if (h === v) { first.draws++; second.draws++; first.points++; second.points++; }
          else if (h > v) { first.wins++; second.losses++; first.points += 3; }
          else { second.wins++; first.losses++; second.points += 3; }
          result = h + ":" + v;
          fullScore = scoreText(score.goals, score.penalty);
          scoredGames.push({a:i, b:j, row:{homeScore:h, awayScore:v,
            homePk:score.penalty?.[0], awayPk:score.penalty?.[1]}});
        }
        return { i, j, number, score: result, fullScore };
      });
      const done = scoredGames.length;
      const complete = done === pool.matches.length;
      const ranks = complete ? data.rankPool(stats, scoredGames) : null;
      const ordered = ranks ? ranks.flat().map((index) => stats[index]) : stats;
      grid.append(poolCard(pool.title, pool.slots, games, names, ordered,
        done + " / " + pool.matches.length, complete, ranks?.some((place) => place.length > 1)));
    }
    section.append(grid);
    return section;
  }

  function fixedLayout(age, config) {
    const seed = (order, xs, y) => Object.fromEntries(order.map((token, i) =>
      [token, {x:xs[i], y}]));
    if (age === "u10" && (config.final === 40 || config.final === 38)) {
      const first = config.final === 40 ?
        ["A1", "D2", "B1", "C2", "C1", "B2", "D1", "A2"] :
        ["A3", "D4", "B3", "C4", "C3", "B4", "D3", "A4"];
      const ids = config.final === 40 ?
        [29, 30, 31, 32, 35, 36, 39, 40] :
        [25, 26, 27, 28, 33, 34, 37, 38];
      return {
        width:1100, height:800, seedOrder:first,
        seeds:seed(first, [70, 200, 320, 450, 650, 780, 900, 1030], 710),
        matches:new Map([
          [ids[0], {x:135, y:570, stage:1}], [ids[1], {x:385, y:570, stage:1}],
          [ids[2], {x:715, y:570, stage:1}], [ids[3], {x:965, y:570, stage:1}],
          [ids[4], {x:260, y:355, stage:2}], [ids[5], {x:840, y:355, stage:2}],
          [ids[6], {x:550, y:220, stage:3}], [ids[7], {x:550, y:90, stage:3}]
        ])
      };
    }
    if (age === "u12" && config.final === 22) {
      const order = ["A2", "B1", "B2", "C2", "A1", "C3", "C1"];
      return {
        width:1100, height:800, seedOrder:order,
        seeds:seed(order, [65, 205, 335, 475, 650, 790, 1025], 710),
        matches:new Map([
          [14, {x:135, y:570, stage:1}], [15, {x:405, y:570, stage:1}],
          [16, {x:720, y:570, stage:1}], [18, {x:270, y:355, stage:2}],
          [19, {x:875, y:355, stage:2}], [21, {x:550, y:220, stage:3}],
          [22, {x:550, y:90, stage:3}]
        ])
      };
    }
    if (age === "u11" && config.final === 30) {
      const order = ["A1", "D2", "B1", "C2", "C1", "B2", "D1", "A2"];
      return {
        width:1100, height:1160, seedOrder:order,
        seeds:seed(order, [65, 195, 315, 445, 655, 785, 905, 1035], 600),
        lowerSources:{
          L15:{x:130,y:735}, L16:{x:380,y:735},
          L17:{x:720,y:735}, L18:{x:970,y:735}
        },
        matches:new Map([
          [15, {x:130, y:440, stage:1}], [16, {x:380, y:440, stage:1}],
          [17, {x:720, y:440, stage:1}], [18, {x:970, y:440, stage:1}],
          [23, {x:255, y:255, stage:2}], [24, {x:845, y:255, stage:2}],
          [29, {x:550, y:175, stage:3, label:"季軍戰"}],
          [30, {x:550, y:72, stage:3, label:"冠軍戰"}],
          [21, {x:255, y:810, stage:2}], [22, {x:845, y:810, stage:2}],
          [27, {x:550, y:930, stage:3, label:"第七名戰"}],
          [28, {x:550, y:1030, stage:3, label:"第五名戰"}]
        ]),
        routes:new Map([
          ["21:L15", "M 130 735 V 785 H 255 V 810"],
          ["21:L16", "M 380 735 V 785 H 255 V 810"],
          ["22:L17", "M 720 735 V 785 H 845 V 810"],
          ["22:L18", "M 970 735 V 785 H 845 V 810"],
          ["27:L21", "M 255 810 H 315 V 880 H 550 V 930"],
          ["27:L22", "M 845 810 H 785 V 880 H 550 V 930"],
          ["28:W21", "M 255 810 H 195 V 980 H 550 V 1030"],
          ["28:W22", "M 845 810 H 905 V 980 H 550 V 1030"]
        ])
      };
    }
    return null;
  }

  function knockout(age, config) {
    const container = make("section", "cup-tournament-section");
    container.append(make("h3", "cup-tournament-title", config.title));
    const panel = make("div", "cup-bracket-panel");
    const toolbar = make("div", "cup-bracket-toolbar");
    toolbar.append(make("span", "cup-bracket-hint", age === "u11" ?
      "勝隊向上、敗隊向下 · 拖曳及縮放" : "由下往上晉級 · 拖曳及縮放"));
    const commands = [
      ["重播", "重播晉級動畫"], ["−", "縮小"], ["適合", "自動縮放"], ["+", "放大"]
    ];
    const buttons = commands.map(([name, label]) => {
      const button = make("button", "cup-bracket-button", name);
      button.type = "button";
      button.setAttribute("aria-label", label);
      toolbar.append(button);
      return button;
    });
    const scroll = make("div", "cup-bracket-scroll");
    scroll.setAttribute("role", "region");
    scroll.setAttribute("aria-label", age.toUpperCase() + " " + config.title + " 對戰圖");
    scroll.tabIndex = 0;
    const view = make("div", "cup-bracket-viewport");
    const canvas = make("div", "cup-bracket-canvas");
    const layout = fixedLayout(age, config);
    if (!layout) return {node:container,activate:()=>{},dispose:()=>{}};
    const W = layout.width, H = layout.height;
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    const picture = svg("svg", {viewBox: "0 0 " + W + " " + H, class: "cup-bracket-svg", "aria-hidden":"true"});
    const base = svg("g"), light = svg("g");
    picture.append(base, light); canvas.append(picture);
    view.append(canvas); scroll.append(view); panel.append(toolbar, scroll); container.append(panel);

    const result = data.resolve(age, config.matches);
    const names = data.qualifiers(age);
    const paths = [], scoreEls = [];
    function participant(ref) {
      const source = data.reference(ref);
      if (source.type === "seed") return names[ref];
      if (source.type === "match") {
        const prev = result.get(source.id);
        return prev?.[source.outcome === "W" ? "winner" : "loser"] || null;
      }
      return null;
    }
    layout.seedOrder.forEach((token) => {
      const leaf = layout.seeds[token];
      const label = make("div", "cup-bracket-seed");
      label.style.left = leaf.x + "px";
      label.style.top = (leaf.y + 12) + "px";
      label.append(make("strong", "", token), make("small", "", participant(token) || "待定"));
      canvas.append(label);
    });
    Object.entries(layout.lowerSources || {}).forEach(([ref, point]) => {
      const source = make("div", "cup-bracket-source", "(" + ref.slice(1) + ")敗");
      source.style.left = point.x + "px";
      source.style.top = (point.y - 36) + "px";
      source.title = participant(ref) || source.textContent;
      canvas.append(source);
    });
    for (const m of config.matches) {
      const node = layout.matches.get(m.id);
      if (!node) continue;
      const state = result.get(m.id);
      m.refs.forEach((ref, side) => {
        const parsed = data.reference(ref);
        const from = parsed.type === "match" ? layout.matches.get(parsed.id) : layout.seeds[ref];
        if (!from) return;
        const isBronze = m.id === config.bronze;
        const isPlacementDashed = isBronze || (age === "u11" && m.id === 27);
        const customRoute = layout.routes?.get(m.id + ":" + ref);
        const offset = side === 0 ? 26 : -26;
        const d = customRoute || (isPlacementDashed ?
          "M " + from.x + " " + from.y + " H " + (from.x + offset) + " V " + node.y + " H " + node.x :
          "M " + from.x + " " + from.y + " V " + node.y + " H " + node.x);
        const cls = isPlacementDashed ? " is-placement-dashed" : "";
        base.append(svg("path", {d, class:"cup-bracket-route" + cls,
          "data-source-ref":ref, "data-target-match":m.id}));
        const previous = parsed.type === "match" ? result.get(parsed.id) : null;
        const decidedSource = previous?.winnerSide === 0 || previous?.winnerSide === 1;
        const winningSeed = parsed.type === "seed" && state?.winnerSide === side;
        const targetDecided = state?.winnerSide === 0 || state?.winnerSide === 1;
        const losingSide = targetDecided && state.winnerSide !== side;
        const route = base.lastElementChild;
        if (losingSide) route.classList.add("is-eliminated");
        if ((decidedSource || winningSeed) && !losingSide) {
          const glow = svg("path", {d, class:"cup-bracket-glow" + cls,
            "data-source-ref":ref, "data-target-match":m.id});
          light.append(glow);
          paths.push({glow, stage:decidedSource ? (from.stage || 1) + 1 : node.stage, bronze:isBronze});
        }
      });
      const isBronze = m.id === config.bronze;
      const isPlacementDashed = isBronze || (age === "u11" && m.id === 27);
      const marker = make("div", "cup-bracket-match" +
        (isBronze ? " is-bronze" : "") + (isPlacementDashed ? " is-placement-dashed" : ""));
      marker.style.left = node.x + "px";
      marker.style.top = (m.id === config.final ? Math.max(4, node.y - (state?.goals ? 91 : 52)) :
        isPlacementDashed ? node.y + 7 : node.y + 16) + "px";
      const stageLabel = node.label || (m.id === config.final ? "決賽" : isBronze ? "季軍戰" : "");
      if (stageLabel) marker.append(make("span", "cup-bracket-stage", stageLabel));
      marker.dataset.matchNumber = m.id;
      marker.append(make("strong", "", "(" + m.id + ")"));
      if (state?.goals) {
        const score = make("span", "cup-bracket-score", state.goals.join(" : "));
        if (state.penalty) score.append(make("small", "cup-bracket-penalty",
          "PK " + state.penalty.join(":")));
        scoreEls.push({element:score, stage:node.stage});
        marker.append(score);
      }
      marker.title = "(" + m.id + ")｜" + m.refs.map((ref, i) => state?.participants?.[i] || ref).join(" 對 ") +
        (state?.goals ? " " + scoreText(state.goals, state.penalty) : "") +
        (state?.winner ? "｜勝：" + state.winner : "");
      canvas.append(marker);
    }
    let scale = 1, timers = [], destroyed = false;
    const reducedMotion = !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    function zoom(value) {
      scale = Math.max(.25, Math.min(2, value));
      view.style.width = W * scale + "px";
      view.style.height = H * scale + "px";
      canvas.style.transform = "scale(" + scale + ")";
    }
    function fit() {
      const availableWidth = Math.max(280, scroll.clientWidth - 16);
      const cssMaxHeight = parseFloat(window.getComputedStyle(scroll).maxHeight);
      const availableHeight = Math.max(280,
        (Number.isFinite(cssMaxHeight) ? cssMaxHeight : window.innerHeight * .8) - 16);
      zoom(Math.min(1, availableWidth / W, availableHeight / H));
      scroll.scrollLeft = 0; scroll.scrollTop = 0;
    }
    function stop() { timers.forEach(window.clearTimeout); timers = []; }
    function play() {
      stop();
      paths.forEach(({glow, stage, bronze}) => {
        const length = glow.getTotalLength();
        glow.style.strokeDasharray = length + " " + length;
        glow.style.transition = "none";
        glow.style.strokeDashoffset = String(length);
        glow.style.opacity = "1";
        const delay = reducedMotion ? 0 : 240 + (stage - 1) * 1100 + (bronze ? 120 : 0);
        timers.push(window.setTimeout(() => {
          if (destroyed) return;
          glow.style.transition = reducedMotion ? "none" : "stroke-dashoffset .9s ease-out";
          glow.style.strokeDashoffset = "0";
        }, delay));
      });
      scoreEls.forEach(({element, stage}) => {
        element.classList.remove("is-visible");
        timers.push(window.setTimeout(() => {
          if (!destroyed) element.classList.add("is-visible");
        }, reducedMotion ? 0 : 1220 + (stage - 1) * 1100));
      });
    }
    buttons[0].addEventListener("click", play);
    buttons[1].addEventListener("click", () => zoom(scale / 1.25));
    buttons[2].addEventListener("click", fit);
    buttons[3].addEventListener("click", () => zoom(scale * 1.25));
    let grabbing = null;
    scroll.addEventListener("pointerdown", (ev) => {
      if (ev.pointerType !== "mouse" || ev.button !== 0) return;
      grabbing = [ev.clientX, ev.clientY, scroll.scrollLeft, scroll.scrollTop];
      scroll.classList.add("is-dragging");
      scroll.setPointerCapture(ev.pointerId);
    });
    scroll.addEventListener("pointermove", (ev) => {
      if (!grabbing) return;
      scroll.scrollLeft = grabbing[2] + grabbing[0] - ev.clientX;
      scroll.scrollTop = grabbing[3] + grabbing[1] - ev.clientY;
    });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((name) =>
      scroll.addEventListener(name, () => { grabbing=null; scroll.classList.remove("is-dragging"); }));
    let pinch = null;
    scroll.addEventListener("touchstart", (ev) => {
      if (ev.touches.length !== 2) return;
      const a=ev.touches[0], b=ev.touches[1];
      pinch = {distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),scale};
    }, {passive:true});
    scroll.addEventListener("touchmove", (ev) => {
      if (ev.touches.length !== 2 || !pinch) return;
      ev.preventDefault();
      const a=ev.touches[0], b=ev.touches[1];
      zoom(pinch.scale*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/pinch.distance);
    }, {passive:false});
    scroll.addEventListener("touchend", () => {pinch=null;});
    scroll.addEventListener("wheel", (ev) => {
      if (!ev.ctrlKey) return;
      ev.preventDefault();
      zoom(scale*Math.exp(-ev.deltaY*.007));
    }, {passive:false});
    return {
      node:container,
      activate:()=>{fit();play();},
      dispose:()=>{destroyed=true;stop();}
    };
  }

  function renderGroups(age) {
    activeCleanup();
    const result = make("div", "cup-tournament-view");
    result.append(preliminary(age));
    return result;
  }
  function renderBracket(age) {
    activeCleanup();
    const result = make("div", "cup-tournament-view");
    const sections = [], cleanups=[];
    const rematchSection=rematches(age);
    if (rematchSection) result.append(rematchSection);
    let configs = data.BRACKETS[age] || [];
    if (age === "u11" && configs.length) {
      const seen = new Set();
      const matches = configs.flatMap((item) => item.matches).filter((match) => {
        if (seen.has(match.id)) return false;
        seen.add(match.id);
        return true;
      });
      configs = [{title:"第一至第八名", final:30, bronze:29, matches}];
    }
    configs.forEach((config) => {
      const board=knockout(age,config);
      result.append(board.node);
      sections.push(board.activate);
      cleanups.push(board.dispose);
    });
    if (!rematchSection && sections.length===0) {
      const empty=make("div", "cup-tournament-empty");
      empty.append(make("h3", "", "此歲組沒有另外安排複賽對戰圖"));
      empty.append(make("p", "", "完整場次與小組積分仍可在前兩個頁籤查看。"));
      result.append(empty);
    }
    const activate=()=>{sections.forEach((f)=>f());};
    activeCleanup=()=>{cleanups.forEach((f)=>f());};
    return {node:result,activate};
  }
  window.CityCupTournamentView={renderGroups,renderBracket,cleanup:()=>activeCleanup()};
})();
