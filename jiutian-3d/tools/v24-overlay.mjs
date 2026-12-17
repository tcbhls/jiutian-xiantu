// node tools/v24-overlay.mjs [--input=docs/v23-proof/A.png] [--ref=原版A.png] [--out=图.png] [--json=数据.json]
// 默认直接读取 A 上排；--ref 可固定为另一张 A 的上排，使新旧模型使用完全相同的原画。
// 仅当显式指定 --flow=目录时使用透明散图 front/back/side.png。不要混用不同来源的 IoU。
// 只用本地 Chromium 的 Canvas，在独立临时目录运行；不加载游戏或修改源图。
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
const arg = (k,d) => process.argv.slice(2).find(s=>s.startsWith("--"+k+"="))?.slice(k.length+3) || d;
const base = fileURLToPath(new URL("../",import.meta.url));
const input = path.resolve(arg("input",arg("a",path.join(base,"docs/v23-proof/A.png"))));
const reference = path.resolve(arg("ref",input));
const flow = arg("flow","board");
const out = path.resolve(arg("out",path.join(path.dirname(input),"Overlay.png")));
const json = path.resolve(arg("json",path.join(os.tmpdir(),"v24-overlay.json")));
const useRaw = flow!=="board";
if (useRaw && arg("ref","")) throw Error("请选择 --ref=原版A.png 或 --flow=散图目录 之一");
const refs = useRaw ? ["front","back","side"].map(n=>path.resolve(flow,n+".png")) : [];
if (!refs.every(f=>fs.existsSync(f))) throw Error("原画目录缺少 front.png、back.png 或 side.png");
const files = useRaw ? [input,...refs] : (input===reference ? [input] : [input,reference]);
const paths = [...files,out,json].map(f=>process.platform==="win32"?f.toLowerCase():f);
if (new Set(paths).size!==paths.length) throw Error("输入、PNG 输出与 JSON 不能使用同一路径");
const chrome = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe","/usr/bin/chromium","/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(p=>p && fs.existsSync(p));
if (!chrome) throw Error("请设置 CHROME_PATH 指向本机 Chromium 浏览器");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(),"jt-v24-"));
try {
  const html = path.join(tmp,"overlay.html");
  const imgs = files.map(f=>'<img src="data:image/png;base64,'+fs.readFileSync(f,"base64")+'">').join("");
  fs.writeFileSync(html,'<!doctype html><meta charset="utf-8"><body>'+imgs+
    '<script>onload=()=>{try{document.body.textContent=JSON.stringify(('+analyse.toString()+
    ')(Array.from(document.images)))}catch(e){document.body.textContent=JSON.stringify({error:String(e.stack||e)})}}</script>');
  const doc = execFileSync(chrome,["--headless","--disable-background-networking","--disable-gpu","--no-first-run",
    "--user-data-dir="+path.join(tmp,"profile"),"--dump-dom",pathToFileURL(html).href],
    {windowsHide:true,encoding:"utf8",stdio:["ignore","pipe","pipe"],timeout:45000,maxBuffer:40*1024*1024});
  const result = JSON.parse(doc.match(/<body>(.*)<\/body>/s)?.[1] || "{}");
  if (!result.views || !result.png) throw Error(result.error || "浏览器没有生成结果");
  const { png,...data } = result;
  const write = (f,b) => { fs.mkdirSync(path.dirname(f),{recursive:true}); fs.writeFileSync(f,b); };
  const source=useRaw?path.basename(path.resolve(flow)):path.basename(reference)+" / top";
  write(json,JSON.stringify({input:path.basename(input),flow:source,...data},null,2)+"\n");
  write(out,Buffer.from(png,"base64"));
  console.log(json, out);
  console.log("Flow:",source);
  for (const [k,v] of Object.entries(data.views)) console.log(k,"IoU",v.iou,"W/H (%)",v.flow.widthPct,"->",v.model.widthPct);
} finally {
  if (path.dirname(tmp)===path.resolve(os.tmpdir()) && /^jt-v24-\w{6}$/.test(path.basename(tmp)))
    fs.rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}

function analyse(images) {
  const A=images[0], reference=images.length===2?images[1]:A, refs=images.length===4?images.slice(1):[];
  if([A,reference].some(img=>img.width!==2160 || img.height!==976)) throw Error("A 需为 v23-capture 原尺寸 2160×976");
  const canvas = (w,h) => {
    const c=document.createElement("canvas");
    c.width=w; c.height=h;
    return c.getContext("2d",{willReadFrequently:true});
  };
  const round = n=>Math.round(n*100)/100;
  function extract(i,model) {
    const raw=!model && refs.length>0, img=raw?refs[Math.min(2,i)]:(model?A:reference);
    const w=raw?img.width:360, h=raw?img.height:456;
    const c=canvas(w,h);
    if(raw) {
      if(i===3) c.setTransform(-1,0,0,1,w,0);
      c.drawImage(img,0,0);
    } else c.drawImage(img,360*i,model?520:32,w,h,0,0,w,h);
    const pixels=c.getImageData(0,0,w,h), d=pixels.data;
    let x0=w,x1=0,y0=h,y1=0;
    const mask=new Uint8Array(w*h);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const j=y*w+x, p=j*4;
      if(!raw) {
        // 棚拍渐变由本格最上行 + 最左列 - 左上角还原。背景 RGB 波动约 1～2 级。
        let diff=0;
        for(let k=0;k<3;k++) diff=Math.max(diff,Math.abs(d[p+k]-d[4*x+k]-d[4*y*w+k]+d[k]));
        if(diff<=(model?4:0)) d[p+3]=0;
      }
      if(d[p+3]<128) continue;
      mask[j]=1;
      x0=Math.min(x0,x);x1=Math.max(x1,x+1);y0=Math.min(y0,y);y1=Math.max(y1,y+1);
    }
    if(!x0||x1===w||!y0||y1===h||y0>=y1) throw Error("剪影触边或为空："+i+"/"+model);
    c.putImageData(pixels,0,0);
    const height=y1-y0,mid=(x0+x1)/2;
    function row(t){
      const y=y0+Math.min(height-1,Math.floor(height*t));
      const runs=[];
      const f=x=>round((x-mid)*100/height);
      for(let x=x0;x<x1;){
        if(!mask[y*w+x]){x++;continue;}
        const start=x;
        while(x<x1 && mask[y*w+x]) x++;
        runs.push([f(start),f(x)]);
      }
      if(!runs.length)return null;
      const left=runs[0][0],right=runs.at(-1)[1];
      return {left,right,width:round(right-left),runs};
    }
    return {mask,c:c.canvas,w,height,mid,y0,row,info:{x0,x1,y0,y1,height,width:x1-x0,widthPct:round((x1-x0)*100/height)}};
  }
  // 以统一的 H 高密度网格计算 IoU，中心对齐，像素中心采样，不对剪影做腐蚀、膨胀或凸包。
  const H=1600;
  function sample(s,x,y) {
    const col=Math.floor(s.mid+x*s.height/H);
    return col>=0&&col<s.w?s.mask[(s.y0+Math.floor(y*s.height/H))*s.w+col]:0;
  }
  const names=["front","back","right","left"];
  const views={}, pairs=[];
  names.forEach((name,i)=>{
    const f=extract(i,false),m=extract(i,true);
    let both=0,any=0;
    const halfWidth=Math.ceil(H/2*Math.max(1,f.info.width/f.height,m.info.width/m.height));
    for(let y=.5;y<H;y++)for(let x=.5-halfWidth;x<halfWidth;x++){
      const a=sample(f,x,y),b=sample(m,x,y);
      any+=a|b;both+=a&b;
    }
    const rows=Array.from({length:51},(_,k)=>{
      const flow=f.row(k/50),model=m.row(k/50);
      return {yPct:k*2,flow,model,deltaWidth:flow&&model?round(model.width-flow.width):null};
    });
    const iou=+(both/any).toFixed(6);
    views[name]={iou,flow:f.info,model:m.info,rows};
    pairs.push({f,m,iou});
  });
  function board() {
    const side=54, lead=236, gap=12, h=480, rh=h+58, start=276;
    const cw=Math.max(390,...pairs.flatMap(({f,m})=>[f,m].map(s=>2*Math.ceil(h*s.info.width/s.height/2)+40)));
    const width=lead+4*cw+gap*3+side, bottom=start+4*rh+gap*3;
    const c=canvas(width,bottom+98), paper="#f5f7f9", ink="#142836", dim="#536a7b";
    const fg="#007b76", amber="#ffae49", cyan="#30dccb", dark="#142939";
    const text=(word,x,y,size,color=ink,weight=400,align="left")=>{
      c.font=weight+' '+size+'px "Microsoft YaHei","Noto Sans CJK SC",sans-serif';
      c.textAlign=align;c.textBaseline="middle";c.fillStyle=color;c.fillText(word,x,y);
    };
    const rect=(x,y,w,h,color)=>{ c.fillStyle=color;c.fillRect(x,y,w,h); };
    const dash=(x,y,X,Y,color)=>{
      c.beginPath();c.moveTo(x+.5,y+.5);c.lineTo(X+.5,Y+.5);
      c.strokeStyle=color;c.lineWidth=1;c.setLineDash([5,6]);c.stroke();c.setLineDash([]);
    };
    rect(0,0,width,c.canvas.height,paper);
    rect(side,53,7,46,fg);
    text("青云主角 / 四向等高叠图",side+25,75,40,ink,700);
    text("Flow 源稿  ·  armor_bihai",side+25,134,21,dim,500);
    text("冠顶至鞋底等高    ·    外接框中线对齐    ·    保持原始宽高比",width-side,134,22,dim,400,"right");
    rect(side,176,width-side*2,2,"#cdd7de");
    text("观察方向",side,229,23,dim,600);
    const dirs=["正面","背面","右侧","左侧"];
    const left=i=>lead+i*(cw+gap);
    pairs.forEach(({iou},i)=>{
      const x=left(i);
      text(dirs[i],x+24,228,28,ink,700);
      if(i===3) text("原画镜像",x+93,229,16,dim);
      text("IoU  "+(iou*100).toFixed(2)+"%",x+cw-23,229,24,fg,700,"right");
    });
    const label=["Flow 原画","3D 模型","等权叠图","剪影差异"];
    const detail=[refs.length?"原始透明图":"A 图上排","游戏实拍","各占 50%",""];
    function layer(s) {
      const t=canvas(cw,h), k=h/s.height;
      t.imageSmoothingQuality="high";
      t.drawImage(s.c,cw/2-s.mid*k,-s.y0*k,s.w*k,s.c.height*k);
      return t.canvas;
    }
    function difference(f,m) {
      // 在同一正交网格上判定两幅剪影。交集用灰蓝，其余区域颜色分别标识原画和模型。
      const t=canvas(cw,h), px=t.createImageData(cw,h), d=px.data;
      const map=new Uint8Array(cw*h);
      const colors=[[20,41,57],[255,174,73],[48,220,203],[70,94,111]];
      for(let y=0;y<h;y++) for(let x=0;x<cw;x++){
        const u=(x+.5-cw/2)*H/h,v=(y+.5)*H/h;
        map[y*cw+x]=sample(f,u,v)+2*sample(m,u,v);
      }
      for(let j=0;j<map.length;j++) {
        const val=map[j];
        if(!val)continue;
        const rim=val===3&&[j-1,j+1,j-cw,j+cw].some(k=>!map[k]);
        const [r,g,b]=rim?[190,209,220]:colors[val];
        d[j*4]=r;d[j*4+1]=g;d[j*4+2]=b;d[j*4+3]=255;
      }
      t.putImageData(px,0,0);return t.canvas;
    }
    for(let r=0;r<4;r++){
      const y=start+r*(rh+gap), top=y+29;
      text("0"+(r+1),side,y+57,22,fg,700);
      text(label[r],side,y+108,28,ink,700);
      if(r!==3)text(detail[r],side,y+154,19,dim);
      else {
        [["仅原画",amber],["仅模型",cyan],["重合","#465e6f"]].forEach(([name,color],i)=>{
          rect(side,y+156+46*i,21,21,color);
          text(name,side+32,y+166+46*i,19,dim,600);
        });
      }
      pairs.forEach(({f,m},i)=>{
        const x=left(i), axis=r===3?"#557083":"#b2c4d0";
        rect(x,y,cw,rh,r===3?dark:"#e5edf2");
        dash(x+cw/2,top,x+cw/2,top+h,axis);
        for(let a=0;a<=4;a++) {
          const yy=top+h*a/4;
          if(a%2===0)dash(x+13,yy,x+cw-13,yy,axis);
          else rect(x+13,yy,14,1,axis);
          if(!i)text(a*25+"%",x-12,yy,15,dim,500,"right");
        }
        if(r===3)c.drawImage(difference(f,m),x,top);
        else if(r===2){
          // 相同权重相加两幅预乘 Alpha，交集颜色各 50%，单独区域对底色为 50% 不透明。
          const t=canvas(cw,h);
          t.globalAlpha=.5;t.globalCompositeOperation="lighter";
          t.drawImage(layer(f),0,0);t.drawImage(layer(m),0,0);
          c.drawImage(t.canvas,x,top);
        } else c.drawImage(layer(r?m:f),x,top);
      });
    }
    text("IoU = 两幅剪影的交集面积 ÷ 并集面积    ·    计入发簪、飘带、袖口及鞋底，保留镂空。",side,bottom+47,20,dim);
    text("标尺从冠顶 0% 至鞋底 100%",width-side,bottom+47,20,dim,500,"right");
    return c.canvas.toDataURL("image/png").split(",")[1];
  }
  return {units:"x in % of crown-to-sole height, bbox center x=0; x1,y1 exclusive; runs: [left,right); deltaWidth=model-flow",H,views,png:board()};
}
