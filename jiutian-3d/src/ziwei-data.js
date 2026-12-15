// 任务索引与互动坐标同源，罗盘、任务页、地图判定不另抄一份。
export const LINES=["emperor","wolf","star","peach"];
export const TOKENS={emperor:"潜龙竹筹",wolf:"孤狼刀穗",star:"天纪残页",peach:"红鸾签绳"};
export const flagOf=line=>"zw"+line[0].toUpperCase()+line.slice(1)+"Done";
export const questOf=line=>"sq_zw_"+line;
const step=(d,map,x,z)=>({d,map,at:()=>[x,z]});
const quest=(n,...steps)=>({n,side:1,steps});
export const DESTINY_QUESTS={
  sq_zw_emperor:quest("紫微潜龙 · 断板天机",
    step("青云镇西街，问吴瞎子为何竹筹无字","town",-6.6,6),
    step("青云山论道亭古碑南侧，拓下第一枚潜龙残印","sect",19.5,-17),
    step("天机城观星台南阶，借星光补齐第二枚潜龙残印","tianji",0,7),
    step("在观星台南阶合印，直面潜龙心魔","tianji",0,7)),
  sq_zw_wolf:quest("煞星破劫 · 孤狼问刀",
    step("青云镇南坡大路，揭下画着自己背影的通缉令","town",0,37),
    step("黄沙城鬼灯巷南口，向独眼老七问猎煞榜","huangsha",-12,3),
    step("枯骨关外白骨沙丘，迎战魔渊猎手","huangsha",5,1),
    step("白骨荒漠古道，赴孤狼弃刀客之约","huangsha",10,8.5)),
  sq_zw_star:quest("天机借星 · 因果问心",
    step("在天机城找阿萤或沈砚秋辨识《天纪》残页","tianji",0,-12),
    step("破蓬莱仙岛东礁「月潮阵」","penglai",16,8),
    step("返回天机城观星台南阶，破「因果阵」","tianji",0,4),
    step("前往天机城观星台北阶，破「对宫阵」","tianji",0,-5)),
  sq_zw_peach:quest("红尘宿缘 · 三生签",
    step("青云镇长街花灯下，为一位相识的红颜系签","town",0,8),
    step("蓬莱渡口北侧，月下赴约（须结识两位红颜）","penglai",0,16))
};
