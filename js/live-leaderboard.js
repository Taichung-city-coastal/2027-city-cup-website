(function () {
  "use strict";
  var results = document.querySelector("[data-leaderboard-results]");
  if (!results) return;
  var endpoint = "https://asia-east1-sealine-website.cloudfunctions.net/public2027CityCupGoalLeaderboard";
  var rows = document.querySelector("[data-leaderboard-rows]");
  var empty = document.querySelector("[data-leaderboard-empty]");
  var title = document.querySelector("[data-leaderboard-message]");
  var hint = document.querySelector("[data-leaderboard-hint]");
  var status = document.querySelector("[data-leaderboard-status]");
  var buttons = Array.from(document.querySelectorAll("button[data-age]"));
  var data = null;
  var fetching = false;
  var failed = false;
  var chosen = new URLSearchParams(location.search).has("group");
  function render() {
    var active = buttons.find(function (button) { return button.classList.contains("is-active"); });
    var age = (active ? active.dataset.age : "u6").toUpperCase();
    var players = data ? data.groups[age] : [];
    rows.replaceChildren();
    results.hidden = !players.length;
    empty.hidden = !!players.length;
    if (!players.length) {
      title.textContent = data ? age + " 射手榜尚無進球紀錄" : failed ? "暫時無法載入射手榜" : "正在載入射手榜";
      hint.textContent = failed && !data ? "系統將自動重新連線，請稍候。" : "裁判儲存個人進球紀錄後，將自動同步至本頁。";
    }
    var rank = 0;
    players.forEach(function (player, index) {
      if (index === 0 || player.goals !== players[index - 1].goals) rank = index + 1;
      var tr = document.createElement("tr");
      var position = document.createElement("td");
      position.textContent = String(rank);
      var name = document.createElement("td");
      var strong = document.createElement("strong");
      strong.textContent = player.playerName;
      name.append(strong);
      if (player.jerseyNumber) {
        var jersey = document.createElement("small");
        jersey.textContent = "#" + player.jerseyNumber;
        name.append(jersey);
      }
      var team = document.createElement("td");
      team.textContent = player.teamName;
      var goals = document.createElement("td");
      goals.textContent = String(player.goals);
      tr.append(position, name, team, goals);
      rows.append(tr);
    });
  }
  buttons.forEach(function (button) {
    button.addEventListener("click", function () { chosen = true; render(); });
  });
  async function refresh() {
    if (fetching) return;
    fetching = true;
    try {
      var response = await fetch(endpoint, { cache: "no-store" });
      if (!response.ok) throw new Error("Leaderboard request failed");
      var next = await response.json();
      if (!next.groups || !buttons.every(function (button) { return Array.isArray(next.groups[button.dataset.age.toUpperCase()]); })) throw new Error("Invalid leaderboard response");
      data = next;
      failed = false;
      status.textContent = "已同步官方進球紀錄";
      if (!chosen) {
        var first = buttons.find(function (button) { return data.groups[button.dataset.age.toUpperCase()].length; });
        if (first) first.click();
      }
    } catch (error) {
      failed = true;
      status.textContent = data ? "同步暫時中斷，顯示上次資料" : "同步失敗，稍後重試";
    } finally {
      fetching = false;
      render();
    }
  }
  refresh();
  setInterval(refresh, 30000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) refresh(); });
})();
