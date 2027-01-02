# Makes brain-mesh.js from the ENIGMA Toolbox's average human brain (see THIRD-PARTY.md). Needs numpy. Only run to remake the file.
# Use: python3 build/brain-mesh.py FOLDER   where FOLDER holds fsa5_lh.gii, fsa5_rh.gii, sctx_lh.gii, sctx_rh.gii and aparc_fsa5.csv
# The outside (cortex) and the small parts inside are measured. The cerebellum, brainstem and bridge are shapes we made to fit.
import re, sys, base64, zlib, numpy as np
D = sys.argv[1] + '/'
def gii(f):
    out = []
    for m in re.finditer(r'<DataArray(.*?)>.*?<Data>(.*?)</Data>', open(D + f).read(), re.S):
        g = lambda k: re.search(k + r'="([^"]*)"', m.group(1)).group(1)
        t = {'NIFTI_TYPE_FLOAT32': '<f4', 'NIFTI_TYPE_INT32': '<i4'}[g('DataType')]
        if 'ASCII' in g('Encoding'): a = np.array(m.group(2).split(), dtype=t)
        else: a = base64.b64decode(m.group(2)); a = np.frombuffer(zlib.decompress(a) if 'GZip' in g('Encoding') else a, dtype=t)
        out.append(a.reshape(int(g('Dim0')), -1))
    return sorted(out, key=lambda a: a.dtype.kind != 'f')
# Which part each of the 34 named areas belongs to. 7 is the cut face in the middle.
PARTS = {0: [2, 3, 12, 14, 19, 26, 27, 28, 32], 1: [17, 24], 2: [8, 10, 22, 23, 25, 29, 31], 3: [1, 18, 20, 30, 34, 35], 4: [6, 7, 9, 15, 16, 33], 5: [5, 11, 13, 21], 7: [0, 4]}
part = np.zeros(36, int)
for k, v in PARTS.items(): part[v] = k
area = np.loadtxt(D + 'aparc_fsa5.csv').astype(int); area[10242:] = np.where(area[10242:] > 0, area[10242:] - 35, 0)
V, T, P, C, n = [], [], [], [], 0
def add(v, t, p):
    global n
    v = np.asarray(v, float); t = np.asarray(t, int)
    f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    if (f * (v[t].mean(1) - v.mean(0))).sum() < 0: t = t[:, ::-1]; f = -f   # always facing out
    nrm = np.zeros_like(v); [np.add.at(nrm, t[:, i], f) for i in range(3)]; nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9
    s = np.zeros_like(v); c = np.zeros(len(v)); [(np.add.at(s, t[:, i], v[t[:, j]]), np.add.at(c, t[:, i], 1)) for i in range(3) for j in range(3) if i != j]
    bend = ((s / c[:, None] - v) * nrm).sum(1)
    for _ in range(3): b = np.zeros(len(v)); [np.add.at(b, t[:, i], bend[t[:, j]]) for i in range(3) for j in range(3) if i != j]; bend = (bend + b / c) / 2
    bend = np.clip(bend / (np.abs(bend).std() * 2.2 + bend.std()) * .5 + .5, 0, 1)   # 1 is the bottom of a fold
    V.append(v); T.append(t + n); P.append(np.full(len(v), p) if np.isscalar(p) else p); C.append(bend); n += len(v)
def grid(f, a, b, close=True):
    q = np.array([f(i / a, j / b) for i in range(a + 1) for j in range(b)]); t = []
    for i in range(a):
        for j in range(b if close else b - 1): k = (j + 1) % b; t += [[i * b + j, (i + 1) * b + j, i * b + k], [i * b + k, (i + 1) * b + j, (i + 1) * b + k]]
    return q, np.array(t)
def coarse(v, t, size):
    key = np.floor(v / size).astype(int); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); m = np.bincount(inv)
    w = np.stack([np.bincount(inv, v[:, i]) / m for i in range(3)], 1); t = inv[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; return w, t
for i, h in enumerate('lr'): v, t = gii(f'fsa5_{h}h.gii'); add(v, t, part[area[i * 10242:(i + 1) * 10242]])
for h in 'lr':
    v, t = gii(f'sctx_{h}h.gii'); lab = np.arange(len(v))
    while True:
        m = lab.copy(); [np.minimum.at(m, t[:, a], lab[t[:, b]]) for a in range(3) for b in range(3)]; m = m[m]
        if (m == lab).all(): break
        lab = m
    for r in np.unique(lab):
        q = np.where(lab == r)[0]
        if len(q) < 1000: continue
        c = np.abs(v[q].mean(0) * [1, 0, 0]) + v[q].mean(0) * [0, 1, 1]
        for p, at in ((9, (12.5, -19.5, 4.5)), (10, (26, -25, -14)), (11, (24.5, -6.5, -20))):
            if np.abs(c - at).max() < 2.5: w, u = coarse(v[q], np.searchsorted(q, t[np.isin(t[:, 0], q)]), 2.1); add(w, u, p)
for s in (-1, 1):   # the small brain at the back, with its fine level folds
    def cere(a, b):
        th, ph = np.pi * (.001 + .998 * a), 2 * np.pi * b; x, y, z = np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th)
        r = 1 + .045 * np.sin(z * 34 + 2 * abs(y)) * np.sin(th) ** .5
        return [s * (23 + 27 * x * r), -61 + 24 * y * r - 3 * z, -38 + 18.5 * z * r + 3 * x]
    add(*grid(cere, 64, 46), 6)
def stem(a, b):
    ph = 2 * np.pi * b; r = (10.5 + 6.5 * np.exp(-((a - .42) / .17) ** 2) - 3.5 * a) * min(1, (1 - a) * 14 + .02) * min(1, a * 14 + .02)
    return [r * np.cos(ph) * 1.1, -22 - 20 * a + r * np.sin(ph) * (1.15 if np.sin(ph) > 0 else .8), -6 - 66 * a]
add(*grid(stem, 44, 30), 12)
def bridge(a, b):
    t = np.pi * (1.06 - 1.12 * a); ph = 2 * np.pi * b; thick = 3.2 + 2.4 * abs(a - .5) * 2; c = np.array([-7 - 36 * np.cos(t), 2 + 24 * np.sin(t)]); d = np.array([-np.cos(t), np.sin(t)]); e = min(1, a * 12 + .02, (1 - a) * 12 + .02)
    q = c + d * thick * np.sin(ph) * e; return [13 * np.cos(ph) * e, q[0], q[1]]
add(*grid(bridge, 46, 22), 8)
v = np.concatenate(V); v = np.stack([-v[:, 0], v[:, 2] - 9, v[:, 1] + 18], 1) / 92   # left, up, front
t = np.concatenate(T); p = np.concatenate(P); c = np.concatenate(C); assert np.abs(v).max() < 1.2 and len(v) < 65536, (np.abs(v).max(), len(v))
blob = np.array([len(v), len(t)], '<u4').tobytes() + (v * 27000).round().astype('<i2').tobytes() + t.astype('<u2').tobytes() + p.astype('u1').tobytes() + (c * 255).round().astype('u1').tobytes()
open('brain-mesh.js', 'w').write("// The shape of a human brain, made by build/brain-mesh.py from the ENIGMA Toolbox and FreeSurfer's average brain. Modified; not for medical use. See THIRD-PARTY.md.\nconst BRAIN_MESH = '" + base64.b64encode(blob).decode() + "';\n")
print(len(v), len(t), len(blob), {int(k): int((p == k).sum()) for k in np.unique(p)})
