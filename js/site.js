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
  var fixtures = Array.isArray(window.CITY_CUP_FIXTURES) ? window.CITY_CUP_FIXTURES : [];
  var venueByGroup = {
    u6: "西屯8人制",
    u8: "西屯8人制",
    u10: "西屯11人制",
    u11: "朝馬足球場A",
    u12: "朝馬足球場A",
    u15: "待大會公告"
  };

  function textIn(selector, value) {
    document.querySelectorAll(selector).forEach(function (element) { element.textContent = value; });
  }

  function renderFixtures() {
    var list = document.querySelector("[data-fixture-list]");
    var empty = document.querySelector("[data-fixtures-empty]");
    if (!list || !empty) return;
    list.replaceChildren();
    var filtered = fixtures.filter(function (fixture) {
      return fixture && typeof fixture.group === "string" &&
        fixture.group.toLowerCase() === currentAge &&
        (currentDay === "all" || fixture.date === currentDay);
    }).sort(function (a, b) {
      return String(a.date || "").localeCompare(String(b.date || "")) ||
        String(a.time || "").localeCompare(String(b.time || ""));
    });
    empty.hidden = filtered.length > 0;
    var official = document.querySelector(".schedule-head .pill");
    if (official) official.textContent = fixtures.length ? "已載入公告賽程" : "正式賽程待公告";
    filtered.forEach(function (fixture) {
      if (!fixture.home || !fixture.away || !fixture.date || !fixture.time) return;
      var card = document.createElement("article");
      card.className = "fixture-card";
      var when = document.createElement("div");
      when.textContent = String(fixture.date).replace("2027-", "") + " · " + String(fixture.time);
      var teams = document.createElement("div");
      var names = document.createElement("strong");
      names.textContent = fixture.home + "　VS　" + fixture.away;
      var field = document.createElement("small");
      field.textContent = fixture.field || "場地待公告";
      teams.append(names, field);
      var score = document.createElement("span");
      score.className = "fixture-score";
      var hasScore = Number.isInteger(fixture.homeScore) && Number.isInteger(fixture.awayScore);
      score.textContent = hasScore ? fixture.homeScore + " : " + fixture.awayScore : "未開賽";
      card.append(when, teams, score);
      list.append(card);
    });
    if (list.childElementCount === 0) empty.hidden = false;
  }

  var ageButtons = Array.from(document.querySelectorAll("button[data-age]"));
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
    renderFixtures();
  }
  ageButtons.forEach(function (button) {
    button.addEventListener("click", function () { selectAge(button.dataset.age); });
  });
  if (ageButtons.length) {
    var requestedAge = new URLSearchParams(window.location.search).get("group");
    var validAges = ["u6", "u8", "u10", "u11", "u12", "u15"];
    selectAge(validAges.includes(String(requestedAge).toLowerCase()) ? requestedAge.toLowerCase() : "u6");
  }

  var dayButtons = Array.from(document.querySelectorAll("button[data-day]"));
  dayButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      currentDay = button.dataset.day;
      dayButtons.forEach(function (item) {
        var active = item === button;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      renderFixtures();
    });
  });

  var tabs = Array.from(document.querySelectorAll("[data-tab]"));
  if (tabs.length) {
    function activateTab(id, setFocus) {
      tabs.forEach(function (tab) {
        var active = tab.dataset.tab === id;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
        var panel = document.getElementById("tab-panel-" + tab.dataset.tab);
        if (panel) panel.hidden = !active;
        if (active && setFocus) tab.focus();
      });
    }
    tabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () { activateTab(tab.dataset.tab, false); });
      tab.addEventListener("keydown", function (event) {
        var advance = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (advance) {
          event.preventDefault();
          var next = tabs[(index + advance + tabs.length) % tabs.length];
          activateTab(next.dataset.tab, true);
        }
      });
    });
  }
})();
