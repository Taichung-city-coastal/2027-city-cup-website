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
  assert.equal(live.matchDate("Date(2026,0,2)"), "2027-01-02");
  assert.equal(live.matchDate("1/3"), "2027-01-03");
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
    if (["u10", "u11", "u12"].includes(age)) {
      const groups = context.window.CITY_CUP_GROUPS[age.toUpperCase()];
      for (const [letter, names] of Object.entries(groups)) {
        assert.deepEqual(Array.from(parsed.groups[letter]), Array.from(names), age + " " + letter);
      }
    }
    process.stdout.write(age.toUpperCase() + ": " + parsed.matches.length + " 場已驗證\n");
  }
}

(async () => {
  testStatic();
  if (process.argv.includes("--live")) await testLive();
  process.stdout.write("賽程、分組及 U11 勝敗路徑檢查通過\n");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
