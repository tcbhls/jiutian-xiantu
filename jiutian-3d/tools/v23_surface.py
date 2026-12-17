"""闭合剖面放样与变径倒角曲线。输入沿用 Three 的米制 Y-up / +Z 前向。
按环共享顶点、UV 按角保存，仅在图集边界断开 UV，骨重计算与拓扑切分无关。
"""
from math import sin, cos, pi, copysign
from collections import defaultdict
from mathutils import Vector
import bpy
from v23_colors import uv

pair = ((-1, 'L'), (1, 'R'))


def clamp(t):
    return min(1.,max(0.,t))


def smooth(t):
    t = clamp(t)
    return t*t*(3.-2.*t)


def blend(a, b, t):
    return {a: 1.-clamp(t), b: clamp(t)}


def spow(x, power):
    return copysign(abs(x)**power, x)


def spline(points, steps=3):
    """分段 Catmull-Rom，插值控制点上的轮廓尺寸和倾斜度。"""
    out = []
    for i in range(len(points)-1):
        a,b,c,d = points[max(0,i-1)],points[i],points[i+1],points[min(len(points)-1,i+2)]
        for j in range(steps):
            t = j/steps
            out.append(tuple(v + .5*t*((w-u)+t*((2*u-5*v+4*w-r)+t*(3*(v-w)+r-u)))
                             for u,v,w,r in zip(a,b,c,d)))
    return out+[points[-1]]


class Part:
    def __init__(self, role='robe', detail=1.):
        self.role = role
        self.detail = detail
        self.verts, self.faces, self.weights, self.tex, self.roles = [], [], [], [], []
        self.shapes = {}

    def extend(self, other):
        base = len(self.verts)
        self.verts.extend(other.verts)
        self.weights.extend(other.weights)
        self.faces.extend(tuple(base+i for i in face) for face in other.faces)
        self.tex.extend(other.tex)
        self.roles.extend(other.roles)
        for name,patch in other.shapes.items():
            self.shapes.setdefault(name,{}).update({base+i:v for i,v in patch.items()})
        return self

    def rings(self, rings, color, bone, paint=None):
        """每个剖面自背缝起一周；正面 U=.5；paint 可返回不同区域的像素坐标。"""
        n, m, start = len(rings[0]), len(rings), len(self.verts)
        for row in rings:
            for xyz in row:
                x,y,z = xyz
                self.verts.append((x,-z,y))
                w = bone(x,y,z) if callable(bone) else bone
                self.weights.append({w: 1.} if isinstance(w,str) else w)
        def pixel(i, j):
            x,y,z = rings[j][i%n]
            u,v = i/n, j/(m-1)
            if paint:
                return paint(u,v,x,y,z)
            if color == 'ribbon':
                return uv(color, (sin(2*pi*(u-.5))+1)*.5,v)
            return uv(color,u,v)
        for j in range(m-1):
            for i in range(n):
                a = start + j*n + i
                b = start + j*n + (i+1)%n
                self.faces.append((a,b,b+n,a+n))
                # 整张脸正面铺一块，后脑和下颚不采样眼睛。
                if color == 'face' and not (.25 <= (i+.5)/n <= .75):
                    self.tex.extend([uv('skin',.5,.44)]*4)
                else:
                    self.tex.extend((pixel(i,j),pixel(i+1,j),pixel(i+1,j+1),pixel(i,j+1)))
                self.roles.append(self.role)
        for j in (0,m-1):
            ids = list(range(n))
            if not j: ids.reverse()
            self.faces.append(tuple(start+j*n+i for i in ids))
            self.tex.extend([pixel(0,j)]*n)
            self.roles.append(self.role)

    def loft(self, rows, color, bone, n=20, power=1., paint=None, warp=None):
        n = max(8,round(n*self.detail/2)*2)
        rings = []
        for j,(y,rx,rz,cx,cz) in enumerate(rows):
            ring = []
            for i in range(n):
                a = 2*pi*(i/n-.5)
                p = (cx+rx*spow(sin(a),power), y, cz+rz*spow(cos(a),power))
                ring.append(warp(*p,a,j) if warp else p)
            rings.append(ring)
        self.rings(rings,color,bone,paint)

    def oval(self, center, radii, color, bone, n=16, m=10, power=1., paint=None):
        x,y,z = center
        rx,ry,rz = radii
        m = max(5,round(m*self.detail))
        rows = []
        for i in range(m+1):
            a = (i/m-.5)*3.0
            r = cos(a)**power
            rows.append((y+ry*spow(sin(a),power),r*rx,r*rz,x,z))
        self.loft(rows,color,bone,n,power,paint)

    def sweep(self, points, color, bone, n=10, steps=3, axis=(1,0,0), paint=None):
        """自适应变径椭圆倒角。平行传输避免弯折点翻面；规格与 Blender 的曲线半径一致。"""
        rows = spline(points,max(1,round(steps*self.detail)))
        ps = [Vector(row[:3]) for row in rows]
        rings = []
        n = max(6,round(n*self.detail/2)*2)
        last = None
        for j,row in enumerate(rows):
            t = (ps[min(j+1,len(ps)-1)]-ps[max(0,j-1)]).normalized()
            a = Vector(axis)
            if abs(t.dot(a)) > .98:
                a = last if last is not None else t.orthogonal()
            b = a.cross(t).normalized()
            w = t.cross(b)
            if last is not None and w.dot(last)<0:
                w.negate()
                b.negate()
            last = w
            r = max(.0008,row[3])
            d = max(.0008,row[4] if len(row)>4 else r)
            rings.append([ps[j]+w*(r*sin(2*pi*(i/n-.5)))+b*(d*cos(2*pi*(i/n-.5))) for i in range(n)])
        self.rings(rings,color,bone,paint)

    def mesh(self, name, arm, mats):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.verts, [], self.faces)
        if me.validate():
            raise ValueError('非法面或顶点: '+name)
        slots = list(dict.fromkeys(self.roles))
        for key in slots:
            me.materials.append(mats[key])
        me.polygons.foreach_set('use_smooth', [True]*len(self.faces))
        me.polygons.foreach_set('material_index', [slots.index(s) for s in self.roles])
        tex = me.uv_layers.new(name='Flow')
        tex.uv.foreach_set('vector', [v for u,w in self.tex for v in (u/1024.,1-w/1024.)])
        ob = bpy.data.objects.new(name,me)
        bpy.context.scene.collection.objects.link(ob)
        if self.shapes:
            ob.shape_key_add(name='Basis')
            for target,patch in self.shapes.items():
                key=ob.shape_key_add(name=target,from_mix=False)
                for i,value in patch.items():
                    key.data[i].co=value
        buckets = defaultdict(list)
        for i,weights in enumerate(self.weights):
            if not weights or abs(sum(weights.values()) - 1)>.0001 or len(weights)>4:
                raise ValueError((name,i,weights))
            for k,v in weights.items():
                if k not in arm.data.bones:
                    raise KeyError((name,k))
                if v>1e-6:
                    buckets[(k,round(v,5))].append(i)
        for (k,w),indices in buckets.items():
            group = ob.vertex_groups.get(k) or ob.vertex_groups.new(name=k)
            group.add(indices,w,'REPLACE')
        ob.parent = arm
        ob.modifiers.new('Armature','ARMATURE').object = arm
        me.update()
        return ob
