// 网页构建将 assets 中的文件铺到 dist 根目录。只从当前资产树列文件，杜绝旧包、密钥和废弃贴图混入。
import fs from "node:fs";
import path from "node:path";

export function releasePaths(root) {
  const result = ["index.html", "game.js"];
  function visit(base) {
    for (const item of fs.readdirSync(path.join(root, "assets", base), {withFileTypes:true})) {
      const rel = base ? base + "/" + item.name : item.name;
      if (item.name.startsWith(".") || /\.(apk|aab|zip|jks|keystore|pem|key|idsig|p12)$/i.test(item.name)) continue;
      if (item.isDirectory()) visit(rel);
      else if (item.isFile()) result.push(rel);
      else throw Error("不能发布符号链接：" + rel);
    }
  }
  visit("");
  const unique = new Set();
  for (const name of result) {
    const stat = fs.lstatSync(path.join(root,"dist",name));
    if (!stat.isFile() || name === "version.json" || unique.has(name)) throw Error("发布清单冲突：" + name);
    unique.add(name);
  }
  return result.sort();
}
