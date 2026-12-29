/* 2027 Taichung City Cup website interactions. No other event's live data. */
(function () {
  "use strict";

  var menuButton = document.querySelector(".menu-toggle");
  var menu = document.getElementById("site-navigation");
  function closeMenu(returnFocus) {
    if (!menuButton || !menu) return;
    menu.classList.remove("is-open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "開啟導覽選單");
    if (returnFocus) menuButton.focus();
  }
  if (menuButton && menu) {
    menuButton.addEventListener("click", function () {
      var open = menuButton.getAttribute("aria-expanded") !== "true";
      menu.classList.toggle("is-open", open);
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.setAttribute("aria-label", open ? "關閉導覽選單" : "開啟導覽選單");
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && menu.classList.contains("is-open")) closeMenu(true);
    });
    document.addEventListener("click", function (event) {
      if (menu.classList.contains("is-open") && !menu.contains(event.target) && !menuButton.contains(event.target)) closeMenu(false);
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 760 && menu.classList.contains("is-open")) closeMenu(false);
    });
  }

  var banquetPopup = document.querySelector("[data-banquet-popup]");
  if (banquetPopup && typeof banquetPopup.showModal === "function") {
    var banquetClose = banquetPopup.querySelector("[data-banquet-close]");
    if (banquetClose) banquetClose.addEventListener("click", function () { banquetPopup.close(); });
    banquetPopup.addEventListener("click", function (event) {
      if (event.target === banquetPopup) banquetPopup.close();
    });
    document.querySelectorAll("[data-banquet-open]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (!banquetPopup.open) banquetPopup.showModal();
      });
    });

    var hasSeenBanquet = false;
    try { hasSeenBanquet = window.sessionStorage.getItem("city-cup-2027-banquet-invitation") === "shown"; }
    catch (error) { /* Private browsing may block session storage. */ }
    if (!hasSeenBanquet) {
      window.requestAnimationFrame(function () {
        if (banquetPopup.open) return;
        banquetPopup.showModal();
        try { window.sessionStorage.setItem("city-cup-2027-banquet-invitation", "shown"); }
        catch (error) { /* The invitation still opens when storage is unavailable. */ }
      });
    }
  }

  // Use explicit Taiwan time offsets so UTC/local timezone differences cannot shift event dates.
  var countdown = document.querySelector("[data-countdown]");
  if (countdown) {
    var start = Date.parse("2027-01-01T08:00:00+08:00");
    var finish = Date.parse("2027-01-03T18:00:00+08:00");
    var daysElement = countdown.querySelector("[data-countdown-days]");
    var labelElement = countdown.querySelector("[data-countdown-label]");
    function updateCountdown() {
      var now = Date.now();
      if (now >= finish) {
        daysElement.textContent = "00";
        labelElement.textContent = "本屆賽事已圓滿結束";
        return;
      }
      if (now >= start) {
        daysElement.textContent = "00";
        labelElement.textContent = "2027 城市盃賽事進行中";
        return;
      }
      var remaining = start - now;
      var wholeDays = Math.floor(remaining / 86400000);
      var hours = Math.floor((remaining % 86400000) / 3600000);
      daysElement.textContent = String(wholeDays).padStart(2, "0");
      labelElement.textContent = "距離開賽，還有 " + hours + " 小時（不足一天的部分）";
    }
    updateCountdown();
    window.setInterval(updateCountdown, 60000);
  }

  var currentAge = "u6";
  var currentDay = "all";
  var currentTab = "matches";
  var currentSearch = "";
  var fixtures = Array.isArray(window.CITY_CUP_FIXTURES) ? window.CITY_CUP_FIXTURES : [];
  var venueByGroup = {
    u6: "西屯8人制",
    u8: "西屯8人制",
    u10: "西屯11人制",
    u11: "朝馬A／B（依場次）",
    u12: "朝馬A／B（依場次）"
  };

  function textIn(selector, value) {
    document.querySelectorAll(selector).forEach(function (element) { element.textContent = value; });
  }

  function searchKey(value) {
    return String(value == null ? "" : value).normalize("NFKC").toLowerCase()
      .replace(/臺/g, "台").replace(/[^\p{L}\p{N}]/gu, "");
  }

  function fuzzyIncludes(value, query) {
    if (value.includes(query)) return true;
    if (query.length < 2 || /\d/.test(query)) return false;
    var offset = 0;
    for (var character of value) {
      if (character === query[offset]) offset++;
      if (offset === query.length) return true;
    }
    return false;
  }

  function matchesSearch(fields, terms, fixture) {
    var keys = fields.map(searchKey);
    return terms.every(function (term) {
      var matchId = /^(?:第(\d+)場|場次(\d+))$/.exec(term);
      if (matchId) return Number(matchId[1] || matchId[2]) === Number(fixture.matchNo);
      var date = /^(?:(\d{4})[-/])?(\d{1,2})[-/](\d{1,2})$/.exec(term);
      if (date) {
        var parts = String(fixture.date || "").split("-").map(Number);
        return (!date[1] || Number(date[1]) === parts[0]) &&
          Number(date[2]) === parts[1] && Number(date[3]) === parts[2];
      }
      var time = /^(\d{1,2}):(\d{2})$/.exec(term);
      if (time) {
        var clock = time[1].padStart(2, "0") + ":" + time[2];
        return [fixture.time, fixture.endTime].includes(clock);
      }
      return keys.some(function (key) { return fuzzyIncludes(key, searchKey(term)); });
    });
  }

  function renderFixtures() {
    var list = document.querySelector("[data-fixture-list]");
    var empty = document.querySelector("[data-fixtures-empty]");
    if (!list || !empty) return;
    list.replaceChildren();
    var official = document.querySelector(".schedule-head .pill");
    if (official) official.textContent = fixtures.length ? "正式賽程已載入" : "賽程待公告";
    var tournament = window.CityCupTournament;
    var seeds = tournament ? tournament.qualifiers(currentAge) : {};
    var bracketMatches = tournament ? (tournament.BRACKETS[currentAge] || []).flatMap(function (board) {
      return board.matches;
    }) : [];
    var resolved = tournament && bracketMatches.length ?
      tournament.resolve(currentAge, bracketMatches) : new Map();
    function actualTeam(value) {
      var name = String(value || "");
      if (seeds[name]) return seeds[name];
      var match = /^\((\d+)\)(勝|敗)$/.exec(name);
      if (!match) return name;
      var state = resolved.get(Number(match[1]));
      return state && state[match[2] === "勝" ? "winner" : "loser"] || name;
    }
    var terms = currentSearch.normalize("NFKC").trim()
      .replace(/第\s*(\d+)\s*場/g, "第$1場")
      .replace(/場次\s*(\d+)/g, "場次$1")
      .replace(/(\d)\s*([/:\-])\s*(?=\d)/g, "$1$2")
      .split(/\s+/).filter(function (term) { return searchKey(term); });
    var teamGroups = new Map();
    if (terms.length && tournament) {
      Object.keys(tournament.PRELIM[currentAge] || {}).forEach(function (letter) {
        var roster = tournament.roster(currentAge, letter);
        if (roster.ready) roster.teams.forEach(function (team) {
          teamGroups.set(searchKey(team), letter + "組");
        });
      });
    }
    function teamFields(value) {
      var name = actualTeam(value);
      var key = searchKey(name);
      var fields = [value, name, teamGroups.get(key)];
      var slot = /^([A-D])\d+$/i.exec(String(value));
      if (slot) fields.push(slot[1] + "組");
      Object.keys(seeds).forEach(function (seed) {
        if (searchKey(seeds[seed]) === key) fields.push(seed);
      });
      return fields;
    }
    var filtered = fixtures.filter(function (fixture) {
      if (!fixture || typeof fixture.group !== "string" || fixture.group.toLowerCase() !== currentAge ||
          (currentDay !== "all" && fixture.date !== currentDay)) return false;
      if (!terms.length) return true;
      var dateParts = String(fixture.date || "").split("-");
      var shortDate = dateParts.length === 3 ? Number(dateParts[1]) + "/" + Number(dateParts[2]) : "";
      var chineseDate = dateParts.length === 3 ? Number(dateParts[1]) + "月" + Number(dateParts[2]) + "日" : "";
      var venue = currentAge === "u11" || currentAge === "u12" ?
        String(fixture.field || "").replace(/^朝馬/, "朝馬足球場") : venueByGroup[currentAge];
      var definition = bracketMatches.find(function (match) { return match.id === Number(fixture.matchNo); });
      var slots = definition ? definition.refs.slice() : [];
      if (tournament) (tournament.REMATCH[currentAge] || []).forEach(function (board) {
        var match = board.matches.find(function (entry) { return entry[0] === Number(fixture.matchNo); });
        if (match) slots.push(...match.slice(1));
      });
      var fields = [
        ...teamFields(fixture.home), ...teamFields(fixture.away), fixture.field,
        venue, venue + fixture.field,
        fixture.group, fixture.matchNo, "第" + fixture.matchNo + "場", fixture.group + fixture.matchNo,
        "場次" + fixture.matchNo, fixture.date, shortDate, chineseDate, fixture.time, fixture.endTime,
        ...slots
      ];
      return matchesSearch(fields, terms, fixture);
    }).sort(function (a, b) {
      return String(a.date || "").localeCompare(String(b.date || "")) ||
        String(a.time || "").localeCompare(String(b.time || "")) ||
        (Number(a.matchNo) || 0) - (Number(b.matchNo) || 0);
    });
    empty.hidden = filtered.length > 0;
    var emptyTitle = empty.querySelector("h3");
    var emptyHint = empty.querySelector("[data-fixtures-empty-hint]");
    if (emptyTitle) emptyTitle.textContent = terms.length ? "找不到符合條件的場次" : "此日期沒有安排比賽";
    if (emptyHint) emptyHint.textContent = terms.length ? "請調整搜尋關鍵字、日期或歲組。" : "可切換「全部日期」或其他日期查看已公布的場次。";
    filtered.forEach(function (fixture) {
      if (!fixture.home || !fixture.away || !fixture.date || !fixture.time) return;
      var card = document.createElement("article");
      card.className = "fixture-card";
      var when = document.createElement("div");
      var round = document.createElement("strong");
      round.className = "fixture-number";
      round.textContent = "第 " + fixture.matchNo + " 場";
      var dateTime = document.createElement("small");
      dateTime.textContent = String(fixture.date).replace("2027-", "").replace("-", "/") +
        " · " + String(fixture.time) +
        (fixture.endTime ? "–" + fixture.endTime : "");
      when.append(round, dateTime);
      var teams = document.createElement("div");
      teams.className = "fixture-teams";
      var homeName = document.createElement("strong");
      homeName.className = "fixture-team fixture-team-home";
      homeName.textContent = actualTeam(fixture.home);
      var versus = document.createElement("span");
      versus.className = "fixture-vs";
      versus.textContent = "VS";
      var awayName = document.createElement("strong");
      awayName.className = "fixture-team fixture-team-away";
      awayName.textContent = actualTeam(fixture.away);
      var field = document.createElement("small");
      field.className = "fixture-field";
      field.textContent = fixture.field || "場地待公告";
      teams.append(homeName, versus, awayName, field);
      var hasScore = Number.isInteger(fixture.homeScore) && Number.isInteger(fixture.awayScore);
      card.append(when, teams);
      if (hasScore) {
        var score = document.createElement("span");
        score.className = "fixture-score";
        score.textContent = fixture.homeScore + " : " + fixture.awayScore +
          (Number.isInteger(fixture.homePk) && Number.isInteger(fixture.awayPk) ?
          " (PK " + fixture.homePk + ":" + fixture.awayPk + ")" : "");
        card.append(score);
      }
      list.append(card);
    });
    if (list.childElementCount === 0) empty.hidden = false;
  }

  function renderTournament() {
    var view = window.CityCupTournamentView;
    if (!view) return;
    view.cleanup();
    if (currentTab === "groups") {
      var groupTarget = document.querySelector("[data-groups-view]");
      if (groupTarget) groupTarget.replaceChildren(view.renderGroups(currentAge));
    } else if (currentTab === "bracket" && currentAge !== "u6") {
      var bracketTarget = document.querySelector("[data-bracket-view]");
      if (bracketTarget) {
        var rendered = view.renderBracket(currentAge);
        bracketTarget.replaceChildren(rendered.node);
        rendered.activate();
      }
    }
  }

  window.CityCupScheduleRefresh = function () {
    renderFixtures();
    renderTournament();
  };

  var ageButtons = Array.from(document.querySelectorAll("button[data-age]"));
  var dayButtons = Array.from(document.querySelectorAll("button[data-day]"));
  var tabs = Array.from(document.querySelectorAll("[data-tab]"));
  var searchInput = document.querySelector("[data-fixture-search]");
  var searchClear = document.querySelector("[data-fixture-clear]");
  function selectDay(day) {
    currentDay = day;
    dayButtons.forEach(function (button) {
      var active = button.dataset.day === day;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }
  function selectAge(age) {
    currentAge = age;
    ageButtons.forEach(function (button) {
      var selected = button.dataset.age === age;
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    textIn("[data-selected-age]", age.toUpperCase());
    textIn("[data-active-group]", age.toUpperCase());
    textIn("[data-group-venue]", venueByGroup[age] || "待大會公告");
    dayButtons.forEach(function (button) {
      if (button.dataset.day === "2027-01-01") button.hidden = age === "u6";
    });
    if (age === "u6" && currentDay === "2027-01-01") selectDay("all");
    tabs.forEach(function (tab) {
      if (tab.dataset.tab === "bracket") tab.hidden = age === "u6";
    });
    renderFixtures();
    if (age === "u6" && currentTab === "bracket") activateTab("matches", false);
    else renderTournament();
  }
  ageButtons.forEach(function (button) {
    button.addEventListener("click", function () { selectAge(button.dataset.age); });
  });
  if (ageButtons.length) {
    var requestedAge = new URLSearchParams(window.location.search).get("group");
    var validAges = ["u6", "u8", "u10", "u11", "u12"];
    selectAge(validAges.includes(String(requestedAge).toLowerCase()) ? requestedAge.toLowerCase() : "u6");
  }

  dayButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      if (button.hidden) return;
      selectDay(button.dataset.day);
      renderFixtures();
    });
  });

  function updateSearch() {
    currentSearch = searchInput ? searchInput.value : "";
    if (searchClear) searchClear.disabled = !currentSearch.trim();
    renderFixtures();
  }
  if (searchInput) {
    searchInput.addEventListener("input", updateSearch);
    if (searchClear) searchClear.addEventListener("click", function () {
      searchInput.value = "";
      updateSearch();
      searchInput.focus();
    });
  }

  function activateTab(id, setFocus) {
      if (id === "bracket" && currentAge === "u6") id = "matches";
      currentTab = id;
      tabs.forEach(function (tab) {
        var active = tab.dataset.tab === id;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
        var panel = document.getElementById("tab-panel-" + tab.dataset.tab);
        if (panel) panel.hidden = !active;
        if (active && setFocus) tab.focus();
      });
      var dayControl = document.querySelector("[data-schedule-days]");
      if (dayControl) dayControl.hidden = id !== "matches";
      renderTournament();
  }
  if (tabs.length) {
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () { activateTab(tab.dataset.tab, false); });
      tab.addEventListener("keydown", function (event) {
        var advance = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (advance) {
          event.preventDefault();
          var visible = tabs.filter(function (item) { return !item.hidden; });
          var index = visible.indexOf(tab);
          if (index < 0) return;
          var next = visible[(index + advance + visible.length) % visible.length];
          activateTab(next.dataset.tab, true);
        }
      });
    });
    var requestedTab = new URLSearchParams(window.location.search).get("tab");
    if (["matches", "groups", "bracket"].includes(requestedTab)) {
      activateTab(requestedTab, false);
    } else activateTab("matches", false);
  }
})();
