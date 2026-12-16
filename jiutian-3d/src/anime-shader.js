// 高清档的赛璐璐光照与反壳墨线。保留 Three 原生的 UV 变换、色彩空间、蒙皮和变形目标。
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const faceDetail = /^(eye|iris|pupil|lash|brow|white|blush|lip|mouth|teeth|eyebrow|eyelash)/i;
const defaultRim = { c: { value: new THREE.Color(0xffefce) }, b: { value: 1 } };
const lightModel = `
  vec3 n = normalize(normal);
  vec3 view = isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
  vec3 key = normalize(vec3(-.53,.72,.46));
  vec3 sun = vec3(1.);
  #if NUM_DIR_LIGHTS > 0
    key = normalize(directionalLights[0].direction + vec3(0.,.18,.24));
    sun = mix(vec3(1.), clamp(directionalLights[0].color * .50, vec3(.28), vec3(1.1)), .33);
  #endif
  float nl = dot(n,key);
  float nv = max(dot(n,view),0.);
  vec3 base = diffuseColor.rgb;
  float rim = 1. - smoothstep(.14,.27 + .07*(uRimBoost-1.),nv);
  float facing = smoothstep(-.73,.38,nl);
  float sheen = 0.;
  if (style == 2 && uHairBandY > 0.) {
    // 发束高光跟随绑定姿态，不给整身原画、脸或未提供头骨的部件画横线。
    float y = vBindPos.y + .012*cos(39.*vBindPos.x) + .012*sin(26.*vBindPos.z);
    #ifdef USE_MAP
      float band = 1. - smoothstep(0.,.048,abs(y-uHairBandY));
    #else
      float band = 1. - smoothstep(.009,.02,abs(y-uHairBandY));
    #endif
    sheen = band * smoothstep(-.12,.57,nl) * smoothstep(.08,.48,nv);
  }
  #ifdef USE_MAP
  // Flow 贴图已手绘明暗。仅乘轻冷暖二阶色，不叠日光强度、AO 或加性白边；
  // 线性空间逐通道限幅，保住深色墨线；受击白闪单独叠加，不参与限幅。
  float light = smoothstep(-.32,.24,nl);
  vec3 tone = mix(vec3(.89,.92,.975),vec3(1.035,1.015,.995),light);
  if (style == 3) tone = vec3(1.);
  else if (style == 1) tone = mix(vec3(1.),tone,.36);
  else {
    tone += uRimColor * rim * (.015 + .025*facing) * uRimBoost;
    tone += vec3(.025,.03,.045) * sheen;
  }
  outgoingLight = base * clamp(tone,vec3(.88),vec3(1.06)) + totalEmissiveRadiance;
  #else
  // 只在一像素的分界处抗闪，保持三阶色块；暗面用靛青补色。
  float aa = clamp(fwidth(nl)*.52,.008,.045);
  vec3 ramp = mix(vec3(.46,.49,.67),vec3(.79,.80,.92),smoothstep(-.14-aa,-.14+aa,nl));
  ramp = mix(ramp,vec3(1.11,1.065,1.01),smoothstep(.43-aa,.43+aa,nl));
  vec3 lit = base * ramp;
  if (style == 1) {
    // 脸部不取逐点阴影 / AO，鼻翼与颧骨只作宽而浅的暖色过渡。
    lit = base * mix(vec3(.89,.76,.78),vec3(1.08,1.035,.995),smoothstep(-.78,.5,nl + .29*nv));
    lit += vec3(.018,.008,.005) * nv;
  } else if (style == 3) {
    lit = base;
  } else {
    lit += uRimColor * rim * (.035 + .145*facing) * uRimBoost;
    lit += (vec3(.114,.122,.17) + base*.12) * sheen;
  }
  outgoingLight = lit * sun + totalEmissiveRadiance;
  #endif
`;

function styleFor(role) {
  if (faceDetail.test(role)) return 3;
  if (/^(face|skin)/i.test(role)) return 1;
  return /^hair/i.test(role) ? 2 : 0;
}

/** 原材质的贴图优先于换色；不同角色共享程序，不共享白闪、自发光和套装共鸣状态。 */
export function animeMaterial(source, color, role, rim = defaultRim, palette = null, hairBandY = 0) {
  const map = source.map || null;
  const mat = new THREE.MeshToonMaterial({
    map, color: map ? 0xffffff : color, vertexColors: !!source.vertexColors,
    transparent: source.transparent, opacity: source.opacity, alphaTest: source.alphaTest,
    alphaMap: source.alphaMap || null, depthWrite: source.depthWrite, side: source.side
  });
  mat.name = role;
  Object.assign(mat.userData, { anime: true, rigOwned: true, role, hairBandY });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uRimColor:rim.c, uRimBoost:rim.b, uStyle:{value:styleFor(role)}, uHairBandY:{value:hairBandY} });
    // 贴图颜色不再乘烘焙顶点色，但保留顶点透明度供镂空发梢使用。
    if (map) sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>",
      "#ifdef USE_COLOR_ALPHA\n diffuseColor.a *= vColor.a;\n#endif");
    let declarations = "varying vec3 vBindPos;\n", inputs = "", assign = "", tint = "int style = uStyle;";
    if (palette) {
      sh.uniforms.uPalette = { value:palette };
      declarations += "varying vec4 vDye;\n";
      inputs = "attribute float animeSlot; uniform vec4 uPalette[32];\n";
      assign = "vDye = uPalette[int(animeSlot)];";
      tint = "diffuseColor.rgb *= vDye.rgb; int style = int(vDye.w + .5);";
    }
    sh.vertexShader = declarations + inputs + sh.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nvBindPos = position; " + assign);
    sh.fragmentShader = declarations + "uniform vec3 uRimColor; uniform float uRimBoost, uHairBandY; uniform int uStyle;\n" +
      sh.fragmentShader.replace("#include <opaque_fragment>", tint + lightModel + "\n#include <opaque_fragment>");
  };
  mat.customProgramCacheKey = () => palette ? "anime-dyes-v22" : "anime-v22";
  return mat;
}

// 线宽按投影矩阵换算回视图空间，不受模型局部缩放影响。远景保留细线，放大后缓慢增粗。
const cssHeight = { value: 382 };
export function setAnimeHeight(h) { cssHeight.value = Math.max(1, h); }
const pens = new Map();
function inkMaterial(kind) {
  if (pens.has(kind)) return pens.get(kind);
  const prop = kind === "prop";
  const mat = new THREE.ShaderMaterial({
    name: "anime-ink-" + kind, side:THREE.BackSide, depthWrite:false, depthTest:true,
    uniforms: {
      uHeight:cssHeight, uWidth:{ value:prop ? .48 : kind === "weapon" ? .88 : 1.10 },
      uInk:{ value:new THREE.Color(prop ? 0x433036 : 0x181216) }
    },
    vertexShader:`
      uniform float uHeight, uWidth;
      #include <common>
      #include <morphtarget_pars_vertex>
      #include <skinning_pars_vertex>
      void main() {
        #include <morphinstance_vertex>
        #include <beginnormal_vertex>
        #include <morphnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <morphtarget_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        // 避开 BackSide 在 defaultnormal_vertex 内的反号，取朝外且已蒙皮的法线。
        vec3 dir = normalMatrix * objectNormal;
        float meters = 2. * gl_Position.w / (uHeight * projectionMatrix[1][1]);
        float width = min(.044, meters * uWidth * clamp(pow(.024/max(meters,.00001),.28),.96,2.2));
        mvPosition.xyz += dir * (width * inversesqrt(max(dot(dir,dir),1e-9)));
        gl_Position = projectionMatrix * mvPosition;
      }`,
    fragmentShader:`
      uniform vec3 uInk;
      void main() {
        gl_FragColor = vec4(uInk,1.);
        #include <colorspace_fragment>
      }`
  });
  mat.userData.sharedMat = true;
  pens.set(kind,mat);
  return mat;
}

/** 子网格复用原几何、骨骼纹理与变形权重；不投影、不改模板和深度、不参与法线通道。 */
export function addAnimeOutline(mesh, kind = "actor") {
  const m = mesh.material;
  if (!mesh.isMesh || mesh.isInstancedMesh || !mesh.geometry.attributes.normal ||
      mesh.userData.isAnimeOutline || mesh.userData.isSilhouette || !mesh.layers.isEnabled(0) ||
      !m || Array.isArray(m) || m.transparent || !m.depthWrite || m.opacity < 1 || m.alphaTest > 0 ||
      faceDetail.test(m.name) || mesh.children.some(c=>c.userData.isAnimeOutline)) return;
  const ink = inkMaterial(kind);
  const hull = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry,ink) : new THREE.Mesh(mesh.geometry,ink);
  if (mesh.isSkinnedMesh) {
    hull.bindMode = mesh.bindMode;
    hull.bind(mesh.skeleton,mesh.bindMatrix);
    hull.boundingSphere = mesh.boundingSphere;
  }
  if (mesh.morphTargetInfluences) hull.morphTargetInfluences = mesh.morphTargetInfluences;
  Object.assign(hull.userData,{ isAnimeOutline:true, sharedGeo:true, sharedMat:true, sharedSkeleton:true });
  hull.frustumCulled = mesh.frustumCulled;
  hull.renderOrder = kind === "prop" ? 1 : 2.5;
  hull.layers.set(1);
  mesh.add(hull);
  return hull;
}

// 同一套版型只合一次；颜色通过角色自己的调色板上传，不烘到共享几何。
// 只合并同一绑定空间内、属性一致的纯色图元，贴图/透明/表情部件走独立路径。
const batches = new Map();
function joinBatch(entries, rig) {
  entries.sort((a,b) => a.mesh.geometry.id - b.mesh.geometry.id);
  const key = entries.map(e => e.mesh.geometry.id).join(",");
  let item = batches.get(key);
  if (!item) {
    const pieces = entries.map(({mesh}, i) => {
      const g = mesh.geometry.clone();
      g.setAttribute("animeSlot", new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count).fill(i), 1));
      return g;
    });
    const geo = mergeGeometries(pieces);
    if (!geo) return false;
    geo.userData.sharedGeo = true;
    batches.set(key, item = { geo, refs:0 });
  }
  item.refs++;
  rig.releaseBatches.push(() => {
    if (--item.refs === 0) { batches.delete(key); item.geo.dispose(); }
  });
  entries[0].mesh.geometry = item.geo;
  for (const e of entries.slice(1)) e.mesh.removeFromParent();
  return true;
}

export function batchRigMeshes(entries, rig, apply) {
  const groups = new Map();
  rig.sourceCount = entries.length;
  rig.releaseBatches = [];
  for (const e of entries) {
    const {mesh,role} = e, m = mesh.material, g = mesh.geometry;
    if (m.map || m.alphaMap || m.transparent || m.alphaTest || !m.depthWrite ||
        mesh.children.length || mesh.morphTargetInfluences || Object.keys(g.morphAttributes).length ||
        Object.values(g.attributes).some(a => a.isInterleavedBufferAttribute)) {
      apply(e, role); continue;
    }
    const detail = faceDetail.test(role) || (mesh.parent.name === "P_body_base" && /^(hair|trim)$/.test(role));
    // 鞋底、绳结、滚边等细饰贴近地表，不与承担遮挡剪影的身体合批。
    const body = styleFor(role) || /^(robe|pants|pants_hi|boots|armor|cape|robe2)$/.test(role);
    let group = "trim";
    if (detail) group = "eye";
    else if (body) group = rig.isHero ? role : "body";
    else if (rig.isHero && role === "sash") group = role;
    const attrs = Object.entries(g.attributes).map(([k,a]) => [k,a.itemSize,a.normalized,a.array.constructor.name].join(":"));
    const key = [group, m.side, m.vertexColors, !!g.index, ...attrs, ...mesh.bindMatrix.elements, ...mesh.matrixWorld.elements].join(",");
    if (!groups.has(key)) groups.set(key, { group, list:[] });
    groups.get(key).list.push(e);
  }
  for (const {group, list} of groups.values()) {
    for (let i = 0; i < list.length; i += 32) {
      const part = list.slice(i, i + 32);
      if (part.length === 1 || !joinBatch(part,rig)) {
        for (const e of part) apply(e, group === "eye" ? group : e.role);
      } else {
        // 第四分量存明暗模型：NPC 的发、脸、衣同批提交，主角仍保留独立换装材质。
        const style = e => group === "eye" ? 3 : styleFor(e.role);
        const uniform = part.every(e => e.color === part[0].color && style(e) === styleFor(group));
        const palette = uniform ? null : new Float32Array(32*4);
        if (palette) part.forEach((e,n) => {
          new THREE.Color(e.color).toArray(palette,4*n);
          palette[4*n+3] = style(e);
        });
        apply(part[0], group, palette);
      }
    }
  }
}
