"""Fit the downloaded Meshy Batman and remove its rear shell for AR."""
import importlib.util
import json
import struct
import sys
from pathlib import Path

sys.dont_write_bytecode = True
root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('builder', root / 'scripts/create-helmets.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)
raw = (root.parent / 'meshy-models/batman-meshy.glb').read_bytes()
length = struct.unpack_from('<I', raw, 12)[0]
doc = json.loads(raw[20:20 + length])
binary = raw[28 + length:]

def image_bytes(image):
    view = doc['bufferViews'][image['bufferView']]
    return binary[view.get('byteOffset', 0):view.get('byteOffset', 0) + view['byteLength']]

model = builder.GLB('batman', image_bytes(doc['images'][0]))
model.doc['images'] = []
for i, image in enumerate(doc['images']):
    model.doc['images'].append({**image, 'bufferView': 0 if i == 0 else model.append(image_bytes(image))})
for key in ['textures', 'samplers', 'materials']:
    model.doc[key] = doc[key]
material = model.doc['materials'][0]
material['pbrMetallicRoughness'].update(metallicFactor=.08, roughnessFactor=.75)
material.pop('normalTexture', None)  # Retain smooth source normals without exaggerated bump lighting.

def read(index):
    a = doc['accessors'][index]
    view = doc['bufferViews'][a['bufferView']]
    width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    fmt = {5126: 'f', 5125: 'I', 5123: 'H'}[a['componentType']]
    offset = view.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = view.get('byteStride', width * struct.calcsize(fmt))
    return [struct.unpack_from('<' + fmt * width, binary, offset + i * stride) for i in range(a['count'])]

def distance(v):
    # Sloped cut preserves both tall ears while opening the entire rear.
    return v[2] + .25 * v[1] + .10

for mesh in doc['meshes']:
    for primitive in mesh['primitives']:
        p, n, uv = [read(primitive['attributes'][key]) for key in ['POSITION', 'NORMAL', 'TEXCOORD_0']]
        indices = [v[0] for v in read(primitive['indices'])]
        out_p, out_n, out_uv, out_indices, lookup = [], [], [], [], {}
        for i in range(0, len(indices), 3):
            triangle = [p[j] + n[j] + uv[j] for j in indices[i:i + 3]]
            polygon = []
            for a, b in zip(triangle, triangle[1:] + triangle[:1]):
                da, db = distance(a), distance(b)
                if da >= 0:
                    polygon.append(a)
                if (da >= 0) != (db >= 0):
                    t = da / (da - db)
                    polygon.append(tuple(x + (y - x) * t for x, y in zip(a, b)))
            for k in range(1, len(polygon) - 1):
                tri = [polygon[0], polygon[k], polygon[k + 1]]
                cross = builder.cross(builder.sub(tri[1][:3], tri[0][:3]), builder.sub(tri[2][:3], tri[0][:3]))
                if sum(v*v for v in cross) < 1e-18:
                    continue
                for v in tri:
                    key = tuple(round(x, 8) for x in v)
                    if key not in lookup:
                        lookup[key] = len(out_p)
                        out_p.append(((v[0] + .002) * 1.49, v[1] * 1.49 + .51, v[2] * 1.49))
                        out_n.append(builder.unit(v[3:6]))
                        out_uv.append(v[6:8])
                    out_indices.append(lookup[key])
        model.mesh('Meshy Batman open rear faceplate', (out_p, out_n, out_uv, out_indices), primitive['material'])

target = root / 'dist/assets/3d/batman-front-mask.glb'
model.write(target)
packed = target.read_bytes()
old_length = struct.unpack_from('<I', packed, 12)[0]
model.doc['extras'].update(closedHead=False, frontOnly=True, coverage='Open rear Batman faceplate with pointed ears and open eye/mouth areas', source='Meshy 6 Lite, quvondiq5090', attribution='Batman Face Mask 3D, quvondiq5090 / Meshy, CC BY 4.0; rear geometry removed and fitted for Mimika')
text = json.dumps(model.doc, separators=(',', ':')).encode()
text += b' ' * (-len(text) % 4)
bin_chunk = packed[20 + old_length:]
target.write_bytes(struct.pack('<III', 0x46546c67, 2, 20 + len(text) + len(bin_chunk)) + struct.pack('<II', len(text), 0x4e4f534a) + text + bin_chunk)
print(f'{target.name}: {target.stat().st_size} bytes; open rear; original Meshy textures')
