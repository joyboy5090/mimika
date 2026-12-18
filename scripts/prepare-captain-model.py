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
doc['meshes'][0]['name'] = 'Meshy Captain America helmet'
doc['extras'] = {
    'source': 'User generated with Meshy 6 Lite',
    'attribution': 'Captain America Helmet, quvondiq5090 / Meshy, CC BY 4.0; adapted for Mimika',
    'coverage': 'Original helmet with open eye and mouth areas; no added geometry',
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
print(f'{target.name}: {len(result)} bytes; original geometry and embedded textures')
