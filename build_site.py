"""Generate the 2027 Taichung City Cup static site.

Run: python -X utf8 build_site.py
Only this event's supplied artwork and competition plan are used.
"""

from html import escape
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent
EVENT = "2027 臺中城市盃全國足球邀請賽"
PDF = "2027臺中城市盃全國足球邀請賽競賽規程.pdf"
OFFICIAL = "https://www.ctfatw.com/"
GROUPS = [
    ("U6", "2020/09/01", 8),
    ("U8", "2018/09/01", 16),
    ("U10", "2016/09/01", 16),
    ("U11", "2015/09/01", 16),
    ("U12", "2014/09/01", 16),
]
# Official venue allocations supplied by the organizer after the initial plan.
# The "11人制" and "8人制" labels identify field areas, not match formats.
VENUE_BY_GROUP = {
    "U6": "西屯8人制",
    "U8": "西屯8人制",
    "U10": "西屯11人制",
    "U11": "朝馬足球場A",
    "U12": "朝馬足球場A",
}
NAV = [
    ("index.html", "首頁", "index"),
    ("announcements.html", "大會公告", "announcements"),
    ("event-info.html", "賽事資訊", "event-info"),
    ("schedule.html", "賽程查詢", "schedule"),
    ("goal-leaderboard.html", "射手榜", "goal-leaderboard"),
    ("regulations.html", "競賽規程", "regulations"),
    ("venue-map.html", "比賽場地", "venue-map"),
    ("partners.html", "相關單位", "partners"),
    ("about.html", "關於大會", "about"),
    (OFFICIAL, "回主網頁", "main-site"),
]


def a(href, label, cls="", extra=""):
    return f'<a class="{cls}" href="{escape(href, quote=True)}" {extra}>{label}</a>'


def page_intro(kicker, title, desc, trail=""):
    return f'''
    <section class="page-intro">
      <div class="container page-intro-inner">
        <div><p class="eyebrow">{kicker}</p><h1>{title}</h1><p class="page-lead">{desc}</p></div>
        <span class="page-intro-mark" aria-hidden="true">{trail or "2027"}</span>
      </div>
    </section>'''


def section_heading(kicker, title, desc="", link=None):
    link_html = a(link[0], link[1] + ' <span aria-hidden="true">↗</span>', "text-link") if link else ""
    return f'<div class="section-heading"><div><p class="eyebrow">{kicker}</p><h2>{title}</h2>{f"<p>{desc}</p>" if desc else ""}</div>{link_html}</div>'


def badge(text, variant=""):
    return f'<span class="pill {variant}">{text}</span>'


def group_pills(attribute="data-age"):
    return '<div class="age-picker" role="group" aria-label="選擇比賽組別">' + ''.join(
        f'<button class="age-chip{" is-active" if idx == 0 else ""}" type="button" {attribute}="{name.lower()}" aria-pressed="{"true" if idx == 0 else "false"}">{name}</button>'
        for idx, (name, _, _) in enumerate(GROUPS)
    ) + '</div>'


def quick_link(href, icon, title, detail):
    return f'''<a class="quick-card" href="{href}">
      <span class="quick-icon" aria-hidden="true">{icon}</span>
      <span><strong>{title}</strong><small>{detail}</small></span>
      <span class="quick-arrow" aria-hidden="true">↗</span>
    </a>'''


def base(page, label, body):
    nav = ''.join(
        f'<a href="{href}"{" class=return-home-link" if key == "main-site" else ""}{" aria-current=page" if key == page else ""}>{name}</a>'
        for href, name, key in NAV
    )
    short_title = "首頁" if page == "index" else label
    leaderboard_script = '<script src="js/live-leaderboard.js?v=20270102" defer></script>' if page == "goal-leaderboard" else ''
    return f'''<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#8d3544">
  <meta name="description" content="{EVENT}，2027 年 1 月 1 日至 3 日舉行。查詢大會公告、比賽組別、賽程、競賽規程及場地資訊。">
  <meta property="og:type" content="website">
  <meta property="og:title" content="{short_title}｜{EVENT}">
  <meta property="og:description" content="1 月 1 日至 3 日｜臺中城市盃｜一起踢出城市的精彩。">
  <meta property="og:image" content="assets/主視覺.jpg">
  <title>{short_title}｜{EVENT}</title>
  <link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="css/site.css">
  <script src="js/results.js" defer></script>
  <script src="js/fixtures.js" defer></script>
  <script src="js/tournament-data.js" defer></script>
  <script src="js/tournament-view.js" defer></script>
  <script src="js/site.js" defer></script>
  <script src="js/live-schedule.js" defer></script>
  {leaderboard_script}
</head>
<body data-page="{page}">
  <a href="#main" class="skip-link">跳至主要內容</a>
  <div class="top-strip"><div class="container top-strip-inner">
    <span>TAICHUNG CITY CUP <b>2027</b></span>
    <span>2027.01.01 — 01.03 <span class="top-strip-star">✦</span> 臺中 · 臺灣</span>
  </div></div>
  <header class="site-header">
    <div class="container header-inner">
      <a href="index.html" class="brand" aria-label="2027 臺中城市盃首頁">
        <span class="brand-emblem"><span>20</span><span>27</span></span>
        <span class="brand-copy"><strong>臺中城市盃</strong><small>TAICHUNG CITY CUP · 2027</small></span>
      </a>
      <div class="header-actions">
        <a class="header-date" href="event-info.html"><span class="date-dot"></span> 01.01 — 01.03</a>
        <button class="menu-toggle" type="button" aria-label="開啟導覽選單" aria-controls="site-navigation" aria-expanded="false"><span></span><span></span><span></span></button>
      </div>
    </div>
    <nav class="site-navigation" id="site-navigation" aria-label="主要導覽">
      <div class="container nav-links">{nav}</div>
    </nav>
  </header>
  <main id="main">{body}</main>
  <footer class="site-footer">
    <div class="container footer-top">
      <div class="footer-brand">
        <span class="footer-year">2027 <span>✦</span></span>
        <strong>臺中城市盃<br>全國足球邀請賽</strong>
        <p>讓熱愛足球的孩子，在城市的球場上發光。</p>
      </div>
      <div class="footer-nav"><h2>賽事導覽</h2>
        <a href="announcements.html">最新公告</a><a href="event-info.html">賽事資訊</a>
        <a href="schedule.html">賽程查詢</a><a href="goal-leaderboard.html">射手榜</a>
        <a href="regulations.html">競賽規程</a><a href="venue-map.html">比賽場地</a>
      </div>
      <div class="footer-contact"><h2>大會聯絡</h2>
        <p>主辦｜臺中市海線足球協會<br>　　　 臺中市山海屯運動協會</p>
        <a href="{OFFICIAL}" target="_blank" rel="noopener noreferrer">臺中市海線足球協會官網 ↗</a>
        <a href="tel:0963176897">江冠廷總幹事 · 0963-176897</a>
      </div>
    </div>
    <div class="container footer-bottom"><span>© 2027 TAICHUNG CITY CUP</span><span>詳細資訊及異動請以大會最新公告與正式競賽規程為準。</span></div>
  </footer>
  <dialog class="banquet-popup" data-banquet-popup aria-labelledby="banquet-popup-title">
    <div class="banquet-popup-content">
      <div class="banquet-popup-header">
        <div><span class="eyebrow">2027 CITY CUP · BANQUET INVITATION</span><h2 id="banquet-popup-title">晚宴邀請卡</h2></div>
        <button type="button" class="banquet-popup-close" data-banquet-close aria-label="關閉晚宴邀請卡">×</button>
      </div>
      <img class="banquet-popup-image" src="assets/邀請卡.jpg" width="1024" height="1536" alt="2027 臺中城市盃晚宴邀請卡，1 月 2 日晚間 18:00 於竹林土雞城海鮮餐廳／竹林婚宴會館舉辦。" loading="lazy">
      <div class="banquet-popup-actions">
        <a href="assets/邀請卡.jpg" target="_blank" rel="noopener noreferrer" class="text-link">查看原始邀請卡 ↗</a>
        <a href="announcements.html#notice-dinner" class="button button-primary">查看晚宴公告 ↗</a>
      </div>
    </div>
  </dialog>
</body>
</html>
'''


def home():
    days = [
        ("01", "JAN", "星期五 / 1 月 1 日", "分組預賽", "07:00 球隊報到 · 08:00–18:00 分組預賽"),
        ("02", "JAN", "星期六 / 1 月 2 日", "淘汰賽", "07:00 球隊報到 · 08:00–18:00 淘汰賽"),
        ("03", "JAN", "星期日 / 1 月 3 日", "決賽日", "07:00 球隊報到 · 08:00–18:00 決賽"),
    ]
    day_cards = ''.join(f'''
      <article class="day-card">
        <div class="day-number"><b>{n}</b><span>{month}</span></div>
        <div><p class="day-weekday">{weekday}</p><h3>{title}</h3><p>{detail}</p></div>
        <span class="day-decoration" aria-hidden="true">↗</span>
      </article>''' for n, month, weekday, title, detail in days)
    groups = ''.join(f'<a href="event-info.html#groups" class="group-stamp"><b>{name}</b><span>分齡競賽</span></a>' for name, _, _ in GROUPS)
    return f'''
    <section class="home-hero">
      <div class="container">
        <div class="hero-topline"><p class="eyebrow">THE CITY IS OUR PITCH.</p><span class="hero-edition">2027 臺中 · 全國足球邀請賽 <span aria-hidden="true">✳</span></span></div>
        <div class="poster-shell">
          <img class="hero-poster" src="assets/主視覺.jpg" width="2896" height="1448" fetchpriority="high" decoding="async"
            alt="2027 臺中城市盃全國足球邀請賽主視覺，融合臺中地標、風車、水彩風景、綠茵球場與足球，活動日期為 1 月 1 日至 3 日。">
        </div>
        <div class="hero-under">
          <div><span class="mini-spark" aria-hidden="true">✳</span><strong>城市開踢，夢想集結。</strong><span>從臺中出發，一起迎接新年的第一場熱血足球盛會。</span></div>
          <a class="round-link" href="event-info.html" aria-label="查看城市盃賽事資訊">↗</a>
        </div>
      </div>
    </section>
    <section class="countdown-band container" aria-label="賽事開賽倒數" data-countdown>
      <div><span class="eyebrow">COUNTDOWN TO KICKOFF</span><h2>迎接新年的第一場足球盛會</h2></div>
      <div class="countdown-value"><strong><span data-countdown-days>--</span><small>天</small></strong><p data-countdown-label>距離 2027 年 1 月 1 日開賽</p></div>
    </section>
    <section class="section container" id="explore">
      {section_heading("EXPLORE THE CUP", "一起掌握賽事動態", "賽程、參賽資訊與官方公告，都在這裡。")}
      <div class="quick-grid">
        {quick_link("announcements.html", "✦", "大會公告", "最新賽事消息及重要提醒")}
        {quick_link("schedule.html", "⚽", "賽程查詢", "分齡組別、對戰與積分")}
        {quick_link("event-info.html", "◷", "賽事資訊", "比賽日期、組別與報名須知")}
        {quick_link("regulations.html", "▤", "競賽規程", "了解資格、賽制與獎勵")}
      </div>
    </section>
    <section class="section event-feature">
      <div class="container feature-layout">
        <div class="feature-main">
          <p class="eyebrow">LET'S PLAY, TAICHUNG.</p>
          <h2>一座城市，<br><em>無限可能。</em></h2>
          <p>從每一次傳球、每一次奔跑，到每一個進球的歡呼，城市盃讓不同年齡的足球小將在臺中相遇。</p>
          <a class="button button-light" href="about.html">認識城市盃 <span aria-hidden="true">↗</span></a>
          <span class="feature-football" aria-hidden="true">⚽</span>
        </div>
        <div class="feature-side">
          {section_heading("THE TOURNAMENT", "三天賽事日程")}
          {day_cards}
          <a class="text-link" href="event-info.html#program">查看完整活動流程 ↗</a>
        </div>
      </div>
    </section>
    <section class="section container">
      {section_heading("AGE GROUPS", "五大分齡組別", "從 U6 到 U12，每個年齡都有屬於自己的舞台。", ("event-info.html#groups", "查看組別資格"))}
      <div class="groups-strip">{groups}</div>
    </section>
    <section class="section container">
      {section_heading("LATEST UPDATES", "大會最新消息", link=("announcements.html", "所有公告"))}
      <div class="home-news-grid">
        <a class="news-feature" href="announcements.html#notice-dinner">
          <span class="news-label">OFFICIAL NOTICE / 晚宴公告</span><h3>⚽ 臺中城市盃晚宴<br>1 月 2 日 · 18:00</h3>
          <p>每支報名球隊招待 1 桌、12 位免費！超額每位 500 元，請於 12/20（日）前至賽事 LINE 群組記事本登記。</p>
          <span class="news-more">查看晚宴詳情 ↗</span>
        </a>
        <a class="news-image-card" href="announcements.html#notice-schedule">
          <img src="assets/主視覺.jpg" width="2896" height="1448" alt="2027 臺中城市盃全國足球邀請賽新版主視覺" loading="lazy">
          <div><span class="news-label">COMING SOON</span><h3>正式賽程即將公告</h3><p>相關內容將依大會公告陸續更新。</p></div>
        </a>
      </div>
    </section>
    <section class="section container">
      <div class="venue-teaser">
        <div><p class="eyebrow">MEET US IN TAICHUNG</p><h2>臺中，球場見！</h2><p>西屯11人制：U10；西屯8人制：U6、U8；朝馬足球場A：U11、U12。</p></div>
        <a class="button button-dark" href="venue-map.html">查看比賽場地 <span aria-hidden="true">↗</span></a>
      </div>
    </section>'''


def announcements():
    return page_intro("LATEST NEWS / ANNOUNCEMENTS", "大會公告", "掌握城市盃最新消息、賽事進度與注意事項。", "NEWS") + f'''
    <section class="section container">
      <div class="announcement-list">
        <article class="announcement-card important dinner-notice" id="notice-dinner">
          <div class="announcement-meta">{badge("晚宴公告", "pill-red")}<span>登記截止：<time datetime="2026-12-20">2026.12.20（日）</time></span></div>
          <h2>⚽ 臺中城市盃晚宴 ⚽</h2>
          <p class="dinner-intro">歡迎參賽球隊一同參與城市盃晚宴！</p>
          <div class="dinner-invitation">
            <button type="button" class="dinner-invitation-preview" data-banquet-open aria-label="放大查看晚宴邀請卡">
              <img src="assets/邀請卡.jpg" width="1024" height="1536" alt="2027 臺中城市盃晚宴邀請卡，歡迎各球隊與教練共襄盛舉" loading="lazy">
            </button>
            <div class="dinner-invitation-copy">
              <span class="eyebrow">BANQUET INVITATION</span>
              <h3>晚宴邀請卡</h3>
              <p>誠摯邀請各地參賽球隊、教練及足球夥伴，一同參加 1 月 2 日的城市盃晚宴。</p>
              <button type="button" class="button button-outline" data-banquet-open>放大查看邀請卡 ↗</button>
              <a class="text-link" href="assets/邀請卡.jpg" target="_blank" rel="noopener noreferrer">開啟原始圖片 ↗</a>
            </div>
          </div>
          <div class="dinner-benefits">
            <div class="dinner-benefit"><span>報名球隊免費招待</span><strong>1 桌 · 12 位</strong><small>每支報名球隊</small></div>
            <div class="dinner-benefit"><span>超過 12 位</span><strong>每位 500 元</strong><small>後續增加人數之費用</small></div>
          </div>
          <div class="dinner-details">
            <div><span>晚宴時間</span><strong><time datetime="2027-01-02T18:00:00+08:00">2027 年 1 月 2 日（六）18:00</time></strong></div>
            <div><span>晚宴地點</span><strong>竹林土雞城海鮮餐廳／竹林婚宴會館</strong><address>433 臺中市沙鹿區竹林里中山路 32-8 號</address></div>
            <div><span>登記方式</span><strong>請至本賽事 LINE 群組記事本登記</strong><p>登記範例：海線足球協會/U6,U8-共計24位</p></div>
            <div><span>登記期限</span><strong><time datetime="2026-12-20">2026 年 12 月 20 日（日）</time>截止</strong><p>因餐廳需安排席位，僅統計至此日期，請欲參加球隊儘早登記。</p></div>
          </div>
          <p class="dinner-reminder">⚠️ 超過每隊免費招待的 12 位人數，每增加 1 位須支付 500 元；請於期限前至賽事 LINE 群組記事本完成登記。</p>
        </article>
        <article class="announcement-card important" id="notice-regulations">
          <div class="announcement-meta">{badge("競賽規程", "pill-red")}<span>2027 CITY CUP</span></div>
          <h2>2027 臺中城市盃競賽規程</h2>
          <p>本屆競賽規程已提供，包含比賽組別、資格限制、賽制、獎勵與場地安排。請參賽隊伍詳閱規程內容。</p>
          <div class="announcement-actions"><a href="regulations.html" class="button button-primary">查看規程重點 ↗</a>
            <a class="text-link" href="{PDF}" target="_blank" rel="noopener noreferrer">開啟完整 PDF ↗</a></div>
        </article>
        <article class="announcement-card" id="notice-registration">
          <div class="announcement-meta">{badge("報名資訊", "pill-purple")}<span>報名截止 2026.12.11</span></div>
          <h2>2027 城市盃報名資訊</h2>
          <p>依競賽規程，報名截止日為 2026 年 12 月 11 日。採 LINE 群組方式進行電子報名，請洽主辦單位取得報名群組資訊。</p>
          <a class="text-link" href="event-info.html#registration">查看報名須知 ↗</a>
        </article>
        <article class="announcement-card" id="notice-schedule">
          <div class="announcement-meta">{badge("賽程資訊")}<span>待大會公布</span></div>
          <h2>正式賽程公告資訊</h2>
          <p>依競賽規程，詳細賽程預計於活動前兩週在臺中市海線足球協會專頁公告。網站將於取得正式資料後更新各場次對戰、分組積分與賽果。</p>
          <div class="announcement-actions"><a class="text-link" href="schedule.html">前往賽程頁 ↗</a><a class="text-link" href="{OFFICIAL}" target="_blank" rel="noopener noreferrer">查看足協官方網站 ↗</a></div>
        </article>
        <article class="announcement-card">
          <div class="announcement-meta">{badge("場地資訊")}<span>2027.01.01—01.03</span></div>
          <h2>比賽場地與三日活動流程</h2>
          <p>西屯11人制安排 U10、西屯8人制安排 U6 與 U8、朝馬足球場A 安排 U11 與 U12。各日均安排 07:00–08:00 球隊報到。</p>
          <a class="text-link" href="venue-map.html">查看場地資訊 ↗</a>
        </article>
      </div>
      <p class="source-note">晚宴資訊依大會提供之通知刊登；其他賽事資訊依競賽規程整理。如有異動，以大會最新通知為準。</p>
    </section>'''


def event_info():
    group_rows = ''.join(f'''<tr><th scope="row">{name}</th><td>{born}（含當日）以後出生</td><td>{count} 隊</td></tr>''' for name, born, count in GROUPS)
    group_cards = ''.join(
        f'<div class="group-info-card"><span>{name}</span><strong>{born}<small> 以後出生</small></strong><p>規程預計 {count} 隊</p><p>比賽場地：{VENUE_BY_GROUP[name]}</p></div>'
        for name, born, count in GROUPS
    )
    timeline = ''.join(f'''
      <div class="program-day"><div class="program-index"><span>JAN</span><b>{day}</b></div>
        <div class="program-info"><span>2027 / 01 / {day} · {weekday}</span><h3>{stage}</h3>
          <div class="program-slot"><time>07:00–08:00</time><strong>球隊報到</strong></div>
          <div class="program-slot"><time>08:00–18:00</time><strong>{stage}</strong></div>
        </div></div>'''
        for day, weekday, stage in [("01", "星期五", "分組預賽"), ("02", "星期六", "淘汰賽"), ("03", "星期日", "決賽")]
    )
    return page_intro("EVENT GUIDE / TOURNAMENT", "賽事資訊", "三天、六個組別，從熱血小將到青少年球員，一起迎接新年足球盛會。", "INFO") + f'''
    <section class="section container">
      {section_heading("AT A GLANCE", "活動一覽")}
      <div class="summary-grid">
        <div class="summary-card"><span>賽事日期</span><strong>2027.01.01–03</strong><p>民國 116 年 · 星期五至星期日</p></div>
        <div class="summary-card"><span>活動時間</span><strong>08:00–22:00</strong><p>規程所列活動時段；目前主要競賽流程為 08:00–18:00</p></div>
        <div class="summary-card"><span>賽事場地</span><strong>臺中市西屯區</strong><p>西屯11人制：U10／西屯8人制：U6、U8／朝馬足球場A：U11、U12</p></div>
      </div>
    </section>
    <section class="section section-tint" id="groups"><div class="container">
      {section_heading("AGE GROUPS", "競賽組別與資格", "出生日期與預計參賽隊數依大會所提供競賽規程。")}
      <div class="group-info-grid">{group_cards}</div>
      <p class="info-note">組別出生日期以西元計算。各組名額及資格仍以主辦單位最新公告為準。</p>
    </div></section>
    <section class="section container" id="program">
      {section_heading("EVENT PROGRAM", "三日活動流程", "此為大會競賽規程所列日程；個別對戰時間及場次待正式賽程公布。")}
      <div class="program-list">{timeline}</div>
    </section>
    <section class="section section-tint"><div class="container">
      {section_heading("MATCH RULES", "賽制與比賽須知")}
      <div class="detail-grid">
        <article class="detail-card"><span class="detail-icon">01</span><h3>比賽形式</h3><p>本屆採五人制、八人制。規程明列 U6、U8 採五人制，U10、U12 採八人制；其餘細節請以正式賽程及大會說明為準。</p></article>
        <article class="detail-card"><span class="detail-icon">02</span><h3>賽事時間</h3><p>U6、U8 每半場 15 分鐘；U10、U12 每半場 20 分鐘，中場均休息 5 分鐘。U11 賽時請以後續公告確認。</p></article>
        <article class="detail-card"><span class="detail-icon">03</span><h3>小組積分</h3><p>小組循環賽勝 3 分、和 1 分、敗 0 分。各組依大會規程決定晉級隊伍及同分排名。</p></article>
        <article class="detail-card"><span class="detail-icon">04</span><h3>淘汰與決賽</h3><p>淘汰賽平手不加時，依規程以 PK 決定勝負；準決賽與決賽有另訂的 PK 規則。</p></article>
      </div>
    </div></section>
    <section class="section container" id="registration">
      {section_heading("REGISTRATION", "報名資訊與聯絡方式")}
      <div class="registration-layout">
        <div class="registration-main"><span class="eyebrow">REGISTRATION DETAILS</span><h3>一起加入這場城市足球盛會</h3>
          <p>競賽規程載明報名截止日為 <strong>2026 年 12 月 11 日</strong>，報名方式為加入「2027 臺中城市盃全國足球邀請賽」LINE 群組。</p>
          <p>五人制每隊最多 12 名球員、八人制每隊最多 16 名球員，隊職員 3 名。報名群組連結請洽大會取得。</p>
          <a href="tel:0963176897" class="button button-primary">聯絡江冠廷總幹事 ↗</a>
        </div>
        <div class="registration-side"><h4>官方聯絡資訊</h4><p>聯絡人</p><strong>江冠廷 總幹事</strong><p>聯絡電話</p><a href="tel:0963176897">0963-176897</a><p>賽事資訊</p><a href="{OFFICIAL}" target="_blank" rel="noopener noreferrer">ctfatw.com ↗</a></div>
      </div>
    </section>'''


def schedule():
    tabs = [
        ("matches", "比賽賽程"),
        ("groups", "小組圖與積分"),
        ("bracket", "複賽對戰圖"),
    ]
    buttons = ''.join(
        f'<button type="button" class="schedule-tab{" is-active" if i==0 else ""}" data-tab="{id}" aria-selected="{"true" if i==0 else "false"}" role="tab" aria-controls="tab-panel-{id}" id="tab-{id}"{" hidden" if id=="bracket" else ""}>{title}</button>'
        for i, (id, title) in enumerate(tabs)
    )
    day_buttons = ''.join(f'<button type="button" class="day-filter{" is-active" if i==0 else ""}" data-day="{day}" aria-pressed="{"true" if i==0 else "false"}"{" hidden" if day=="2027-01-01" else ""}>{label}</button>' for i, (day, label) in enumerate([("all", "全部日期"), ("2027-01-01", "1/1"), ("2027-01-02", "1/2"), ("2027-01-03", "1/3")]))
    return page_intro("MATCH CENTER / FIXTURES", "賽程查詢", "依五個歲組查看正式賽程、小組名單與積分，以及複賽對戰配置。", "MATCH") + f'''
    <section class="section container">
      <div class="schedule-shell">
        <div class="schedule-controls">
          <div><p class="control-label">選擇分齡組別</p>{group_pills()}</div>
          <div data-schedule-days><p class="control-label">選擇比賽日期</p><div class="day-picker">{day_buttons}</div></div>
        </div>
        <div class="schedule-head"><div><span class="eyebrow">MATCH CENTER</span><h2><span data-active-group>U6</span> 賽事資訊</h2><p class="schedule-venue">比賽場地：<strong data-group-venue>西屯8人制</strong></p><p class="schedule-live" data-live-schedule-status data-status="loading">正在同步 Google 試算表…</p></div>{badge("正式賽程已載入", "pill-red")}</div>
        <div class="schedule-tabs" role="tablist" aria-label="賽事資料分類">{buttons}</div>
        <section id="tab-panel-matches" class="schedule-tab-panel" role="tabpanel" aria-labelledby="tab-matches">
          <div class="fixture-search"><label class="control-label" for="fixture-search">搜尋賽程</label><div class="fixture-search-row"><input type="search" id="fixture-search" data-fixture-search placeholder="隊名、組別、場次、場地或時間" autocomplete="off"><button type="button" data-fixture-clear disabled>清除</button></div></div>
          <div class="fixture-list" data-fixture-list></div>
          <div class="empty-state" data-fixtures-empty>
            <p class="eyebrow">NO MATCHES</p><h3>此日期沒有安排比賽</h3>
            <p data-fixtures-empty-hint>可切換「全部日期」或其他日期查看已公布的場次。</p>
          </div>
        </section>
        <section id="tab-panel-groups" class="schedule-tab-panel" role="tabpanel" aria-labelledby="tab-groups" hidden><div data-groups-view></div></section>
        <section id="tab-panel-bracket" class="schedule-tab-panel" role="tabpanel" aria-labelledby="tab-bracket" hidden><div data-bracket-view></div></section>
      </div>
      <p class="source-note">賽程及比分由 <a href="https://docs.google.com/spreadsheets/d/1r1Jn7HR4jP82QwpigsLMhTCdDJK3TvVeJyIojaRDQt0" target="_blank" rel="noopener noreferrer">2027 城市盃公開 Google 試算表</a> 讀取，每 30 秒自動更新；無法連線時使用已核對的 134 場備援賽程。原始表格部分日期年份已校正為 2027，未公布比分及晉級結果維持待定。</p>
    </section>'''


def leaderboard():
    return page_intro("GOAL LEADERBOARD / RESULTS", "即時射手榜", "每一顆進球都是場上的高光時刻。賽事開踢後依官方記錄更新榜單。", "GOAL") + f'''
    <section class="section container">
      <div class="leaderboard-shell">
        <div class="leaderboard-top"><div><p class="eyebrow">TOP SCORERS</p><h2>分齡射手榜</h2></div><span class="pill" data-leaderboard-status role="status">正在同步進球紀錄…</span></div>
        {group_pills()}
        <div class="leaderboard-results" data-leaderboard-results hidden>
          <table class="leaderboard-table"><caption><span data-selected-age>U6</span> 射手榜前五名</caption><thead><tr><th scope="col">排名</th><th scope="col">球員／背號</th><th scope="col">球隊</th><th scope="col">進球</th></tr></thead><tbody data-leaderboard-rows></tbody></table>
        </div>
        <div class="leaderboard-placeholder" data-leaderboard-empty>
          <div class="leaderboard-rank-decor" aria-hidden="true"><span>02</span><span>01</span><span>03</span></div>
          <h3 data-leaderboard-message>正在載入射手榜</h3>
          <p data-leaderboard-hint>裁判儲存個人進球紀錄後，將自動同步至本頁。</p>
          <a href="schedule.html" class="button button-outline">查看賽程查詢 ↗</a>
        </div>
        <p class="source-note">資料來自大會裁判工作臺，每 30 秒自動更新。</p>
      </div>
    </section>'''


def regulations():
    highlights = [
        ("五大分齡", "U6、U8、U10、U11、U12"),
        ("小組賽積分", "勝 3 分／和 1 分／敗 0 分"),
        ("球員名額", "五人制 12 人、八人制 16 人"),
        ("前三名獎勵", "購物兌換禮金、獎盃與獎牌"),
    ]
    cards = ''.join(f'<article class="rule-highlight"><span>{label}</span><strong>{value}</strong></article>' for label, value in highlights)
    return page_intro("OFFICIAL RULES / DOCUMENTS", "競賽規程", "參賽資格、競賽制度、報名及獎勵，請以大會提供的正式文件為準。", "RULE") + f'''
    <section class="section container">
      {section_heading("RULES AT A GLANCE", "競賽重點")}
      <div class="rules-grid">{cards}</div>
      <div class="award-section"><div><p class="eyebrow">PODIUM AWARDS</p><h2>每一分努力，<br>都值得喝采。</h2><p>各歲組前三名依規程發放購物兌換禮金，另有獎盃、獎牌與球員個人獎勵。</p></div>
        <div class="award-podium"><div><span>亞軍</span><strong>10,000</strong><small>購物兌換禮金</small></div><div class="award-winner"><span>冠軍</span><strong>15,000</strong><small>購物兌換禮金</small></div><div><span>季軍</span><strong>5,000</strong><small>購物兌換禮金</small></div></div>
      </div>
      <div class="document-heading">{section_heading("DOWNLOAD / PREVIEW", "完整競賽規程", "原始 PDF 共五頁，內容以大會最新公告版本為準。")}
        <a class="button button-primary" href="{PDF}" download>下載規程 PDF ↓</a></div>
      <div class="pdf-preview"><object data="{PDF}#view=FitH" type="application/pdf" aria-label="2027 臺中城市盃競賽規程 PDF 預覽">
        <div class="pdf-fallback"><p>瀏覽器無法直接顯示 PDF。</p><a href="{PDF}" target="_blank" rel="noopener noreferrer">開啟競賽規程 PDF ↗</a></div>
      </object></div>
      <p class="source-note">PDF 詳細列有同分排名、PK 決勝規則及競賽注意事項。網站重點摘要未涵蓋全部細則。</p>
    </section>'''


def venues():
    locations = [
        ("01", "西屯11人制", "西屯足球場", "U10", "西屯足球場 臺中市"),
        ("02", "西屯8人制", "西屯足球場", "U6、U8", "西屯足球場 臺中市"),
        ("03", "朝馬足球場A", "朝馬足球場", "U11、U12", "朝馬足球場 臺中市"),
    ]
    cards = ''.join(f'''
      <article class="venue-card">
        <div class="venue-card-top"><span>{no} / VENUE</span>{badge("賽事場地")}</div>
        <div class="venue-icon" aria-hidden="true">⚑</div><h2>{name}</h2><p class="venue-role">{role}</p><p>比賽組別：{note}</p>
        <a class="text-link" href="https://www.google.com/maps/search/?api=1&amp;query={quote(map_query)}" target="_blank" rel="noopener noreferrer">Google 地圖搜尋 ↗</a>
      </article>''' for no, name, role, note, map_query in locations)
    return page_intro("THE VENUES / TAICHUNG", "比賽場地", "在臺中城市的綠茵場上，迎接每一場精彩對決。", "MAP") + f'''
    <section class="section container">
      {section_heading("VENUE DIRECTORY", "球場資訊", "依大會最新指定分配場地；個別場次請以正式賽程為準。")}
      <div class="venue-grid">{cards}</div>
      <p class="info-note">「西屯11人制／西屯8人制」是球場區域名稱，不代表各歲組實際比賽人制。</p>
      <div class="venue-note"><span aria-hidden="true">ⓘ</span><p>各球場完整街道地址及實際入口、報到位置請以主辦單位通知為準；球場卡片提供外部 Google 地圖搜尋連結。</p></div>
    </section>'''


def partners():
    partners = [
        ("指導單位", "臺中市政府運動局", "https://www.sport.taichung.gov.tw/", "assets/partners/sport.webp", ""),
        ("主辦單位", "臺中市海線足球協會", "https://www.ctfatw.com/", "assets/partners/coastal.webp", ""),
        ("主辦單位", "臺中市山海屯運動協會", "https://www.facebook.com/photo/?fbid=122103609578809957&set=a.122103609590809957", "assets/山海屯_logo.jpg", ""),
        ("協辦單位", "國立臺灣體育運動大學", "https://www.ntus.edu.tw/", "assets/partners/ntus.webp", ""),
        ("協辦單位", "為炘國際有限公司", "", "", "為炘"),
        ("協辦單位", "臺中市西屯區體育會足球委員會", "", "", "西屯"),
    ]
    cards = ''.join(f'''
      <article class="partner-card">
        <span class="partner-category">{role}</span>
        {f'<a class="partner-logo-wrap" href="{escape(url, quote=True)}" target="_blank" rel="noopener noreferrer">' if url and logo else '<div class="partner-logo-wrap">'}
          {f'<img src="{logo}" alt="{name}官方標誌" loading="lazy" decoding="async">' if logo else f'<span class="partner-name-fallback" aria-hidden="true">{short}</span>'}
        {'</a>' if url and logo else '</div>'}
        <strong>{name}</strong>
        {f'<a href="{escape(url, quote=True)}" target="_blank" rel="noopener noreferrer">{"Facebook" if "facebook.com/" in url else "官方網站"} ↗</a>' if url else '<span class="partner-unverified">正式標誌待確認</span>'}
      </article>''' for role, name, url, logo, short in partners)
    return page_intro("TOGETHER WE PLAY", "相關單位", "感謝各單位攜手推動城市足球，讓孩子擁有更多發光的舞台。", "TEAM") + f'''
    <section class="section container">
      {section_heading("ORGANIZERS & PARTNERS", "賽事合作夥伴")}
      <div class="partner-grid">{cards}</div>
      <p class="partner-source-note">圖像來源：臺中市政府運動局、臺中市海線足球協會及國立臺灣體育運動大學官方網站；臺中市山海屯運動協會標誌由大會提供。</p>
      <div class="poster-partners"><p class="eyebrow">THE OFFICIAL KEY VISUAL</p><h2>2027 城市盃主視覺</h2><img src="assets/主視覺.jpg" width="2896" height="1448" loading="lazy" alt="2027 城市盃官方主視覺及相關單位標誌"></div>
      <p class="source-note">各單位角色依大會競賽規程及主視覺整理，正式對外名稱以大會最後確認版本為準。</p>
    </section>'''


def about():
    return page_intro("OUR STORY / CITY CUP", "關於城市盃", "從足球出發，讓更多孩子在城市的每個角落，看見自己的可能。", "2027") + f'''
    <section class="section container">
      <div class="about-layout"><div class="about-copy"><p class="eyebrow">A CITY. A GAME. A DREAM.</p><h2>因為熱愛，<br><em>我們在球場相遇。</em></h2>
        <p>「2027 臺中城市盃全國足球邀請賽」由臺中市海線足球協會及臺中市山海屯運動協會共同籌辦，邀請各縣市的分齡足球隊伍，在臺中的球場上交流切磋。</p>
        <p>活動希望推廣基層足球、培養學童良好的運動習慣，並結合臺中城市文化，讓足球成為連結家庭、球隊與城市的力量。</p>
        <a href="event-info.html" class="button button-primary">查看賽事資訊 ↗</a>
      </div><div class="about-art"><img src="assets/主視覺.jpg" alt="城市盃主視覺中的臺中地標與足球元素" width="2896" height="1448" loading="lazy"></div></div>
    </section>
    <section class="section section-tint"><div class="container">
      {section_heading("WHY WE PLAY", "讓足球的力量延續")}
      <div class="detail-grid"><article class="detail-card"><span class="detail-icon">01</span><h3>基層扎根</h3><p>透過分齡競賽，鼓勵更多孩子參與足球、建立運動習慣。</p></article>
      <article class="detail-card"><span class="detail-icon">02</span><h3>交流成長</h3><p>促進不同縣市球隊互相學習，累積正式競賽經驗。</p></article>
      <article class="detail-card"><span class="detail-icon">03</span><h3>城市連結</h3><p>結合臺中城市特色與運動文化，讓足球成為相聚的理由。</p></article>
      <article class="detail-card"><span class="detail-icon">04</span><h3>勇敢追夢</h3><p>支持青年球員持續成長，在球場上展現勇氣與團隊精神。</p></article></div>
    </div></section>
    <section class="section container"><div class="about-cta"><div><p class="eyebrow">TAICHUNG CITY CUP 2027</p><h2>新年第一場足球盛會，<br>我們臺中見。</h2></div><a href="venue-map.html" class="button button-light">查看場地資訊 ↗</a></div></section>'''


PAGES = {
    "index": ("index.html", "首頁", home),
    "announcements": ("announcements.html", "大會公告", announcements),
    "event-info": ("event-info.html", "賽事資訊", event_info),
    "schedule": ("schedule.html", "賽程查詢", schedule),
    "goal-leaderboard": ("goal-leaderboard.html", "即時射手榜", leaderboard),
    "regulations": ("regulations.html", "競賽規程", regulations),
    "venue-map": ("venue-map.html", "比賽場地", venues),
    "partners": ("partners.html", "相關單位", partners),
    "about": ("about.html", "關於大會", about),
}


def main():
    for key, (filename, label, body) in PAGES.items():
        path = ROOT / filename
        markup = base(key, label, body())
        path.write_text("\n".join(line.rstrip() for line in markup.splitlines()) + "\n", encoding="utf-8")
        print("Wrote", filename, path.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
