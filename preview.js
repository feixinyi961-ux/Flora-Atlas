const screen = document.querySelector("#screen");
const progress = document.querySelector("#progress");
const previewRun = new URLSearchParams(window.location.search).get("run");
const storageKey = previewRun ? `alien-plant-observer-ginkgo-run-${previewRun}` : "alien-plant-observer-ginkgo";

function loadRecord() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || {};
  } catch {
    return {};
  }
}

function saveRecord(update) {
  record = { ...record, ...update };
  try {
    localStorage.setItem(storageKey, JSON.stringify(record));
  } catch {
    // Keep the current session playable when storage is unavailable.
  }
}

let record = loadRecord();
const restartTraining = new URLSearchParams(window.location.search).has("training");
const stagePreview = !restartTraining && new URLSearchParams(window.location.search).get("preview") === "stage2";
const guidePreview = ["guide", "library"].some(key => new URLSearchParams(window.location.search).has(key));
let stage = (record.trained && !restartTraining) || stagePreview || guidePreview ? "map" : "register";
let alias = typeof record.alias === "string" ? record.alias : "";
let line = 0;



let answer = "";
let reportIndex = 0;
let reportVerified = false;
let reportMode = "lesson";
let reportQueue = [];
let missedQuestions = new Set();
let roundMisses = new Set();
const reportQuestions = [
  {
    title: "什么能帮助你认出银杏？",
    options: ["叶片像展开的扇子", "树一直站着不动"],
    correct: 0,
    hint: "想想刚才观察的叶片是什么形状。",
    explanation: "扇形叶是辨认银杏最容易看到的线索。"
  },
  {
    title: "想看清叶子长在哪里，该怎么观察？",
    options: ["只看树冠的外形", "沿着小枝找到叶柄和枝条相接的地方"],
    correct: 1,
    hint: "先找叶片底下那根细细的叶柄，再沿它往回看。",
    explanation: "顺着叶柄往回看，就能找到它和枝条相接的位置。"
  },
  {
    title: "银杏上像小果子的圆东西是什么？",
    options: ["外面包着软皮的种子", "还没展开的叶片"],
    correct: 0,
    hint: "回想种子照片里的圆形结构，它外面包着一层软皮。",
    explanation: "软软的外层包着银杏种子，让它看上去像小果子。"
  },
  {
    title: "春天，银杏雄树上的小穗会做什么？",
    options: ["展开成带花瓣的花", "散出花粉"],
    correct: 1,
    hint: "照片里的小穗上没有花瓣，想想它们会散出什么。",
    explanation: "春天，雄树枝头的小穗会散出花粉。"
  },
  {
    title: "判断一下：银杏叶中间没有缺口，就一定不是银杏。",
    options: ["对", "错"],
    correct: 1,
    hint: "先看整片叶子有没有像扇子一样展开。",
    explanation: "银杏叶的缺口有深有浅，有些叶片没有明显缺口。"
  },
  {
    title: "在公园捡到一片黄叶，你会先用哪个线索判断它是不是银杏？",
    options: ["颜色很黄", "从叶柄向外展开，轮廓像小扇子", "叶片比手掌小"],
    correct: 1,
    hint: "不同植物的叶子都可能变黄，比较一下叶子的形状。",
    explanation: "扇形比颜色和大小更适合用来判断。"
  }
];
const basicReportCount = 4;
const plantExercises = {
  camphor: [
    ["要认香樟，先看哪里？", ["叶子的颜色", "靠近叶柄的三条明显叶脉"], 1, "找叶柄附近三条明显的粗线。"],
    ["另外两条粗线从哪里向两边伸开？", ["靠近叶柄的地方", "叶尖"], 0, "从叶柄附近往外看。"],
    ["叶片是绿色，就能确定是香樟吗？", ["能", "不能"], 1, "许多植物的叶子都是绿色，要结合叶脉判断。"],
    ["远看树冠后，走近应该做什么？", ["数地上的落叶", "观察叶片上粗线的走向"], 1, "远看整株，近看叶脉。"]
  ],
  maple: [
    ["挪威槭叶缘有什么线索？", ["圆圆的扇形边缘", "分成几块，有明显尖角"], 1, "找找叶缘突出的尖角。"],
    ["挪威槭的叶片更像什么？", ["张开的手掌", "细长的带子"], 0, "从叶片中央往外看，几块叶尖向外伸开。"],
    ["要区别照片里的挪威槭和银杏，可以看什么？", ["叶缘轮廓", "两片叶子的颜色是否一样"], 0, "比较挪威槭的尖角和银杏的扇形轮廓。"],
    ["两片叶子大小不同，还能用同一个线索吗？", ["不能，只能比大小", "能，继续观察叶缘尖角"], 1, "叶片大小可以不同，叶缘形状仍能提供线索。"]
  ]
};
let plantExerciseIndex = 0;
const dailyReward = 30;
const identifyQuestionIndex = reportQuestions.length;
const identifyQuestion = {
  title: "照片里的这株是什么植物？",
  options: ["银杏", "香樟", "垂柳"],
  correct: 0,
  hint: "找找像扇子一样展开的叶片。",
  explanation: "它是银杏，扇形叶是辨认它的线索。"
};
reportQuestions.push(identifyQuestion);
let feedback = "";
let reviewMistake = false;
let bookOpen = false;
let detailReturn = "observe";
const backButton = document.querySelector("#back");
const detailHeader = document.querySelector("#detail-header");
const detailTitle = document.querySelector("#detail-title");
const lessonBack = { observe: "map", report: "detail", visit: "report", review: "visit", done: "map", refresher: "map", camphor: "map", "camphor-leaf": "camphor", "camphor-question": "camphor-leaf", "camphor-done": "map" };
Object.assign(lessonBack, { maple: "camphor-done", "maple-leaf": "maple", "maple-question": "maple-leaf" });
let section = guidePreview ? "book" : "home";
let guideQuery = "";
let guidePlant = "ginkgo";
let guideDetailPlant;
let guideScrollTop = 0;
let guideCategory = "all";
const guideCategories = { all: "全部", tree: "乔木", shrub: "灌木", vine: "藤本", herb: "草本" };
const matchesGuide = (plant) => guideQuery
  ? (plant === "maple" ? ["挪威槭", "挪威枫", "acer platanoides"] : plant === "camphor" ? ["香樟", "樟树", "cinnamomum camphora"] : ["银杏", "白果", "ginkgo biloba"])
    .some(name => name.includes(guideQuery.toLowerCase()))
  : guideCategory === "all" || guideCategory === "tree";
const collectedCount = () => [record.collected, record.camphorCompleted, record.mapleCompleted].filter(Boolean).length;
const tabs = document.querySelector("#tabs");
const sources = {
  ppbc: "https://ppbc.iplant.cn/special",
  index: "https://www.iplant.cn/frps/cname",
  ginkgoPhotos: "https://ppbc.iplant.cn/sp/10533",
  ginkgo: "https://www.iplant.cn/info/%E9%93%B6%E6%9D%8F",
  ginkgoFlora: "https://www.iplant.cn/frps/pdf/7/018y.pdf",
  camera: "https://www.iplant.cn/app/"
};
let audio;

function playFeedback() {
  if (record.soundDisabled || !window.AudioContext) return;
  try {
    audio ??= new window.AudioContext();
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    const start = audio.currentTime;
    tone.frequency.setValueAtTime(630, start);
    tone.frequency.setValueAtTime(830, start + 0.07);
    volume.gain.setValueAtTime(0.07, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.2);
  } catch {
    // Visual feedback remains available without audio.
  }
}

const steps = { register: 0, briefing: 1, landing: 2, posture: 3, location: 4, badge: 5, map: 6, observe: 1, detail: 2, challenge: 3, report: 4, visit: 5, review: 5, done: 6, refresher: 6, camphor: 1, "camphor-leaf": 2, "camphor-question": 4, "camphor-done": 6 };
const dialogueSentences = (turns) => turns.flatMap(([speaker, mood, text]) =>
  text.match(/[^。！？]+[。！？]*[”’」』]*/g).map(sentence => [speaker, mood, sentence.trim()]));

const briefing = dialogueSentences([
  ["vivi", "neutral", "**登记确认**。vivi，外星观测局第 **404 号扫描机器人**。请观察员 {{user}} 不要在我说话时拆我天线。"],
  ["Boss", "▣", "见习观察员 {{user}}。实习首站地点：**地球，中国，浙江**。跟着 vivi 落地，**纠正它对地球植物的误判**。每认对一株，就修正一份报告，**收集一张图鉴**。观测局不看形容词，只看**客观证据**。"],
  ["vivi", "uneasy", "保证完成任务！数据库 0.3 版，准确率高达——呃，这个数字先不念。"],
  ["Boss", "▣", "就是因为你不念，才派你去。第一份委托马上发。别让 vivi 替你看，也别让阿浙替你想。要有自己的判断。"]
]);
const landing = dialogueSentences([
  ["阿浙", "neutral", "到了？我是阿浙，浙江站联络员。先说明，我不是来替你认植物的，我是来保证你别被这台机器带沟里。"],
  ["vivi", "excited", "滴——**发现目标**。高大、绿色、静止、有皮。判定：**站着睡觉的绿色动物**。建议：不要投喂。"],
  ["阿浙", "uneasy", "……它把树判成动物，还建议别投喂。{{user}}，第一课：千万别信这鬼机器，先从**整体**开始看。"]
]);
const visitors = dialogueSentences([
  ["阿苏", "excited", "阿浙，你哥来了。我带了一张**新照片**，给新人试试。"],
  ["阿浙", "excited", "你找的？那这回先别把答案发群里。"],
  ["阿沪", "camera", "原图我找的。他负责在旁边说差不多得了。来，拿稳，放大慢慢看。"]
]);

const ginkgoPhotos = {
  whole: ["ginkgo-whole.webp", "秋天银杏的整株照片"],
  down: ["ginkgo-down.webp", "向下看，银杏树干和地面的落叶"],
  up: ["ginkgo-up.webp", "向上看，银杏的金黄色枝叶"],
  leaf: ["ginkgo-leaf.webp", "银杏扇形叶片特写"],
  twig: ["ginkgo-twig.webp", "小树枝特写"]
};
let view = "whole";
const photo = (key, alt, className = "") =>
  `<img loading="lazy" decoding="async" class="plant-photo ${className}" src="assets/${key}.webp" alt="${alt}">`;
const mapleWholePhoto = () => photo("maple-tree", "秋天的挪威槭整株");
function camphorCredits() {
  return `<details class="note lesson-credits"><summary>照片来源与许可</summary>
    <p><a href="https://commons.wikimedia.org/wiki/File:Cinnamomum_camphora_(Camphor_Tree)_(32109153283).jpg">整株照片：Leonora (Ellie) Enking</a> · <a href="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA 2.0</a><br>
    <a href="https://commons.wikimedia.org/wiki/File:Starr_010515-0115_Cinnamomum_camphora.jpg">叶片照片：Forest &amp; Kim Starr</a> · <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a><br>
    <a href="https://www.iplant.cn/fsz/info/Cinnamomum%20camphora">植物智 · 樟</a></p></details>`;
}
const ginkgoPhoto = (key, className = "") => {
  const [file, alt] = ginkgoPhotos[key];
  return `<img loading="lazy" decoding="async" class="plant-photo ginkgo-photo ${className}" src="assets/${file}" alt="${alt}">`;
};
const tree = `<div class="panel photo-panel">${ginkgoPhoto("whole")}</div>`;
const ginkgoParts = `<div class="pair field-guide-photos">
  <figure>${ginkgoPhoto("leaf")}<figcaption><strong>叶片</strong><br>从细细的叶柄向外展开，像一把扇子。</figcaption></figure>
  <figure>${ginkgoPhoto("twig")}<figcaption><strong>枝干</strong><br>从粗处顺着看，枝条越分越细。</figcaption></figure>
</div>`;
const ginkgoSeasonal = `<div class="group plant-notes">
  <div class="pair field-guide-photos">
    <figure>${photo("ginkgo-seed", "银杏枝头上圆圆的成熟种子")}<figcaption><strong>种子 · 像小果子</strong><br>银杏的种子外面包着一层软皮，看起来像小果子。</figcaption></figure>
    <figure>${photo("ginkgo-pollen", "银杏枝头上一串串散发花粉的小穗")}<figcaption><strong>春天的繁殖部位</strong><br>春天，雄树枝头的小穗会散出花粉。</figcaption></figure>
  </div>
  <p class="note"><a href="${sources.ginkgoPhotos}" target="_blank" rel="noopener">在 PPBC 查看银杏的枝叶、种子等实拍</a> · <a href="${sources.ginkgoFlora}" target="_blank" rel="noopener">《中国植物志》银杏条目</a></p>
</div>`;
const fieldGuideDetails = {
  camphor: {
    cards: [
      ["camphor-leaf", "叶片", "从叶柄附近看起，找一条中脉和向两侧分开的两条较长叶脉。", "香樟叶片和叶柄附近的三条明显叶脉"],
      ["camphor-tree", "整株", "先退远看树冠的轮廓，再顺着主干看大枝从哪里分开。", "香樟的整株和树冠"],
      ["camphor-fruit", "果实", "看看枝头小果子的颜色，再找一找果实下方托住它的小杯状结构。", "香樟枝头的小果实"],
      ["camphor-flowers", "花", "从枝头找一簇簇小花，比较一朵花和整簇花的大小。", "香樟枝头的小花和叶片"]
    ],
    credits: [
      ["Cinnamomum_camphora_(Camphor_Tree)_(32109153283).jpg", "整株", "Leonora (Ellie) Enking", "CC BY-SA 2.0", "by-sa/2.0"],
      ["Starr_010515-0115_Cinnamomum_camphora.jpg", "叶片", "Forest & Kim Starr", "CC BY 3.0", "by/3.0"],
      ["Cinamommum_camphora_fruit.JPG", "果实", "B.navez", "CC BY-SA 3.0", "by-sa/3.0"],
      ["Starr-180406-0741-Cinnamomum_camphora-flowers_leaves-DOFAW_Arboretum_Hilo-Hawaii_(26498111347).jpg", "花", "Forest & Kim Starr", "CC BY 3.0 US", "by/3.0/us"]
    ]
  },
  maple: {
    cards: [
      ["contrast", "叶片", "把叶片想成张开的手，沿轮廓数一数明显的裂片，再看裂片尖端。", "挪威槭有尖裂片的叶片"],
      ["maple-tree", "秋天的整株", "先看整棵树的轮廓，再把视线移到枝头，对比不同位置叶子的颜色。", "秋天叶片变黄的挪威槭整株"],
      ["maple-fruit", "成对的翅果", "找两片从同一处向外伸出的薄翅，比较它们张开的角度。", "挪威槭枝头成对张开的翅果"],
      ["maple-flowers", "花簇", "找枝端成簇的小花，再顺着花梗辨认一朵朵小花。", "挪威槭枝端的花簇"]
    ],
    credits: [
      ["Acer_platanoides_leaf.jpg", "叶片", "Gmihail", "CC BY-SA 3.0 RS", "by-sa/3.0/rs"],
      ["Acer_platanoides_in_autumn.jpg", "整株", "Tiia Monto", "CC BY-SA 3.0", "by-sa/3.0"],
      ["Acer_platanoides_fruit_(Ab_plant_146).jpg", "翅果", "Butko", "CC BY 2.5", "by/2.5"],
      ["Acer_platanoides_-_flowers.jpg", "花簇", "Kruczy89", "CC BY-SA 3.0", "by-sa/3.0"]
    ]
  }
};
const safe = (value) => value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
function fieldGuideGallery(plant) {
  const { cards, credits } = fieldGuideDetails[plant];
  return `<div class="guide-gallery">
    <div class="pair field-guide-photos">
      ${cards.map(([key, title, description, alt]) => `<figure>${photo(key, alt)}<figcaption><strong>${title}</strong><br>${description}</figcaption></figure>`).join("")}
    </div>
    ${guidePhotoCredits(credits)}
  </div>`;
}
function guidePhotoCredits(credits) {
  return `<details class="note lesson-credits"><summary>照片来源与许可</summary>
    <p>${credits.map(([file, label, author, license, licensePath]) => `<a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}">${label}：${safe(author)}</a> · <a href="https://creativecommons.org/licenses/${licensePath}/">${license}</a>`).join("<br>")}</p>
  </details>`;
}
const action = (label, key, disabled = false) =>
  `<button class="action" data-action="${key}" ${disabled ? "disabled" : ""}>${label}</button>`;
const choice = (label, key, pressed = false) =>
  `<button class="choice" data-action="${key}" aria-pressed="${pressed}">${label}</button>`;
const heading = (section, title) => `<p class="kicker">${section}</p><h1>${title}</h1>`;
const tabHeading = (title, controls = "") => `<header class="tab-heading"><h1>${title}</h1>${controls}</header>`;
const dialoguePortraits = { vivi: "vivi", "阿浙": "azhe", "阿苏": "asu", "阿沪": "ahu" };
const sprite = (speaker, expression) => `<span class="dialogue-sprite sprite-${dialoguePortraits[speaker]}" data-expression="${expression}" aria-hidden="true"></span>`;
const dialogueText = (text) => safe(text).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
const observerPass = (status) => `<article class="observer-pass" aria-label="见习观察员证">
  <label class="observer-pass-portrait">
    ${/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(record.passAvatar || "") ? `<img src="${record.passAvatar}" alt="">` : ""}
    <input type="file" accept="image/*" aria-label="更换证件头像" data-pass-avatar>
  </label>
  <p class="pass-avatar-error" role="status" hidden></p>
  <div class="observer-pass-info"><strong>${safe(alias)}</strong><span>见习观察员</span></div>
  <footer><span>外星观测局</span><span>${status}</span></footer>
</article>`;

function spoken(speaker, text, expression = "neutral") {
  return `<div class="spoken-line"><div class="spoken-portrait">${sprite(speaker, expression)}</div>
    <div class="dialogue-copy"><strong>${speaker}</strong><p>${dialogueText(text)}</p></div></div>`;
}

function playerReaction(mood = feedback ? "wrong" : "thinking") {
  return `<div class="player-reaction" data-mood="${mood}" aria-hidden="true">
    <span class="dialogue-sprite sprite-player"></span></div>`;
}

const quizFooter = (button) => `<div class="quiz-footer">${notice()}${button}</div>`;
const quizPrompt = (label, title, hint = "", portrait = playerReaction(reportVerified ? "correct" : undefined)) => `<p class="kicker quiz-label"><span class="quiz-label-icon" aria-hidden="true"></span>${label}</p>
  <div class="quiz-character">${portrait}
    <div class="quiz-prompt"><h1>${title}</h1>${hint ? `<p>${hint}</p>` : ""}</div>
  </div>`;

function notice() {
  const lines = [...feedback.matchAll(/(✓\s*)?(vivi|阿浙)：(.*?)(?=\s*(?:vivi|阿浙)：|$)/g)];
  if (!lines.length) return `<p class="feedback" role="status">${safe(feedback)}</p>`;
  return `<div class="group${lines.length > 1 ? " feedback-sequence" : ""}" role="status">${lines.map(([, check, speaker, text]) =>
    spoken(speaker, (check || "") + text, check ? "excited" : "uneasy")).join("")}</div>`;
}

const bossSignal = `<svg class="boss-signal" viewBox="0 0 820 400" aria-hidden="true">
  <rect x="3" y="3" width="814" height="394" rx="68" fill="#060f39" stroke="#252777" stroke-width="5"/>
  <path fill="#544dc0" d="M32 50C51 20 107 12 115 26S78 55 60 74 19 76 32 50ZM733 352C764 340 780 320 791 296S814 288 800 320 773 365 738 373 708 361 733 352Z"/>
  <g fill="none" stroke="#18efce" stroke-width="15" stroke-linecap="round" stroke-linejoin="round">
    <path class="boss-wave" vector-effect="non-scaling-stroke" stroke-width="7" d="M24 205H148C174 205 178 225 198 199S222 160 244 194 268 222 293 165 323 120 346 196 382 325 406 242 455 64 478 90 500 311 527 220 560 157 579 192 603 216 623 207 644 205 672 205H796"/>
  </g>
</svg>`;

function dialogue(lines, title, finalLabel) {
  const [speaker, mark, text] = lines[line];
  const portrait = dialoguePortraits[speaker];
  return `<section class="dialogue-scene" aria-label="${title}">
    <div class="dialogue-meta"><span>${title}</span><span>${line + 1} / ${lines.length}</span>
      ${stage === "briefing" || stage === "landing" ? '<button class="dialogue-skip" data-action="skip-intro">跳过剧情</button>' : ""}</div>
    <div class="dialogue-frame">
      <div class="dialogue-portrait${speaker === "Boss" ? " boss-portrait" : ""}" aria-hidden="true">${speaker === "Boss" ? bossSignal : portrait
        ? sprite(speaker, mark)
        : `<span class="dialogue-signal">${mark}</span>`}</div>
      <div class="dialogue-copy"><strong>${speaker}</strong><p>${dialogueText(text).replaceAll("{{user}}", () => `<b class="dialogue-alias">${safe(alias)}</b>`)}</p></div>
    </div>
    <nav class="register-nav" aria-label="对白翻页">
      <button type="button" data-action="previous-line" aria-label="上一句" ${line === 0 ? "disabled" : ""}>‹</button>
      <button type="button" data-action="line" aria-label="${line === lines.length - 1 ? finalLabel : "下一句"}">›</button>
    </nav>
    </section>`;
}

function localDay() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
}

if (record.completed && !record.learnedDay) saveRecord({ learnedDay: localDay() });

function dailyReviewDue() {
  return Boolean(record.completed && record.learnedDay < localDay() && !record.dailyReviewedDay);
}

const zhejiangCourse = [
  {
    title: "在城市里认植物",
    units: [
      ["在公园找到两棵树", "银杏", "香樟"],
      ["沿湖边走一圈", "垂柳", "荷花"],
      ["在社区闻到花香", "桂花", "栀子"],
      ["去花园找当季的花", "梅", "杜鹃"]
    ]
  },
  {
    title: "走到浙江的郊野",
    units: [
      ["沿湿地栈道找高草", "芦苇", "芦竹"],
      ["去茶山分清两种绿", "茶树", "毛竹"],
      ["沿山路找不同的树叶", "枫香", "青冈"],
      ["在林缘辨认针叶树", "马尾松", "杉木"]
    ]
  }
];

const mapCourse = [...zhejiangCourse,
  { title: "沿江走到海边", units: [["在河口找植物"], ["沿海堤观察"], ["去沙地看低矮植物"], ["完成海岸调查"]] },
  { title: "做一份四季图鉴", units: [["春天找新芽"], ["夏天观察水边"], ["秋天比较叶色"], ["冬天辨认枝条"]] },
  { title: "读懂山林的层次", units: [["认识林下草本"], ["辨认山坡灌木"], ["观察林冠乔木"], ["比较林缘与林内"]] },
  { title: "完成浙江植物调查", units: [["辨认相似叶形"], ["比对花果特征"], ["复核观察记录"], ["整理浙江图鉴"]] }
];
const currentBlock = stagePreview ? 1 : 0;

function routeMap() {
  const completed = Boolean(record.completed);
  return `<div class="route-heading">
      ${heading("地球实习 · 浙江省", "浙江调查地图")}
      <p>${stagePreview ? "进度演示 · 第 2 阶段" : completed ? "等级 1 · 浙江观察员" : "等级 0 · 见习观察员"}</p>
      <div class="route-heading-actions"><p>观察入门 ✓ · 已点亮 ${stagePreview ? zhejiangCourse[0].units.reduce((total, unit) => total + unit.length - 1, 0) : collectedCount()} 株植物</p>
      ${completed && !stagePreview ? '<button type="button" class="route-review-button" data-action="open-practice">去复习</button>' : ""}</div>
    </div>${notice()}
    ${!stagePreview && dailyReviewDue() ? `<div class="group review-call">${spoken("阿苏", "昨天那把扇子还记得不？来，我考你几题。", "excited")}
      ${action("和阿苏一起温故", "daily-review")}</div>` : ""}
    <div class="course-map" aria-label="浙江省植物学习路线">
      ${mapCourse.map((block, blockIndex) => `<section class="course-orbit">
        <button class="orbit-button ${blockIndex === currentBlock ? "orbit-current" : blockIndex < currentBlock ? "orbit-finished" : ""}" data-action="block-${blockIndex}" aria-label="板块 ${blockIndex + 1}，${block.title}，${blockIndex === 0 && !stagePreview ? "进入学习" : blockIndex < currentBlock ? "已完成" : "待开放"}">
          <span class="stage-stack" aria-hidden="true">
          <span class="stage-plate">
            <span class="stage-number">${String(blockIndex + 1).padStart(2, "0")}</span>
            ${blockIndex < currentBlock ? '<span class="stage-finish">FINISH</span>' : ""}
          </span>
          <span class="stage-progress">
            ${block.units.map((_, unitIndex) => `<span class="${blockIndex < currentBlock || (blockIndex === currentBlock && unitIndex === (!stagePreview && record.camphorCompleted ? 1 : 0)) || (!stagePreview && blockIndex === 0 && unitIndex === 0) ? "stage-progress-current" : ""}"></span>`).join("")}
          </span>
          </span>
        </button>
      </section>`).join("")}
    </div>`;
}

const guideEntries = {
  ginkgo: { name: "银杏", scientific: "Ginkgo biloba", family: "银杏科 · 银杏属", form: "落叶乔木",
    photos: [["ginkgo-whole", "整株"], ["ginkgo-leaf", "叶片"]],
    intro: "银杏入秋后叶子常变成金黄色，可以在公园和街道旁观察它的树冠。",
    clue: "叶片像展开的小扇子，多条细叶脉从叶柄向外散开。" },
  camphor: { name: "香樟", scientific: "Cinnamomum camphora", family: "樟科 · 樟属", form: "常绿乔木",
    photos: [["camphor-whole", "整株"], ["camphor-leaf", "枝叶"]],
    intro: "香樟是常绿乔木，平时观察时，可以先看树冠，再走近看叶片。",
    clue: "在叶柄附近找三条明显的粗线。一条在中间，两条向两侧伸开。" },
  maple: { name: "挪威槭", scientific: "Acer platanoides", family: "无患子科 · 槭属", form: "落叶乔木",
    photos: [["maple-tree", "整株"], ["contrast", "叶片"]],
    intro: "挪威槭是落叶乔木，可以把它的叶片和银杏放在一起比较，先看整体轮廓。",
    clue: "叶片像张开的手，叶缘分成几块，末端有明显尖角。" }
};

function guideCover(plant) {
  const { name, photos: [[file]] } = guideEntries[plant];
  return photo(file, name + "整株");
}

const collectedBadge = '<span class="collected-badge" role="img" aria-label="已收录"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8 3 3 7-7"/></svg></span>';
const lockedPlantCover = `<span class="profile-data-missing" aria-hidden="true">
  <svg viewBox="0 0 80 96"><path d="M35 88V66C20 72 7 63 8 51c0-8 4-13 10-16C14 20 25 8 39 9c12-3 23 5 25 16 9 4 13 13 10 22 2 14-10 23-24 20v21z"/></svg>
  <span>?</span>
</span>`;

function guideDetail(plant) {
  const { name, scientific, photos, intro, clue, family, form } = guideEntries[plant];
  const credits = plant === "camphor"
    ? [["Cinnamomum_Camphora.jpg", "整株（缩放）", "Gzzz", "CC BY-SA 4.0", "by-sa/4.0"], fieldGuideDetails.camphor.credits[1]]
    : fieldGuideDetails[plant]?.credits.slice(0, 2);
  return `<article class="plant-entry">
    <header><h2 tabindex="-1">${name}</h2><i>${scientific}</i></header>
    <div class="plant-entry-photos">${photos.map(([file, label]) => `<figure>${photo(file, name + label)}<figcaption>${label}</figcaption></figure>`).join("")}</div>
    <section><h3>植物简介</h3><p>${intro}</p></section>
    <section><h3>辨认线索</h3><p>${clue}</p></section>
    <section><h3>植物小百科</h3><dl><div><dt>学名</dt><dd>${scientific}</dd></div><div><dt>科属</dt><dd>${family}</dd></div><div><dt>生活型</dt><dd>${form}</dd></div></dl></section>
    <footer><a href="https://ppbc.iplant.cn/list21?keyword=${encodeURIComponent(name)}" target="_blank" rel="noopener">PPBC 植物图片</a>
      <a href="https://www.iplant.cn/info/${encodeURIComponent(scientific)}?t=z" target="_blank" rel="noopener">植物智 · 中国植物志</a>
      ${credits ? guidePhotoCredits(credits) : '<small>照片由项目提供</small>'}
    </footer></article>`;
}

function guideResults() {
  const guideCards = [record.collected && "ginkgo", record.camphorCompleted && "camphor", record.mapleCompleted && "maple"].filter(Boolean);
  const visibleCards = guideCards.filter(matchesGuide);
  const featured = guideQuery ? visibleCards[0] : guideCards.includes(guidePlant) ? guidePlant : guideCards[0];
  if (guideQuery && !featured) {
    return spoken("vivi", "滴——本地数据库暂无该物种记录。请前往浙江地图寻找并扫描。");
  }
  const showCamphor = featured === "camphor";
  const showMaple = featured === "maple";
  const plantName = plant => guideEntries[plant]?.name;
  const species = plantName(featured);
  return `${featured ? `<section class="guide-feature" aria-labelledby="guide-feature-title">
        <div class="guide-feature-preview">
        <figure class="guide-card guide-large"><span class="guide-cover">${guideCover(featured)}</span><figcaption>${species}</figcaption></figure>
        <div class="guide-summary"><div class="guide-summary-heading">
          <h2 id="guide-feature-title" tabindex="-1">${species}</h2>
          <span class="guide-detail-label" aria-hidden="true">查看详情 ›</span>
        </div>
          <p class="guide-english-name" lang="en">${showMaple ? "Norway maple" : showCamphor ? "Camphor tree" : "Ginkgo"}</p>
          <p class="guide-categories"><span>乔木</span><span>${showMaple ? "无患子科" : showCamphor ? "樟科" : "裸子植物"}</span></p>
          <div class="guide-trait"><strong>辨认线索</strong><p>${showMaple ? "叶子像张开的手，叶缘分成几块，有明显尖角。" : showCamphor ? "看叶柄附近：一条粗线在中间，两条较长的线向两侧分开。" : "看叶片：像展开的扇子，细线从叶柄向外散开。"}</p></div>
          <p class="guide-observation"><strong>拓展观察</strong><br>${showMaple ? "退远几步看整棵树，记下树冠的轮廓。" : showCamphor ? "近看树干，找找树皮纹路最明显的位置。" : "沿枝条看一看，找找叶柄是从哪里长出来的。"}</p>
          <p class="note guide-taxonomy">${showMaple ? "无患子科 · Acer platanoides" : showCamphor ? "樟科 · Cinnamomum camphora" : "银杏科 · Ginkgo biloba"}</p>
        </div>
        <button type="button" class="guide-feature-open" data-action="open-guide-detail" data-plant="${featured}" aria-label="查看${species}详情"></button>
        </div>
        <details class="guide-more"><summary>更多特征与照片</summary>${showMaple || showCamphor ? fieldGuideGallery(showMaple ? "maple" : "camphor") : `<div class="guide-gallery">${ginkgoParts}${ginkgoSeasonal}</div>`}</details>
      </section>` : ""}
      ${guideQuery ? "" : `<div class="guide-filters" role="group" aria-label="植物类别">
        ${Object.entries(guideCategories).map(([key, label]) => choice(label, `guide-filter-${key}`, guideCategory === key)).join("")}
      </div>
      ${guideCards.length ? `<p id="guide-empty" role="status" ${visibleCards.length ? "hidden" : ""}>没有找到符合条件的植物。</p>
      <div class="guide-grid">${visibleCards.map(plant => `<button class="guide-card" type="button" aria-pressed="${plant === featured}" data-action="select-${plant}">
        <span class="guide-cover">${guideCover(plant)}${collectedBadge}</span>
        <strong>${plantName(plant)} <small>乔木</small></strong>
      </button>`).join("")}</div>` : "<p>完成植物委托后，图鉴会在这里点亮。</p>"} `}`;
}

function savedMistakes() {
  return Array.isArray(record.missedQuestions)
    ? [...new Set(record.missedQuestions.filter(index => Number.isInteger(index) && Object.hasOwn(reportQuestions, index)))]
    : [];
}

function practicePage() {
  const mistakes = savedMistakes();
  return `${tabHeading("特训")}
    ${dailyReviewDue() ? action("和阿苏一起温故", "daily-review") : ""}
    <section class="practice-task">
      <h2>换图挑战</h2><p>用没见过的照片，再认一次学过的植物。</p>
      ${action("开始换图挑战", "photo-practice")}
    </section>
    <section class="practice-task">
      <div class="practice-task-heading"><h2>错题本</h2><span>${mistakes.length} 道</span></div>
      <p>${mistakes.length ? "vivi 已整理好答错的题，重新核查一遍吧。" : "目前没有错题，可以打开 vivi 的报告再练一轮。"}</p>
      ${choice(mistakes.length ? "重练错题" : "复习报告", "report-practice")}
    </section>`;
}

function plantCelebration(title, next, label = "继续学习", showMenu = true) {
  return `<div class="identify-success">
    <div class="identify-confetti" aria-hidden="true">${Array.from({ length: 12 }, (_, index) => `<i style="--angle:${index * 30}deg"></i>`).join("")}</div>
    <div class="identify-result" role="status"><h1>${title}</h1></div>
    ${playerReaction("correct")}
    <div class="challenge-controls group">${action(label, next)}
      ${showMenu ? '<button class="challenge-text-action" type="button" data-action="leave-ginkgo">返回主菜单</button>' : ""}
    </div>
  </div>`;
}

function plantExercise(plant) {
  const questions = plantExercises[plant];
  const [title, options] = questions[plantExerciseIndex];
  return `${quizPrompt(`${plant === "camphor" ? "香樟" : "挪威槭"} · 第 ${plantExerciseIndex + 1} / ${questions.length} 题`, title)}
    <div class="group">${options.map((option, index) => choice(option, `evidence-${index}`, answer === String(index))).join("")}</div>
    ${quizFooter(reportVerified
      ? action(plantExerciseIndex === questions.length - 1 ? "完成学习" : "下一题", `finish-${plant}`)
      : action("确认", `check-${plant}`, !answer))}`;
}

function dailySummary() {
  const claimed = record.lastExperienceDay === localDay();
  const experience = Number(record.experience) || 0;
  const stat = (label, value, icon) => `<div><dt>${label}</dt><dd>
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icon}"/></svg>
    ${value}</dd></div>`;
  return `<section class="daily-summary">
    <div class="daily-summary-hero"><div class="quiz-vivi">${sprite("vivi", "excited")}</div>
      <h1>今日调查完成！</h1><p>银杏、香樟和挪威槭已收进图鉴。</p></div>
    <dl class="daily-summary-stats">
      ${stat("本轮植物", "3 株", "M12 21v-8M12 15C5 15 3 10 3 6c5 0 9 2 9 9Zm0-2c0-5 4-8 9-8 0 5-3 8-9 8Z")}
      ${stat("本轮经验", `+${claimed ? 0 : dailyReward}`, "m13 2-9 12h7l-1 8 10-12h-7z")}
      ${stat("累计经验", experience, "m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z")}
    </dl>
    ${action(claimed ? "返回主菜单" : "领取经验", "claim-daily-experience")}
  </section>`;
}

function render() {
  const challengeOpen = stage === "challenge" && !bookOpen;
  const app = screen.closest(".app");
  app.classList.toggle("briefing-screen", stage === "briefing");
  app.classList.toggle("dialogue-screen", ["briefing", "landing", "visit"].includes(stage) && !bookOpen);
  app.classList.toggle("register-screen", stage === "register" || stage === "intern-pass");
  app.classList.toggle("challenge-screen", challengeOpen);
  const celebration = ["done", "camphor-done", "maple-done"].includes(stage) || (stage === "posture" && answer === "identify-correct");
  app.classList.toggle("daily-review-screen", stage === "report" && reportMode === "daily" && !bookOpen);
  app.classList.toggle("quiz-mode", (celebration || ["posture", "location", "observe", "detail", "report", "review", "camphor", "camphor-leaf", "camphor-question", "maple", "maple-leaf", "maple-question"].includes(stage)) && !bookOpen);
  detailHeader.hidden = !(challengeOpen || bookOpen || guideDetailPlant || stage === "detail" || Object.hasOwn(lessonBack, stage));
  detailTitle.hidden = !bookOpen;
  const showTabs = Boolean((record.trained || record.completed) && stage === "map" && !bookOpen && !guideDetailPlant);
  tabs.hidden = !showTabs;
  for (const button of tabs.querySelectorAll("button")) {
    if (button.dataset.tab === (bookOpen ? "book" : section)) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  }
  screen.closest(".app").classList.toggle("route-home", stage === "map" && section === "home" && !bookOpen);
  progress.hidden = !challengeOpen && (stage === "map" || bookOpen || section !== "home");
  const trainingSteps = ["register", "intern-pass", "briefing", "landing", "posture", "location", "badge"];
  const trainingStep = trainingSteps.indexOf(stage) + 1;
  const trainingStage = trainingStep > 0;
  const progressMax = trainingStage ? trainingSteps.length : 6;
  const progressStep = trainingStage ? trainingStep
    : challengeOpen && section === "practice" ? 0
    : stage === "review" ? steps.challenge : (steps[stage] ?? { maple: 1, "maple-leaf": 2, "maple-question": 4, "maple-done": 6 }[stage]);
  progress.setAttribute("aria-label", trainingStage ? "观察入门进度" : "委托进度");
  progress.setAttribute("aria-valuemax", progressMax);
  progress.setAttribute("aria-valuenow", progressStep);
  progress.firstElementChild.style.width = `${progressStep / progressMax * 100}%`;
  if (bookOpen) {
    screen.innerHTML = `<p class="kicker">调查记录</p>
      ${record.collected ? tree + "<h2>银杏</h2><p>叶片向外展开，形似一把扇子。</p>" : "<p>完成第一份调查报告，就能收录植物。</p>"}
      ${record.collected ? ginkgoParts + ginkgoSeasonal : ""}
      ${record.collected ? `<div class="bubble"><strong>记住这两处</strong><p>叶片下方窄、上方宽，像一把展开的扇子。拿近看，叶子上的细线从叶柄那端向外散开。</p>
      <p class="note guide-source-links">
        <a href="${sources.ginkgoPhotos}" target="_blank" rel="noopener">PPBC 银杏照片</a> ·
        <a href="${sources.ginkgo}" target="_blank" rel="noopener">植物智银杏资料</a>
      </p></div>` : ""}
      <details class="note"><summary>照片来源与许可</summary>
      <p>整株、上下视角、叶片及小枝均为用户提供的图片，保留原图署名。拍摄地点和公开发布授权待确认。</p>
      <p><a href="https://commons.wikimedia.org/wiki/File:Ginkgo_biloba_seeds_Prague_botanical_garden_2.jpg">种子照片：Nefronus</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> · 卡片裁切显示</p>
      <p><a href="https://commons.wikimedia.org/wiki/File:Ginkgo-biloba-male.JPG">小穗照片：Sten Porse</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a> · 卡片裁切显示</p>
      <p><a href="https://commons.wikimedia.org/wiki/File:Ginkgo_biloba_fallen_leaves.jpg">复习：Mycomp</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></p>
      <p><a href="https://commons.wikimedia.org/wiki/File:Acer_platanoides_leaf.jpg">挪威槭对照：Gmihail</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/rs/">CC BY-SA 3.0 RS</a> · 缩放</p></details>
      `;
    addPageNavigation();
    return;
  }
  if (section === "practice" && stage === "map") {
    screen.innerHTML = practicePage();
    return;
  }
  if (section === "book") {
    if (guideDetailPlant) {
      screen.innerHTML = guideDetail(guideDetailPlant);
      return;
    }
    screen.innerHTML = `${tabHeading("植物图鉴", `<div class="guide-search">
        <input id="guide-query" type="search" aria-label="检索已点亮植物" placeholder="搜索植物" value="${safe(guideQuery)}">
        <svg class="guide-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m14.4 14.4 4.1 4.1"/></svg>
      </div>`)}
      <p class="note guide-count">已点亮 ${collectedCount()} 株</p>
      <div id="guide-results" aria-live="polite">${guideResults()}</div>`;
    return;
  }
  if (section === "profile") {
    const soundOn = !record.soundDisabled;
    const plants = [
      ["银杏", record.collected, () => guideCover("ginkgo")],
      ["香樟", record.camphorCompleted, () => guideCover("camphor")],
      ["挪威槭", record.mapleCompleted, () => guideCover("maple")]
    ];
    const collected = collectedCount();
    const portrait = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(record.passAvatar || "")
      ? `<img src="${record.passAvatar}" alt="">`
      : "";
    screen.innerHTML = `${tabHeading("观察员")}
      <section class="profile-pass" aria-label="观察员证">
        <div class="profile-pass-head"><span>外星观测局 · 观察员证</span><strong>等级 ${record.completed ? 1 : 0}</strong></div>
        <div class="profile-identity"><div class="profile-insignia" aria-hidden="true">${portrait}</div>
          <div class="profile-pass-info">
            <h2>${safe(alias || "见习观察员")}</h2>
            <p>${record.completed ? "浙江观察员" : "见习观察员"}</p>
            <dl class="profile-stats"><div><dt>当前地区</dt><dd>中国 · 浙江</dd></div><div><dt>累计经验</dt><dd>${Number(record.experience) || 0} EXP</dd></div></dl>
          </div>
        </div>
      </section>
      <section class="profile-section profile-panel" aria-labelledby="profile-progress-title">
        <h2 id="profile-progress-title">调查进度</h2>
        <div class="profile-progress">
          <div><span class="profile-progress-label">已点亮植物</span><strong class="profile-progress-count">${collected} / ${plants.length} 株</strong></div>
          <progress aria-label="已点亮植物" value="${collected}" max="${plants.length}"></progress>
        </div>
        <div class="profile-achievement"><span class="profile-medal" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="m7 3 2 6m8-6-2 6M7 3h10"/><circle cx="12" cy="15" r="6"/><path d="m10 15 1.5 1.5L14 14"/></svg>
        </span><div><strong>首份调查报告</strong><p>${record.completed ? "已归档" : "完成银杏调查后解锁"}</p></div></div>
      </section>
      <section class="profile-section profile-panel" aria-labelledby="profile-collection-title">
        <div class="profile-section-head"><h2 id="profile-collection-title">植物收藏</h2>
          <button type="button" class="profile-guide-link" data-action="profile-open-guide">打开图鉴 <span aria-hidden="true">›</span></button>
        </div>
        <ul class="profile-collection">
          ${plants.map(([name, unlocked, image]) => `<li class="profile-specimen${unlocked ? "" : " is-locked"}">
            <div class="profile-specimen-frame">
              <div class="profile-collection-cover">${unlocked ? image() : lockedPlantCover}</div>
              <strong class="profile-specimen-name">${unlocked ? name : "数据缺失"}</strong>
            </div>
          </li>`).join("")}
        </ul>
      </section>
      <section class="profile-section"><h2>设置</h2>
        <button type="button" class="profile-row profile-setting" data-action="toggle-sound" role="switch" aria-checked="${soundOn}" aria-label="答题音效">
          <strong>答题音效</strong><span class="profile-switch-state">${soundOn ? "已开启" : "已关闭"}</span><span class="profile-switch" aria-hidden="true"></span>
        </button>
      </section>`;
    return;
  }
  const pages = {
    register: () => `<div class="register-content"><div class="register-intro"><h1>见习观察员报到</h1>
      <div class="quiz-vivi">${sprite("vivi", "neutral")}</div></div>
      <form id="register-form" class="group"><label for="alias">观察员代号</label><input id="alias" name="alias" maxlength="16" required placeholder="输入你的代号" value="${safe(alias)}">
      <button class="action" type="submit">报到</button></form></div>
      <nav class="register-nav" aria-label="报到步骤"><button type="button" aria-label="上一步" disabled>‹</button><button type="submit" form="register-form" aria-label="下一步">›</button></nav>`,
    "intern-pass": () => `<div class="register-content register-pass-content">
      ${record.passActivated
        ? `<div class="pass-mount"><span class="pass-lanyard" aria-hidden="true"></span>${observerPass("已激活")}</div>`
        : observerPass("待激活")}
      ${record.passActivated ? "" : action("激活", "activate-pass")}</div>
      <nav class="register-nav" aria-label="报到步骤"><button type="button" data-action="back-to-register" aria-label="上一步">‹</button><button type="button" data-action="start-briefing" aria-label="下一步">›</button></nav>`,
    briefing: () => dialogue(briefing, "观测局通讯", "降落浙江"),
    landing: () => dialogue(landing, "浙江公园 · 飞船降落", "去看整株"),
    posture: () => answer === "identify-correct" ? plantCelebration("认对了，是银杏！", "continue-ginkgo") : `<div class="posture-options group">
      ${quizPrompt("整株观察", ["identify", "identify-retry"].includes(answer) ? "这是什么植物？" : "这株植物是——", answer === "identify-retry" ? feedback : answer === "identify" ? "" : "看看整棵树朝哪个方向长。", playerReaction(answer === "direction" ? "correct" : answer === "identify-retry" ? "wrong" : "thinking"))}
      ${tree}
      ${["identify", "identify-retry"].includes(answer)
        ? identifyQuestion.options.map((option, index) => choice(option, index === identifyQuestion.correct ? "identify-ginkgo" : "identify-other")).join("")
        : answer === "hesitate" || answer === "direction"
          ? notice()
          : choice("往上冲", "direction") + choice("往外铺", "direction") + choice("先看看再说", "hesitate")}</div>`,
    location: () => `<div class="location-observation group">
      <button class="tile sample photo-panel" data-action="badge" aria-label="看完枝叶，继续查看观察员证">${ginkgoPhoto("up")}</button>
      ${spoken("阿浙", "顺着**枝条**往上看，就能看到上方的**叶子**。看完点一下照片，我们继续。")}
      ${choice("翻回看整株照片", "whole")}</div>`,
    badge: () => `${observerPass("已激活")}
      <p>本次观察：整株姿态与局部位置</p><p>下一件事：第一份正式委托</p>
      ${spoken("阿浙", "**先看整株**，再看**局部**在哪儿。名字可以后记，位置不能错。")}
      ${spoken("vivi", "根据刚才的证据，暂时降级为「疑似植物」。暂时。", "uneasy")}
      ${action("去看第一份委托", "map")}`,
    map: routeMap,
    camphor: () => `${heading("在公园找到两棵树", "认识香樟")}
      <div class="panel photo-panel">${photo("camphor-tree", "香樟整株实拍")}</div>
      ${spoken("阿浙", "远看先看**树冠**，走近再看**叶脉**。来找叶子上的**三条粗线**。")}${action("查看叶片", "camphor-leaf")}`,
    "camphor-leaf": () => `${heading("观察台 · 局部", "找叶子上的三条粗线")}
      <div class="panel photo-panel">${photo("camphor-leaf", "香樟叶片实拍")}</div>
      ${spoken("阿浙", "**一条粗线在中间**，另外两条从靠近**叶柄**的地方向两边伸开。认香樟时，可以先找这个线索。")}
      ${action("开始练习", "camphor-question")}${camphorCredits()}`,
    "camphor-question": () => plantExercise("camphor"),
    "camphor-done": () => plantCelebration("香樟已点亮！", "maple"),
    "maple-done": dailySummary,
    maple: () => `${heading("第 3 / 3 种 · 看照片", "认识挪威槭")}
      <div class="panel photo-panel">${mapleWholePhoto()}</div>
      ${spoken("阿浙", "先看看整棵树和树冠的轮廓。一会儿我们再靠近，看叶片有哪些特征。")}
      <p class="note"><a href="https://commons.wikimedia.org/wiki/File:Acer_platanoides_in_autumn.jpg">整株照片：Tiia Monto · CC BY-SA 3.0</a></p>
      ${action("看局部", "maple-leaf")}`,
    "maple-leaf": () => `${heading("局部观察", "找叶缘的尖角")}
      <div class="panel photo-panel maple-detail">${photo("contrast", "挪威槭叶缘的尖裂片")}</div>
      ${spoken("阿浙", "从叶片中央往外看，叶缘分成几块，末端有明显的**尖角**。")}
      <p class="note"><a href="https://commons.wikimedia.org/wiki/File:Acer_platanoides_leaf.jpg">照片：Gmihail · CC BY-SA 3.0 RS · 局部放大</a></p>
      ${action("开始答题", "maple-question")}`,
    "maple-question": () => plantExercise("maple"),
    observe: () => `${heading("观察台", "认识银杏")}
      <div class="panel photo-panel">${ginkgoPhoto(view)}</div>
      <div class="view-options">${choice("看整棵树", "view-whole", view === "whole")}
      ${choice("向下看", "view-down", view === "down")}
      ${choice("向上看", "view-up", view === "up")}</div>
      ${spoken("阿浙", "先从远处看**整棵树**，再走近看看它的**叶片**。")}
      ${action("查看叶片特写", "detail")}`,
    detail: () => `${heading("观察台 · 局部", "从枝条找到扇形叶")}
      ${ginkgoParts}${spoken("阿浙", "沿着**小枝**找到**叶柄**，再看叶片怎样向两侧展开，像一把**扇子**。再看看枝条和叶片是在哪里接上的。")}
      <details class="plant-notes"><summary>其他季节还能看什么？</summary>${ginkgoSeasonal}</details>
      ${action("继续", "offer-challenge")}`,
    report: () => {
      const question = reportQuestions[reportQueue[reportIndex]];
      const label = { lesson: "提交报告", mistakes: "本轮错题温故", daily: "阿苏的次日温故", practice: "vivi 复习报告" }[reportMode];
      const portrait = reportMode === "practice"
        ? `<div class="quiz-vivi" data-picked="${answer !== ""}">${sprite("vivi", reportVerified ? "excited" : feedback ? "uneasy" : "neutral")}</div>`
        : undefined;
      return `${quizPrompt(`${label} · 第 ${reportIndex + 1} / ${reportQueue.length} 题`, question.title, "", portrait)}
        ${reportQueue[reportIndex] === identifyQuestionIndex ? tree : ""}
        <div class="group">${question.options.map((option, index) =>
          choice(option, `evidence-${index}`, answer === String(index))).join("")}</div>
        ${[2, 3].includes(reportQueue[reportIndex]) && !reportVerified ? `<details class="plant-notes"><summary>回看季节特征</summary>${ginkgoSeasonal}</details>` : ""}
        ${quizFooter(reportVerified
          ? action(reportIndex === reportQueue.length - 1 ? "完成本轮" : "下一题", "next-report")
          : action("核查报告", "check-report", !answer))}`;
    },
    refresher: () => `${heading("复习完成", "银杏特征复习完成")}
      ${spoken(reportMode === "daily" ? "阿苏" : "vivi", "下次看到那片**扇形叶**，你自己也能认出来。", "excited")}
      ${action(section === "practice" ? "回复习页" : "回浙江地图", "map")}`,
    visit: () => dialogue(visitors, "串门 · 阿苏与阿沪", "看新图"),
    challenge: () => `<div class="challenge-scene">
      <div class="challenge-bubble">
        <h1>${section === "practice" ? "换图挑战开启！" : "要试试进阶挑战吗？"}</h1>
        <p>${section === "practice" ? "换张照片，看看你还认不认得银杏。" : "试试看图辨认、判断和公园里的观察题。"}</p>
      </div>
      ${playerReaction("correct")}
    </div>
    <div class="challenge-controls group">${action(section === "practice" ? "继续" : "开始进阶挑战", "start-challenge")}
      ${section === "practice" ? "" : '<button class="challenge-text-action" type="button" data-action="report">继续基础学习</button>'}</div>`,
    review: () => `${quizPrompt("换图复习", "哪张图是银杏？", "找找像扇子一样展开的叶片。")}
      <div class="pair"><button class="tile sample" data-action="review-wrong" aria-pressed="${answer === "wrong"}" aria-label="图一，叶缘有明显尖裂片">
      ${photo("contrast", "对照叶片实拍")}图一</button>
      <button class="tile sample" data-action="review-correct" aria-pressed="${answer === "correct"}" aria-label="图二，扇形轮廓">
      ${photo("review", "不同角度的银杏叶实拍")}图二</button></div>
      ${quizFooter(reportVerified ? action(section === "practice" ? "完成复习" : "继续答题", "finish-review") : action("确认", "check-review", !answer))}`,
    done: () => plantCelebration("银杏已点亮！", "camphor")
  };
  screen.innerHTML = pages[stage]();
  if (stage !== "map" && !celebration && !screen.querySelector(".register-nav")) addPageNavigation();
}

function addPageNavigation() {
  const canContinue = !bookOpen && (stage === "location" || screen.querySelector(".action:not(:disabled)"));
  screen.insertAdjacentHTML("beforeend", `<nav class="register-nav lesson-navigation" aria-label="页面导航">
    <button type="button" data-action="page-previous" aria-label="上一页">‹</button>
    <button type="button" data-action="page-next" aria-label="下一页" ${canContinue ? "" : "disabled"}>›</button>
  </nav>`);
}

function go(next) {
  stage = next;
  reportVerified = false;
  answer = "";
  feedback = "";
  render();
  window.scrollTo(0, 0);
  const target = screen.querySelector("h1, .bubble, .dialogue-copy");
  if (target) {
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
}

function startLessonReport(includeAdvanced = false) {
  reportMode = "lesson";
  reportQueue = reportQuestions.slice(0, includeAdvanced ? identifyQuestionIndex : basicReportCount).map((_, index) => index);
  reportIndex = 0;
  missedQuestions = new Set();
  roundMisses = new Set();
  go("report");
}

function finishLesson() {
  saveRecord({ completed: true, reviewMistake, learnedDay: record.learnedDay || localDay(),
    missedQuestions: [...new Set([...(Array.isArray(record.missedQuestions) ? record.missedQuestions : []), ...missedQuestions, ...(reviewMistake ? [0] : [])])] });
  go("done");
}

function openBook() {
  bookOpen = true;
  render();
  window.scrollTo(0, 0);
  detailTitle.tabIndex = -1;
  detailTitle.focus();
}

backButton.addEventListener("click", () => {
  if (guideDetailPlant) {
    guideDetailPlant = undefined;
    render();
    window.scrollTo(0, guideScrollTop);
    screen.querySelector(".guide-feature-open")?.focus({ preventScroll: true });
  } else if (bookOpen) {
    bookOpen = false;
    render();
    window.scrollTo(0, 0);
  } else if (stage === "review") {
    go("challenge");
  } else if (stage === "challenge") {
    if (section === "practice") return go("map");
    go("detail");
  } else if (section === "practice" && stage === "report") {
    go("map");
  } else if (stage === "detail") {
    go(detailReturn);
  } else if (Object.hasOwn(lessonBack, stage)) {
    if (stage === "report" && reportMode === "daily") return go("map");
    go(lessonBack[stage]);
  }
});
tabs.addEventListener("click", (event) => {
  const next = event.target.closest("[data-tab]")?.dataset.tab;
  if (!next || !(record.trained || record.completed)) return;
  section = next;
  bookOpen = false;
  go("map");
});
screen.addEventListener("error", (event) => {
  const image = event.target;
  if (!image.matches?.(".plant-photo")) return;
  const url = new URL(image.src);
  const attempts = Number(image.dataset.imageRetries || 0);
  if (!["http:", "https:"].includes(url.protocol) || attempts >= 2) {
    image.dataset.imageFailed = "";
    return;
  }
  image.dataset.imageRetries = String(attempts + 1);
  window.setTimeout(() => {
    if (!image.isConnected) return;
    url.searchParams.set("retry", String(Date.now()));
    image.src = url.href;
  }, 1000);
}, true);

screen.addEventListener("change", async (event) => {
  const input = event.target;
  if (!input.matches("[data-pass-avatar]") || !input.files[0]) return;
  try {
    const image = await createImageBitmap(input.files[0]);
    const size = Math.min(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(size, 512);
    canvas.getContext("2d").drawImage(image, (image.width - size) / 2, (image.height - size) / 2,
      size, size, 0, 0, canvas.width, canvas.height);
    image.close();
    if (!input.isConnected) return;
    saveRecord({ passAvatar: canvas.toDataURL("image/jpeg", .86) });
    render();
    screen.querySelector("[data-pass-avatar]")?.focus();
  } catch {
    if (!input.isConnected) return;
    input.value = "";
    const message = screen.querySelector(".pass-avatar-error");
    message.hidden = false;
    message.textContent = "无法读取这张照片，请试试 JPG 或 PNG。";
  }
});

screen.addEventListener("submit", (event) => {
  if (event.target.method === "dialog") return;
  event.preventDefault();
  const input = event.target.elements.alias;
  alias = input.value.trim();
  if (!alias) {
    input.setCustomValidity("请输入观察员代号。");
    input.reportValidity();
    return;
  }
  saveRecord({ alias });
  line = 0;
  go("intern-pass");
});
function updateGuideSearch(event) {
  if (event.target.id !== "guide-query") return;
  const query = event.target.value.trim();
  if (query === guideQuery) return;
  guideQuery = query;
  screen.querySelector("#guide-results").innerHTML = guideResults();
}

screen.addEventListener("compositionend", updateGuideSearch);
screen.addEventListener("input", (event) => {
  if (!event.isComposing) updateGuideSearch(event);
  if (event.target.id === "alias") event.target.setCustomValidity("");
});
screen.closest(".app").addEventListener("click", (event) => {
  if (event.target.closest("button, a, input, label, select, textarea, summary")) return;
  if (window.getSelection()?.toString()) return;
  screen.querySelector('.dialogue-scene [data-action="line"]')?.click();
});

screen.addEventListener("click", (event) => {
  const control = event.target.closest("[data-action]");
  const key = control?.dataset.action;
  if (!key) {
    if (stage === "intern-pass" && record.passActivated && !event.target.closest(".observer-pass, .register-nav")) {
      go("briefing");
    }
    return;
  }
  if (key.startsWith("guide-filter-")) {
    guideCategory = key.slice(13);
    render();
    screen.querySelector(`[data-action="${key}"]`).focus({ preventScroll: true });
    return;
  }
  if (key.startsWith("block-")) {
    const index = Number(key.slice(6));
    if (index === 0 && !stagePreview && !record.completed) {
      line = 0;
      reviewMistake = false;
      view = "whole";
      return go("observe");
    }
    if (index === 0 && !stagePreview && !record.camphorCompleted) return go("camphor");
    if (index === 0 && !stagePreview && !record.mapleCompleted) return go("maple");
    feedback = index === 0 && !stagePreview ? "下一课「垂柳」暂未开放。" : "这一阶段的下一课暂未开放。";
    render();
    screen.querySelector(`[data-action="${key}"]`)?.focus({ preventScroll: true });
    return;
  } else if (key.startsWith("view-")) {
    view = key.slice(5);
  } else if (key.startsWith("evidence-") || key.startsWith("review-")) {
    if (reportVerified) return;
    answer = key.split("-")[1];
    feedback = "";
  } else {
    switch (key) {
      case "back-to-register":
        return go("register");
      case "start-briefing":
        return go("briefing");
      case "activate-pass":
        saveRecord({ passActivated: true });
        render();
        screen.querySelector(".pass-mount")?.classList.add("pass-mount-enter");
        screen.querySelector('[data-action="start-briefing"]')?.focus();
        return;
      case "open-practice":
        section = "practice";
        return go("map");
      case "camphor-leaf":
        return go("camphor-leaf");
      case "camphor-question":
      case "maple-question":
        plantExerciseIndex = 0;
        return go(key);
      case "check-camphor":
      case "check-maple": {
        const [, , correct, hint] = plantExercises[key.slice(6)][plantExerciseIndex];
        reportVerified = answer === String(correct);
        feedback = reportVerified ? `✓ ${hint}` : hint;
        break;
      }
      case "finish-camphor":
      case "finish-maple": {
        if (!reportVerified) return;
        const plant = key.slice(7);
        if (++plantExerciseIndex < plantExercises[plant].length) return go(`${plant}-question`);
        saveRecord({ [`${plant}Completed`]: true });
        return go(`${plant}-done`);
      }
      case "maple":
      case "camphor":
      case "maple-leaf":
        return go(key);
      case "claim-daily-experience":
        if (stage !== "maple-done") return;
        if (record.lastExperienceDay !== localDay()) {
          saveRecord({ lastExperienceDay: localDay(), experience: (Number(record.experience) || 0) + dailyReward });
        }
        return go("map");
      case "start":
        if (stage !== "map") return;
        line = 0;
        reviewMistake = false;
        view = "whole";
        return go("observe");
      case "previous-line":
        line = Math.max(0, line - 1);
        break;
      case "line": {
        if (stage === "briefing" && ++line === briefing.length) {
          line = 0;
          return go("landing");
        }
        if (stage === "landing" && ++line === landing.length) return go("posture");
        if (stage === "visit" && ++line === visitors.length) return finishLesson();
        break;
      }
      case "skip-intro":
        line = 0;
        return go("posture");
      case "hesitate": {
        answer = "hesitate";
        feedback = "vivi：谨慎。我欣赏。但你还是得选一个。阿浙：它难得说句人话。";
        render();
        const sequence = screen.querySelector(".feedback-sequence");
        setTimeout(() => {
          if (!sequence?.isConnected || stage !== "posture") return;
          answer = "identify";
          feedback = "";
          render();
          screen.querySelector('[data-action="identify-ginkgo"]')?.focus({ preventScroll: true });
        }, 2600);
        return;
      }
      case "identify-ginkgo":
        answer = "identify-correct";
        feedback = "";
        playFeedback();
        break;
      case "continue-ginkgo":
        saveRecord({ trained: true, alias });
        detailReturn = "observe";
        return go("detail");
      case "leave-ginkgo":
        saveRecord({ trained: true, alias });
        section = "home";
        return go("map");
      case "page-previous":
        if (bookOpen) {
          backButton.click();
          return;
        }
        if (stage === "posture") {
          if (answer === "identify-correct") return go("posture");
          line = landing.length - 1;
          return go("landing");
        }
        if (stage === "location") return go("posture");
        if (stage === "badge") return go("location");
        backButton.click();
        return;
      case "page-next":
        screen.querySelector(stage === "location" ? '[data-action="badge"]' : ".action:not(:disabled)")?.click();
        return;
      case "identify-other":
        answer = "identify-retry";
        feedback = identifyQuestion.hint;
        saveRecord({ missedQuestions: [...new Set([...savedMistakes(), identifyQuestionIndex])] });
        break;
      case "direction":
        if (answer === "direction") return;
        answer = "direction";
        feedback = "✓ 阿浙：对，先记它站在这儿的样子。方向比名字好记。";
        playFeedback();
        setTimeout(() => { if (stage === "posture") go("location"); }, 1100);
        break;
      case "whole":
        return go("posture");
      case "badge":
        saveRecord({ trained: true, alias });
        return go("badge");
      case "map":
        return go("map");
      case "detail":
        detailReturn = "observe";
        return go("detail");
      case "offer-challenge":
        reviewMistake = false;
        return go("challenge");
      case "report":
        return startLessonReport();
      case "open-guide-detail":
        guideScrollTop = window.scrollY;
        guideDetailPlant = control.dataset.plant;
        render();
        window.scrollTo(0, 0);
        screen.querySelector(".plant-entry h2").focus({ preventScroll: true });
        return;
      case "select-ginkgo":
      case "select-camphor":
      case "select-maple":
        guidePlant = key.slice(7);
        render();
        screen.querySelector("#guide-feature-title")?.focus();
        return;
      case "toggle-sound":
        saveRecord({ soundDisabled: !record.soundDisabled });
        break;
      case "profile-open-guide":
        section = "book";
        return go("map");
      case "photo-practice":
        reportMode = "practice";
        return go("challenge");
      case "start-challenge":
        return go("review");
      case "report-practice": {
        const prior = savedMistakes();
        reportMode = "practice";
        reportQueue = prior.length ? prior : reportQuestions.map((_, index) => index);
        reportIndex = 0;
        roundMisses = new Set();
        return go("report");
      }
      case "daily-review": {
        if (!dailyReviewDue()) return;
        const prior = savedMistakes();
        reportMode = "daily";
        reportQueue = [...new Set([...prior, 0, 2])];
        reportIndex = 0;
        roundMisses = new Set();
        return go("report");
      }
      case "check-report":
        reportVerified = answer === String(reportQuestions[reportQueue[reportIndex]].correct);
        if (!reportVerified) {
          roundMisses.add(reportQueue[reportIndex]);
          if (reportMode !== "daily") missedQuestions.add(reportQueue[reportIndex]);
        }
        feedback = reportVerified
          ? `✓ ${reportQuestions[reportQueue[reportIndex]].explanation}`
          : reportQuestions[reportQueue[reportIndex]].hint;
        break;
      case "next-report":
        if (!reportVerified) return;
        if (reportIndex < reportQueue.length - 1) {
          reportIndex += 1;
          return go("report");
        }
        if (roundMisses.size) {
          if (reportMode === "lesson") reportMode = "mistakes";
          reportQueue = [...roundMisses];
          roundMisses = new Set();
          reportIndex = 0;
          return go("report");
        }
        if (reportMode === "daily") {
          saveRecord({ dailyReviewedDay: localDay() });
          return go("refresher");
        }
        if (reportMode === "practice") return go("refresher");
        saveRecord({ collected: true });
        line = 0;
        return go("visit");
      case "check-review":
        if (answer !== "correct") {
          reviewMistake = true;
          feedback = "再比较一下。扇形从叶柄那端向外展开，另一张的叶缘有明显尖裂片。";
          break;
        }
        reportVerified = true;
        feedback = "✓ 认对了。图二的银杏叶像一把把展开的小扇子。";
        break;
      case "finish-review":
        if (!reportVerified) return;
        if (section === "practice") return go("refresher");
        return startLessonReport(true);
      case "book":
        return openBook();
      case "reset":
        reviewMistake = false;
        return go("map");
    }
  }
  render();
  screen.querySelector(`[data-action="${key}"]`)?.focus({ preventScroll: true });
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && stage === "map" && section === "home" && !bookOpen) render();
});

render();
