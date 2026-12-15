// 独立边界回归：直接执行将被构建的纯函数源码，不依赖浏览器、网络、第三方历库或宿主时区。
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const source=await readFile(new URL("../src/ziwei-engine.js",import.meta.url));
const {makeChart,rollBirth,solarToLunar,chartForLine}=await import("data:text/javascript;base64,"+source.toString("base64"));
const birth=(year,month,day,hour=0)=>({year,month,day,hour,gender:"female",mode:"custom"});
const lunar=(...args)=>{
  const {year,month,day,isLeap,ganzhi}=solarToLunar(...args);
  return [year,month,day,isLeap,ganzhi];
};

// 对照香港天文台历表的元旦、年初一、闰月初一及「2033 年问题」。
for(const [y,m,d,ly,lm,ld,leap,gz] of [
  [1940,1,1,1939,11,22,false,"己卯"],[1940,2,8,1940,1,1,false,"庚辰"],
  [2000,1,1,1999,11,25,false,"己卯"],[2000,2,5,2000,1,1,false,"庚辰"],
  [2020,5,23,2020,4,1,true,"庚子"],[2023,3,22,2023,2,1,true,"癸卯"],
  [2024,2,9,2023,12,30,false,"癸卯"],[2024,2,10,2024,1,1,false,"甲辰"],
  [2025,7,25,2025,6,1,true,"乙巳"],[2033,12,22,2033,11,1,true,"癸丑"],
  [2040,12,31,2040,11,28,false,"庚申"]
]) assert.deepEqual(lunar(y,m,d),[ly,lm,ld,leap,gz],y+"-"+m+"-"+d);
for(const args of [[1939,12,31],[2041,1,1],[2001,2,29],[2000,4,31],[1998,0,2],[2000,1,0],
  [2000,1,1,-1],[2000,1,1,12],[2000,2.1,1,0]])
  assert.throws(()=>makeChart(birth(...args)),RangeError);
assert.throws(()=>makeChart({...birth(2000,1,1),gender:"?"}),RangeError);
assert.equal(makeChart(birth(2000,2,29)).lunar.day,25);
const before=makeChart(birth(2025,8,8)), after=makeChart(birth(2025,8,9));
assert.equal(before.lunar.isLeap,true);
assert.equal(after.lunar.day,16);
assert.equal(before.mingBranch,7);
assert.equal(after.mingBranch,8);
assert.equal(after.shenBranch,8);
const first=makeChart(birth(2024,2,10));
assert.equal(first.wuxingJu,6);
assert.equal(first.palaces[0].ganzhi,"丙寅");
assert.equal(first.shenBranch,first.mingBranch);
assert.deepEqual(first.palaces[0].stars,[]);
assert.deepEqual(first.palaces[0].borrowedStars,["天机","太阴"]);
assert.deepEqual(first.sihua["忌"],{star:"太阳",index:8,palace:"官禄宫"});
assert.deepEqual(first.palaces[9].sihua,[{type:"权",star:"破军"},{type:"科",star:"武曲"}]);
assert.deepEqual(first.palaces[5].stars,["紫微","贪狼"]);
const tables=["廉贞破军武曲太阳","天机天梁紫微太阴","天同天机文昌廉贞","太阴天同天机巨门","贪狼太阴右弼天机",
  "武曲贪狼天梁文曲","太阳武曲太阴天同","巨门太阳文曲文昌","天梁紫微左辅武曲","破军巨门太阴贪狼"];
for(const [i,entry] of tables.entries()) {
  const c=makeChart(birth(1994+i,5,1));
  assert.equal(Object.values(c.sihua).map(h=>h.star).join(""),entry);
}

let dates=0, prev;
for(let t=Date.UTC(1940,0,1);t<Date.UTC(2041,0,1);t+=86400000) {
  const d=new Date(t), l=solarToLunar(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate());
  assert(l.month>=1 && l.month<=12 && l.day>=1 && l.day<=30);
  if(prev) {
    if(l.day===1) {
      assert(prev.day===29 || prev.day===30);
      assert.equal(l.month,l.isLeap?prev.month:prev.month%12+1);
      assert.equal(l.year,prev.year+Number(!l.isLeap && l.month===1));
    } else assert.equal(l.day,prev.day+1);
  }
  dates++;prev=l;
}
const patterns=new Set(), lines=new Set(), elements=new Set();
for(let n=0;n<366;n++) for(let hour=0;hour<12;hour++) {
  const d=new Date(Date.UTC(2000,0,1+n));
  const c=makeChart(birth(2000,d.getUTCMonth()+1,d.getUTCDate(),hour));
  const p=c.palaces;
  assert.equal(new Set(p.map(g=>g.branch)).size,12);
  assert.equal(p.filter(g=>g.isShen).length,1);
  assert.equal(p.find(g=>g.isShen).branch,c.shenBranch);
  assert.equal(new Set(p.flatMap(g=>g.stars)).size,14);
  assert.equal(new Set(p.flatMap(g=>g.auxStars)).size,12);
  assert.equal(p.flatMap(g=>g.sihua).length,4);
  for(const [i,g] of p.entries()) {
    assert.deepEqual(g.borrowedStars,g.stars.length?[]:p[(i+6)%12].stars);
    assert(g.stars.length || g.borrowedStars.length);
    for(const h of g.sihua) assert.equal(c.sihua[h.type].index,i);
  }
  assert.deepEqual(Object.keys(c.schoolFit).sort(),["body","gourd","mage","rod","saber","sword"]);
  for(const label of ["天命极契","契合"]) assert([1,2].includes(Object.values(c.schoolFit).filter(v=>v===label).length));
  c.patterns.forEach(name=>patterns.add(name)); lines.add(c.destinyLine); elements.add(c.wuxingJu);
}
for(const name of ["紫府同宫","君臣庆会","天府朝垣","杀破狼","七杀朝斗","雄宿朝元","英星入庙","机月同梁",
  "日月并明","阳梁昌禄","巨日同宫","明珠出海","贪武同行","廉贪桃花","天同福德","命无正曜·借星逆命"])
  assert(patterns.has(name+"格"),name);
assert(patterns.has("紫微坐命"));
assert.equal(lines.size,4); assert.equal(elements.size,5);
for(const line of ["emperor","wolf","star","peach"]) {
  assert(lines.has(line));
  assert.equal(makeChart(chartForLine(line).birth).destinyLine,line);
}
for(let i=0;i<64;i++) assert.equal(makeChart(rollBirth()).birth.mode,"roll");
console.log("紫微回归通过："+dates+" 个历日，4392 张完整命盘，十干四化、五行局、十六格及紫微坐命、四大宿命。");
