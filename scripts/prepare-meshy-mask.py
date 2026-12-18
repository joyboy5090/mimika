"""Normalize the original Meshy face mask and tag lenses without adding geometry."""
import io,json,struct
from pathlib import Path
from PIL import Image

root=Path(__file__).resolve().parents[1]
def read(path):
 b=path.read_bytes();n=struct.unpack_from('<I',b,12)[0]
 return json.loads(b[20:20+n]),bytearray(b[28+n:])
doc,data=read(root.parent/'meshy-models/spiderman-meshy.glb')
primitive=doc['meshes'][0]['primitives'][0]
def floats(index,size):
 a=doc['accessors'][index];v=doc['bufferViews'][a['bufferView']];off=v.get('byteOffset',0)+a.get('byteOffset',0)
 return off,list(struct.iter_unpack('<'+'f'*size,data[off:off+a['count']*size*4]))
offset,positions=floats(primitive['attributes']['POSITION'],3)
_,uvs=floats(primitive['attributes']['TEXCOORD_0'],2)
view=doc['bufferViews'][doc['images'][0]['bufferView']]
image=Image.open(io.BytesIO(data[view['byteOffset']:view['byteOffset']+view['byteLength']])).convert('RGB')
scale=2.86/(max(p[1] for p in positions)-min(p[1] for p in positions))
center=[(min(p[i] for p in positions)+max(p[i] for p in positions))/2 for i in range(3)]
normalized=[];weights=[]
for i,(p,uv) in enumerate(zip(positions,uvs)):
 q=((p[0]-center[0])*scale,(p[1]-center[1])*scale,(p[2]-center[2])*scale+.65)
 normalized.append(q);struct.pack_into('<fff',data,offset+i*12,*q)
 c=image.getpixel((min(image.width-1,max(0,int(uv[0]*image.width))),min(image.height-1,max(0,int(uv[1]*image.height)))))
 weights.append(1.0 if -.45<p[1]<.25 and p[2]>0 and min(c)>150 and max(c)-min(c)<65 else 0.0)
accessor=doc['accessors'][primitive['attributes']['POSITION']]
accessor['min']=[min(p[i] for p in normalized) for i in range(3)];accessor['max']=[max(p[i] for p in normalized) for i in range(3)]
while len(data)%4:data.append(0)
weight_offset=len(data);data.extend(struct.pack('<'+'f'*len(weights),*weights))
view_index=len(doc['bufferViews']);doc['bufferViews'].append({'buffer':0,'byteOffset':weight_offset,'byteLength':len(weights)*4,'target':34962})
attribute_index=len(doc['accessors']);doc['accessors'].append({'bufferView':view_index,'componentType':5126,'count':len(weights),'type':'SCALAR','min':[0],'max':[1]})
primitive['attributes']['_LENS_WEIGHT']=attribute_index
doc['meshes'][0]['name']='Meshy Crimson Web Guardian — lens tagged'
doc['materials'][0]['name']='Meshy fabric and reactive lenses'

doc['buffers']=[{'byteLength':len(data)}]
doc['asset']['generator']='Meshy 6 Lite + Mimika lens tagging'
doc['extras']={'closedHead':False,'reactiveLenses':True,'lensVertexCount':sum(weights),'source':'User generated with Meshy 6 Lite','attribution':'Crimson Web Guardian, quvondiq5090 / Meshy, CC BY 4.0; adapted for Mimika','coverage':'Original Meshy face mask, no added rear shell','poseAnchor':[0,-.20,.99]}
encoded=json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode();encoded+=b' '*((-len(encoded))%4)
data+=b'\0'*((-len(data))%4)
out=struct.pack('<III',0x46546c67,2,28+len(encoded)+len(data))+struct.pack('<II',len(encoded),0x4e4f534a)+encoded+struct.pack('<II',len(data),0x004e4942)+data
destination=root/'dist/assets/3d/spiderman-meshy.glb';destination.write_bytes(out)
print(f'{destination.name}: {len(out)} bytes; {sum(weights):.0f} lens vertices; original Meshy geometry only')
