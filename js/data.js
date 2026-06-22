/* ============================================================
   Shoulder Flow — 臨床資料
   來源：使用者 Heptabase 肩部筆記（UpToDate / AAFP / Jacobson US 等）
   本檔為純資料，由 app.js 渲染。
   ============================================================ */

/* ---------- 問診流程：四步驟邏輯 ---------- */
const APPROACH = {
  title: "四步驟診斷邏輯 (UpToDate)",
  steps: [
    { n: 1, name: "創傷 vs. 非創傷", detail: "有明確創傷史 → 先用理學檢查＋X光排除骨折（鎖骨、近端肱骨）、盂肱關節脫位、AC joint 損傷。X光正常但嚴重痛到抬不起手 → 高度懷疑急性旋轉肌袖撕裂。" },
    { n: 2, name: "外在/轉移 vs. 內在", detail: "外在痛特徵：難定位、肩部活動不會改變疼痛、外觀與活動度正常對稱。常見外在：頸椎神經根病變、心肌缺血、肝膽（右肩）、脾/腹出血（左肩 Kehr sign）、Pancoast tumor。" },
    { n: 3, name: "盂肱關節內 vs. 關節外", detail: "關節外（AC joint / scapulothoracic / biceps groove）：能找到明確壓痛點，被動盂肱 ROM 通常正常。關節內：整體疼痛無力，或主/被動 ROM 異常。" },
    { n: 4, name: "鑑別盂肱病灶", detail: "夾擠/RC 病變：過頭痛、抗阻外轉外展痛。RC 撕裂：>40 歲、抗阻明顯無力、Drop arm。五十肩：主動＋被動 ROM 皆受限、常合併 DM。盂肱關節炎：ROM 受限、X光關節間隙狹窄。不穩定：年輕、Sulcus/Apprehension 陽性。" }
  ]
};

/* ---------- 問診面板選項（驅動即時建議） ---------- */
const HISTORY = {
  questions: [
    {
      id: "trauma", label: "有明確創傷史嗎？（跌倒、撞擊、脫臼）", type: "single",
      options: [ {v:"yes", t:"有外傷"}, {v:"no", t:"無外傷 / 漸進"} ]
    },
    {
      id: "location", label: "主要疼痛位置？（可複選）", type: "multi",
      options: [
        {v:"anterolateral", t:"前外側 (最常見)"},
        {v:"superior", t:"上方 (肩頂)"},
        {v:"posterior", t:"後方"},
        {v:"poorly", t:"定位不明 / 深處"}
      ]
    },
    {
      id: "age", label: "年齡層？", type: "single",
      options: [ {v:"young", t:"< 40 歲"}, {v:"old", t:"≥ 40 歲"} ]
    },
    {
      id: "radiate", label: "疼痛是否竄過手肘、延伸到手部？", type: "single",
      options: [ {v:"yes", t:"會過手肘 / 手麻"}, {v:"no", t:"不過手肘"} ]
    },
    {
      id: "nightpain", label: "夜間痛 / 無法側睡患側？", type: "single",
      options: [ {v:"yes", t:"有夜間痛"}, {v:"no", t:"無"} ]
    },
    {
      id: "redflags", label: "紅旗症狀？（可複選）", type: "multi", danger: true,
      options: [
        {v:"fever", t:"發燒 / 紅腫熱痛"},
        {v:"weightloss", t:"體重減輕 / 倦怠"},
        {v:"cancer", t:"癌症病史"},
        {v:"neuro", t:"神經學症狀 / Horner"},
        {v:"cardiac", t:"胸悶 / 呼吸困難"},
        {v:"bilateral", t:"雙側僵硬痛 (疑 PMR/RA)"}
      ]
    }
  ]
};

/* 建議規則：依問診組合產出 chips。每條 rule: when(state)->bool, 輸出物件 */
const RULES = [
  // 紅旗
  { test: s => s.redflags && s.redflags.length, kind:"danger",
    msg: s => "⚠️ 出現紅旗症狀，先排除非肌肉骨骼病因（感染 / 腫瘤 / 心因 / 風濕）。詳見「紅旗」分頁。",
    jump: "redflags" },
  // 轉移痛
  { test: s => s.radiate==="yes", kind:"warn",
    msg: () => "痛竄過手肘 / 手麻 → 高度懷疑頸椎神經根病變（外在轉移痛）。先做頸部理學檢查（Spurling）與神經學評估，別只查肩膀。",
    modules: [] },
  // 外傷
  { test: s => s.trauma==="yes", kind:"info",
    msg: () => "有外傷 → 先排除骨折 / 脫位 / AC 損傷。建議拍創傷三視角（True AP + Scapular Y + Axillary lateral）。",
    modules: ["m4"], xray:["trauma"] },
  { test: s => s.trauma==="yes" && s.age==="young", kind:"info",
    msg: () => "年輕 + 外傷 → 前向不穩定 / 脫位機率高（<20 歲初次脫位再發 80-90%）。做不穩定模組。",
    modules:["m4"] },
  // 位置
  { test: s => s.location && s.location.includes("anterolateral"), kind:"info",
    msg: () => "前外側痛（最常見）→ 夾擠、旋轉肌袖病變/撕裂、五十肩。先測 ROM（區分五十肩），再做夾擠＋旋轉肌模組。",
    modules:["m1","m2","m3"] },
  { test: s => s.location && s.location.includes("superior"), kind:"info",
    msg: () => "上方（肩頂）痛 → 強烈指向 AC joint。做 cross-arm adduction 與 O'Brien；X光加 Zanca view。",
    modules:["m5"], xray:["ac"] },
  { test: s => s.location && s.location.includes("posterior"), kind:"info",
    msg: () => "後方痛 → 棘下肌/小圓肌病變，但更常是頸椎轉移痛。查 ER lag / Hornblower，並評估頸椎。",
    modules:["m3"] },
  { test: s => s.location && s.location.includes("poorly"), kind:"info",
    msg: () => "定位不明 / 深處 → 關節炎、巨大旋轉肌撕裂、五十肩，也可能神經壓迫或內臟轉移。放寬鑑別。",
    modules:["m1","m3"] },
  // 年齡
  { test: s => s.age==="young" && s.trauma!=="yes", kind:"info",
    msg: () => "< 40 歲非外傷 → 過度使用、AC 扭傷、不穩定。重點做不穩定與夾擠模組。",
    modules:["m2","m4"] },
  { test: s => s.age==="old", kind:"info",
    msg: () => "≥ 40 歲 → 旋轉肌袖病變/撕裂、肩峰下滑囊炎、五十肩、退化性關節炎為主。",
    modules:["m1","m2","m3"] },
  // 夜間痛
  { test: s => s.nightpain==="yes", kind:"warn",
    msg: () => "夜間痛 / 無法側睡患側 → 暗示滑囊嚴重發炎或已有肌腱撕裂（也是五十肩疼痛期特徵）。先用 ROM 區分五十肩。",
    modules:["m1","m3"] }
];

/* ---------- PE 模組（依檢查順序） ---------- */
const PE_MODULES = [
  {
    id:"m1", title:"模組一：基礎 ROM 與肩胛骨控制",
    intro:"先看頸部與外觀（排除頸椎、看 winging / atrophy）。測主動＋被動 ROM：若各方向（尤其外轉）主被動都像卡死推不動 → 高度懷疑五十肩，此時不需硬做其他特殊測試。肩胛骨控制不良 (scapular dyskinesis) 常是夾擠的根本原因。",
    tests:[
      { name:"Scapular Push-off Test (推牆測試)", target:"前鋸肌 / 肩胛穩定度",
        how:"病患雙手推牆，模擬站立式伏地挺身。",
        pos:"肩胛骨翼狀突出 (Winging) → 前鋸肌無力或長胸神經受損。",
        yt:"JbOMAwlaVcM" },
      { name:"Scapular Repositioning Test (肩胛復位)", target:"確認肩胛異常是否為痛/無力主因",
        how:"醫師將肩胛骨壓平固定在肋骨上，再請病患做 empty can test。",
        pos:"固定後疼痛消失/減輕 → 肩胛位置/控制對疼痛或力量有貢獻；但 RC pathology 仍可能同時存在。",
        img:"scapular_reposition.png", yt:"tyxDTbVn_gg" },
      { name:"Scapular Assistance Test (肩胛輔助)", target:"確認肩胛異常是否造成夾擠",
        how:"醫師一手推肩胛下角幫助上轉、另一手壓上緣幫助後傾，病患同時抬手。",
        pos:"輔助後夾擠疼痛減輕 → 肩胛上轉不足是夾擠主因；但 RC pathology 仍可能同時存在。",
        img:"scapular_assist.png", yt:"pfXdmXL9ouM" }
    ]
  },
  {
    id:"m2", title:"模組二：夾擠症候群",
    intro:"若被動 ROM 正常、但主動舉起會痛 → 進入夾擠測試。原理都是用特定擺位刻意壓縮肩峰下空間誘發疼痛。",
    tests:[
      { name:"Neer's Test", target:"External / subacromial（肩峰前 1/3 + 喙肩韌帶）",
        how:"手臂完全內轉（大拇指朝下），醫師被動將手臂向前上方高舉到底。",
        pos:"誘發病患熟悉的肩痛。",
        acc:"敏感度 59-72%、特異度 60%。單一測試價值偏弱。",
        img:"neer.png", yt:"bXA8cblZUok" },
      { name:"Hawkins-Kennedy Test", target:"External / subacromial（喙肩弓下）",
        how:"坐姿，手臂前舉 90°、輕放在醫師手臂上，醫師施加被動內轉 (IR)。",
        pos:"誘發疼痛。Internal impingement 時此測試為陰性。",
        acc:"敏感度 72-80%、特異度 56-66%。敏感度高，好的篩檢工具。",
        img:"hawkins.png", yt:"6GkKB2oXi3o" },
      { name:"Empty Can (Jobe)", target:"棘上肌 (Supraspinatus)",
        how:"肩胛平面外展 90°、極度內轉（大拇指朝下），抗阻力下壓。",
        pos:"無力 (Weakness) 或疼痛。單純痛不一定準，出現「無力」才是撕裂強烈指標。",
        acc:"敏感度 44-74%、特異度 30-90%（診斷全層撕裂時特異度較高）。",
        img:"emptycan.png", yt:"5BjDQ-jcBek" },
      { name:"Internal Impingement Test", target:"Internal（後上關節唇/關節面）",
        how:"仰躺，肩外展 90° + 極度外轉 (Lay-back)，模擬投擲晚期準備。",
        pos:"誘發後側/後上方深處疼痛。（若是脫臼恐懼感 → 前向不穩定，需區分）",
        img:"internal_imp2.png", yt:"oMxUGcHpg-Q" },
      { name:"Subcoracoid Impingement Test", target:"Subcoracoid（喙突與小結節間）",
        how:"穩定肩胛，手臂 Flexion 120-130° + 跨胸內收 + 內轉 (IR)。",
        pos:"誘發前側疼痛 → 肩胛下肌腱在喙突下方被磨損。",
        img:"subcoracoid.png", yt:"jk1k2X8-y-Q" }
    ]
  },
  {
    id:"m3", title:"模組三：旋轉肌袖病變與撕裂",
    intro:"若夾擠陽性且伴隨明顯無力 → 依四條肌腱 (SITS) 定位。重點：出現「無力」比單純「痛」更指向撕裂。",
    rule:"🌟 AAFP 法則：Hawkins(+) ＋ Empty can 無力 ＋ 外轉無力 三者皆中 → 旋轉肌袖撕裂機率高達 98%。",
    tests:[
      { name:"Active Painful Arc (主動疼痛弧)", target:"棘上肌",
        how:"病患在肩胛平面主動外展。",
        pos:"外展 60°–120° 之間痛、過此角度減輕（與 Neer 被動測試不同）。",
        yt:"engHP9OA92U" },
      { name:"Drop Arm Test", target:"棘上肌 (±棘下肌)",
        how:"被動外展到 180°，請病患自己慢慢放下。",
        pos:"約 90° 突然不受控掉落 → 大型全層撕裂。特異度高。",
        acc:"Sens 10-73% / Spec 77-98%（Miller 2008：73%/77%）。陽性較有幫助，陰性不能排除。",
        img:"droparm.png", yt:"JXgRBeqToik" },
      { name:"ER Lag Sign / Drop Sign", target:"棘下肌 (Infraspinatus)",
        how:"手肘 90°、貼軀幹或外展 90°，醫師帶到極限外轉、退回 5° 後放手。",
        pos:"無法維持、手往內回彈 (Lag > 5°) → 棘下肌全層撕裂特異度高 (98%)。",
        acc:"Sens 46-98% / Spec 72-98%（Castoldi 2009：56%/98%）。特異度高，陽性很支持全層撕裂。",
        img:"erlag_neg.png", img2:"erlag_pos.png", imgCap:"左：陰性（不回彈）　右：陽性（回彈）", yt:"JPsLBYjldGI" },
      { name:"Hornblower's Sign (吹角徵象)", target:"小圓肌 (Teres minor)；也可反映棘下肌 insufficiency",
        how:"外展 90° 抗阻外轉；或請病患手摸嘴巴。",
        pos:"無法外轉、手摸嘴巴須把手肘高高抬起代償（像吹號角）→ 小圓肌脂肪退化。",
        acc:"Walch 1989：Sens 100% / Spec 93%（小圓肌不可修復脂肪退化）。",
        img:"hornblower.png", yt:"am5XZ1VnoLc" },
      { name:"Lift-off Test (托背)", target:"肩胛下肌 (Subscapularis)",
        how:"手背放腰椎後方，主動將手背向後推離背部。",
        pos:"無法推離背部。（需足夠內轉 ROM 才能做）",
        acc:"Sens 17-100% / Spec 60-98%。",
        img:"liftoff.png", yt:"AgkTH52_PBI" },
      { name:"Belly Press Test (壓腹)", target:"肩胛下肌 (Subscapularis)",
        how:"手掌平貼腹部用力下壓。",
        pos:"手肘向後掉落 (Drop back) 無法維持在身體前方。適合 ROM 受限者。",
        acc:"Sens 40-43% / Spec 93-98%。高特異，比 Lift-off 更適合 ROM 受限者。",
        img:"bellypress.png", yt:"RDfStbLsj6Q" }
    ]
  },
  {
    id:"m4", title:"模組四：肩關節不穩定",
    intro:"年輕、過頭運動員、有「肩膀快掉出來」的感覺 → 做不穩定測試。誘發出「恐懼感 (Apprehension)」遠比單純「疼痛」精準。",
    tests:[
      { name:"Apprehension Test (恐懼測試)", target:"前向不穩定",
        how:"仰躺，患肢擺投擲姿勢（外展 90° + 極度外轉），檢查者從後方將肱骨頭往前推。",
        pos:"產生「肩膀快掉出來」的恐懼感並試圖抵抗。",
        img:"apprehension1.png", img2:"apprehension2.png", yt:"jZ29dAXKA5M" },
      { name:"Relocation Test (復位測試)", target:"前向不穩定",
        how:"緊接恐懼測試，把後方的手移到前方、將肱骨頭往後壓（模擬復位）。",
        pos:"恐懼感或疼痛瞬間消失/緩解 → 支持前向不穩定。" },
      { name:"Jerk Test (急推測試)", target:"後下方關節唇 / 後向不穩定",
        how:"坐姿，外展 90° + 內轉，沿肱骨長軸推向關節盂，同時跨胸內收。",
        pos:"肱骨頭向後滑出產生突然位移或「喀啦聲 (clunk)」。",
        img:"jerk.png", yt:"pfTpmHiYpYM" }
    ]
  },
  {
    id:"m5", title:"模組五：二頭肌長頭、關節唇與 AC joint",
    intro:"痛在前側深處或有喀啦聲 → 二頭肌長頭肌腱源頭連著上關節唇（SLAP），兩者理學檢查常互相牽連；上方（肩頂）痛則查 AC joint。",
    tests:[
      { name:"Speed's Test", target:"二頭肌病變 (Biceps tendinopathy)",
        how:"手臂完全伸直且旋後（掌心朝上），抗阻力將手臂前舉 (Flexion)。",
        pos:"誘發結節間溝處前肩疼痛。（敏感/特異度普通，常被夾擠干擾）",
        img:"speed.png", yt:"gbG_O9Gv8aQ" },
      { name:"O'Brien's Test (主動壓迫)", target:"SLAP vs. AC joint",
        how:"手臂前舉 90° + 內收 10°。①大拇指朝下抗阻上抬 → ②掌心朝上再抗阻上抬。",
        pos:"SLAP：深處痛/喀啦聲在①（thumb down）出現、在②（palm up）消失或大幅減輕。AC joint：痛固定在肩頂、兩個姿勢都痛，②時稍減。",
        img:"obrien.png", yt:"qkDvVBi0gg8" },
      { name:"Cross-body Adduction Test (跨胸內收)", target:"AC joint",
        how:"手臂前舉 90°，醫師將手臂被動跨胸水平內收 (horizontal adduction)。",
        pos:"肩頂 (AC joint) 處疼痛加劇 → AC joint 病變（分離 / 退化）。",
        img:"crossbody.png", yt:"DKLvt816x6o" }
    ]
  }
];

/* ---------- X 光視角 ---------- */
const XRAY_GROUPS = [
  {
    id:"routine", title:"① 常規與關節炎評估",
    sub:"評估盂肱關節整體對齊與軟骨空間",
    views:[
      { name:"True AP (Grashey View)", shot:"病人朝患側旋轉約 30–45°，真正看出盂肱關節間隙。",
        look:["關節炎 (OA/RA)：精準評估關節腔狹窄","旋轉肌關節病變 (RCTA)：肱骨頭向上移位、AHI < 7mm"],
        img:"xray_grashey.png" },
      { name:"AP in External Rotation", shot:"手臂外轉，大結節轉到最外側輪廓。",
        look:["大結節病變：骨折、皮質骨不規則或囊腫（暗示慢性 RC 撕裂）","鈣化性肌腱炎：易見棘上肌鈣化沉積"],
        img:"xray_ap_er.png" },
      { name:"AP in Internal Rotation", shot:"手臂內轉，小結節與肱骨頭後上方轉到外側輪廓。",
        look:["Hill-Sachs Lesion：前向脫位造成的後上方凹陷骨折，此視角才現形"],
        img:"xray_ap_ir.png" }
    ]
  },
  {
    id:"impingement", title:"② 夾擠與肩峰下空間",
    sub:"找造成夾擠的骨性元兇",
    views:[
      { name:"Supraspinatus Outlet View", shot:"類似 Y view，射束向腳側傾斜 10-15°，完美展現肩峰下空間輪廓。",
        look:["肩峰形態：Type I 平坦 / II 彎曲 / III 鉤狀","肩峰下骨刺 (Subacromial spur)：夾擠主因","AC joint 骨刺向下突出壓迫"],
        img:"xray_outlet1.png", img2:"xray_outlet2.png" },
      { name:"Zanca View", shot:"專為 AC joint 設計。射束向頭側傾斜 10-15°，並減半穿透力看清表淺結構。",
        look:["AC joint separation：脫位、CC 距離變寬","AC 骨關節炎：關節狹窄與骨刺","遠端鎖骨骨質溶解 (Osteolysis)"] }
    ]
  },
  {
    id:"instability", title:"③ 脫位與不穩定",
    sub:"抓出極易漏診的後向脫位與骨質流失",
    views:[
      { name:"Axillary Lateral View 🌟", shot:"腋下側位，由下往上照。診斷脫位最無可取代的視角。",
        look:["脫位方向：前向或後向（後向脫位的黃金診斷標準）","關節盂磨損：OA 後方磨損","Os acromiale"] },
      { name:"Scapular Y View", shot:"射束沿肩胛骨平面，肩胛岡/喙突/肩胛體形成 Y 字。",
        look:["脫位：正常肱骨頭應在 Y 中心；往前/後掉即脫位","肩胛骨骨折"] },
      { name:"Garth View (Apical Oblique) 🌟急性期首選", shot:"射束向下斜 45° + 向外斜 45°。病患手不用舉起就能照。",
        look:["同時捕捉 Hill-Sachs（肱骨凹陷）與 Bony Bankart（關節盂前下骨折）","也能明確看出後向脫位"],
        img:"xray_garth.png" },
      { name:"Stryker Notch View", shot:"專門凸顯。", look:["Hill-Sachs lesion"] },
      { name:"West Point View", shot:"專門尋找關節盂前下方骨質流失。", look:["Bony Bankart lesion"] }
    ]
  }
];

/* 依懷疑診斷快速對應 X 光 */
const XRAY_BY_SUSPICION = [
  { dx:"創傷 / 脫位", views:"True AP (Grashey) + Scapular Y + Axillary lateral（創傷三視角）；加開 Garth 抓 Hill-Sachs / Bony Bankart" },
  { dx:"夾擠 / 旋轉肌", views:"Supraspinatus Outlet（看肩峰型態/骨刺）+ True AP（看 AHI、大結節）+ AP ER（鈣化）" },
  { dx:"AC joint", views:"Zanca View" },
  { dx:"關節炎", views:"True AP (Grashey)：評估關節間隙狹窄" },
  { dx:"後向脫位（易漏診）", views:"Axillary lateral 🌟 必照；AP 看 Lightbulb sign / Trough sign" }
];

/* ---------- X 光測量 (Measurement) ---------- */
const XRAY_MEASUREMENTS = [
  {
    id:"ahi", name:"肩峰肱骨間距 (AHI)", aka:"Acromiohumeral Interval",
    view:"True AP (Grashey)",
    how:"從肩峰下緣皮質骨量到肱骨頭上緣的垂直距離。",
    normal:"7–14 mm",
    rows:[
      ["↓ 減少（<7mm）","慢性旋轉肌袖撕裂 / 夾擠 → 肱骨頭上移（巨大 RC 撕裂的指標）"],
      ["↑ 增加","肩關節脫位、下方半脫位（關節積液造成 inferior subluxation）"]
    ],
    imgs:[
      {src:"ahi_measure.png", cap:"AHI 測量"},
      {src:"ahi_reduced.png", cap:"減少：慢性 RC 撕裂 / 夾擠"},
      {src:"ahi_increased.png", cap:"增加：積液致下方半脫位"}
    ]
  },
  {
    id:"chi", name:"喙肱間距 (CHI)", aka:"Coracohumeral Interval / Distance",
    view:"CT（手臂交叉胸前重現夾擠）/ MRI",
    how:"喙突尖到小結節（肱骨）的最短距離。",
    normal:"內收約 8.7 mm、屈曲約 6.7 mm",
    rows:[
      ["< 6 mm","喙突下夾擠 (subcoracoid impingement)，嚴重時致肩胛下肌撕裂"]
    ],
    imgs:[{src:"subcoracoid_ct.png", cap:"CT 量喙肱間距"}]
  },
  {
    id:"accc", name:"AC 間隙 / CC 距離", aka:"Acromioclavicular & Coracoclavicular distance",
    view:"Zanca / AP（鎖骨後移時加 axillary）",
    how:"AC 間隙＝肩峰與遠端鎖骨之間；CC 距離＝喙突上緣到鎖骨下緣。兩者都應與健側對照。",
    normal:"AC ≤ 7 mm；CC ≤ 13 mm",
    rows:[
      ["AC > 7mm 或不對稱 > 2–4mm","AC joint separation"],
      ["CC > 13mm 或不對稱 > 5mm","CC 韌帶斷裂"],
      ["Rockwood III","CC 變寬 25–100% / >13mm"],
      ["Rockwood V","CC 變寬 100–300%"],
      ["🚨 陷阱","喙突骨折可使 CC 距離看似『正常』，實為骨折非韌帶斷"]
    ]
  },
  {
    id:"samilson", name:"盂肱關節炎骨刺分級", aka:"Samilson–Prieto（肱骨下緣骨刺）",
    view:"True AP (Grashey)",
    how:"量肱骨頭下緣骨刺（goat's beard）的高度做關節炎嚴重度分級。",
    normal:"—",
    rows:[
      ["輕度","< 3 mm"],
      ["中度","3 – 7 mm"],
      ["重度","> 7 mm"]
    ]
  }
];

/* ---------- 疾病卡 ---------- */
const DISEASES = [
  {
    id:"impingement", name:"夾擠症候群 / 肩峰下滑囊炎", aka:"External / Subacromial Impingement",
    history:[
      "通常 < 40 歲；若 ≥ 40 歲且長期夾擠 → 須懷疑已進展為旋轉肌袖撕裂。",
      "外側肩 / 三角肌區痛、過頭活動痛、提重物加劇。",
      "疼痛弧：主動外展 60°–100° 之間最痛（經典）。",
      "合併夜間痛、無法側睡患側 → 暗示滑囊嚴重發炎或已有撕裂。"
    ],
    exam:["Neer / Hawkins 誘發疼痛","Empty Can 出現無力/痛","💡 肩峰下打 Lidocaine 後 Neer/Hawkins 痛消失 → 證實問題在肩膀夾擠、非頸神經"],
    xray:["Outlet view 看肩峰型態（Type III 鉤狀 / 骨刺）","AP 看 AHI 下降"],
    imaging:"US：滑囊增厚積水 (>1-2mm)、Color Doppler 血流↑；動態夾擠可見滑囊在肩峰尖 bunching。MRI：肩峰下水腫、描繪骨刺/鉤狀肩峰與早期肌腱病變。",
    mgmt:["先保守 4-6 個月：NSAIDs + 物理治療（積極 cuff 強化 + 肩胛周圍穩定）","肩峰下注射（麻藥+類固醇）；注射後 6 週回診，若未改善 → 安排 MRI 排除 cuff tear","手術：保守失敗後行肩峰下減壓術 (subacromial decompression)"],
    modules:["m1","m2"]
  },
  {
    id:"rctear", name:"旋轉肌袖病變與撕裂", aka:"Rotator Cuff Tendinopathy & Tears",
    history:[
      "多 > 40 歲，慢性磨損退化 + 輕微外傷；< 40 歲通常是急性嚴重創傷。",
      "外側三角肌痛、不放射超過手肘。",
      "過頭無力、外展 60-100° 疼痛弧。",
      "夜間痛、無法側睡患側 → 撕裂重要警訊。"
    ],
    exam:[
      "依肌腱定位：Drop Arm / Empty Can（棘上）、ER Lag / Hornblower（棘下/小圓）、Lift-off / Belly Press（肩胛下）",
      "🌟 AAFP：Hawkins(+) + Empty can 無力 + 外轉無力 → 撕裂機率 98%",
      "重點：「無力」比「痛」更指向撕裂"
    ],
    xray:["AP ER：大結節皮質骨不規則/囊腫（暗示慢性撕裂）","Grashey：肱骨頭上移、AHI<7mm（巨大撕裂）"],
    imaging:"US（動態、準確度近 MRI）：Tendinosis = 低回音增厚；Tear = anechoic 缺損（全層貫穿+體積流失/凹陷）。間接徵象：大結節皮質骨不規則、二頭肌腱鞘+肩峰下滑囊同時積液（預測撕裂 95%）。評估肌肉萎縮/脂肪浸潤（變白）決定手術預後。",
    mgmt:["保守（tendinosis/部分撕裂）：休息、NSAIDs、類固醇注射、積極 PT","手術修補：全層撕裂、年輕急性創傷撕裂、或保守 4-6 月仍痛/無力；術前評估脂肪浸潤程度"],
    modules:["m2","m3"]
  },
  {
    id:"frozen", name:"五十肩 (沾黏性關節囊炎)", aka:"Frozen Shoulder / Adhesive Capsulitis",
    history:[
      "好發 50-60 歲，女 > 男；常無明確受傷而漸進，夜間痛劇烈。",
      "🚩 高危險群：糖尿病（風險 3 倍、病程更長更頑固）、甲狀腺低下（2.7 倍）。",
      "病程 3 期：疼痛期 (2-9 月) → 僵硬期 (4-12 月) → 恢復期 (5-24 月)，可長達 2-3 年。"
    ],
    exam:[
      "核心：主動＋被動 ROM「同時、全面性」受限，外轉與外展受限最明顯。",
      "被動到底有堅硬疼痛的機械性終點（像推到牆）。",
      "等長收縮力量通常正常、不引發強烈痛（與肌腱炎區分）。",
      "💉 肩峰下打麻藥後被動 ROM 依然卡死（關節囊物理性攣縮，不會被麻藥鬆開）。"
    ],
    xray:["通常正常，可能有 osteopenia（主要用來排除 OA）"],
    imaging:"US：喙肱韌帶與旋轉肌間隙增厚、關節囊增厚（腋下囊）。MRI：下盂肱韌帶增厚高訊號、腋下囊與旋轉肌間隙 enhancement。",
    mgmt:[
      "衛教（病程漫長）+ NSAIDs；溫和 ROM（鐘擺）。",
      "🚨 早期疼痛期禁忌：過度暴力伸展反而加重發炎。",
      "關節腔內類固醇注射（早期滑膜炎期效果最好，US 導引）+ PT。",
      "進階：肩胛上神經阻斷、Hydrodilatation。",
      "手術（保守 10-12 月無效）：MUA 或關節鏡關節囊切開術 (ACR)。"
    ],
    modules:["m1"]
  },
  {
    id:"dislocation", name:"肩關節脫位與不穩定", aka:"Dislocation / Instability (TUBS)",
    history:[
      "肩是人體最常脫位的關節，>95% 為前向脫位。",
      "前向機轉：外展 + 外轉 受後往前外力。再發風險：<20 歲初次脫位再發率 80-90%（年輕運動員常建議直接手術）。",
      "後向脫位僅 2-5% 但急診 50% 被漏診！機轉：屈曲+內收+內轉撞擊，或癲癇/觸電肌肉痙攣。"
    ],
    exam:[
      "前向：Apprehension(+) → Relocation 緩解。",
      "後向急性期：肩膀卡死在內轉、完全無法外轉（典型漏診特徵）；慢性期 Jerk test 喀啦聲。"
    ],
    xray:[
      "創傷三視角：True AP (Grashey) + Scapular Y + Axillary lateral 🌟",
      "Garth view 🌟急性期首選：一張同時看 Hill-Sachs + Bony Bankart",
      "前向接吻病灶：Hill-Sachs（肱骨後上凹陷，AP IR 或 Garth 才現形）+ Bony Bankart（關節盂前下，嚴重時 inverted-pear）",
      "後向徵象：Trough sign（雙重輪廓）、Lightbulb sign（內轉鎖死似電燈泡）、Reverse Hill-Sachs / Reverse Bankart；Axillary lateral 必照"
    ],
    imaging:"X光陷阱：Hill-Sachs 有時看似骨刺 → 改用 descending beam (Garth) 直接看進凹洞；生理性凹陷可照健側對稱比對。",
    mgmt:["復位後評估 Hill-Sachs / Bankart 骨性缺損；年輕高再發者考慮早期手術介入。後向脫位警覺別漏診。"],
    modules:["m4"]
  },
  {
    id:"impoverview", name:"夾擠症候群總覽", aka:"Impingement Syndromes — 三型比較",
    intro:"夾擠依「夾在哪裡」分三型，誘發姿勢、痛點與受傷結構都不同。傳統講 impingement 多指 external。",
    table:{
      cols:["類型","夾擠位置","痛點","受影響結構","典型誘發姿勢"],
      rows:[
        ["External / Subacromial","肩峰 / CA arch 下方","外側肩 / 三角肌","棘上肌、SASD bursa","前屈、外展、內轉 (Hawkins)"],
        ["Internal","後上關節盂與肱骨頭/大結節之間","後側肩","關節面側棘上/棘下肌、SLAP","外展 90° + 極度外轉"],
        ["Subcoracoid","喙突與小結節之間","前側肩","肩胛下肌腱","屈曲 + 內收 + 內轉"]
      ]
    },
    exam:["External → Neer / Hawkins / Empty Can","Internal → Internal Impingement Test、GIRD","Subcoracoid → Subcoracoid Impingement Test、喙突壓痛"],
    modules:["m2"]
  },
  {
    id:"internalimp", name:"內夾擠 (Internal Impingement)", aka:"Posterosuperior Internal Impingement",
    intro:"極度外展+外轉時，旋轉肌袖「關節面側」夾在大結節與後上方關節盂之間（與肩峰下夾擠的「滑囊面」不同）。",
    history:[
      "好發過頭投擲運動員（棒球投手、網球員）。",
      "投擲晚期準備期 (late cocking) 後側肩深處瀰漫痛、控球變差、需更長熱身。",
      "機轉：Thrower's paradox → 後關節囊緊縮 (GIRD) → 旋轉中心後上偏移 → 關節面側 cuff 與後上關節唇被夾。"
    ],
    exam:[
      "GIRD：外展 90° 內轉角度較健側少 >10°（測量必須固定肩胛骨，用拇指觸診 coracoid 監測）。",
      "Internal Impingement Test（lay-back）→ 後上方深處痛。",
      "可能連帶 PASTA（關節面側部分撕裂）、SLAP（peel-back）、前方微不穩定。"
    ],
    xray:["多無明顯異常；AP 偶見 Bennett lesion（後下關節盂牽扯性骨刺）"],
    imaging:"MRI/MRA 黃金標準，最佳用 ABER（外展外轉）擺位掃描：可見後上關節唇撕裂、PASTA、大結節囊腫、後關節囊增厚。",
    mgmt:[
      "保守為首選：休息禁投 + 後關節囊伸展 (sleeper stretch 改善 GIRD) + 肩胛穩定/cuff 平衡。",
      "手術（保守 ≥6 月失敗，且頂尖投手預後難測）：PASTA <50% 清創、>50% 修補；不穩定 SLAP 修補；必要時後關節囊放鬆（小心腋神經）。"
    ],
    imgs:[{src:"internal_imp2.png", cap:"GIRD 測量（外展 90°、固定肩胛骨測內轉）"}],
    modules:["m2"]
  },
  {
    id:"subcoracoid", name:"喙突下夾擠 (Subcoracoid Impingement)", aka:"Subcoracoid Impingement",
    intro:"肩胛下肌腱在喙突與小結節之間被夾，造成前側肩痛、嚴重時肩胛下肌撕裂。",
    history:[
      "前側肩痛，於 flexion + adduction + internal rotation 加劇。",
      "危險因子：喙突過長/過度外突、術後後關節囊緊縮；可與廣泛 RC 撕裂共存。",
      "最大夾擠姿勢：手臂前抬 + 往中線靠 + 內轉，使小結節靠近喙突。"
    ],
    exam:[
      "前方喙突處壓痛。",
      "最痛位置約 flexion 120-130° + 內轉。",
      "Subcoracoid Impingement Test：穩定肩胛 → flexion + 水平內收 → sweep across，誘發前側痛即陽性。"
    ],
    xray:["可見 coracohumeral distance 變窄"],
    imaging:"CT 最適合量 coracohumeral interval（手臂交叉胸前重現夾擠）：<6mm 異常（正常內收約 8.7mm、屈曲約 6.7mm）。MRI 評估肩胛下肌訊號與小結節訊號。💉 局部類固醇注射可作診斷+治療：注射後症狀消失支持來源在此。",
    mgmt:["第一線保守：休息、冰敷、活動調整、NSAIDs、局部類固醇注射、PT（以 stretching 減少夾擠壓力）。","手術（保守無效或已造成肩胛下肌撕裂）：coracoplasty ± subscapularis repair。"],
    imgs:[{src:"subcoracoid.png", cap:"Subcoracoid Impingement Test"},{src:"subcoracoid_ct.png", cap:"CT 量 coracohumeral interval"}],
    modules:["m2"]
  },
  {
    id:"acjoint", name:"肩鎖關節 (AC Joint)", aka:"分離 / 退化 / 骨質溶解",
    intro:"上方（肩頂）痛、cross-arm adduction 加劇。穩定靠 AC 韌帶（前後/水平）與 CC 韌帶（上下/垂直，Conoid 最重要）。專用視角 Zanca view。",
    history:[
      "分離：肩外側直接撞擊（跌倒肩著地），Rockwood 分級。",
      "遠端鎖骨骨質溶解：舉重等過度使用或創傷後數月，火焰狀骨吸收。",
      "AC 骨關節炎：成人 AC 痛最常見原因（小接觸面承受高應力）。"
    ],
    exam:["上方痛、cross-arm (horizontal) adduction 誘發；AC 關節壓痛。","O'Brien：痛固定在肩頂、兩姿勢都痛 → 偏 AC（非 SLAP）。"],
    xray:[
      "Zanca view（向頭側斜 10-15°、減半穿透）；負重 X 光現多不常規用。",
      "判讀：AC 間隙 >7mm 或對側不對稱 >2-4mm；CC 距離 >13mm 或不對稱 >5mm；鎖骨遠端上移。",
      "Rockwood：I 正常；II AC 變寬、CC 正常；III CC 變寬 25-100%/>13mm；IV 鎖骨後移（要 axillary view）；V CC 變寬 100-300%；VI 下移（罕見）。",
      "🚨 陷阱：喙突骨折可把喙突連同鎖骨上移 → CC 距離反而『正常』，其實是骨折非韌帶斷。"
    ],
    imaging:"Geyser sign：合併巨大 RC 撕裂時關節液上灌形成 AC 囊腫。",
    mgmt:["保守（Type I-III、早期 OA/骨質溶解）：活動調整、NSAIDs、類固醇注射。","Mumford（遠端鎖骨切除）：頑固 OA 或骨質溶解。"],
    imgs:[{src:"ac_anatomy.png", cap:"AC 與 CC 韌帶解剖"}],
    modules:["m5"]
  },
  {
    id:"biceps", name:"二頭肌長頭肌腱病變", aka:"Long Head of Biceps Tendinopathy (LHBT)",
    intro:"前側肩痛、可沿二頭肌腹向下放射。常非獨立發生，多由夾擠/RC 病變/肩胛失穩引起。",
    history:[
      "前側肩痛，可向下放射；提重物、拉扯、過頭活動加劇。",
      "可有疼痛弧、喀喀聲、夜間痛；肌腱不穩定時有卡住/彈響 (snapping)。",
      "演進：急性肌腱炎 → 慢性腱鞘炎 → 退化性病變；可在溝內卡住或內側半脫位。"
    ],
    exam:[
      "結節間溝壓痛（手肘貼軀幹屈 90°、肩外轉 30° 最易摸到）。",
      "Speed's Test、O'Brien（與 SLAP 牽連）。"
    ],
    xray:[],
    imaging:"US 為首選（可動態測半脫位）：低回音增厚；腱鞘積液短軸『靶心徵象 (bullseye)』。MRI/MRA 保留給保守無效、疑合併 SLAP/RC 撕裂或術前評估。",
    mgmt:[
      "保守：短期 NSAIDs 5-7 天、避免誘發動作；PT 著重整體肩部生物力學（RC + 肩胛穩定）。",
      "腱鞘內類固醇注射（保守 >6 週無效）：1ml triamcinolone 40mg + 1ml lidocaine 1%；⚠️ 注射後 72 小時內避免劇烈活動，防肌腱斷裂。",
      "手術：Tenotomy 或 Tenodesis（術後滿意度相當）。"
    ],
    imgs:[
      {src:"biceps_us_normal.png", cap:"正常 US"},
      {src:"biceps_us_sublux.png", cap:"內側半脫位"},
      {src:"biceps_us_empty.png", cap:"Empty groove sign"}
    ],
    modules:["m5"]
  },
  {
    id:"gharthritis", name:"盂肱關節炎", aka:"Glenohumeral Arthritis",
    intro:"盂肱關節軟骨退化。>60 歲、女多於男；初次前脫位者 25 年後高達 56% 發展為關節炎。",
    history:[
      "活動時痛、休息不痛、常影響睡眠。",
      "ROM 喪失以『外轉受限』最明顯（前關節囊攣縮）；活動有 crepitus / catching。",
      "病因：原發 OA（後向半脫位、後關節盂磨損）；次發 = 創傷後 / 反覆脫位 / RA（中央磨損）/ CPPD / AVN / 軟骨溶解。"
    ],
    exam:["主被動 ROM 受限、外轉最明顯；crepitus。原發 OA 約 5-10% 合併 RC 撕裂，術前須排除。"],
    xray:[
      "True AP (Grashey, 外轉)：最準評估關節腔間隙；AP 內轉看囊腫/塌陷；Axillary 看狹窄型態與前後半脫位；Outlet Y 看肩峰型態。",
      "原發 OA：關節腔狹窄 + 軟骨下硬化/囊腫、肱骨頭下緣『山羊鬍骨刺 (goat's beard)』、後方關節盂磨損 + 後向半脫位。Axillary 上 OA 多為不對稱『後上方』狹窄。",
      "RA：關節變窄 + 邊緣侵蝕 + osteopenia、幾乎沒骨刺（與 OA 不同）、中央磨損。",
      "AVN：早期可正常 → 中期新月徵象 (crescent sign) → 晚期關節面塌陷。",
      "分級：Kellgren-Lawrence、Samilson-Prieto（骨刺 <3 / 3-7 / >7mm）。"
    ],
    mgmt:[
      "第一線非手術：NSAIDs + PT（關節囊伸展）；第二線關節內注射（類固醇 / 玻尿酸證據有限）。",
      "TSA：須 RC 完好，適原發 OA；10 年存活率 92-95%。",
      "RSA：不可修補的巨大 RC 撕裂 / 旋轉肌關節病變；併發症較 TSA 高（scapular notching）。",
      "Hemiarthroplasty（較年輕/骨本不足/單純 AVN，近期較不推薦）；關節鏡清創（輕中度、游離體，過渡性）。"
    ],
    imgs:[
      {src:"gha_oa.png", cap:"原發 OA"},
      {src:"gha_goatsbeard.png", cap:"山羊鬍骨刺"},
      {src:"gha_ra.png", cap:"RA（少骨刺、osteopenia）"},
      {src:"gha_avn.png", cap:"AVN"},
      {src:"gha_axillary.png", cap:"Axillary view"}
    ],
    modules:["m1"]
  }
];

/* ---------- 五十肩 vs 夾擠/RC 比較 ---------- */
const COMPARE = {
  cols:["評估項目","五十肩 (Frozen Shoulder)","夾擠 / 旋轉肌病變 (Impingement / RC Tear)"],
  rows:[
    ["主動 ROM","受限","受限（因疼痛或無力）"],
    ["被動 ROM","也受限（全面性，外轉最明顯）— 醫師幫忙舉也卡住","通常保留 — 病患放鬆後醫師可被動舉到最高"],
    ["終點感覺","堅硬卡死的機械性終點（推到牆）","因疼痛而抵抗（pain-related），關節未被物理鎖死"],
    ["等長收縮測試","力量正常、不引發強烈痛（肌腱沒事）","抗阻立即誘發明顯痛、甚至無力"],
    ["麻醉注射後","被動 ROM 依然卡死（攣縮不會被麻藥鬆開）","活動度戲劇性恢復/大幅改善"],
    ["典型危險因子","50-60 歲、無明確受傷、夜間痛劇、DM / 甲狀腺病","反覆過頭運動員/勞工、疼痛弧 60-100°"]
  ]
};

/* ---------- 紅旗 ---------- */
const RED_FLAGS = [
  { cat:"感染", items:["化膿性關節炎（紅腫熱痛 + 發燒）","化膿性滑囊炎","深頸部感染"] },
  { cat:"腫瘤", items:["骨轉移（乳癌、前列腺癌、肺癌）","Pancoast tumor（肩痛為初始表現，可能伴 Horner syndrome）"] },
  { cat:"心因 / 內臟轉移", items:["心肌缺血（胸悶/呼吸困難）","肝膽（右肩）、脾/腹出血（左肩 Kehr sign）"] },
  { cat:"神經 / 風濕", items:["頸椎神經根病變（痛竄過手肘、手麻）","風濕性多肌痛症 (PMR) / RA：雙側僵硬痛","缺血性骨壞死 (AVN)"] },
  { cat:"影像提醒", items:["無創傷史的肩痛第一線 X 光診斷率僅約 20%","≥40 歲無症狀者 96% MRI 有 RC 異常 → MRI 必須與臨床高度配合解讀"] }
];
