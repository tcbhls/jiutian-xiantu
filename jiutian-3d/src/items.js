// 物品与行囊（对照文字版 data/items.js）：灵草 h / 矿 o / 妖丹 c / 丹药 d / 秘籍 b / 雅物 g / 线索与杂物 m。
// 回春丹沿用 S.pot 计数（快捷栏），青灵草沿用 S.herb，其余放 S.bag = { 物品id: 数量 }。
export const ITEMS = {
  coldflower: { n: "寒灵花", cat: "h", tier: 3, svg: "coldflower_ic", d: "云顶洞府所产，凝霜入药。可用于洞府炼丹。" },
  star_iron: { n: "星陨铁", cat: "o", tier: 5, svg: "star_iron", d: "天外奇铁，可锻破军仙剑、突破高阶身法。备两枚可在天工总炉重铸混元金箍棒。" },
  ruyi_mat5: { n:"太古混元金精", cat:"o", tier:5, svg:"hongmeng_gold", quest:true, d:"斩断三座血祭副阵眼，混元金精方得重聚。交石小锤可铸就鸿蒙·定海神珍。" },
  ruyi_mat4: { n: "三千年地心火髓", cat: "o", tier: 4, svg: "heart_fire", quest: true, d: "赤焰裂谷深处，炎魔以此髓为心。炼成混元金箍棒不可或缺的地火真种。" },
  millennium_zhi: { n: "千年灵芝", cat: "h", tier: 4, svg: "lingzhi", d: "层云似的芝纹里凝着千年生机，可温养阿萤耗损的眼脉。" },
  shouyuan_dan: { n: "延寿灵丹", cat: "d", tier: 4, svg: "shouyuan_pill", d: "调和寿元的珍丹，亲手交给守火的炉婆婆，能补她三百年来被炉火灼去的生机。" },
  han_ledger: { n: "血煞阵基交割密账", cat: "g", tier: 4, svg: "blood_ledger", quest: true, d: "账尾一枚朱红私印，指向青云长老韩崇。三万枚护山阵基的去向，尽在此处。" },
  licang_tally: { n: "厉沧调兵血符", cat: "g", tier: 4, svg: "blood_tally", quest: true, d: "自赤焰裂山妖王体内取出。兽潮背后，是屠阵魔将厉沧与一场未至的血祭。" },
  c3_rubbing: { n: "剑纹残碑拓片", cat: "m", tier: 3, svg: "scroll", d: "海底石阶拓下的青云初代剑纹。" },
  blood_chisel: { n: "半截血纹铁钎", cat: "m", tier: 3, svg: "ore_red", d: "血煞暗探凿毁盟阵的证物。" },
  penglai_token: { n: "蓬莱镇海盟印", cat: "m", tier: 3, svg: "jade", d: "护礁一战所授，开启灵礁下的幽冥黑潮秘境。" },
  blood_nail: { n: "蚀脉血阵钉", cat: "m", tier: 3, svg: "ember_gold", d: "刻有血罗鬼纹与中州阵槽，带回沧海殿辨认。" },
  wuya_box_item: { n: "无涯古剑匣", cat: "m", tier: 3, svg: "disc", d: "三十六道生死剑痕。交给蓬莱坊市的季小满。" },
  tide_order: { n: "蓬莱听潮令", cat: "m", tier: 3, svg: "jade", d: "两仪旧盟的信物。" },
  alliance_letter: { n: "海盟密函", cat: "m", tier: 3, svg: "scroll", d: "带回中州，追查血阵钉的铸造者。" },
  pot:       { n: "回春丹", cat: "d", tier: 1, d: "回复 45% 气血。快捷栏「丹」即可服用。", price: 20 },
  jiling:    { n: "聚灵丹", cat: "d", tier: 1, d: "灵力回满。", use: "mp", price: 30 },
  peiyuan:   { n: "培元丹", cat: "d", tier: 1, d: "服下增长修为（约当前境界所需的一成半）。", use: "xp", price: 60 },
  cuiti:     { n: "淬体丹", cat: "d", tier: 2, d: "锤炼筋骨气血，永久增加 12 点气血上限（最多服五枚）。", use: "hpmax", price: 90, svg: "pill_gold" },
  pojing:    { n: "破境丹", cat: "d", tier: 2, d: "突破大境界成功率 +22%。元婴天劫改为 +25%，与九宫护劫不叠加。", price: 0 },
  herb:      { n: "青灵草", cat: "h", tier: 1, d: "一阶灵草，镇外草甸常见。三株可炼一炉丹。" },
  redherb:   { n: "赤阳草", cat: "h", tier: 2, d: "二阶灵草，性烈，青云药圃所产。" },
  core1:     { n: "一阶妖丹", cat: "c", tier: 1, d: "野兽体内凝成的妖丹，可入药、锻器、赠人。" },
  core2:     { n: "噬灵妖丹", cat: "c", tier: 2, d: "被黑潮侵蚀的二阶妖丹，泛着紫光，可炼高阶法器与破境丹。" },
  iron:      { n: "凡铁", cat: "o", tier: 1, d: "镇西矿脉或试炼傀儡可得。锻造一阶兵甲的基础铁料。" },
  copper:    { n: "赤铜矿", cat: "o", tier: 1, d: "色泽暗红的铜精矿，导灵极佳，可铸战刀、剑葫与灵杖。", svg: "ore_red" },
  iceiron:   { n: "寒冰铁", cat: "o", tier: 2, d: "青云山高寒处凝结的二阶灵矿，触手生寒，可铸名器宝甲。", svg: "ore_ice" },
  wine:      { n: "桃花酿", cat: "g", tier: 1, d: "醉仙楼的招牌酒。适合送人，亦可拿去地窖馋酒鬼。", price: 25 },
  old_wine:  { n: "三娘的故人酒", cat: "m", tier: 2, d: "柳三娘封在柜底的陈酿，托你送去后巷或带给那个人。", svg: "gourd" },
  hairpin:   { n: "白玉簪", cat: "g", tier: 2, d: "温润的玉簪，女修多半喜欢。", price: 120 },
  tassel:    { n: "剑穗", cat: "m", tier: 1, d: "陆小川丢在云梯上的青色剑穗。" },
  array_core:{ n: "焦黑阵盘芯", cat: "m", tier: 2, d: "刻着「柳」字的残破阵盘中枢，盘面有魔火灼烧的旧痕。", svg: "disc" },
  jade_chip: { n: "古阵玉屑", cat: "m", tier: 2, d: "自青云镇古井底捞出的残玉，刻着三百年前的锁龙符文。", svg: "jade" },
  rubbing:   { n: "锁龙碑拓片", cat: "m", tier: 2, d: "从瀑布古碑拓下的铭文：「钉龙首于剑冢，镇龙尾于黑石」。", svg: "scroll" },
  acct_page: { n: "染泥的暗账", cat: "m", tier: 1, d: "翻倒药车旁拾得的半页账目，记录着外门灵草与灵石的异常亏空。", svg: "scroll" },
  lin_note:  { n: "林远的手札", cat: "m", tier: 2, d: "另一名失踪外门弟子留在后山荒洞里的绝笔，揭开了沈墨被逐的隐情。", svg: "scroll" },
  body_book: { n: "《锻体桩功》", cat: "m", tier: 1, d: "青云山演武堂的基础炼体法门，不凭灵根，只靠气血筋骨。", svg: "book" },
  ruyi_mat1: { n: "赤阳地火精", cat: "m", tier: 1, d: "【青云镇奇物】地脉赤火凝成的炎精，可借炉火洗去乌铁定海杆的千年水锈。", svg: "ember_gold" },
  ruyi_mat2: { n: "剑冢龙煞金髓", cat: "m", tier: 2, d: "【青云山奇物】后山剑冢镇魔古碑下析出的太古金髓，可唤醒如意金箍神禁。", svg: "ember_gold" },
  ruyi_mat3: { n: "定海神珍铁髓", cat: "m", tier: 3, d: "【东海望潮镇奇物】东海灵礁深处同源而生的神铁真髓，可令金箍棒晋入齐天之境。", svg: "ember_gold" },
  flyBook:   { n: "《御剑术·驭空篇》", cat: "b", d: "外门弟子可习。习得后可御剑飞行，并能御剑远行于各地之间。" },
  leiBook:   { n: "《五雷咒》", cat: "b", d: "引九天雷火下击，锁定目标落雷，范围眩晕。" }
};

/* ---------- 内联像素风矢量图标（供新增物品与装备使用，零外部请求、永不裂图） ---------- */
const SVG_PATHS = {
  pill_gold: `<circle cx="32" cy="34" r="16" fill="#caa23a" stroke="#1c1816" stroke-width="4"/><circle cx="27" cy="29" r="5" fill="#fff2b0"/>`,
  ore_red:   `<polygon points="16,46 12,28 26,14 46,18 52,38 36,50" fill="#b84a32" stroke="#1c1816" stroke-width="4"/><polygon points="26,14 38,24 24,36 12,28" fill="#eb8258"/>`,
  ore_ice:   `<polygon points="32,10 48,24 44,48 20,48 16,24" fill="#5aa8e6" stroke="#1c1816" stroke-width="4"/><polygon points="32,10 38,28 24,34 16,24" fill="#bfe9ff"/>`,
  gourd:     `<circle cx="32" cy="41" r="13" fill="#c2422e" stroke="#1c1816" stroke-width="4"/><circle cx="32" cy="23" r="9" fill="#d95b38" stroke="#1c1816" stroke-width="4"/><rect x="24" y="29" width="16" height="4" fill="#e0b34a"/><rect x="29" y="9" width="6" height="6" fill="#8a623a"/>`,
  disc:      `<circle cx="32" cy="32" r="19" fill="#5e786a" stroke="#1c1816" stroke-width="4"/><circle cx="32" cy="32" r="9" fill="#a8e6cf" stroke="#1c1816" stroke-width="3"/>`,
  jade:      `<polygon points="32,10 48,30 32,52 16,30" fill="#5fb89a" stroke="#1c1816" stroke-width="4"/><polygon points="32,14 41,28 32,36 23,28" fill="#b8f5dc"/>`,
  scroll:    `<rect x="16" y="14" width="32" height="36" fill="#efe2c4" stroke="#1c1816" stroke-width="4"/><line x1="22" y1="24" x2="42" y2="24" stroke="#7a5a3a" stroke-width="3"/><line x1="22" y1="33" x2="40" y2="33" stroke="#7a5a3a" stroke-width="3"/><line x1="22" y1="42" x2="35" y2="42" stroke="#7a5a3a" stroke-width="3"/>`,
  book:      `<rect x="15" y="12" width="34" height="40" fill="#3a6488" stroke="#1c1816" stroke-width="4"/><rect x="21" y="18" width="10" height="24" fill="#f3e9d2"/>`,
  sword:     `<polygon points="48,12 52,16 26,44 20,44 20,38" fill="#cfe6f2" stroke="#1c1816" stroke-width="3.5"/><rect x="15" y="37" width="14" height="5" transform="rotate(45 22 40)" fill="#e0b34a"/><rect x="11" y="46" width="9" height="5" transform="rotate(-45 15 49)" fill="#5a3a22"/>`,
  saber:     `<path d="M46,10 C54,18 42,36 25,46 L19,40 C32,28 40,16 46,10 Z" fill="#e6c8a0" stroke="#1c1816" stroke-width="3.5"/><rect x="14" y="42" width="12" height="6" transform="rotate(-42 20 45)" fill="#8a2f25"/>`,
  staff:     `<line x1="16" y1="50" x2="44" y2="18" stroke="#7a5230" stroke-width="6" stroke-linecap="round"/><circle cx="46" cy="16" r="8" fill="#9bd8ff" stroke="#1c1816" stroke-width="3.5"/>`,
  fist:      `<rect x="16" y="20" width="32" height="26" rx="5" fill="#707882" stroke="#1c1816" stroke-width="4"/><rect x="18" y="16" width="28" height="7" fill="#e0b34a" stroke="#1c1816" stroke-width="3"/>`,
  armor:     `<path d="M20,14 L32,20 L44,14 L52,24 L46,32 L44,50 L20,50 L18,32 L12,24 Z" fill="#6f7a86" stroke="#1c1816" stroke-width="3.5"/><line x1="32" y1="20" x2="32" y2="50" stroke="#e0b34a" stroke-width="3"/>`,
  orb:       `<circle cx="32" cy="32" r="15" fill="#ff6a28" stroke="#1c1816" stroke-width="3.5"/><ellipse cx="32" cy="32" rx="22" ry="8" transform="rotate(-28 32 32)" fill="none" stroke="#ffd866" stroke-width="3"/><circle cx="27" cy="27" r="6" fill="#fff2b0"/>`,
  banner:    `<line x1="20" y1="10" x2="20" y2="54" stroke="#6a4428" stroke-width="5" stroke-linecap="round"/><line x1="16" y1="14" x2="48" y2="14" stroke="#e0b34a" stroke-width="4" stroke-linecap="round"/><polygon points="24,16 46,16 46,48 35,40 24,48" fill="#2f7a78" stroke="#1c1816" stroke-width="3"/><line x1="35" y1="21" x2="35" y2="35" stroke="#e0b34a" stroke-width="3"/>`,
  seal:      `<polygon points="32,10 46,18 44,48 20,48 18,18" fill="#2b2638" stroke="#e0b34a" stroke-width="3.5"/><line x1="32" y1="20" x2="32" y2="40" stroke="#c79bff" stroke-width="4"/><line x1="26" y1="28" x2="38" y2="28" stroke="#c79bff" stroke-width="3"/><line x1="32" y1="48" x2="32" y2="56" stroke="#d0553a" stroke-width="3"/>`,
  mirror:    `<circle cx="32" cy="32" r="20" fill="#e0b34a" stroke="#1c1816" stroke-width="3.5"/><circle cx="32" cy="32" r="13" fill="#8fe8e0" stroke="#1c1816" stroke-width="2.5"/><circle cx="28" cy="28" r="4" fill="#ffffff"/>`,
  rod:       `<line x1="12" y1="52" x2="52" y2="12" stroke="#b8241a" stroke-width="8" stroke-linecap="round"/><line x1="12" y1="52" x2="21" y2="43" stroke="#f0c248" stroke-width="10" stroke-linecap="round"/><line x1="43" y1="21" x2="52" y2="12" stroke="#f0c248" stroke-width="10" stroke-linecap="round"/><circle cx="32" cy="32" r="3.5" fill="#fff2b0"/>`,
  ember_gold:`<polygon points="32,8 46,22 52,40 32,54 12,40 18,22" fill="#d97b24" stroke="#1c1816" stroke-width="3.5"/><polygon points="32,14 42,26 38,44 26,44 22,26" fill="#ffd866"/><circle cx="32" cy="30" r="6" fill="#ffffff"/>`,
  star_iron: `<polygon points="32,8 50,18 54,38 38,54 18,50 10,30" fill="#2d2648" stroke="#1c1816" stroke-width="4"/><polygon points="32,13 44,22 36,36 22,30" fill="#8b6eff"/><polygon points="38,28 48,36 36,48 28,40" fill="#ffd970"/><circle cx="33" cy="25" r="3.5" fill="#ffffff"/>`,
  heart_fire:`<path d="M32,6 C44,18 54,28 50,44 C47,53 39,58 32,58 C25,58 17,53 14,44 C10,28 20,18 32,6 Z" fill="#e03a18" stroke="#1c1816" stroke-width="4"/><path d="M32,16 C40,25 44,33 41,44 C39,49 35,52 32,52 C29,52 25,49 23,44 C20,33 24,25 32,16 Z" fill="#ff9e2c"/><circle cx="32" cy="39" r="7" fill="#fff5b8"/>`,
  lingzhi:   `<path d="M28,36 L26,54 L36,54 L35,36 Z" fill="#8e4a2a" stroke="#1c1816" stroke-width="3.5"/><path d="M10,32 C10,16 54,16 54,32 C54,40 42,42 32,38 C22,42 10,40 10,32 Z" fill="#c93b2b" stroke="#1c1816" stroke-width="4"/><path d="M16,29 C18,20 46,20 48,29" fill="none" stroke="#ffd875" stroke-width="3.5" stroke-linecap="round"/>`,
  shouyuan_pill:`<circle cx="32" cy="32" r="20" fill="#3a6b54" stroke="#1c1816" stroke-width="3.5"/><circle cx="32" cy="32" r="13" fill="#f2be42" stroke="#1c1816" stroke-width="3"/><circle cx="28" cy="27" r="4.5" fill="#fff8cc"/>`,
  blood_ledger:`<rect x="14" y="10" width="36" height="44" rx="3" fill="#e8d4b0" stroke="#1c1816" stroke-width="4"/><line x1="21" y1="20" x2="43" y2="20" stroke="#5a3e2b" stroke-width="3"/><line x1="21" y1="28" x2="41" y2="28" stroke="#5a3e2b" stroke-width="3"/><rect x="29" y="34" width="14" height="14" fill="#c82822" stroke="#1c1816" stroke-width="2.5"/>`,
  blood_tally:`<polygon points="32,7 48,17 45,51 32,58 19,51 16,17" fill="#3a1218" stroke="#1c1816" stroke-width="4"/><polygon points="32,12 43,20 41,47 32,52 23,47 21,20" fill="#8f1d24"/><path d="M32,19 L32,43 M25,27 L39,27 M26,37 L38,37" stroke="#ff7a52" stroke-width="3.5" stroke-linecap="round"/>`,
  star_chart:`<circle cx="32" cy="32" r="21" fill="#233763" stroke="#1c1816" stroke-width="4"/><circle cx="32" cy="32" r="15" fill="none" stroke="#f3c167" stroke-width="2.5" stroke-dasharray="6 4"/><circle cx="32" cy="32" r="5" fill="#fff2b8"/><circle cx="22" cy="23" r="2.8" fill="#8ce4ff"/><circle cx="43" cy="25" r="2.8" fill="#8ce4ff"/><circle cx="39" cy="43" r="2.8" fill="#ffd86e"/>`,
  yanqiu_flag:`<line x1="18" y1="9" x2="18" y2="55" stroke="#6e4a2a" stroke-width="5" stroke-linecap="round"/><polygon points="21,13 51,19 44,33 51,45 21,41" fill="#18786e" stroke="#1c1816" stroke-width="3.5" stroke-linejoin="round"/><polygon points="34,21 41,28 34,35 27,28" fill="#f3c167"/>`,
  firefly_lamp:`<line x1="22" y1="10" x2="44" y2="10" stroke="#7a4e28" stroke-width="4" stroke-linecap="round"/><polygon points="24,18 40,18 46,36 38,50 26,50 18,36" fill="#2c6e60" stroke="#1c1816" stroke-width="3.5"/><circle cx="32" cy="34" r="9" fill="#ffe875"/><circle cx="49" cy="22" r="3" fill="#a8ff78"/>`,
  copper_cane:`<path d="M24,54 L34,20 C36,13 46,13 47,21 C48,27 41,30 38,26" fill="none" stroke="#c4562a" stroke-width="7" stroke-linecap="round"/><path d="M24,54 L34,20" stroke="#f3c167" stroke-width="3" stroke-dasharray="4 5"/><circle cx="44" cy="18" r="4.5" fill="#ff962e"/>`,
  spear_ic:  `<line x1="12" y1="52" x2="42" y2="22" stroke="#5a3426" stroke-width="6" stroke-linecap="round"/><path d="M36,24 C32,32 28,34 24,32" fill="none" stroke="#e03628" stroke-width="5" stroke-linecap="round"/><polygon points="54,10 45,27 37,19" fill="#eef4fa" stroke="#1c1816" stroke-width="3"/>`,
  twin_blades:`<path d="M46,10 C54,22 44,40 24,50 L19,44 C34,34 42,20 46,10 Z" fill="#ffd89a" stroke="#1c1816" stroke-width="3.5"/><path d="M18,10 C10,22 20,40 40,50 L45,44 C30,34 22,20 18,10 Z" fill="#ff6a42" stroke="#1c1816" stroke-width="3.5"/>`,
  qingyun_seal:`<rect x="13" y="34" width="38" height="20" rx="3" fill="#e6b84a" stroke="#1c1816" stroke-width="4"/><rect x="18" y="39" width="28" height="10" fill="#2c6e6a"/><polygon points="32,8 43,34 21,34" fill="#6ee8cb" stroke="#1c1816" stroke-width="3.5"/><polygon points="21,16 30,34 13,34" fill="#46bfa6" stroke="#1c1816" stroke-width="3"/><polygon points="43,16 51,34 34,34" fill="#46bfa6" stroke="#1c1816" stroke-width="3"/><circle cx="32" cy="18" r="3" fill="#fff7cc"/>`,
  xuelian_ic:`<path d="M49,9 C57,21 47,39 24,49 L18,42 C36,32 43,19 49,9 Z" fill="#ff3e6c" stroke="#1c1816" stroke-width="3.5"/><path d="M46,14 C49,23 41,34 26,42" fill="none" stroke="#ffd878" stroke-width="2.5" stroke-linecap="round"/><polygon points="22,36 30,38 26,46 18,44" fill="#f0b84c" stroke="#1c1816" stroke-width="2.5"/><path d="M19,43 L11,53" stroke="#4a1628" stroke-width="6" stroke-linecap="round"/><circle cx="10" cy="54" r="3.5" fill="#ff4d7e" stroke="#1c1816" stroke-width="2"/>`,
  hongmeng_gold:`<polygon points="32,6 50,18 54,40 32,56 10,40 14,18" fill="#6c2fc4" stroke="#1c1816" stroke-width="4"/><polygon points="32,12 45,22 42,42 22,42 19,22" fill="#c796ff"/><ellipse cx="32" cy="31" rx="22" ry="8" transform="rotate(-24 32 31)" fill="none" stroke="#ffe47a" stroke-width="3.2"/><circle cx="32" cy="30" r="6.5" fill="#fff8cc"/>`,
  helm:      `<path d="M14,40 C14,20 50,20 50,40 Z" fill="#c8a24a" stroke="#1c1816" stroke-width="3.5"/><rect x="10" y="38" width="44" height="7" rx="2" fill="#8a2f25" stroke="#1c1816" stroke-width="3"/><path d="M32,20 L36,8 L28,8 Z" fill="#ffe27a" stroke="#1c1816" stroke-width="2.5"/>`,
  legs:      `<path d="M18,12 L46,12 L48,54 L36,54 L32,26 L28,54 L16,54 Z" fill="#4a5a6e" stroke="#1c1816" stroke-width="3.5" stroke-linejoin="round"/><rect x="17" y="12" width="30" height="7" fill="#e0b34a" stroke="#1c1816" stroke-width="2.5"/>`,
  boots:     `<path d="M20,10 L34,10 L34,38 L52,44 L52,54 L16,54 L18,38 Z" fill="#3a2a22" stroke="#1c1816" stroke-width="3.5" stroke-linejoin="round"/><rect x="15" y="50" width="38" height="5" fill="#f2ede0" stroke="#1c1816" stroke-width="2"/><rect x="19" y="10" width="16" height="6" fill="#e0b34a"/>`,
  coldflower_ic:`<line x1="32" y1="36" x2="32" y2="56" stroke="#2d7a6e" stroke-width="4.5" stroke-linecap="round"/><polygon points="32,8 38,22 32,30 26,22" fill="#9cf2ff" stroke="#1c1816" stroke-width="3"/><polygon points="52,20 41,30 33,28 40,18" fill="#70d8ff" stroke="#1c1816" stroke-width="3"/><polygon points="12,20 24,18 31,28 23,30" fill="#70d8ff" stroke="#1c1816" stroke-width="3"/><polygon points="48,40 35,38 33,30 44,29" fill="#54bcf2" stroke="#1c1816" stroke-width="3"/><polygon points="16,40 20,29 31,30 29,38" fill="#54bcf2" stroke="#1c1816" stroke-width="3"/><circle cx="32" cy="29" r="5" fill="#ffffff"/>`
};
export function svgDataUrl(kind) {
  // 优先命中 assets/icons/items/<kind>.svg 编译期内联高清 128x128 矢量图标（零外链、永不裂图）
  const inlineKey = `icons/items/${kind}.svg`;
  if (ICON_MAP && ICON_MAP[inlineKey]) return ICON_MAP[inlineKey];
  const body = SVG_PATHS[kind] || SVG_PATHS.jade;
  return "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>`);
}

const ICON_MAP = typeof __ICON_INLINE__ !== "undefined" ? __ICON_INLINE__ : null;
/** 将 icons/... 相对路径解析为编译期内联 Data URI，确保断网/切后台/WebView 下零外部请求、永不裂图 */
export function resolveIconUrl(url) {
  if (!url || url.startsWith("data:")) return url;
  const clean = url.replace(/^\.\//, "");
  return (ICON_MAP && ICON_MAP[clean]) || url;
}

export const giftCat = (id) => (ITEMS[id] ? ITEMS[id].cat : null);
export function itemIcon(id) {
  const it = ITEMS[id]; if (!it) return "";
  const src = it.svg ? svgDataUrl(it.svg) : resolveIconUrl(`icons/items/${id}.png`);
  return `<span class="it-slot"><img class="it-ic" src="${src}" alt=""></span>`;
}
export const svgSlotIcon = (kind) => `<span class="it-slot"><img class="it-ic" src="${svgDataUrl(kind)}" alt=""></span>`;
export const coinIcon = () => `<img class="coin-ic" src="${resolveIconUrl("icons/items/coin.png")}" alt="">`;

export function bagCount(S, id) { return id === "pot" ? S.pot : id === "herb" ? S.herb : (S.bag[id] || 0); }
export function bagAdd(S, id, n = 1) {
  if (id === "pot") S.pot = Math.max(0, S.pot + n);
  else if (id === "herb") S.herb = Math.max(0, S.herb + n);
  else { S.bag[id] = Math.max(0, (S.bag[id] || 0) + n); if (!S.bag[id]) delete S.bag[id]; }
}
export function bagList(S) {
  const out = []; if (S.pot) out.push(["pot", S.pot]); if (S.herb) out.push(["herb", S.herb]);
  for (const id in S.bag) if (S.bag[id] > 0 && ITEMS[id]) out.push([id, S.bag[id]]);
  return out;
}

/* ---------- 炼丹（对照文字版 crafting.js：三株同阶灵草一炉，成丹率随丹术等级上升，炸炉返还灵草一株） ---------- */
export const RECIPES = [
  { id: "pot", n: "回春丹", herb: "herb", cost: 3, base: 0.75 },
  { id: "jiling", n: "聚灵丹", herb: "herb", cost: 3, base: 0.6, alc: 1 },
  { id: "peiyuan", n: "培元丹", herb: "redherb", cost: 3, base: 0.55, alc: 1 },
  { id: "cuiti", n: "淬体丹", herb: "redherb", cost: 2, base: 0.5, alc: 1, core: "core1" },
  { id: "pojing", n: "破境丹", herb: "redherb", cost: 3, base: 0.35, alc: 2, core: "core2" }
];
export const alcLevel = (S) => Math.min(12, Math.floor(Math.sqrt((S.alc || 0) / 6)));
export function alcChance(S, r) {
  return Math.max(0.1, Math.min(0.96, r.base + 0.03 * alcLevel(S) + (S.flags.recipe ? 0.15 : 0) + (S.flags.recipe2 ? 0.12 : 0)));
}
