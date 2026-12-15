// 生辰只按玩家选定的公历日期和时支排盘，不取设备时区，也不向外发出生辰。
// 历表：香港天文台公农历对照表 https://www.hko.gov.hk/tc/gts/time/conversion.htm
// 自 1939 年正月初一顺数（含 1940 年元旦所需的前一腊月）。每年的低四位为闰月序号，
// 其上从低到高每位为一朔望月的大小，闰月按实际次序插入，置位为三十天。
const YEARS=[
  0x0a930, 0x052b0, 0x0a5b6, 0x0aad0, 0x056a0, 0x1b554, 0x0ba40, 0x0b490, 0x1a932, 0x0a950, // 1939
  0x152d7, 0x05360, 0x0aad0, 0x15aa5, 0x05b20, 0x0da50, 0x1d4a3, 0x0d4a0, 0x0a958, 0x0a970, // 1949
  0x05560, 0x0ab56, 0x0ad50, 0x06d20, 0x0ea54, 0x0ea50, 0x064a0, 0x0c973, 0x0a9b0, 0x155a7, // 1959
  0x056a0, 0x0b690, 0x17525, 0x0b520, 0x0b250, 0x164b4, 0x0a4b0, 0x14ab8, 0x02ad0, 0x056d0, // 1969
  0x0b696, 0x0da90, 0x0d920, 0x1d254, 0x0d250, 0x1a4da, 0x0a560, 0x02b60, 0x05b56, 0x06d50, // 1979
  0x0ea90, 0x1e925, 0x0e920, 0x0d260, 0x0a563, 0x0a570, 0x14d68, 0x035a0, 0x06d50, 0x16c95, // 1989
  0x07490, 0x06930, 0x152b4, 0x052b0, 0x0a5b0, 0x155a2, 0x056a0, 0x1b557, 0x0ba40, 0x0b490, // 1999
  0x1a935, 0x0a950, 0x052d0, 0x0aad4, 0x0ab50, 0x15aa9, 0x05d20, 0x0da50, 0x1d4a6, 0x0d4a0, // 2009
  0x0c950, 0x152e4, 0x05560, 0x0ab50, 0x15b22, 0x06d20, 0x0ea56, 0x07250, 0x064b0, 0x0c975, // 2019
  0x0cab0, 0x055a0, 0x0ad63, 0x0b690, 0x1752b, 0x0b520, 0x0b250, 0x1a4b6, 0x0a4b0, 0x04ab0, // 2029
  0x055b5, 0x05ad0, // 2039
];

const DAY=86400000, BASE=Date.UTC(1939,1,19);
const STEM="甲乙丙丁戊己庚辛壬癸";
export const BRANCH="子丑寅卯辰巳午未申酉戌亥";
const mod=(x,n=12)=>(x%n+n)%n;
const monthCount=bits=>12+Number(!!(bits&15));
const daysOf=(bits,idx)=>29+((bits>>(idx+4))&1);
const springs=[0];
for(const bits of YEARS) {
  let span=0;
  for(let i=0;i<monthCount(bits);i++) span+=daysOf(bits,i);
  springs.push(springs[springs.length-1]+span);
}

export function solarToLunar(year,month,day) {
  if(![year,month,day].every(Number.isInteger) || year<1940 || year>2040 ||
      month<1 || month>12 || day<1 || day>new Date(Date.UTC(year,month,0)).getUTCDate())
    throw new RangeError("生辰须为 1940 至 2040 年的有效公历日期");
  const offset=(Date.UTC(year,month-1,day)-BASE)/DAY;
  let idx=year-1939;
  if(offset<springs[idx]) idx--;
  const bits=YEARS[idx], leap=bits&15, lunarYear=1939+idx;
  let diff=offset-springs[idx], i=0;
  while(i<monthCount(bits) && diff>=daysOf(bits,i)) diff-=daysOf(bits,i++);
  const stem=mod(lunarYear-4,10), branch=mod(lunarYear-4);
  return {
    year:lunarYear, month:leap && i>=leap ? i : i+1, day:diff+1, isLeap:leap!==0 && i===leap,
    stem, branch, ganzhi:STEM[stem]+BRANCH[branch]
  };
}

// 安星、闰月及四化口径参考 Renhuai123/ziwei-doushu 的 constants、algorithm 与 patterns。
// https://github.com/Renhuai123/ziwei-doushu/tree/main/lib/ziwei
const PALACES=["命宫","兄弟宫","夫妻宫","子女宫","财帛宫","疾厄宫","迁移宫","交友宫","官禄宫","田宅宫","福德宫","父母宫"];
const JU_NAMES=["","","水二局","木三局","金四局","土五局","火六局"];
// 甲子起每两个干支共一纳音，按水二木三金四土五火六直接编码。
const NAYIN="463546254325632463546254325632";
export const SI_HUA_TABLE=[
  ["廉贞","破军","武曲","太阳"], ["天机","天梁","紫微","太阴"],
  ["天同","天机","文昌","廉贞"], ["太阴","天同","天机","巨门"],
  ["贪狼","太阴","右弼","天机"], ["武曲","贪狼","天梁","文曲"],
  ["太阳","武曲","太阴","天同"], ["巨门","太阳","文曲","文昌"],
  ["天梁","紫微","左辅","武曲"], ["破军","巨门","太阴","贪狼"]
];
const KUI=[1,0,11,11,1,0,1,6,3,3], YUE=[7,8,9,9,7,8,7,2,5,5];
const LU=[2,3,5,6,5,6,8,9,11,0];
const ZI=[["紫微",0],["天机",-1],["太阳",-3],["武曲",-4],["天同",-5],["廉贞",-8]];
const FU=[["天府",0],["太阴",1],["贪狼",2],["巨门",3],["天相",4],["天梁",5],["七杀",6],["破军",10]];

function juOf(stem,branch) {
  // 在与命宫同支的五组干支中，找与宫干相同者。
  let n=branch;
  while(n%10!==stem) n+=12;
  return Number(NAYIN[Math.floor(n/2)]);
}

function placeStars(chart,month) {
  const {lunar,mingBranch,shenBranch,palaces}=chart, hour=chart.birth.hour;
  const {stem,branch,day}=lunar;
  const at=b=>palaces[mod(mingBranch-b)];
  // 五虎遁年起寅干，其余随支顺布；命起逆推十二宫。
  for(const [i,name] of PALACES.entries()) {
    const b=mod(mingBranch-i), s=mod(stem*2+2+mod(b-2),10);
    palaces.push({name,branch:b,stem:s,ganzhi:STEM[s]+BRANCH[b],isMing:i===0,isShen:b===shenBranch,
      stars:[],auxStars:[],borrowedStars:[],sihua:[]});
  }
  const ju=chart.wuxingJu=juOf(palaces[0].stem,mingBranch);
  chart.wuxingJuName=JU_NAMES[ju];
  // 初一从寅顺数至商数，所补奇数逆、偶数顺；天府与紫微沿寅申轴对称。
  const quotient=Math.ceil(day/ju), add=quotient*ju-day;
  const zw=1+quotient+(add%2?-add:add);
  for(const [name,d] of ZI) at(zw+d).stars.push(name);
  for(const [name,d] of FU) at(4-zw+d).stars.push(name);
  const lu=LU[stem], triad=branch%4;
  const aux={
    左辅:month+3,右弼:11-month,文昌:10-hour,文曲:4+hour,
    天魁:KUI[stem],天钺:YUE[stem],禄存:lu,天马:[2,11,8,5][triad],
    擎羊:lu+1,陀罗:lu-1,火星:[2,3,1,9][triad]+hour,铃星:(triad===2?3:10)+hour
  };
  for(const [name,b] of Object.entries(aux)) at(b).auxStars.push(name);
  for(const p of palaces) if(!p.stars.length) p.borrowedStars=at(p.branch+6).stars.slice();
  // 借星不借四化，四化始终只标原星所在宫（包括昌曲辅弼）。
  for(const [j,star] of SI_HUA_TABLE[stem].entries()) {
    const index=palaces.findIndex(p=>p.stars.includes(star)||p.auxStars.includes(star));
    const type="禄权科忌"[j], p=palaces[index];
    p.sihua.push({type,star});
    chart.sihua[type]={star,index,palace:p.name};
  }
  chart.mingStars=effective(palaces[0]).slice();
}
const effective=p=>p.stars.length?p.stars:p.borrowedStars;

// 兼格全收；主系优先取特殊同宫、朝斗等窄格，避免被广义杀破狼、借星覆盖。
// 定稿列的十六格以外，另保留「紫微坐命」这个基础判词，不能把所有帝星都判作紫府同宫。
export function identifyPatterns(palaces) {
  const ming=palaces[0], b=ming.branch, opp=palaces[6];
  const san=new Set([0,4,8,6].flatMap(i=>palaces[i].stars.concat(palaces[i].auxStars)));
  const gathered=(...names)=>names.every(n=>san.has(n));
  const seated=(...names)=>names.every(n=>ming.stars.includes(n));
  const at=(pos,star)=>palaces[mod(b-pos)].stars.includes(star);
  const matches=[], take=(ok,line,name)=>{if(ok) matches.push({line,name});};
  take(seated("紫微","天府"),"emperor","紫府同宫格");
  take(seated("紫微") && ["左辅","右弼"].every(x=>ming.auxStars.includes(x)),"emperor","君臣庆会格");
  take(b===10 && seated("天府","廉贞"),"emperor","天府朝垣格");
  take([0,2,6,8].includes(b) && seated("七杀"),"wolf","七杀朝斗格");
  take([7,8].includes(b) && seated("廉贞"),"wolf","雄宿朝元格");
  take([0,6].includes(b) && seated("破军"),"wolf","英星入庙格");
  take(b===7 && !ming.stars.length && ["太阳","太阴"].every(x=>opp.stars.includes(x)),"star","明珠出海格");
  take([5,9].includes(b) && at(5,"太阳") && at(9,"太阴"),"star","日月并明格");
  take(gathered("太阳","天梁","文昌","禄存"),"star","阳梁昌禄格");
  take(seated("巨门","太阳"),"star","巨日同宫格");
  take(seated("武曲","贪狼"),"peach","贪武同行格");
  take(seated("廉贞","贪狼"),"peach","廉贪桃花格");
  take(palaces[10].stars.includes("天同"),"peach","天同福德格");
  take(seated("紫微"),"emperor","紫微坐命");
  take(!ming.stars.length,"peach","命无正曜·借星逆命格");
  take(gathered("天机","太阴","天同","天梁"),"star","机月同梁格");
  take(gathered("七杀","破军","贪狼"),"wolf","杀破狼格");

  // 未入列格仍按命宫主星定系，不能为了分线强造古格。
  let fallback="star";
  if(["天府","天相","武曲"].some(x=>seated(x))) fallback="emperor";
  else if(["七杀","破军"].some(x=>seated(x))) fallback="wolf";
  else if(["贪狼","廉贞","天同"].some(x=>seated(x))) fallback="peach";
  return {patterns:matches.map(p=>p.name),destinyLine:matches[0]?.line || fallback};
}

// 命宫主内在、官禄主手段。按两宫本星（空宫借对宫）加权，同分最多保留两个极契。
const ROADS={
  紫微:["rod","sword"],天机:["mage","gourd"],太阳:["sword","body"],武曲:["saber","body"],
  天同:["gourd","body"],廉贞:["saber","mage"],天府:["body","rod"],太阴:["mage","sword"],
  贪狼:["gourd","saber"],巨门:["mage","rod"],天相:["sword","gourd"],天梁:["body","sword"],
  七杀:["saber","sword"],破军:["rod","saber"]
};
function assess(palaces) {
  const scores={sword:0,saber:0,rod:0,gourd:0,mage:0,body:0};
  for(const i of [8,0]) for(const name of effective(palaces[i])) {
    const [a,b]=ROADS[name];
    scores[a]+=3; scores[b]+=1;
  }
  const order=Object.keys(scores).sort((a,b)=>scores[b]-scores[a]);
  const favored=scores[order[0]]===scores[order[1]]?2:1;
  const compatible=scores[order[favored+1]]>0?2:1;
  const fit={};
  order.forEach((k,i)=>{fit[k]=i<favored?"天命极契":i<favored+compatible?"契合":"常态";});
  return fit;
}

export function makeChart(birth) {
  const {year,month,day,hour,gender,mode="custom"}=birth || {};
  if (!Number.isInteger(hour) || hour<0 || hour>11 || !["male","female"].includes(gender) ||
      !["custom","roll"].includes(mode)) throw new RangeError("无效的生辰时支、性别或起盘方式");
  const lunar=solarToLunar(year,month,day);
  // 闰月按月中分界取安星月，生辰仍记实际闰月；子时在所选日期上计算，不另跨日。
  const m=lunar.month+Number(lunar.isLeap && lunar.day>15);
  const chart={
    birth:{year,month,day,hour,gender,mode}, lunar,
    mingBranch:mod(m+1-hour), shenBranch:mod(m+1+hour),
    palaces:[], sihua:{}, rerollsLeft:3, createdAt:Date.now()
  };
  placeStars(chart,m);
  return Object.assign(chart,identifyPatterns(chart.palaces),{schoolFit:assess(chart.palaces)});
}

export function rollBirth() {
  const start=Date.UTC(1940,0,1), end=Date.UTC(2041,0,1);
  const d=new Date(start+Math.floor(Math.random()*((end-start)/DAY))*DAY);
  return {year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate(),
    hour:Math.floor(Math.random()*12),gender:Math.random()<.5?"male":"female",mode:"roll"};
}

// 调试预设沿用完整真盘，读档重算不会出现手改命系与星位不符。
export function chartForLine(line) {
  const sample={emperor:[4,4], wolf:[1,3], star:[1,0], peach:[4,7]};
  if(!Object.prototype.hasOwnProperty.call(sample,line)) throw new RangeError("未知宿命");
  const [day,hour]=sample[line];
  return makeChart({year:2000,month:1,day,hour,gender:"male",mode:"custom"});
}
