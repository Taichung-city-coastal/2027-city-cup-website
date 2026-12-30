const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const context = {
  window: {},
  document: { querySelector: () => null }
};
vm.createContext(context);
for (const name of ["fixtures.js", "tournament-data.js", "live-schedule.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, "js", name), "utf8"), context, {
    filename: name
  });
}

const tournament = context.window.CityCupTournament;
const live = context.window.CityCupLiveSchedule;
const counts = { u6: 10, u8: 32, u10: 40, u11: 30, u12: 22 };

function testStatic() {
  assert.equal(tournament.fixtures.length, 134);
  for (const [age, expected] of Object.entries(counts)) {
    const matches = tournament.fixtures.filter((row) => row.group.toLowerCase() === age);
    assert.equal(matches.length, expected, age);
    assert.equal(new Set(matches.map((row) => row.matchNo)).size, expected);
    const roster = context.window.CITY_CUP_GROUPS[age.toUpperCase()];
    for (const [letter, count] of Object.entries(tournament.PRELIM[age])) {
      assert.equal(roster[letter].length, count);
      assert.equal(tournament.standings(age, letter).games.length, count * (count - 1) / 2);
    }
  }
  for (const [age, boards] of Object.entries(tournament.BRACKETS)) {
    const found = tournament.resolve(age, boards.flatMap((board) => board.matches));
    for (const board of boards) {
      assert.equal(found.get(board.final).winner, null);
      assert.equal(found.get(board.bronze).winner, null);
    }
  }
  const u11 = new Map(tournament.BRACKETS.u11.flatMap((board) => board.matches)
    .map((match) => [match.id, match.refs]));
  for (const [number, refs] of [
    [21, ["L15", "L16"]], [22, ["L17", "L18"]],
    [23, ["W15", "W16"]], [24, ["W17", "W18"]],
    [27, ["L21", "L22"]], [28, ["W21", "W22"]],
    [29, ["L23", "L24"]], [30, ["W23", "W24"]]
  ]) {
    assert.deepEqual(Array.from(u11.get(number)), refs, "U11 match " + number);
  }
  assert.equal(live.decodeScore("").homeScore, null);
  assert.equal(live.decodeScore("2:1").homeScore, 2);
  assert.equal(live.decodeScore("1:1 PK(4:3)").awayPk, 3);
  assert.equal(live.decodeScore("０：０（PK ２：１）").homePk, 2);
  assert.equal(live.decodeScore("2:01:00").homeScore, null);
  assert.equal(live.decodeScore("2:1 PK(4:3)").homeScore, null);
  assert.equal(live.decodeScore("0:0").homeScore, 0);
  assert.equal(live.matchDate("Date(2026,0,2)"), "2027-01-02");
  assert.equal(live.matchDate("1/3"), "2027-01-03");
}

function testScores() {
  const original = tournament.fixtures.map((row) => ({ ...row }));
  try {
    for (const age of Object.keys(counts)) {
      for (const letter of Object.keys(tournament.PRELIM[age])) {
        const before = tournament.standings(age, letter);
        const expected = before.group.teams.map(() => ({ played:0, wins:0, losses:0, draws:0, gf:0, ga:0, points:0 }));
        for (const {a,b,row} of before.games) {
          // The lower roster index always wins. Test both home/away directions.
          row.homeScore = a < b ? 3 : 1;
          row.awayScore = a < b ? 1 : 3;
          const h = expected[a], v = expected[b];
          h.played++; v.played++; h.gf += row.homeScore; h.ga += row.awayScore;
          v.gf += row.awayScore; v.ga += row.homeScore;
          const winner = a < b ? h : v, loser = a < b ? v : h;
          winner.wins++; winner.points += 3; loser.losses++;
        }
        const after = tournament.standings(age, letter);
        assert.equal(after.complete, true);
        assert.equal(after.finished, before.expected);
        expected.forEach((stats, i) => {
          const actual = after.entries.find((entry) => entry.name === before.group.teams[i]);
          for (const [key,value] of Object.entries(stats)) assert.equal(actual[key], value, age + letter + key);
          assert.equal(after.ranks[letter + (i + 1)], before.group.teams[i]);
        });
      }
      const matches = (tournament.BRACKETS[age] || []).flatMap((board) => board.matches).sort((a,b) => a.id-b.id);
      for (const definition of matches) {
        const row = tournament.matchById(age, definition.id);
        const initial = tournament.resolve(age, matches).get(definition.id);
        assert(initial.participants.every(Boolean), age + " participants " + definition.id);
        const refKey = (value) => value.replace(/^\((\d+)\)勝$/, "W$1").replace(/^\((\d+)\)敗$/, "L$1");
        const homeIndex = definition.refs.indexOf(refKey(row.home));
        assert.notEqual(homeIndex, -1, "home reference " + definition.id);
        Object.assign(row, {homeScore:1,awayScore:1,homePk:2,awayPk:4});
        const result = tournament.resolve(age, matches).get(definition.id);
        assert.equal(result.winner, initial.participants[1-homeIndex], age + " PK winner " + definition.id);
        assert.equal(result.loser, initial.participants[homeIndex]);
        assert.equal(result.penalty[homeIndex], 2);
      }
    }
    // Regulation: a preliminary draw is one point each, even when PK has a winner.
    const group = tournament.standings("u6", "A");
    for (const {row} of group.games) Object.assign(row, {homeScore:0,awayScore:0,homePk:3,awayPk:2});
    const draw = tournament.standings("u6", "A");
    draw.entries.forEach((entry) => {
      assert.equal(entry.points, 4);
      assert.equal(entry.draws, 4);
      assert.equal(entry.wins, 0);
    });
    assert.equal(Object.keys(draw.ranks).length, 0, "unresolved five-way tie");
    const two = [{points:1,gf:0,ga:0},{points:1,gf:0,ga:0}];
    const direct = [{a:0,b:1,row:{homeScore:0,awayScore:0,homePk:2,awayPk:3}}];
    assert.equal(JSON.stringify(tournament.rankPool(two,direct)), "[[1],[0]]");
    const three = [{points:3,gf:3,ga:2},{points:3,gf:2,ga:3},{points:3,gf:1,ga:1}];
    const mutual = [
      {a:0,b:1,row:{homeScore:3,awayScore:1}},
      {a:1,b:2,row:{homeScore:1,awayScore:0}},
      {a:2,b:0,row:{homeScore:1,awayScore:0}}
    ];
    assert.equal(JSON.stringify(tournament.rankPool(three,mutual)), "[[0],[2],[1]]");
    const oriented = tournament.orientedScore({home:"B2",away:"Actual A",homeScore:1,awayScore:1,homePk:2,awayPk:4},
      ["A1","B2"], ["Actual A","Actual B"]);
    assert.deepEqual(Array.from(oriented.penalty), [4,2]);
    assert.equal(tournament.orientedScore({home:"Wrong",away:"B2",homeScore:1,awayScore:2}, ["A1","B2"]), null);
  } finally {
    tournament.fixtures.splice(0, tournament.fixtures.length, ...original);
  }
}

function verifyCoverage(age) {
  const numbers = Object.keys(tournament.PRELIM[age]).flatMap((letter) =>
    tournament.standings(age, letter).games.map((game) => game.row.matchNo));
  for (const pool of tournament.REMATCH[age] || []) {
    const pairings = new Set();
    for (const [number,a,b] of pool.matches) {
      assert(pool.slots.includes(a) && pool.slots.includes(b));
      const row = tournament.matchById(age, number);
      const qualifiers = tournament.qualifiers(age);
      const slot = name => pool.slots.find(s => s === name || qualifiers[s] === name);
      const home = slot(row.home), away = slot(row.away);
      assert(home && away && home !== away, age + " rematch " + number + " must use two slots from the same pool");
      pairings.add([home,away].sort().join("/"));
      numbers.push(number);
    }
    assert.equal(pairings.size, pool.slots.length * (pool.slots.length-1)/2, age + " complete round-robin pairings");
  }
  for (const board of tournament.BRACKETS[age] || []) {
    for (const match of board.matches) {
      const row = tournament.matchById(age, match.id);
      const refs = [row.home,row.away].map((value) =>
        value.replace(/^\((\d+)\)勝$/, "W$1").replace(/^\((\d+)\)敗$/, "L$1"));
      assert.deepEqual(refs.sort(), Array.from(match.refs).sort(), age + " bracket " + match.id);
      numbers.push(match.id);
    }
  }
  assert.deepEqual(Array.from(numbers).sort((a,b)=>a-b), Array.from({length:counts[age]},(_,i)=>i+1), age + " chart coverage");
}

async function testLive() {
  const id = "1r1Jn7HR4jP82QwpigsLMhTCdDJK3TvVeJyIojaRDQt0";
  for (const [age, expected] of Object.entries(counts)) {
    const response = await fetch("https://docs.google.com/spreadsheets/d/" + id +
      "/gviz/tq?tqx=out:json&sheet=" + age.toUpperCase(), {
        signal: AbortSignal.timeout(20000)
      });
    assert.equal(response.status, 200);
    const text = await response.text();
    const payload = JSON.parse(text.substring(text.indexOf("{"), text.lastIndexOf(");")));
    const parsed = live.parseRows(payload, age);
    assert.equal(parsed.matches.length, expected, age + " live count");
    for (const row of parsed.matches) {
      assert(/^2027-01-0[123]$/.test(row.date), age + " date " + row.date);
      assert(Number.isInteger(row.matchNo) && row.matchNo > 0);
    }
    assert.equal(parsed.invalidScores.length, 0, age + " invalid score");
    const oldRows = tournament.fixtures.filter((row) => row.group.toLowerCase() === age);
    const oldGroups = context.window.CITY_CUP_GROUPS[age.toUpperCase()];
    try {
      for (let i = tournament.fixtures.length-1; i >= 0; i--) {
        if (tournament.fixtures[i].group.toLowerCase() === age) tournament.fixtures.splice(i,1);
      }
      tournament.fixtures.push(...parsed.matches);
      context.window.CITY_CUP_GROUPS[age.toUpperCase()] = parsed.groups;
      verifyCoverage(age);
    } finally {
      for (let i = tournament.fixtures.length-1; i >= 0; i--) {
        if (tournament.fixtures[i].group.toLowerCase() === age) tournament.fixtures.splice(i,1);
      }
      tournament.fixtures.push(...oldRows);
      context.window.CITY_CUP_GROUPS[age.toUpperCase()] = oldGroups;
    }
    process.stdout.write(age.toUpperCase() + ": " + parsed.matches.length + " 場已驗證\n");
  }
}

(async () => {
  testStatic();
  Object.keys(counts).forEach(verifyCoverage);
  testScores();
  if (process.argv.includes("--live")) await testLive();
  process.stdout.write("賽程、分組及 U11 勝敗路徑檢查通過\n");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
