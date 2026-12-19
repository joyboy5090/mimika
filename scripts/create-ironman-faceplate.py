"""Cut the existing local Iron Man helmet into an open-rear AR faceplate.

No Meshy generation or downloads are needed. UVs, PBR materials and sealed
eye lenses are preserved; removed geometry is not copied into the output.
"""
import json
import struct
import importlib.util
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location('helmet_builder', root / 'scripts/create-helmets.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)
raw = (root / 'dist/assets/3d/ironman-helmet.glb').read_bytes()
length = struct.unpack_from('<I', raw, 12)[0]
doc = json.loads(raw[20:20 + length])
binary = raw[28 + length:]
image_view = doc['bufferViews'][doc['images'][0]['bufferView']]
texture = binary[image_view['byteOffset']:image_view['byteOffset'] + image_view['byteLength']]
model = builder.GLB('ironman', texture)
model.doc['materials'] = doc['materials']
model.doc['materials'][0]['name'] = 'Textured opaque front faceplate'
model.doc['materials'][0]['doubleSided'] = True
CUT = .38


def read_accessor(index):
    a = doc['accessors'][index]
    v = doc['bufferViews'][a['bufferView']]
    width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    fmt = {5126: 'f', 5125: 'I', 5123: 'H'}[a['componentType']]
    offset = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = v.get('byteStride', width * struct.calcsize(fmt))
    return [struct.unpack_from('<' + fmt * width, binary, offset + i * stride)
            for i in range(a['count'])]


def clip_triangle(vertices):
    result = []
    for a, b in zip(vertices, vertices[1:] + vertices[:1]):
        inside_a, inside_b = a[2] >= CUT, b[2] >= CUT
        if inside_a:
            result.append(a)
        if inside_a != inside_b:
            t = (CUT - a[2]) / (b[2] - a[2])
            result.append(tuple(x + (y - x) * t for x, y in zip(a, b)))
    return result


for mesh in doc['meshes']:
    name = mesh['name']
    if name != 'Watertight full head shell' and 'lens' not in name:
        continue
    for primitive in mesh['primitives']:
        attrs = primitive['attributes']
        positions = read_accessor(attrs['POSITION'])
        normals = read_accessor(attrs['NORMAL'])
        uvs = read_accessor(attrs['TEXCOORD_0'])
        indices = [row[0] for row in read_accessor(primitive['indices'])]
        out_p, out_n, out_uv, out_indices = [], [], [], []
        for i in range(0, len(indices), 3):
            polygon = clip_triangle([positions[j] + normals[j] + uvs[j] for j in indices[i:i + 3]])
            for k in range(1, len(polygon) - 1):
                triangle = [polygon[0], polygon[k], polygon[k + 1]]
                edge_a = builder.sub(triangle[1][:3], triangle[0][:3])
                edge_b = builder.sub(triangle[2][:3], triangle[0][:3])
                if sum(x*x for x in builder.cross(edge_a, edge_b)) < 1e-16:
                    continue
                for vertex in triangle:
                    out_indices.append(len(out_p))
                    out_p.append(vertex[:3])
                    out_n.append(builder.unit(vertex[3:6]))
                    out_uv.append(vertex[6:8])
        if out_indices:
            model.mesh('Open rear front faceplate' if name == 'Watertight full head shell' else name,
                       (out_p, out_n, out_uv, out_indices), primitive['material'])

target = root / 'dist/assets/3d/ironman-front-mask.glb'
model.write(target)
# GLB.write defaults to the old full-head metadata; replace it for this asset.
packed = target.read_bytes()
old_length = struct.unpack_from('<I', packed, 12)[0]
model.doc['extras'].update({
    'closedHead': False, 'frontOnly': True, 'cutPlaneZ': CUT,
    'sealedEyes': True, 'coverage': 'front faceplate only; open rear, no ear or rear shell',
})
text = json.dumps(model.doc, separators=(',', ':')).encode()
text += b' ' * (-len(text) % 4)
bin_chunk = packed[20 + old_length:]
target.write_bytes(struct.pack('<III', 0x46546c67, 2, 20 + len(text) + len(bin_chunk))
                   + struct.pack('<II', len(text), 0x4e4f534a) + text + bin_chunk)
print(f'{target.name}: {target.stat().st_size} bytes; {len(model.doc["meshes"])} front meshes, no rear geometry')
