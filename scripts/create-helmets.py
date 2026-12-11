"""Build original, fully closed GLB helmet meshes with embedded front-reference textures.

Requires Pillow. No downloaded 3D models, cloud generation, or API credentials.
Run: python scripts/create-helmets.py
"""
from pathlib import Path
from PIL import Image
import math, struct, json, io

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'dist/assets/3d'
OUT.mkdir(exist_ok=True)
PI=math.pi

def sub(a,b): return tuple(x-y for x,y in zip(a,b))
def cross(a,b): return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def unit(a):
    length=math.sqrt(sum(x*x for x in a)) or 1
    return tuple(x/length for x in a)

def surface(phi,theta,kind='spiderman',offset=0):
    s,y=math.sin(phi),math.cos(phi)
    taper=1-.19*max(0,-y)**1.2
    x=s*math.sin(theta)*1.03*taper
    z=s*math.cos(theta)*(1.02 if math.cos(theta)>0 else 1.15)-.06
    yy=y*1.43
    if math.cos(theta)>0:
        z+= (.16 if kind=='spiderman' else .22)*math.exp(-((x/.25)**2+((yy+.22)/.45)**2))*math.cos(theta)**4
    if offset:
        normal=unit((x,yy/1.43,z+.06))
        return tuple(a+offset*b for a,b in zip((x,yy,z),normal))
    return (x,yy,z)

def head_mesh(kind,n=96,rings=64):
    positions=[surface(0,0,kind)];uv=[(.5,0)];indices=[]
    for j in range(1,rings):
        phi=PI*j/rings
        for i in range(n+1):
            theta=-PI+2*PI*i/n
            positions.append(surface(phi,theta,kind));uv.append((i/n,j/rings))
    bottom=len(positions);positions.append(surface(PI,0,kind));uv.append((.5,1))
    for i in range(n):indices.extend([0,1+i,1+i+1])
    for j in range(rings-2):
        for i in range(n):
            a=1+j*(n+1)+i;b=a+1;c=a+n+1;d=c+1
            indices.extend([a,c,b,b,c,d])
    start=1+(rings-2)*(n+1)
    for i in range(n):indices.extend([start+i,bottom,start+i+1])
    # Outward winding is checked explicitly, including pole fans.
    for k in range(0,len(indices),3):
        a,b,c=[positions[i] for i in indices[k:k+3]]
        normal=cross(sub(b,a),sub(c,a));center=tuple((a[i]+b[i]+c[i])/3 for i in range(3))
        if sum(normal[i]*center[i] for i in range(3))<0:indices[k+1],indices[k+2]=indices[k+2],indices[k+1]
    normals=[]
    for j in range(len(positions)):
        if j==0:normals.append((0,1,0));continue
        if j==bottom:normals.append((0,-1,0));continue
        ring=(j-1)//(n+1)+1;i=(j-1)%(n+1);phi=PI*ring/rings;theta=-PI+2*PI*i/n;e=.0001
        a=sub(surface(phi,theta+e,kind),surface(phi,theta-e,kind));b=sub(surface(phi+e,theta,kind),surface(phi-e,theta,kind))
        normals.append(unit(cross(b,a)))
    return positions,normals,uv,indices

def sphere(center,radii,n=24,rings=14):
    p,no,uv,idx=head_mesh('spiderman',n,rings)
    # Use an exact ellipsoid for sealed ear guards and rear fasteners.
    for j,(u,v) in enumerate(uv):
        phi=v*PI;theta=(u-.5)*2*PI
        raw=(math.sin(phi)*math.sin(theta),math.cos(phi),math.sin(phi)*math.cos(theta))
        p[j]=tuple(center[k]+raw[k]*radii[k] for k in range(3));no[j]=unit(tuple(raw[k]/radii[k] for k in range(3)))
    return p,no,uv,idx

def tube(points,radius=.012,sides=6):
    p=[];no=[];uv=[];idx=[]
    for i,center in enumerate(points):
        tangent=unit(sub(points[min(i+1,len(points)-1)],points[max(0,i-1)]))
        a=unit(cross(tangent,(0,1,0) if abs(tangent[1])<.9 else (1,0,0)));b=cross(tangent,a)
        for j in range(sides):
            t=2*PI*j/sides;normal=tuple(a[k]*math.cos(t)+b[k]*math.sin(t) for k in range(3))
            p.append(tuple(center[k]+radius*normal[k] for k in range(3)));no.append(normal);uv.append((j/sides,i/max(1,len(points)-1)))
    for i in range(len(points)-1):
        for j in range(sides):
            a=i*sides+j;b=i*sides+(j+1)%sides;c=a+sides;d=b+sides;idx.extend([a,b,c,b,d,c])
    # Detail tubes have sealed caps as well.
    for end,reverse in [(0,True),(len(points)-1,False)]:
        center=len(p);p.append(points[end]);no.append(unit(sub(points[end],points[1 if end==0 else -2])));uv.append((.5,.5))
        for j in range(sides):
            a=end*sides+j;b=end*sides+(j+1)%sides
            idx.extend([center,b,a] if reverse else [center,a,b])
    return p,no,uv,idx

def lens_shape(kind,side,expand=1,offset=.035):
    outline=[(.135,.425),(.26,.525),(.425,.615),(.385,.665),(.25,.66),(.155,.57)] if kind=='spiderman' else [(.15,.53),(.405,.56),(.402,.585),(.205,.568)]
    cx=sum(x for x,y in outline)/len(outline);cy=sum(y for x,y in outline)/len(outline)
    outline=[(cx+(x-cx)*expand,cy+(y-cy)*expand) for x,y in outline]
    if side>0:outline=[(1-x,y) for x,y in outline][::-1]
    center=(sum(x for x,y in outline)/len(outline),sum(y for x,y in outline)/len(outline))
    def project(st):
        x,y=st;phi=math.acos(max(-.999,min(.999,1-2*y)));theta=math.asin(max(-.995,min(.995,(2*x-1)/max(.01,math.sin(phi)))))
        return surface(phi,theta,kind,offset)
    p=[project(center)]+[project(st) for st in outline];no=[unit((q[0],q[1]/1.43,q[2]+.06)) for q in p];uv=[center]+outline;idx=[]
    for i in range(len(outline)):idx.extend([0,1+i,1+(i+1)%len(outline)])
    for k in range(0,len(idx),3):
        a,b,c=[p[i] for i in idx[k:k+3]]
        if cross(sub(b,a),sub(c,a))[2]<0:idx[k+1],idx[k+2]=idx[k+2],idx[k+1]
    return p,no,uv,idx

def atlas(kind,width=2048,height=1024):
    source=Image.open(ROOT/'dist/assets/runtime'/('mask-spiderman.webp' if kind=='spiderman' else 'mask-iron_man.webp')).convert('RGBA')
    sw,sh=source.size;pixels=source.load();result=Image.new('RGB',(width,height));out=result.load()
    trig=[(math.sin(-PI+2*PI*(i+.5)/width),math.cos(-PI+2*PI*(i+.5)/width)) for i in range(width)]
    for j in range(height):
        phi=PI*(j+.5)/height;yy=math.cos(phi);ss=math.sin(phi)
        for i,(sin,cos) in enumerate(trig):
            shade=.92+.08*ss
            if kind=='spiderman':color=[int(175*shade),int(23*shade),int(40*shade)]
            else:color=[int(104*shade),int(17*shade),int(27*shade)]
            if cos>0:
                sx=max(0,min(sw-1,int((.5+.5*ss*sin)*sw)));sy=max(0,min(sh-1,int((.5-.5*yy)*sh)))
                r,g,b,a=pixels[sx,sy];alpha=a/255
                color=[int(v*alpha+base*(1-alpha)) for v,base in zip((r,g,b),color)]
            out[i,j]=tuple(color)
    buf=io.BytesIO();result.save(buf,'PNG',optimize=True);return buf.getvalue()

class GLB:
    def __init__(self,kind,texture):
        self.binary=bytearray();self.doc={'asset':{'version':'2.0','generator':'Mimika procedural helmet builder 1.0','copyright':'Original geometry; user-supplied front artwork'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'name':kind+' helmet','children':[]}],'meshes':[],'materials':[],'bufferViews':[],'accessors':[]}
        view=self.append(texture)
        self.doc.update({'images':[{'bufferView':view,'mimeType':'image/png','name':kind+' front and full-wrap atlas'}],'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':33071}],'textures':[{'sampler':0,'source':0}]})
    def append(self,data,target=None):
        while len(self.binary)%4:self.binary.append(0)
        offset=len(self.binary);self.binary.extend(data);view={'buffer':0,'byteOffset':offset,'byteLength':len(data)}
        if target:view['target']=target
        self.doc['bufferViews'].append(view);return len(self.doc['bufferViews'])-1
    def accessor(self,values,components,integer=False):
        flat=[x for row in values for x in row] if components>1 else values
        view=self.append(struct.pack('<'+('I' if integer else 'f')*len(flat),*flat),34963 if integer else 34962)
        a={'bufferView':view,'componentType':5125 if integer else 5126,'count':len(values),'type':{1:'SCALAR',2:'VEC2',3:'VEC3'}[components]}
        if components==3:a.update({'min':[min(row[i] for row in values) for i in range(3)],'max':[max(row[i] for row in values) for i in range(3)]})
        self.doc['accessors'].append(a);return len(self.doc['accessors'])-1
    def material(self,name,color,metal=.0,rough=.5,texture=False,emissive=None,double=False):
        m={'name':name,'pbrMetallicRoughness':{'baseColorFactor':[*color,1],'metallicFactor':metal,'roughnessFactor':rough},'alphaMode':'OPAQUE','doubleSided':double}
        if texture:m['pbrMetallicRoughness']['baseColorTexture']={'index':0}
        if emissive:m['emissiveFactor']=emissive
        self.doc['materials'].append(m);return len(self.doc['materials'])-1
    def mesh(self,name,geometry,material):
        p,no,uv,idx=geometry
        attrs={'POSITION':self.accessor(p,3),'NORMAL':self.accessor(no,3),'TEXCOORD_0':self.accessor(uv,2)}
        self.doc['meshes'].append({'name':name,'primitives':[{'attributes':attrs,'indices':self.accessor(idx,1,True),'material':material}]})
        self.doc['nodes'][0]['children'].append(len(self.doc['nodes']));self.doc['nodes'].append({'name':name,'mesh':len(self.doc['meshes'])-1})
    def write(self,path):
        self.doc['buffers']=[{'byteLength':len(self.binary)}]
        self.doc['extras']={'closedHead':True,'frontAxis':'+Z','upAxis':'+Y','coverage':'front, temples, ears, rear skull','poseAnchor':[0,-.20,.99],'modelKind':'original procedural prototype','units':'normalized head units'}
        text=json.dumps(self.doc,separators=(',',':')).encode();text+=b' '*((-len(text))%4)
        binary=bytes(self.binary);binary+=b'\0'*((-len(binary))%4)
        path.write_bytes(struct.pack('<III',0x46546C67,2,12+8+len(text)+8+len(binary))+struct.pack('<II',len(text),0x4E4F534A)+text+struct.pack('<II',len(binary),0x004E4942)+binary)

def build(kind):
    model=GLB(kind,atlas(kind));shell=model.material('Complete opaque helmet shell',[1,1,1],.16 if kind=='spiderman' else .68,.50 if kind=='spiderman' else .32,True)
    dark=model.material('Raised webbing' if kind=='spiderman' else 'Armor seams',[.016,.019,.03],.18,.48)
    gold=model.material('Gold armor trim',[.80,.48,.12],.82,.24)
    red=model.material('Red ear and rear armor',[.32,.015,.025],.70,.31)
    lens=model.material('Sealed white lenses' if kind=='spiderman' else 'Sealed cyan lenses',[.92,.97,1] if kind=='spiderman' else [.20,.86,1],.12,.22,emissive=[.25,.29,.32] if kind=='spiderman' else [.18,.75,1],double=True)
    model.mesh('Watertight full head shell',head_mesh(kind),shell)
    for side in [-1,1]:
        model.mesh(('Left' if side<0 else 'Right')+' lens rim',lens_shape(kind,side,1.08,.035),dark)
        model.mesh(('Left' if side<0 else 'Right')+' opaque lens',lens_shape(kind,side,.94,.052),lens)
    if kind=='spiderman':
        for n,theta in enumerate([-PI,-2.7,-2.25,-1.8,1.8,2.25,2.7]):
            model.mesh('Rear web meridian '+str(n),tube([surface(.12+j/60*(PI-.24),theta,kind,.013) for j in range(61)],.009),dark)
        for n,phi in enumerate([.45,.78,1.12,1.47,1.83,2.18,2.52,2.82]):
            model.mesh('Rear web ring '+str(n),tube([surface(phi,PI/2+j/72*PI,kind,.013) for j in range(73)],.009),dark)
    else:
        for side in [-1,1]:
            model.mesh(('Left' if side<0 else 'Right')+' sealed ear guard',sphere((side*1.00,-.08,-.10),(.14,.31,.29)),red)
            model.mesh(('Left' if side<0 else 'Right')+' ear guard inset',sphere((side*1.10,-.08,-.10),(.055,.21,.20)),gold)
            for theta in [side*1.27,side*1.5]:model.mesh('Side armor rail '+str(theta),tube([surface(.43+j/40*2.1,theta,kind,.025) for j in range(41)],.017),gold)
        for n,phi in enumerate([.72,1.08,1.54,2.1,2.57]):model.mesh('Rear armor panel seam '+str(n),tube([surface(phi,PI/2+j/60*PI,kind,.025) for j in range(61)],.015),dark)
        for n,x in enumerate([-.28,0,.28]):model.mesh('Rear fastener '+str(n),sphere((x,-.45,-1.13),(.055,.055,.045),12,8),gold)
    path=OUT/(kind+'-helmet.glb');model.write(path)
    print(path.name,path.stat().st_size,'bytes;',len(model.doc['meshes']),'meshes')

if __name__=='__main__':
    for kind in ['spiderman','ironman']:build(kind)
