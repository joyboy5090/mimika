"""Fit the original Meshy Captain America helmet to Mimika's head coordinates."""
import json
import struct
from pathlib import Path

root = Path(__file__).resolve().parents[1]
source = root.parent / 'meshy-models/captain-america-meshy.glb'
raw = source.read_bytes()
json_length = struct.unpack_from('<I', raw, 12)[0]
doc = json.loads(raw[20:20 + json_length])
data = bytearray(raw[28 + json_length:])
primitive = doc['meshes'][0]['primitives'][0]
accessor = doc['accessors'][primitive['attributes']['POSITION']]
view = doc['bufferViews'][accessor['bufferView']]
offset = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
stride = view.get('byteStride', 12)
positions = [struct.unpack_from('<fff', data, offset + i * stride)
             for i in range(accessor['count'])]
low = [min(p[i] for p in positions) for i in range(3)]
high = [max(p[i] for p in positions) for i in range(3)]
center = [(a + b) / 2 for a, b in zip(low, high)]
scale = 2.86 / (high[1] - low[1])
normalized = []
for i, p in enumerate(positions):
    q = [(p[j] - center[j]) * scale for j in range(3)]
    q[2] -= .43
    normalized.append(q)
    struct.pack_into('<fff', data, offset + i * stride, *q)
accessor['min'] = [min(p[i] for p in normalized) for i in range(3)]
accessor['max'] = [max(p[i] for p in normalized) for i in range(3)]

# The generated chin strap crosses the real lips on longer faces. Remove the
# lower strap physically instead of moving the correctly aligned eye sockets.
def read_attribute(index, width, fmt='f'):
    a = doc['accessors'][index]
    v = doc['bufferViews'][a['bufferView']]
    start = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = v.get('byteStride', width * struct.calcsize(fmt))
    return [struct.unpack_from('<' + fmt * width, data, start + i * stride) for i in range(a['count'])]

normals = read_attribute(primitive['attributes']['NORMAL'], 3)
uvs = read_attribute(primitive['attributes']['TEXCOORD_0'], 2)
index_accessor = doc['accessors'][primitive['indices']]
indices = [v[0] for v in read_attribute(primitive['indices'], 1, {5123:'H',5125:'I'}[index_accessor['componentType']])]
mouth_clearance_y = -.68
out_p, out_n, out_uv, out_indices, lookup = [], [], [], [], {}
for i in range(0, len(indices), 3):
    triangle = [tuple(normalized[j]) + normals[j] + uvs[j] for j in indices[i:i + 3]]
    polygon = []
    for a, b in zip(triangle, triangle[1:] + triangle[:1]):
        da, db = a[1] - mouth_clearance_y, b[1] - mouth_clearance_y
        if da >= 0:
            polygon.append(a)
        if (da >= 0) != (db >= 0):
            t = da / (da - db)
            polygon.append(tuple(x + (y - x) * t for x, y in zip(a, b)))
    for k in range(1, len(polygon) - 1):
        tri = [polygon[0], polygon[k], polygon[k + 1]]
        for vertex in tri:
            key = tuple(round(x, 8) for x in vertex)
            if key not in lookup:
                lookup[key] = len(out_p)
                out_p.append(vertex[:3])
                normal = vertex[3:6]
                magnitude = sum(x*x for x in normal) ** .5 or 1
                out_n.append(tuple(x / magnitude for x in normal))
                out_uv.append(vertex[6:8])
            out_indices.append(lookup[key])

# Repack only the retained geometry and original embedded textures.
source_data = data
source_views = doc['bufferViews']
data = bytearray()
doc['bufferViews'] = []
doc['accessors'] = []
for image in doc['images']:
    source_view = source_views[image['bufferView']]
    while len(data) % 4:
        data.append(0)
    start = len(data)
    image_start = source_view.get('byteOffset', 0)
    data.extend(source_data[image_start:image_start + source_view['byteLength']])
    image['bufferView'] = len(doc['bufferViews'])
    doc['bufferViews'].append({'buffer':0,'byteOffset':start,'byteLength':source_view['byteLength']})

def append_accessor(values, width, integer=False):
    while len(data) % 4:
        data.append(0)
    start = len(data)
    flat = values if width == 1 else [v for row in values for v in row]
    data.extend(struct.pack('<' + ('I' if integer else 'f') * len(flat), *flat))
    view_index = len(doc['bufferViews'])
    doc['bufferViews'].append({'buffer':0, 'byteOffset':start, 'byteLength':len(data)-start, 'target':34963 if integer else 34962})
    result = {'bufferView':view_index, 'componentType':5125 if integer else 5126, 'count':len(values), 'type':{1:'SCALAR',2:'VEC2',3:'VEC3'}[width]}
    if width == 3:
        result.update(min=[min(p[j] for p in values) for j in range(3)], max=[max(p[j] for p in values) for j in range(3)])
    doc['accessors'].append(result)
    return len(doc['accessors']) - 1

primitive['attributes'] = {'POSITION':append_accessor(out_p,3), 'NORMAL':append_accessor(out_n,3), 'TEXCOORD_0':append_accessor(out_uv,2)}
primitive['indices'] = append_accessor(out_indices,1,True)
doc['buffers'][0]['byteLength'] = len(data)
doc['meshes'][0]['name'] = 'Meshy Captain America helmet'
doc['extras'] = {
    'source': 'User generated with Meshy 6 Lite',
    'attribution': 'Captain America Helmet, quvondiq5090 / Meshy, CC BY 4.0; adapted for Mimika',
    'coverage': 'Open lower face; generated chin strap removed to keep real lips visible',
    'mouthClearanceY': mouth_clearance_y,
    'chinStrapRemoved': True,
    'poseAnchor': [0, -.20, .99],
}
encoded = json.dumps(doc, separators=(',', ':')).encode()
encoded += b' ' * (-len(encoded) % 4)
data += b'\0' * (-len(data) % 4)
result = (struct.pack('<III', 0x46546c67, 2, 28 + len(encoded) + len(data))
          + struct.pack('<II', len(encoded), 0x4e4f534a) + encoded
          + struct.pack('<II', len(data), 0x004e4942) + data)
target = root / 'dist/assets/3d/captain-america-meshy.glb'
target.write_bytes(result)
print(f'{target.name}: {len(result)} bytes; chin strap removed; original embedded textures')
