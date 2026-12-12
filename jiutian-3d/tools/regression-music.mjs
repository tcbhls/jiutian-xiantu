// 使用浏览器原生音频图；不改系统音量。检查场景优先级、回收上限和普攻两段的兵器路由。
export async function music({j,G,wear,start,ok}) {
  await start({realm:13,ruyi:5,flags:{chapter3:1,fly:1}});
  const a=G.sfx, stats=a.musicStats;
  const {bgm,sfx,mood}=a.musicState();
  try {
    a.musicPause(false); a.musicOpt({bgm:true,sfx:true});
    const tracks=new Set();
    for (const [map,action,expected,trib] of [
      ["town","town","town"],["town","wild","town"],["town","battle","battle"],["sect","boss","battle"],
      ["sect","wild","sect"],["sea","town","sea"],["penglai","wild","sea"],["tianji","town","tianji"],
      ["tiangong","town","tiangong"],["huangsha","wild","huangsha"],["moyuan","wild","moyuan"],
      ["abode","town","abode"],["sect","boss","tribulation",true]
    ]) {
      a.musicSet(action,map,!!trib);
      const v=stats();
      ok(v.track===expected && v.title && v.clock===1 && v.voices>0 && v.channels<=2,
        map+" · "+action+" 自动配乐 "+expected);
      tracks.add(v.track);
    }
    ok(tracks.size===10 && stats().total===10,"十首独立乐章及城外、首领变奏");
    for (let i=0;i<60;i++) a.musicSet(i%2 ? "battle" : "town","sea");
    ok(stats().clock===1 && stats().voices<=112 && stats().channels===2,"高频换曲仅保留双轨及一个时钟");
    const f=G.spawnFoe(-1,["wolf",0,5]);
    f.hp=f.mhp=1e6;
    for (const [id,kind] of [["w_old_sword","sword"],["w_likun_saber","saber"],["w_shoumen_spear","spear"],
      ["w_huangsha_blades","dual"],["w_peach_staff","staff"],["w_wraps","fist"],["w_ruyi","rod"]]) {
      a.musicOpt({sfx:false}); a.musicOpt({sfx:true});
      wear(id); j.startAttack(0);
      const count=stats().sfxVoices;
      G.damageFoe(f,12,true,0,1,0);
      ok(stats().lastSwing===kind && stats().lastHit===kind && count>0 && stats().sfxVoices>count,
        kind+" 真实普攻前摇与受击音色");
    }
    for (let i=0;i<80;i++) a.hit(true,"rod5");
    ok(stats().sfxVoices<=28,"连续暴击限制复音");
    a.musicPause(true);
    for (let i=0;i<30;i++) { a.musicSet("town","tianji"); a.swing(0,"sword"); }
    ok(!stats().clock && !stats().voices && !stats().sfxVoices && !stats().channels,"暂停不调度、不留声音");
    a.musicPause(false);
    ok(stats().track==="tianji" && stats().channels===1 && stats().clock===1,"恢复使用暂停期间最后场景");
    a.musicOpt({bgm:false});
    a.hit(false,"staff");
    ok(!stats().clock && !stats().voices && stats().sfxVoices>0,"关闭配乐仍有打击音");
    a.musicOpt({bgm:true,sfx:false}); a.hit(true,"saber");
    ok(stats().clock===1 && !stats().sfxVoices,"关闭音效保留音乐，复用音频时钟");
  } finally {
    a.musicSet(mood);
    a.musicOpt({bgm,sfx}); a.musicPause(false);
    G.resetCombat(true);
  }
}
