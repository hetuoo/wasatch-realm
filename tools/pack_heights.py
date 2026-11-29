"""Pack heights.bin (float32 meters) into heights.d16: int16 decimeters above meta.minH, stored as differences along
each row (so it compresses ~3x better than floats). Sets meta.h16 = true so the game loads the .d16 file.
  python3 tools/pack_heights.py public/data public/data-x2
"""
import json, os, sys
import numpy as np
for d in sys.argv[1:]:
    m = json.load(open(os.path.join(d, 'meta.json')))
    N = m['grid']
    h = np.fromfile(os.path.join(d, 'heights.bin'), '<f4').reshape(N, N)
    q = np.round((h - m['minH']) * 10).astype(np.int64)
    assert q.min() >= 0 and q.max() < 32768
    np.diff(q, axis=1, prepend=0).astype('<i2').tofile(os.path.join(d, 'heights.d16'))
    m['h16'] = True
    json.dump(m, open(os.path.join(d, 'meta.json'), 'w'), indent=1)
    print(d, 'packed', N, 'x', N)
