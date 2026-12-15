import { makeChart } from "./ziwei-engine.js";
import { LINES,TOKENS,questOf,flagOf,DESTINY_QUESTS } from "./ziwei-data.js";

// 不信任导入码里的星位、数值和动态文本。由生辰重建，保留原起盘时间、签数与已结因果。
export function setChart(s,chart) {
  const line=chart.destinyLine;
  s.ziwei=chart;
  s.flags.zwDone=1;
  for(const key of LINES) {
    const id=questOf(key);
    if(s.q[id]==="done" || s.flags[flagOf(key)]===1) {
      s.q[id]="done"; s.flags[flagOf(key)]=1;
    } else if(key!==line) delete s.q[id];
    else if(!Number.isInteger(s.q[id]) || !DESTINY_QUESTS[id].steps[s.q[id]]) s.q[id]=0;
  }
  chart.token=TOKENS[line];
}
export function restoreChart(s) {
  const raw=s.ziwei;
  if(raw?.birth) {
    try {
      const chart=makeChart(raw.birth);
      if(Number.isSafeInteger(raw.createdAt) && raw.createdAt>0) chart.createdAt=raw.createdAt;
      if(Number.isInteger(raw.rerollsLeft)) chart.rerollsLeft=Math.max(0,Math.min(3,raw.rerollsLeft));
      setChart(s,chart); return;
    } catch {
      // 仅丢弃损坏的盘面，不重建整份老档；可回镇免费补盘。
    }
  }
  delete s.ziwei; delete s.flags.zwDone;
  for (const line of LINES) if(s.q[questOf(line)]!=="done") delete s.q[questOf(line)];
}
