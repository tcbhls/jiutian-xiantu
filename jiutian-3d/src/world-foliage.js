// 非交互地被：一图一批次，草叶、花穗与少量随风微粒共用同一实例网格。
// 直接挂在地图组下，随两张地图的缓存一起释放，不占用战斗特效或碰撞池。
import { THREE, LAYER_FX } from "./gfx.js";
import { curMap } from "./world.js";

const PREF="jt3d.terrain.quality", MAX=1200;
const PLAINS=[0x437647,0x9fcb70,0xffda86,.040,.32,.57];
const REEDS=[0x277e7c,0x91cf91,0x68ffe5,.059,.47,.92];
const CELESTIAL=[0x3a777e,0x8acec2,0xffeda0,.053,.29,.74];
const CINDERS=[0x552537,0xc34b40,0xff9f4c,.047,.29,1.3];
const DUNES=[0x97714f,0xd9ad66,0xffce8f,.053,.26,1.7];
const SCENERY={town:PLAINS,sect:PLAINS,sea:REEDS,penglai:REEDS,tianji:CELESTIAL,
  abode:CELESTIAL,tiangong:CINDERS,moyuan:CINDERS,huangsha:DUNES};

const vertexShader=`
  uniform float t, speed, sand;
  uniform vec3 roots, tips, sparks;
  uniform vec2 actors[5];
  attribute float part;
  varying vec3 paint;
  void main(){
    vec3 base=instanceMatrix[3].xyz;
    float n=fract(dot(base.xz,vec2(.651,.934)));
    vec3 v=(instanceMatrix*vec4(position,1.)).xyz;
    float wave=t*speed, phase=dot(base.xz,vec2(.52,.68));
    if(part<1.5){
      // 矩阵原点始终钉在地面，草尖随风浪和附近角色的脚步弯折。
      float sway=.11*sin(wave*2.4+phase)+.044*sin(wave*4.1+phase*2.+n);
      vec2 bend=vec2(sway,sway*.44);
      for(int i=0;i<5;i++){
        vec2 away=base.xz-actors[i];
        float nearFoot=1.-smoothstep(.0,.88,dot(away,away));
        bend+=away*.53*nearFoot;
      }
      v.xz+=bend*position.y*position.y;
      paint=mix(roots,tips,position.y*.79)*(.73+n*.35);
      if(part>.5){
        if(n<.9) { gl_Position=vec4(2.,2.,2.,1.);return; }
        paint=sparks;
      }
    } else {
      // 同批次的小光屑：沙漠中沿地表侧扫，其他区域则逐渐浮升。
      if(n>.055){gl_Position=vec4(2.,2.,2.,1.);return;}
      float k=fract(wave*.32+n*19.);
      v.x+=sin(phase+wave)*.32+(k-.5)*mix(.45,3.,sand);
      v.z+=sin(phase+wave*2.1)*.21;
      v.y+=.19+k*mix(1.6,.38,sand);
      paint=sparks*(.74+sin(k*3.14159));
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
  }`;
const fragmentShader=`
  varying vec3 paint;
  void main(){gl_FragColor=vec4(paint,1.);}
`;

function clump() {
  const g=new THREE.BufferGeometry(), positions=[],parts=[];
  const tri=(p,...v)=>{positions.push(...v);parts.push(p,p,p);};
  tri(0,-.24,0,0,-.06,0,0,-.45,.72,0);
  tri(0,-.12,0,.1,.12,0,.1,0,1,.04);
  tri(0,.06,0,0,.24,0,0,.46,.66,0);
  tri(0,0,0,-.18,0,0,.13,0,.8,-.24);
  tri(1,-.13,.88,.05,.13,.88,.05,0,1.14,.05);
  tri(2,-.11,0,0,.11,0,0,0,.15,0);
  g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute("part",new THREE.Float32BufferAttribute(parts,1));
  return g;
}

function fertile(map,x,z) {
  const ax=Math.abs(x),az=Math.abs(z);
  // 避免石板街心、演武台、灵田、栈道、祭坛主轴。
  if(ax<1.9) return false;
  switch(map.id) {
    case "town": if(ax<14 && z<14 && z>-14 && (az<1.6 || ax<6)) return false; break;
    case "sect": if(z>9 || (ax<8 && z>-22) || (x>12 && z>-2 && z<10)) return false; break;
    case "abode": if(az<1.5 || Math.hypot(x,z)<3.4 || (x<-4 && z>-5 && z<7)) return false; break;
    case "penglai": if(ax<4.8 && z<16 && z>-17) return false; break;
    case "tianji": if(z<16 && ax<13 && Math.abs(z-7)>2.7) return false; break;
    case "tiangong": if(az<8 && ax<9 || Math.abs(z+11)<2.5) return false; break;
    case "moyuan": if(az<2 || z<-16 && ax<8) return false; break;
  }
  if(map.blocked(x,z,false)) return false;
  for(const c of map.circles) if((x-c.x)**2+(z-c.z)**2<c.r*c.r) return false;
  for(const r of map.boxes) if(x>r.x0 && x<r.x1 && z>r.z0 && z<r.z1) return false;
  return true;
}

function plant(map,palette) {
  const [roots,tips,sparks,,height,speed]=palette;
  const actors=Array.from({length:5},()=>new THREE.Vector2(500,500));
  const uniforms={t:{value:0},speed:{value:speed},sand:{value:palette===DUNES?1:0},
    actors:{value:actors},roots:{value:new THREE.Color(roots)},tips:{value:new THREE.Color(tips)},sparks:{value:new THREE.Color(sparks)}};
  const material=new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,side:THREE.DoubleSide,depthWrite:false});
  const mesh=new THREE.InstancedMesh(clump(),material,MAX);
  // 在地表与角色之后仅作深度测试，不写回遮挡深度，防止剪影被草尖误触发。
  mesh.name="野风地被";mesh.layers.set(LAYER_FX);mesh.renderOrder=10;
  // 采用局部种子，切图或切换画质均不修改掉落、会心与奇遇的随机序列。
  let seed=map.id.charCodeAt(0)+map.id.length*371;
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const b=map.bounds, m=new THREE.Matrix4(), scale=new THREE.Vector3();
  let count=0;
  for(let k=0;k<MAX*8 && count<MAX;k++) {
    const ax=b.x0+2+rnd()*(b.x1-b.x0-4), az=b.z0+2+rnd()*(b.z1-b.z0-4);
    for(let i=0;i<5 && count<MAX;i++) {
      const x=ax+rnd()*1.65-.825,z=az+rnd()*1.65-.825;
      if(!fertile(map,x,z)) continue;
      const y=map.groundH(x,z);
      if(!Number.isFinite(y) || y<-.38 || y>5) continue;
      const h=height*(.56+rnd()*.8);
      scale.set(h*1.14,h,h);
      m.makeRotationY(rnd()*6.28).scale(scale).setPosition(x,y-.03,z);
      mesh.setMatrixAt(count++,m);
    }
  }
  mesh.frustumCulled=false;
  mesh.count=count;
  mesh.userData.beds=count;
  map.W.group.add(mesh);
  return mesh;
}

export function createFoliage(G) {
  // 首次启动仅对低内存移动设备降档；之后始终以玩家的设备偏好为准。
  const constrained=/Android|Mobile/.test(navigator.userAgent) && (navigator.deviceMemory||8)<=2;
  let high=!constrained, world=null, mesh=null;
  try {
    const saved=localStorage.getItem(PREF);
    if(saved==="high" || saved==="low") high=saved==="high";
  } catch {}
  const density=()=>{ if(mesh) mesh.count=Math.min(high?MAX:400,mesh.userData.beds); };
  function quality(value) {
    high=!!value;density();
    try { localStorage.setItem(PREF,high?"high":"low"); } catch {}
  }
  function update(dt) {
    const map=curMap(), palette=SCENERY[map.id];
    if(world!==G.W) {
      world=G.W;
      mesh=palette ? (world.grassField ||= plant(map,palette)) : null;
      density();
    }
    const {gfx,P,foes}=G;
    gfx.setMist(mesh ? palette[3]*(high?1:.7) : 0);
    if(!mesh) return;
    const u=mesh.material.uniforms;
    u.t.value=(u.t.value+dt)%3600;
    const points=u.actors.value;
    for(let i=0;i<points.length;i++) points[i].set(500,500);
    if(!G.isPlay()) return;
    if(!P.fly) points[0].set(P.x,P.z);
    let i=1;
    for(const f of foes) {
      if(f.dead || (f.x-P.x)**2+(f.z-P.z)**2>100) continue;
      points[i++].set(f.x,f.z);
      if(i===points.length) break;
    }
  }
  return {update,quality,high:()=>high};
}
