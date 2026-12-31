(function () {
  "use strict";

  const PRELIM = Object.freeze({
    u6: { A: 5 },
    u8: { A: 5, B: 4 },
    u10: { A: 4, B: 4, C: 4, D: 4 },
    u11: { A: 3, B: 3, C: 3, D: 3 },
    u12: { A: 3, B: 3, C: 4 }
  });

  const REMATCH = Object.freeze({
    u8: [
      { title: "複賽第一組", slots: ["A1", "B1", "A2", "B2", "A3"], matches: [
        [17, "A1", "B1"], [18, "A2", "B2"], [21, "A1", "A2"],
        [22, "A3", "B1"], [25, "B2", "A1"], [26, "A3", "A2"],
        [29, "A1", "A3"], [30, "B1", "B2"], [31, "B1", "A2"],
        [32, "A3", "B2"]
      ] },
      { title: "複賽第二組", slots: ["B3", "B4", "A4", "A5"], matches: [
        [19, "B3", "B4"], [20, "A4", "A5"], [23, "A4", "B3"],
        [24, "A5", "B4"], [27, "B3", "A5"], [28, "B4", "A4"]
      ] }
    ],
    u11: [
      { title: "複賽小組", slots: ["A3", "B3", "C3", "D3"], matches: [
        [13, "A3", "D3"], [14, "B3", "C3"], [19, "C3", "A3"],
        [20, "D3", "B3"], [25, "B3", "A3"], [26, "C3", "D3"]
      ] }
    ],
    u12: [
      { title: "複賽小組", slots: ["A3", "B3", "C4"], matches: [
        [13, "A3", "B3"], [17, "C4", "A3"], [20, "B3", "C4"]
      ] }
    ]
  });

  function match(id, home, away) { return { id, refs: [home, away] }; }
  const BRACKETS = Object.freeze({
    u10: [
      { title: "第一至第八名", final: 40, bronze: 39, matches: [
        match(29, "A1", "D2"), match(30, "B1", "C2"),
        match(31, "C1", "B2"), match(32, "D1", "A2"),
        match(35, "W29", "W30"), match(36, "W31", "W32"),
        match(39, "L35", "L36"), match(40, "W35", "W36")
      ] },
      { title: "第九至第十六名", final: 38, bronze: 37, matches: [
        match(25, "A3", "D4"), match(26, "B3", "C4"),
        match(27, "C3", "B4"), match(28, "D3", "A4"),
        match(33, "W25", "W26"), match(34, "W27", "W28"),
        match(37, "L33", "L34"), match(38, "W33", "W34")
      ] }
    ],
    u11: [
      { title: "第一至第四名", final: 30, bronze: 29, matches: [
        match(15, "A1", "D2"), match(16, "B1", "C2"),
        match(17, "C1", "B2"), match(18, "D1", "A2"),
        match(23, "W15", "W16"), match(24, "W17", "W18"),
        match(29, "L23", "L24"), match(30, "W23", "W24")
      ] },
      { title: "第五至第八名", final: 28, bronze: 27, matches: [
        match(21, "L15", "L16"), match(22, "L17", "L18"),
        match(27, "L21", "L22"), match(28, "W21", "W22")
      ] }
    ],
    u12: [
      { title: "第一至第四名", final: 22, bronze: 21, matches: [
        match(14, "A2", "B1"), match(15, "B2", "C2"),
        match(16, "A1", "C3"), match(18, "W14", "W15"),
        match(19, "W16", "C1"), match(21, "L18", "L19"),
        match(22, "W18", "W19")
      ] }
    ]
  });

  const fixtures = Array.isArray(window.CITY_CUP_FIXTURES) ? window.CITY_CUP_FIXTURES : [];
  const configuredGroups = window.CITY_CUP_GROUPS || {};
  const publishedQualifiers = window.CITY_CUP_QUALIFIERS || {};
  const matchNumber = (row) => Number(row.matchNo ?? row.number ?? row.match ?? row.id);
  const prelimLimit = { u6: 10, u8: 16, u10: 24, u11: 12, u12: 12 };
  const hasScore = (row) => Number.isInteger(row?.homeScore) && Number.isInteger(row?.awayScore) &&
    row.homeScore >= 0 && row.awayScore >= 0;
  const sameAge = (row, age) => String(row?.group ?? row?.division ?? "").toLowerCase() === age;
  const nameKey = (name) => String(name || "").normalize("NFKC").trim().replace(/\s+/g, "").toLowerCase();
  const refKey = (name) => nameKey(name).replace(/^\((\d+)\)(勝|敗)$/, (_, id, result) =>
    (result === "勝" ? "w" : "l") + id);

  function orientedScore(row, refs, participants = []) {
    if (!hasScore(row)) return null;
    const matches = (name, index) => refKey(name) === refKey(refs[index]) ||
      (participants[index] && nameKey(name) === nameKey(participants[index]));
    const normal = matches(row.home, 0) && matches(row.away, 1);
    const reverse = matches(row.home, 1) && matches(row.away, 0);
    if (Boolean(normal) === Boolean(reverse)) return null;
    return {
      goals: normal ? [row.homeScore, row.awayScore] : [row.awayScore, row.homeScore],
      penalty: row.homeScore === row.awayScore &&
        Number.isInteger(row.homePk) && Number.isInteger(row.awayPk) &&
        row.homePk >= 0 && row.awayPk >= 0 ?
        (normal ? [row.homePk, row.awayPk] : [row.awayPk, row.homePk]) : null
    };
  }

  function matchById(age, number) {
    return fixtures.find((row) => sameAge(row, age) && matchNumber(row) === number) || null;
  }

  function roster(age, letter) {
    const original = configuredGroups[age] || configuredGroups[age.toUpperCase()] || {};
    const list = original[letter];
    const count = PRELIM[age]?.[letter] || 0;
    const ready = Array.isArray(list) && list.length === count && list.every((name) =>
      typeof name === "string" && name.trim());
    return {
      ready,
      teams: ready ? list.map((name) => name.trim()) :
        Array.from({ length: count }, (_, i) => letter + " 組隊伍 " + (i + 1) + "（待公告）")
    };
  }

  function preliminaryGames(age, letter, names, ready) {
    if (!ready) return [];
    const lookup = new Map(names.map((name, index) => [nameKey(name), index]));
    const games = new Map();
    fixtures.forEach((row) => {
      if (!sameAge(row, age)) return;
      if (matchNumber(row) > prelimLimit[age]) return;
      const a = lookup.get(nameKey(row.home));
      const b = lookup.get(nameKey(row.away));
      if (a === undefined || b === undefined || a === b) return;
      const key = [a, b].sort((x, y) => x - y).join("-");
      if (!games.has(key) || (!hasScore(games.get(key).row) && hasScore(row))) {
        games.set(key, { a, b, row });
      }
    });
    return [...games.values()];
  }

  function tiedOrder(indices, games, entries) {
    if (indices.length < 2) return indices.map((i) => [i]);
    const subset = games.filter((g) => indices.includes(g.a) && indices.includes(g.b) && hasScore(g.row));
    if (indices.length === 2) {
      // If the official schedule repeats a pairing, conflicting head-to-head
      // results require the organizer's decision rather than guessing a rank.
      const winners = subset.map((direct) => {
        const { homeScore: home, awayScore: away, homePk, awayPk } = direct.row;
        return home === away ?
          (Number.isInteger(homePk) && Number.isInteger(awayPk) && homePk >= 0 && awayPk >= 0 && homePk !== awayPk ?
            (homePk > awayPk ? direct.a : direct.b) : null) :
          (home > away ? direct.a : direct.b);
      });
      const winner = winners[0];
      return winner == null || !winners.every((item) => item === winner) ?
        [indices] : [[winner], [indices.find((i) => i !== winner)]];
    }
    const related = new Map(indices.map((i) => [i, { gf: 0, ga: 0 }]));
    subset.forEach((g) => {
      related.get(g.a).gf += g.row.homeScore;
      related.get(g.a).ga += g.row.awayScore;
      related.get(g.b).gf += g.row.awayScore;
      related.get(g.b).ga += g.row.homeScore;
    });
    // Apply the competition rules to the original tied set: mutual goal
    // difference, goals for/against, then overall goal difference and goals.
    const metric = (i) => {
      const local = related.get(i), all = entries[i];
      return [local.gf - local.ga, local.gf, -local.ga,
        all.gf - all.ga, all.gf, -all.ga];
    };
    const compare = (a, b) => {
      const left = metric(a), right = metric(b);
      for (let i = 0; i < left.length; i++) if (left[i] !== right[i]) return right[i] - left[i];
      return 0;
    };
    const places = [];
    [...indices].sort(compare).forEach((index) => {
      const last = places[places.length - 1];
      if (last && compare(last[0], index) === 0) last.push(index);
      else places.push([index]);
    });
    return places;
  }

  function rankPool(entries, games) {
    const indices = entries.map((_, i) => i);
    const points = [...new Set(entries.map((entry) => entry.points))].sort((a, b) => b - a);
    return points.flatMap((value) =>
      tiedOrder(indices.filter((i) => entries[i].points === value), games, entries));
  }

  function standings(age, letter) {
    const group = roster(age, letter);
    const games = preliminaryGames(age, letter, group.teams, group.ready);
    const entries = group.teams.map((name) => ({
      name, played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, points: 0
    }));
    const scored = games.filter((game) => hasScore(game.row));
    scored.forEach(({ a, b, row }) => {
      const home = entries[a], away = entries[b];
      home.played += 1;
      away.played += 1;
      home.gf += row.homeScore;
      home.ga += row.awayScore;
      away.gf += row.awayScore;
      away.ga += row.homeScore;
      if (row.homeScore === row.awayScore) {
        home.draws += 1; away.draws += 1;
        home.points += 1; away.points += 1;
      } else {
        const winner = row.homeScore > row.awayScore ? home : away;
        const loser = winner === home ? away : home;
        winner.wins += 1; loser.losses += 1; winner.points += 3;
      }
    });
    const expected = group.teams.length * (group.teams.length - 1) / 2;
    const complete = group.ready && scored.length === expected;
    const ranks = {};
    let ordered = entries;
    if (complete) {
      const places = rankPool(entries, scored);
      let rank = 1;
      ordered = [];
      places.forEach((place) => {
        place.forEach((i) => ordered.push(entries[i]));
        if (place.length === 1) ranks[letter + rank] = entries[place[0]].name;
        rank += place.length;
      });
    }
    return { letter, group, games, entries: ordered, expected, finished: scored.length, complete, ranks };
  }

  function qualifiers(age) {
    const result = {};
    Object.keys(PRELIM[age] || {}).forEach((letter) => Object.assign(result, standings(age, letter).ranks));
    const published = publishedQualifiers[age] || publishedQualifiers[age.toUpperCase()] || {};
    Object.keys(published).forEach((key) => {
      if (/^[A-D][1-9]\d*$/.test(key) && typeof published[key] === "string" && published[key].trim()) {
        result[key] = published[key].trim();
      }
    });
    return result;
  }

  function reference(ref) {
    const bracket = /^([WL])(\d+)$/.exec(ref);
    if (bracket) return { type: "match", id: Number(bracket[2]), outcome: bracket[1] };
    if (/^[A-D][1-9]\d*$/.test(ref)) return { type: "seed", token: ref };
    return { type: "unknown", token: ref };
  }

  function resolve(age, list) {
    const seeds = qualifiers(age);
    const definitions = new Map((BRACKETS[age] || []).flatMap((board) => board.matches)
      .map((item) => [item.id, item]));
    const computed = new Map();
    const visiting = new Set();
    function state(number) {
      if (computed.has(number)) return computed.get(number);
      const definition = definitions.get(number);
      if (!definition || visiting.has(number)) return null;
      visiting.add(number);
      const participants = definition.refs.map((ref) => {
        const parsed = reference(ref);
        if (parsed.type === "seed") return seeds[parsed.token] || null;
        if (parsed.type === "match") {
          const previous = state(parsed.id);
          return previous ? previous[parsed.outcome === "W" ? "winner" : "loser"] : null;
        }
        return null;
      });
      const fixture = matchById(age, number);
      let goals = null, penalty = null, winner = null, loser = null, winnerSide = null;
      const score = orientedScore(fixture, definition.refs, participants);
      if (score) {
          ({goals, penalty} = score);
          const decision = goals[0] === goals[1] ?
            (penalty && penalty[0] !== penalty[1] ? (penalty[0] > penalty[1] ? 0 : 1) : null) :
            (goals[0] > goals[1] ? 0 : 1);
          if (decision !== null) {
            winnerSide = decision;
            winner = participants[decision] || null;
            loser = participants[1 - decision] || null;
          }
      }
      const item = { ...definition, participants, fixture, goals, penalty, winner, loser, winnerSide };
      computed.set(number, item);
      visiting.delete(number);
      return item;
    }
    list.forEach((item) => state(item.id));
    return computed;
  }

  function fixturesForMatch(age, number) {
    const fixture = matchById(age, number);
    return fixture && hasScore(fixture) ?
      String(fixture.homeScore) + " : " + String(fixture.awayScore) +
      (Number.isInteger(fixture.homePk) && Number.isInteger(fixture.awayPk) ?
        "（PK " + fixture.homePk + ":" + fixture.awayPk + "）" : "") : null;
  }

  window.CityCupTournament = {
    PRELIM, REMATCH, BRACKETS, fixtures, roster, standings, qualifiers,
    reference, resolve, matchById, fixturesForMatch, orientedScore, rankPool, hasScore
  };
})();
