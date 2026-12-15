// 全地图 NPC / 同游道侣闲置冒泡短句与首领战斗喝词词典（纯数据模块，由云端 Gemini 剧情组填充）
// 约定：每句严格控制在 6~16 字（首领喝词 8~18 字），确保手机横屏世界标签清晰不遮挡。

/** @type {Record<string, { day?: string[], night?: string[], bond?: string[] } | string[]>} */
export const NPC_BARKS = {};

/** @type {Record<string, { enter?: string[], half?: string[] }>} */
export const BOSS_TAUNTS = {};
