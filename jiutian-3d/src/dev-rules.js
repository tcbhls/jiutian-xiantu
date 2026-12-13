// 调试权限只随本卷保存。通行证与剧情通关旗标分离，任何新档默认不启用。
export const freeUpgrade = s => s?.dev?.freeUpgrade===true;
export const unlocked = s => s?.dev?.fullUnlock===true;
export const homeAccess = s => s?.realm>=5 || s?.dev?.homeAccess===true || freeUpgrade(s) || unlocked(s);
export const routeOpen = (s,key) => !key || !!s.flags[key] || unlocked(s);

export function normalizeDev(s) {
  if (!s.dev || typeof s.dev!=="object" || Array.isArray(s.dev)) { delete s.dev; return; }
  const settings={};
  for (const k of ["freeUpgrade","fullUnlock","homeAccess","practiceShadow"])
    if (s.dev[k]===true) settings[k]=true;
  s.dev=settings;
}
