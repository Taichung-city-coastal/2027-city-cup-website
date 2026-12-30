(function () {
  "use strict";

  const SHEET_ID = "1r1Jn7HR4jP82QwpigsLMhTCdDJK3TvVeJyIojaRDQt0";
  const AGES = ["u6", "u8", "u10", "u11", "u12"];
  const INTERVAL_MS = 30000;
  const TIMEOUT_MS = 15000;
  let counter = 0;
  let loading = false;
  let lastAge = "";
  const cache = new Map();
  // Keep the original match identities even after the live fixtures are replaced.
  const baseline = window.CityCupTournament?.fixtures.map((row) => ({ ...row })) || [];
  const baselineGroups = Object.fromEntries(AGES.map((age) => [age,
    Object.fromEntries(Object.keys(window.CityCupTournament?.PRELIM[age] || {}).map((letter) =>
      [letter, window.CityCupTournament.roster(age, letter).teams]))]));

  function normalize(text) {
    return String(text == null ? "" : text).normalize("NFKC").trim();
  }

  function decodeScore(value) {
    const raw = normalize(value).replace(/[：∶﹕]/g, ":");
    const score = raw.match(/^(\d+)\s*[:–—-]\s*(\d+)(?:\s*\(?\s*(?:PK|點球|十二碼)\s*\(?\s*(\d+)\s*[:–—-]\s*(\d+)\s*\)?\s*\)?)?$/i);
    if (!score) return { homeScore: null, awayScore: null, homePk: null, awayPk: null };
    const goals = [Number(score[1]), Number(score[2])];
    const pk = score[3] === undefined ? null : [Number(score[3]), Number(score[4])];
    if (!goals.every(Number.isSafeInteger) ||
        (pk && (!pk.every(Number.isSafeInteger) || goals[0] !== goals[1]))) {
      return { homeScore: null, awayScore: null, homePk: null, awayPk: null };
    }
    return {
      homeScore: goals[0],
      awayScore: goals[1],
      homePk: pk ? pk[0] : null,
      awayPk: pk ? pk[1] : null
    };
  }

  function matchDate(value) {
    const text = normalize(value);
    const source = /Date\(\s*\d{4},\s*(\d+),\s*(\d+)/.exec(text);
    if (source) {
      return "2027-" + String(Number(source[1]) + 1).padStart(2, "0") +
        "-" + String(Number(source[2])).padStart(2, "0");
    }
    const local = /^(?:\d{4}[-\/])?(\d{1,2})[-\/](\d{1,2})/.exec(text);
    if (local) return "2027-" + local[1].padStart(2, "0") + "-" + local[2].padStart(2, "0");
    return "";
  }

  function times(value) {
    const digits = normalize(value).match(/^(\d{2})(\d{2})\s*[-–—~]\s*(\d{2})(\d{2})$/);
    if (digits) {
      return [digits[1] + ":" + digits[2], digits[3] + ":" + digits[4]];
    }
    const standard = normalize(value).match(/^(\d{1,2}:\d{2})\s*[-–—~]\s*(\d{1,2}:\d{2})$/);
    return standard ? [standard[1], standard[2]] : ["", ""];
  }

  function extractGroups(rows, division, headers) {
    const expected = window.CityCupTournament?.PRELIM[division] || {};
    const result = {};
    for (const column of [8, 10]) {
      const header = normalize(headers?.[column]?.label);
      const firstTitle = /([A-D])\s*組$/i.exec(header);
      let letter = firstTitle ? firstTitle[1].toUpperCase() : null;
      if (letter && expected[letter]) result[letter] = [];
      for (const row of rows) {
        const value = normalize(row[column]);
        const title = /^([A-D])\s*組$/i.exec(value);
        if (title) {
          letter = title[1].toUpperCase();
          if (expected[letter]) result[letter] = [];
          continue;
        }
        if (letter && value && result[letter] && result[letter].length < expected[letter]) {
          result[letter].push(value);
        }
      }
    }
    for (const [letter, names] of Object.entries(result)) {
      if (names.length !== expected[letter]) delete result[letter];
    }
    return result;
  }

  // U6 and U8 have no separate roster columns. Identify each team by the
  // set of preliminary match numbers it plays, independent of name or side.
  function completeGroups(age, matches, groups) {
    const expected = window.CityCupTournament.PRELIM[age];
    const prelimCount = Object.values(expected).reduce((sum, n) => sum + n * (n - 1) / 2, 0);
    const original = baseline.filter((row) => row.group.toLowerCase() === age);
    const preliminary = matches.filter((row) => row.matchNo <= prelimCount);
    const key = (name) => normalize(name).replace(/\s+/g, "").toLowerCase();
    function signatures(rows) {
      const teams = new Map();
      for (const row of rows) {
        for (const name of [row.home, row.away]) {
          const id = key(name);
          if (!teams.has(id)) teams.set(id, { name, numbers: [] });
          teams.get(id).numbers.push(row.matchNo);
        }
      }
      return new Map([...teams].map(([id, team]) => [id, {
        name: team.name, signature: team.numbers.sort((a, b) => a - b).join(",")
      }]));
    }
    const oldTeams = signatures(original.filter((row) => row.matchNo <= prelimCount));
    const liveTeams = signatures(preliminary);
    for (const [letter, count] of Object.entries(expected)) {
      if (!groups[letter]) {
        const inferred = baselineGroups[age][letter].map((name) => {
          const signature = oldTeams.get(key(name))?.signature;
          const candidates = [...liveTeams.values()].filter((team) => team.signature === signature);
          return candidates.length === 1 ? candidates[0].name : null;
        });
        if (inferred.length === count && inferred.every(Boolean)) groups[letter] = inferred;
      }
      const roster = groups[letter];
      if (!roster || roster.length !== count) throw new Error("小組名單不完整：" + letter);
      const names = new Set(roster.map(key));
      const games = preliminary.filter((row) => names.has(key(row.home)) && names.has(key(row.away)));
      const pairs = new Set(games.map((row) => [key(row.home), key(row.away)].sort().join("\0")));
      if (names.size !== count || games.some((row) => key(row.home) === key(row.away)) ||
          games.length !== count * (count - 1) / 2 || pairs.size !== games.length) {
        throw new Error("預賽對戰與小組名單不符：" + letter);
      }
    }
    const allNames = Object.values(groups).flat().map(key);
    if (new Set(allNames).size !== allNames.length) throw new Error("小組名單有重複隊伍");
    return groups;
  }

  function parseRows(payload, age) {
    if (!payload || payload.status !== "ok" || !Array.isArray(payload.table?.rows)) {
      throw new Error("試算表未傳回有效賽程");
    }
    const rows = payload.table.rows.map((row) => {
      const cells = row.c || [];
      return Array.from({ length: 11 }, (_, index) => {
        const cell = cells[index];
        if (!cell) return "";
        return normalize(cell.v == null ? "" : cell.v);
      });
    });
    const groups = extractGroups(rows, age, payload.table.cols);
    const matches = [];
    const invalidScores = [];
    const seen = new Set();
    rows.forEach((columns) => {
      const number = /^\s*(?:U\d+\s*)?\(?(\d+)\)?\s*$/.exec(columns[3]);
      if (!number) return;
      const matchNo = Number(number[1]);
      const date = matchDate(columns[0]);
      const [time, endTime] = times(columns[1]);
      const home = columns[4], away = columns[6];
      if (!date || !time || !home || !away) return;
      if (seen.has(matchNo)) throw new Error("場次編號重複：" + matchNo);
      seen.add(matchNo);
      const score = decodeScore(columns[5]);
      if (columns[5] && !/^[-–—]$/.test(columns[5]) && score.homeScore === null) invalidScores.push(matchNo);
      matches.push({
        group: age.toUpperCase(), date, time, endTime,
        field: columns[2], matchNo, home, away, ...score
      });
    });
    const expected = baseline.filter((row) => row.group.toLowerCase() === age).map((row) => row.matchNo);
    if (matches.length !== expected.length || expected.some((number) => !seen.has(number))) {
      throw new Error("賽程欄位或場次資料不完整");
    }
    return { matches, groups: completeGroups(age, matches, groups), invalidScores };
  }

  function requestSheet(age) {
    return new Promise((resolve, reject) => {
      const callback = "__cityCupSchedule" + (++counter);
      const script = document.createElement("script");
      let timer = null, done = false;
      function finish(error, result) {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        script.remove();
        delete window[callback];
        if (error) reject(error);
        else resolve(result);
      }
      window[callback] = (payload) => {
        try { finish(null, parseRows(payload, age)); }
        catch (error) { finish(error); }
      };
      script.onerror = () => finish(new Error("Google 試算表目前無法連線"));
      timer = window.setTimeout(() => finish(new Error("Google 試算表讀取逾時")), TIMEOUT_MS);
      const tqx = encodeURIComponent("out:json;responseHandler:" + callback);
      script.src = "https://docs.google.com/spreadsheets/d/" + SHEET_ID +
        "/gviz/tq?tqx=" + tqx + "&sheet=" + age.toUpperCase() + "&t=" + Date.now();
      document.head.append(script);
    });
  }

  function currentAge() {
    const selected = document.querySelector("button[data-age].is-active");
    return selected && AGES.includes(selected.dataset.age) ? selected.dataset.age : "u6";
  }

  function status(message, statusType) {
    const element = document.querySelector("[data-live-schedule-status]");
    if (!element) return;
    element.textContent = message;
    element.dataset.status = statusType;
  }

  function updateAge(age, result) {
    const fixtures = window.CITY_CUP_FIXTURES;
    const groups = window.CITY_CUP_GROUPS;
    if (!Array.isArray(fixtures) || !groups) return;
    const before = JSON.stringify(fixtures.filter((row) => row.group.toLowerCase() === age));
    const after = JSON.stringify(result.matches);
    const oldGroups = JSON.stringify(groups[age.toUpperCase()] || {});
    const newGroups = { ...groups[age.toUpperCase()], ...result.groups };
    if (before === after && oldGroups === JSON.stringify(newGroups)) return;
    for (let i = fixtures.length - 1; i >= 0; i--) {
      if (fixtures[i].group.toLowerCase() === age) fixtures.splice(i, 1);
    }
    fixtures.push(...result.matches);
    groups[age.toUpperCase()] = newGroups;
    if (age === currentAge()) window.CityCupScheduleRefresh?.();
  }

  async function refresh(age, force) {
    if (loading || !AGES.includes(age) || (document.hidden && !force)) return;
    if (!force && Date.now() - (cache.get(age)?.time || 0) < INTERVAL_MS - 1000) return;
    loading = true;
    const requestedAt = Date.now();
    if (!cache.has(age) && age === currentAge()) status("正在同步 Google 賽程…", "loading");
    try {
      const result = await requestSheet(age);
      cache.set(age, { time: requestedAt, count: result.matches.length });
      updateAge(age, result);
      if (age === currentAge()) {
        const message = "Google 試算表已同步 · " +
          new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
        status(message + (result.invalidScores.length ?
          " · 比分格式待確認：" + result.invalidScores.join("、") + " 場" : ""),
          result.invalidScores.length ? "fallback" : "ok");
      }
    } catch (error) {
      if (age === currentAge()) status(cache.has(age) ? "線上同步失敗，顯示上次同步賽程" : "線上同步失敗，顯示備援賽程", "fallback");
      if (window.console) console.warn("City Cup schedule sync:", error);
    } finally {
      loading = false;
      const nextAge = lastAge;
      lastAge = "";
      if (nextAge && nextAge !== age) refresh(nextAge, true);
    }
  }

  function refreshCurrent(force) {
    const age = currentAge();
    if (loading) { lastAge = age; return; }
    refresh(age, force);
  }

  window.CityCupLiveSchedule = { parseRows, decodeScore, matchDate, extractGroups, refresh: refreshCurrent };
  if (!document.querySelector("[data-fixture-list]")) return;
  document.querySelectorAll("button[data-age]").forEach((button) => {
    button.addEventListener("click", () => refreshCurrent(true));
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshCurrent(false);
  });
  refreshCurrent(true);
  window.setInterval(() => refreshCurrent(false), INTERVAL_MS);
})();
