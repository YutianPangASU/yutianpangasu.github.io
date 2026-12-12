#!/usr/bin/env python3
"""Standard airline paint on every airframe an airline flies.

The FlightGear models come with liveries for only some airline and airframe pairs: there is no
American Eagle E175, no Frontier A321neo, no United 777. This makes the missing ones by carrying
the airline's livery over from an airframe that has it.

Each texel of the target's livery picture is placed on the 3D aircraft and given coordinates on
the part it paints: along and around the fuselage, chord and height on the fin, along and around an
engine, chord and height on a winglet. The same coordinates on the donor airframe give the donor
texel whose paint it takes. Only paint moves: where the donor is bare (the same as its own neutral
livery) the target keeps its own neutral picture, and the target's shading, doors and panel lines
stay on top of the paint. Wings, stabilisers and anything else not recognised keep the target's
neutral paint.

Reads and writes web/models, the output of fg_models.py build (which runs this at its end): new
pictures go next to the others, new liveries go into index.json with `made` naming the donor.

    python3 tools/fleet_paint.py                 # every airline and airframe in FLEET
    python3 tools/fleet_paint.py --only e175     # one target airframe
    python3 tools/fleet_paint.py --sheet out.jpg # also a picture of every made livery, for checking
"""
import argparse
import json
import os
import struct
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', 'web', 'models'))

# The ICAO types each airline flies, its regional partners included (those fly in its colours; the
# viewer maps their callsigns to the brand). A livery is made for a type when no airframe standing
# for it has an upstream livery for the airline.
FLEET = {
    'AAL': 'A319 A320 A321 A21N B738 B38M B772 B77W B788 B789 E170 E75L E190 CRJ7 CRJ9',
    'DAL': 'A319 A320 A321 A21N A332 A333 A339 A359 B712 B738 B739 B752 B753 B763 B764 BCS1 BCS3 CRJ7 CRJ9 E170 E75L',
    'UAL': 'A319 A320 A21N B38M B39M B737 B738 B739 B752 B753 B763 B764 B772 B77W B788 B789 B78X CRJ7 E170 E75L',
    'ASA': 'B738 B739 B38M B39M A21N B789 E75L',
    'SWA': 'B737 B738 B38M',
    'JBU': 'A320 A321 A21N BCS3 E190',
    'FFT': 'A320 A20N A321 A21N',
    'NKS': 'A319 A320 A20N A321 A21N',
    'HAL': 'A332 A21N B712 B789',
    'SCX': 'B737 B738',
    'ACA': 'A319 A320 A321 A21N B38M B772 B77W B788 B789 A333 BCS3 CRJ9 E75L E190',
    'WJA': 'B737 B738 B38M B789',
    'AMX': 'B738 B38M B788 B789',
    'CMP': 'B738 B38M',
    'VOI': 'A319 A320 A20N A21N',
    'FDX': 'B752 B763 B77L',
    'UPS': 'B752 B763',
    # Foreign airlines seen at the US airports in Tarmac, on the types they fly there.
    'BAW': 'A320 A321 A21N B772 B77W B788 B789 B78X A35K',
    'VIR': 'A333 A339 B789 A35K',
    'DLH': 'A320 A321 A21N A333 A359 B748 B789',
    'AFR': 'A320 A321 A332 A359 B772 B77W B789',
    'KLM': 'B738 B772 B77W B789 B78X A332 A333',
    'IBE': 'A321 A21N A332 A333 A359',
    'EIN': 'A320 A321 A21N A332 A333',
    'TAP': 'A20N A21N A332 A339',
    'THY': 'A321 A21N A332 A333 A359 B77W B789',
    'UAE': 'B772 B77W A388',
    'QTR': 'A359 A35K B77W B788 B789',
    'ETD': 'A35K B77W B789 B78X',
    'SAS': 'A20N A21N A333 A359',
    'SWR': 'A320 A21N A333 A343 B77W BCS1 BCS3',
    'JAL': 'B763 B788 B789 B77W A359',
    'ANA': 'B788 B789 B78X B77W',
    'KAL': 'A333 B77W B789 B748',
    'EVA': 'A332 A333 B77W B789 B78X',
    'CAL': 'A333 A359 B77L B77W',
    'CPA': 'A333 A359 A35K B77W',
    'SIA': 'A359 B77W B78X',
    'QFA': 'A332 A333 B789',
    'ANZ': 'B772 B77W B789',
    'AVA': 'A320 A20N A332 B788',
    'PAL': 'A333 A359 A35K B77W',
    'AIC': 'B77W B788 A359',
}

# Upstream liveries the airline no longer wears; a made one from a current livery replaces them:
# United's 1990s-2000s tulip (crj7, e170), American Eagle before 2013 (crj7), Air Canada before
# 2017 and the old red Jazz (now Air Canada Express in the 2017 colours).
DATED = {('crj7', 'UAL'), ('crj7', 'AAL'), ('e170', 'UAL'),
         ('a320', 'ACA'), ('a20n', 'ACA'), ('e175', 'ACA'), ('e190', 'ACA'), ('b763', 'ACA'), ('crj9', 'ACA'), ('b738', 'ACA')}

# Donors to take an airline's paint from, best first, where the airline's liveries upstream differ:
# United's current (2019) livery, Air Canada's 2017 one, JetBlue's standard rather than a named
# special. Other airlines take the donor of the same family, else the one closest in length.
PREFER = {
    'UAL': 'a320 a20n b789x b78xx b763',
    'ACA': 'a321 a21n b789 a333rr',
    'JBU': 'a320 a20n a321 a21n',
}

FUSE, FIN, ENGINE, WINGLET = 1, 2, 3, 4
GRID_FUSE = (512, 2048)                   # rows (angle round the fuselage) x columns (along it), per side
GRID_FIN = (384, 384)
GRID_ENG = (256, 256)


# ------------------------------------------------------------------------------------------ models

def read_model(path):
    """-> header, [part]: a part is {tex, pos (n,3), nor (n,3), uv (n,2) or None, tri (m,3)}."""
    b = open(path, 'rb').read()
    magic, n = struct.unpack_from('<II', b, 0)
    if magic != 0x4c444d54:
        raise ValueError(f'{path}: not a Tarmac model')
    head = json.loads(b[8:8 + n])
    at = 8 + n
    parts = []
    for m in head['meshes']:
        nv = m['nv']
        pos = np.frombuffer(b, np.uint16, nv * 3, at + m['pos']).reshape(-1, 3) * head['step'] + np.array(head['min'])
        nor = np.frombuffer(b, np.int8, nv * 3, at + m['nor']).reshape(-1, 3) / 127.0
        uv = None
        if m.get('uv') is not None:
            uv = np.frombuffer(b, np.uint16, nv * 2, at + m['uv']).reshape(-1, 2) / 65535.0 * np.array(m['uvRange']) + np.array(m['uvMin'])
        tri = np.frombuffer(b, np.uint32 if m.get('idx32') else np.uint16, m['ni'], at + m['idx']).reshape(-1, 3).astype(np.int64)
        parts.append(dict(tex=m.get('tex') or '', pos=pos, nor=nor, uv=uv, tri=tri, glass=bool(m.get('glass'))))
    return head, parts


def components(pos, tri):
    """Connected pieces of a mesh, vertices welded by position: label per triangle."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    _, weld = np.unique(np.round(pos / 0.002).astype(np.int64), axis=0, return_inverse=True)
    weld = weld.ravel()
    w = weld[tri]
    e = np.r_[w[:, [0, 1]], w[:, [1, 2]]]
    n = weld.max() + 1
    _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)
    return lab[w[:, 0]]


class Airframe:
    """The painted triangles of one airframe and where on the aircraft each lies.
    Model coordinates: x to the side, y up, z along the aircraft with the nose toward -z."""

    def __init__(self, aid, head, parts):
        self.id, self.head = aid, head
        P, UV, S, C = [], [], [], []
        base = 0
        for p in parts:
            if not p['tex'].startswith('livery:') or p['uv'] is None or not len(p['tri']):
                continue
            t = p['tri']
            P.append(p['pos'][t]); UV.append(p['uv'][t]); S += [p['tex'][7:]] * len(t)
            C.append(components(p['pos'], t) + base)
            base = C[-1].max() + 1
        g = [p['pos'] for p in parts if p['glass']]
        self.glass = np.concatenate(g) if g else np.zeros((0, 3))
        self.P = np.concatenate(P)                       # (n, 3 corners, xyz)
        self.UV = np.concatenate(UV)
        self.slot = np.array(S)
        self.comp = np.concatenate(C)
        e1, e2 = self.P[:, 1] - self.P[:, 0], self.P[:, 2] - self.P[:, 0]
        nrm = np.cross(e1, e2)
        self.area = 0.5 * np.linalg.norm(nrm, axis=1)
        self.N = nrm / np.maximum(2 * self.area, 1e-12)[:, None]
        self.c = self.P.mean(1)
        self.classify()

    # -------------------------------------------------------------------------------- geometry
    def classify(self):
        c, N, L = self.c, self.N, self.head['len']
        span = self.head['span']
        zlo, zhi = self.head['min'][2], self.head['max'][2]
        # The fin: thin, upright, on the centreline, in the rear half, above the cabin roof (the
        # narrow tail cone below it is thin and upright too).
        zmid = zlo + 0.45 * (zhi - zlo)
        step = 0.25
        self.z0 = zlo
        nb = int((zhi - zlo) / step) + 2
        bins = lambda z: np.clip(((z - zlo) / step).astype(int), 0, nb - 1)
        # Points spread over the painted surface (vertices alone are too sparse: long triangles run
        # along the fuselage with corners only at a few stations).
        rng = np.random.default_rng(0)
        k = rng.choice(len(c), size=600_000, p=self.area / self.area.sum())
        r = rng.random((len(k), 2))
        flip = r.sum(1) > 1
        r[flip] = 1 - r[flip]
        V = self.P[k, 0] + r[:, :1] * (self.P[k, 1] - self.P[k, 0]) + r[:, 1:] * (self.P[k, 2] - self.P[k, 0])
        Nv = N[k]
        cab = (np.abs(V[:, 0]) < 0.15) & (Nv[:, 1] > 0.7) & (V[:, 2] > zlo + 0.3 * (zhi - zlo)) & (V[:, 2] < zlo + 0.55 * (zhi - zlo))
        roof = np.percentile(V[cab, 1], 99) if cab.sum() > 20 else -np.inf
        fin_side = (np.abs(c[:, 0]) < 0.6) & (np.abs(N[:, 0]) > 0.6) & (c[:, 2] > zmid) & (c[:, 1] > roof - 0.3)
        fin_v = fin_side[k]
        # Crown and belly lines: surfaces facing up / down near the centreline, fin left out.
        fin_y0 = roof if np.isfinite(roof) else None   # about the fin root
        near = np.abs(V[:, 0]) < 0.15
        up = near & (Nv[:, 1] > 0.5) & ~fin_v
        if fin_y0 is not None:                           # the fin's tip cap faces up too
            up &= ~((V[:, 2] > zmid) & (V[:, 1] > fin_y0 + 0.4))
        dn = near & (Nv[:, 1] < -0.5)
        crown = np.full(nb, np.nan); belly = np.full(nb, np.nan)
        b_up, b_dn = bins(V[up, 2]), bins(V[dn, 2])
        np.fmax.at(crown, b_up, V[up, 1])                # fmax/fmin skip the nan start: nan stays where nothing fell
        np.fmin.at(belly, b_dn, V[dn, 1])
        ok = ~np.isnan(crown) & ~np.isnan(belly) & (crown > belly + 0.3)
        if ok.sum() < 8:
            raise ValueError(f'{self.id}: cannot find the fuselage')
        zs = zlo + (np.arange(nb) + 0.5) * step
        idx = np.flatnonzero(ok)
        crown = np.interp(zs, zs[idx], ndimage.median_filter(crown[idx], 5))
        belly = np.interp(zs, zs[idx], ndimage.median_filter(belly[idx], 5))
        yc, ry = (crown + belly) / 2, (crown - belly) / 2
        # Half-width: the innermost outward-facing surface at mid height (engines on the rear
        # fuselage and the wings lie farther out).
        yv = V[:, 1]
        b_all = bins(V[:, 2])
        side = (np.abs(V[:, 0]) > 0.2) & (np.abs(Nv[:, 0]) > 0.6) & (np.sign(Nv[:, 0]) == np.sign(V[:, 0])) \
            & (np.abs(yv - yc[b_all]) < 0.35 * ry[b_all]) & ~fin_v
        wid = np.full(nb, np.inf)
        np.fmin.at(wid, b_all[side], np.abs(V[side, 0]))
        okw = np.isfinite(wid) & (wid < 1.6 * ry) & (wid > 0.4 * ry)
        if okw.sum() >= 8:
            iw = np.flatnonzero(okw)
            wid = np.interp(zs, zs[iw], ndimage.median_filter(wid[iw], 7))
        else:
            wid = ry.copy()
        self.prof = dict(z=zs, yc=yc, ry=np.maximum(ry, 0.2), w=np.maximum(wid, 0.2), step=step, nb=nb)

        # Where the fuselage is: its extent along z from the triangles inside the profile.
        b = bins(c[:, 2])
        ex = np.abs(c[:, 0]) / self.prof['w'][b]
        ey = (c[:, 1] - yc[b]) / self.prof['ry'][b]
        d = np.hypot(ex, ey)
        fuse = (d > 0.45) & (d < 1.45) & ~fin_side
        # The fin: its sides plus edges and cap above the crown on the centreline.
        fin = (fin_side | ((np.abs(c[:, 0]) < 0.45) & (c[:, 2] > zmid) & (c[:, 1] > crown[b] + 0.25))) & ~(fuse & (c[:, 1] < crown[b] + 0.1))
        # Antennas and fairings on the crown are thin and upright too: the fin is what rises well
        # above the crown, and its root leading edge lies no further forward than one fin height.
        if fin.any():
            tall = fin & (c[:, 1] > crown[b] + 1.0)
            if tall.any():
                fh = c[tall, 1].max() - crown[b][tall].min()
                fin &= c[:, 2] > c[tall, 2].min() - 1.0 * fh
                keep = np.unique(self.comp[tall])
                fin &= np.isin(self.comp, keep) | (c[:, 1] > crown[b] + 0.6)
            else:
                fin[:] = False
        region = np.zeros(len(c), np.int8)
        region[fuse] = FUSE
        region[fin] = FIN
        # Engines and winglets: whole pieces off the centreline.
        self.engines = []
        wlet = []
        comps = {}
        for k in np.unique(self.comp):
            sel = self.comp == k
            if (region[sel] != 0).mean() > 0.5:
                continue
            Pk = self.P[sel].reshape(-1, 3)
            lo, hi = Pk.min(0), Pk.max(0)
            comps[k] = (lo, hi, sel)
        groups = []                                      # engine pieces close together form one engine
        for k, (lo, hi, sel) in comps.items():
            ctr, ext = (lo + hi) / 2, hi - lo
            maxw = self.prof['w'].max()
            if abs(ctr[0]) > 0.42 * span and ext[1] > 0.35 and ext[0] < 1.6:
                wlet.append(k)
                continue
            bz = int(np.clip((ctr[2] - zlo) / step, 0, nb - 1))
            if abs(ctr[0]) > 1.25 * self.prof['w'][bz] + 0.3 and abs(ctr[0]) < 0.38 * span \
                    and 0.35 < ext[0] / max(ext[1], 1e-3) < 2.8 and ext[2] < 0.4 * L and min(ext[0], ext[1]) > 0.4:
                for g in groups:
                    if np.all(lo[:2] < g['hi'][:2] + 0.3) and np.all(hi[:2] > g['lo'][:2] - 0.3) \
                            and lo[2] < g['hi'][2] + 1.0 and hi[2] > g['lo'][2] - 1.0:
                        g['k'].append(k); g['lo'] = np.minimum(g['lo'], lo); g['hi'] = np.maximum(g['hi'], hi)
                        break
                else:
                    groups.append(dict(k=[k], lo=lo, hi=hi))
        self.engine_of = np.full(len(c), -1)
        dia = 2 * self.prof['w'].max()
        for gi, g in enumerate(groups):
            ext = g['hi'] - g['lo']
            if min(ext[0], ext[1]) < max(0.9, 0.33 * dia):   # flap-track fairings and other small pods
                continue
            sel = np.isin(self.comp, g['k'])
            region[sel] = ENGINE
            self.engine_of[sel] = len(self.engines)
            self.engines.append(dict(lo=g['lo'], hi=g['hi'], side=int(np.sign((g['lo'][0] + g['hi'][0]) / 2))))
        self.winglets = {}
        for k in wlet:
            sel = self.comp == k
            region[sel] = WINGLET
            s = int(np.sign(self.c[sel][:, 0].mean()))
            self.winglets.setdefault(s, []).append(k)
        self.region = region
        self.fuse_span = (c[fuse, 2].min(), c[fuse, 2].max()) if fuse.any() else (zlo, zhi)
        # Fin outline: leading and trailing edge at each height.
        self.fin = self.surface_outline(region == FIN, root=crown)
        self.wlet = {s: self.surface_outline(np.isin(self.comp, ks)) for s, ks in self.winglets.items()}
        zf = float(self.fin['zle'](0.0)) if self.fin else self.fuse_span[0] + 0.75 * (self.fuse_span[1] - self.fuse_span[0])
        self.anchors = (self.fuse_span[0], zf, self.fuse_span[1])

    def surface_outline(self, sel, root=None):
        """For a thin upright surface (fin, winglet): height range and edge positions per height."""
        if not sel.any():
            return None
        V = self.P[sel].reshape(-1, 3)
        y1 = V[:, 1].max()
        if root is not None:
            zle = V[:, 2].min()
            y0 = float(np.interp(zle + 0.5, self.prof['z'], root)) - 0.1
        else:
            y0 = V[:, 1].min()
        y0 = min(y0, y1 - 0.3)
        h = np.clip((V[:, 1] - y0) / (y1 - y0), 0, 1)
        nbin = 24
        hb = np.minimum((h * nbin).astype(int), nbin - 1)
        lo = np.full(nbin, np.inf); hi = np.full(nbin, -np.inf)
        np.fmin.at(lo, hb, V[:, 2]); np.fmax.at(hi, hb, V[:, 2])
        ok = np.isfinite(lo) & (hi > lo + 0.05)
        if ok.sum() < 3:
            return None
        hc = (np.arange(nbin) + 0.5) / nbin
        i = np.flatnonzero(ok)
        # Edges are near straight lines: fit them, so that rows the mesh does not reach (the root,
        # hidden in the fuselage) follow the line instead of the nearest row.
        fl = np.polyfit(hc[i], lo[i], 1)
        ft = np.polyfit(hc[i], hi[i], 1)
        return dict(y0=y0, y1=y1, zle=lambda hh, f=fl: np.polyval(f, hh), zte=lambda hh, f=ft: np.polyval(f, hh))

    # ---------------------------------------------------------------------------- coordinates
    def params(self, region, P, side_hint=None, engine=None):
        """Surface coordinates (a, b) in [0, 1] and side (-1, 1) of points P on a region."""
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        side = np.where(x < 0, -1, 1) if side_hint is None else side_hint
        if region == FUSE:
            pr = self.prof
            b = np.clip(((z - self.z0) / pr['step']).astype(int), 0, pr['nb'] - 1)
            th = np.arctan2((y - pr['yc'][b]) / pr['ry'][b], np.abs(x) / pr['w'][b])
            n0, f, t1 = self.anchors
            t = np.where(z < f, (z - n0) / (f - n0), 1 + (z - f) / (t1 - f))
            return np.clip(t / 2, 0, 1), np.clip(th / np.pi + 0.5, 0, 1), side
        if region in (FIN, WINGLET):
            o = self.fin if region == FIN else self.wlet.get(int(side_hint[0]) if side_hint is not None else 1)
            if o is None:
                return None
            h = np.clip((y - o['y0']) / (o['y1'] - o['y0']), 0, 1)
            le, te = o['zle'](h), o['zte'](h)
            return np.clip((z - le) / np.maximum(te - le, 0.05), 0, 1), h, side
        if region == ENGINE:
            e = self.engines[engine]
            lo, hi = e['lo'], e['hi']
            ctr = (lo + hi) / 2
            u = np.clip((z - lo[2]) / max(hi[2] - lo[2], 0.1), 0, 1)
            phi = np.arctan2(y - ctr[1], (x - ctr[0]) * e['side'])
            return u, phi / (2 * np.pi) + 0.5, np.full(len(x), e['side'])
        return None

    def window_band(self, neutral):
        """Angles (radians, 0 = level with the fuselage centre) of the bottom and top of the cabin
        windows, read from the dark spots of the neutral picture along the cabin, or None."""
        if hasattr(self, '_wb'):
            return self._wb
        self._wb = None
        n0, f, _ = self.anchors
        z0, z1 = n0 + 0.12 * (f - n0), n0 + 0.55 * (f - n0)
        # Window panes, where the model has them as glass.
        G = self.glass[(self.glass[:, 2] > z0) & (self.glass[:, 2] < z1)]
        if len(G):
            b = np.clip(((G[:, 2] - self.z0) / self.prof['step']).astype(int), 0, self.prof['nb'] - 1)
            G = G[np.abs(G[:, 0]) > 0.6 * self.prof['w'][b]]
        if len(G) >= 60:
            _, th, _ = self.params(FUSE, G)
            th = (th - 0.5) * np.pi
            band = tuple(np.percentile(th, [5, 95]))
            if 0.02 < band[1] - band[0] < 0.6 and band[0] > 0.02 and band[1] < 0.75:
                self._wb = band
                return band
        sel = (self.region == FUSE) & (self.c[:, 2] > z0) & (self.c[:, 2] < z1)
        if sel.sum() < 20:
            return None
        rng = np.random.default_rng(1)
        idx = np.flatnonzero(sel)
        # points spread over the triangles in proportion to their area
        k = rng.choice(idx, size=120_000, p=self.area[idx] / self.area[idx].sum())
        r = rng.random((len(k), 2))
        flip = r.sum(1) > 1
        r[flip] = 1 - r[flip]
        P = self.P[k, 0] + r[:, :1] * (self.P[k, 1] - self.P[k, 0]) + r[:, 1:] * (self.P[k, 2] - self.P[k, 0])
        UV = self.UV[k, 0] + r[:, :1] * (self.UV[k, 1] - self.UV[k, 0]) + r[:, 1:] * (self.UV[k, 2] - self.UV[k, 0])
        dark = np.zeros(len(k), bool)
        for s in set(self.slot[k]):
            if s not in neutral:
                continue
            m = self.slot[k] == s
            img = load_rgb(os.path.join(OUT, neutral[s]))
            dark[m] = lum(sample(img, UV[m, 0], UV[m, 1])) < 0.42
        _, th, _ = self.params(FUSE, P)
        th = (th - 0.5) * np.pi
        bins = np.linspace(-0.35, 1.1, 59)
        tot, _ = np.histogram(th, bins)
        dk, _ = np.histogram(th[dark], bins)
        frac = np.where(tot > 30, dk / np.maximum(tot, 1), 0)
        if frac.max() < 0.08:
            return None
        i = int(np.argmax(frac))
        lo = hi = i
        while lo > 0 and frac[lo - 1] > 0.4 * frac[i]:
            lo -= 1
        while hi < len(frac) - 1 and frac[hi + 1] > 0.4 * frac[i]:
            hi += 1
        band = (bins[lo], bins[hi + 1])
        if band[1] - band[0] > 0.6 or band[0] < 0.02:    # not a row of windows
            return None
        self._wb = band
        return band


# Cabin windows of a typical airliner, for airframes where they cannot be found (freighters too).
WINDOWS = (np.radians(9.5), np.radians(21.5))


def remap_angle(b, src, dst):
    """Fuselage angle coordinate b (0 belly, 1 crown) moved so that window band src lands on dst."""
    th = (b - 0.5) * np.pi
    xs = [-np.pi / 2, src[0], src[1], np.pi / 2]
    ys = [-np.pi / 2, dst[0], dst[1], np.pi / 2]
    return np.interp(th, xs, ys) / np.pi + 0.5


# --------------------------------------------------------------------------------- rasterising

def raster(T, attr, shape, wrap=False, cover=None):
    """Fill triangles T (n,3,2: column, row in pixels) into an image of `shape`, interpolating
    attr (n,3,k). -> (image (h,w,k), filled mask). Later triangles overwrite earlier ones."""
    h, w = shape
    k = attr.shape[2]
    img = np.zeros((h, w, k), np.float32)
    mask = np.zeros((h, w), bool) if cover is None else cover
    for i in range(len(T)):
        (x0, y0), (x1, y1), (x2, y2) = T[i]
        det = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(det) < 1e-9:
            continue
        cx0, cx1 = int(np.floor(min(x0, x1, x2))), int(np.ceil(max(x0, x1, x2)))
        cy0, cy1 = int(np.floor(min(y0, y1, y2))), int(np.ceil(max(y0, y1, y2)))
        if not wrap:
            cx0, cy0, cx1, cy1 = max(cx0, 0), max(cy0, 0), min(cx1, w - 1), min(cy1, h - 1)
        if cx1 < cx0 or cy1 < cy0 or (cx1 - cx0) * (cy1 - cy0) > 4_000_000:
            continue
        gx, gy = np.meshgrid(np.arange(cx0, cx1 + 1) + 0.5, np.arange(cy0, cy1 + 1) + 0.5)
        l0 = ((y1 - y2) * (gx - x2) + (x2 - x1) * (gy - y2)) / det
        l1 = ((y2 - y0) * (gx - x2) + (x0 - x2) * (gy - y2)) / det
        l2 = 1 - l0 - l1
        e = -1e-4
        ins = (l0 >= e) & (l1 >= e) & (l2 >= e)
        if not ins.any():
            # thin triangles: take the pixel holding the centroid
            gx = np.array([[int((x0 + x1 + x2) / 3)]]) + 0.5; gy = np.array([[int((y0 + y1 + y2) / 3)]]) + 0.5
            l0 = l1 = l2 = np.array([[1 / 3]]); ins = np.array([[True]])
        px = (gx[ins] - 0.5).astype(int); py = (gy[ins] - 0.5).astype(int)
        if wrap:
            px %= w; py %= h
        val = l0[ins][:, None] * attr[i, 0] + l1[ins][:, None] * attr[i, 1] + l2[ins][:, None] * attr[i, 2]
        img[py, px] = val
        mask[py, px] = True
    return img, mask


def fill_holes(img, mask):
    """Every empty cell takes the value of the nearest filled one."""
    if mask.all() or not mask.any():
        return img
    _, (iy, ix) = ndimage.distance_transform_edt(~mask, return_indices=True)
    return img[iy, ix]


def sample(img, u, v):
    """Bilinear sample with wrap, texture coordinates (v up)."""
    h, w = img.shape[:2]
    x = u * w - 0.5
    y = (1 - v) * h - 0.5
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int)
    fx = (x - x0)[:, None]; fy = (y - y0)[:, None]
    x0 %= w; y0 %= h
    x1 = (x0 + 1) % w; y1 = (y0 + 1) % h
    return (img[y0, x0] * (1 - fx) * (1 - fy) + img[y0, x1] * fx * (1 - fy)
            + img[y1, x0] * (1 - fx) * fy + img[y1, x1] * fx * fy)


# -------------------------------------------------------------------------------------- painting

def load_rgb(path):
    return np.asarray(Image.open(path).convert('RGB'), np.float32) / 255.0


def lum(img):
    return img @ np.array([0.299, 0.587, 0.114], np.float32)


class Donor:
    """Where each surface coordinate lies in a donor's livery pictures, and its paint."""

    def __init__(self, af, files, neutral):
        self.af = af
        self.windows = af.window_band(neutral) or WINDOWS
        self.slots = sorted(set(af.slot))
        self.paint, self.bare = {}, {}
        for s in self.slots:
            if s not in files or s not in neutral:
                continue
            L = load_rgb(os.path.join(OUT, files[s]))
            Nn = load_rgb(os.path.join(OUT, neutral[s]))
            if Nn.shape != L.shape:
                Nn = np.asarray(Image.fromarray((Nn * 255).astype(np.uint8)).resize(L.shape[1::-1], Image.BILINEAR), np.float32) / 255
            D = np.clip(lum(Nn) / max(np.percentile(lum(Nn), 97), 0.3), 0.55, 1.0)
            self.paint[s] = np.clip(L / D[..., None], 0, 1)
            diff = ndimage.gaussian_filter(np.abs(L - Nn).max(2), 0.8)
            self.bare[s] = np.clip((diff - 0.035) / 0.07, 0, 1)      # 0 bare, 1 painted
        self.grids = {}
        for region, shape in ((FUSE, GRID_FUSE), (FIN, GRID_FIN), (WINGLET, GRID_ENG)):
            for side in (-1, 1):
                self.grids[(region, side)] = self.build_grid(region, side, shape)
        for ei, e in enumerate(af.engines):              # the first engine on each side stands for the others
            if self.grids.get((ENGINE, e['side'])) is None:
                self.grids[(ENGINE, e['side'])] = self.build_grid(ENGINE, e['side'], GRID_ENG, ei)

    def build_grid(self, region, side, shape, engine=None):
        af = self.af
        sel = af.region == region
        if region == ENGINE:
            sel &= af.engine_of == engine
        elif region == FIN:                              # fin triangles belong to the side they face
            sel &= np.where(af.N[:, 0] < 0, -1, 1) == side
        else:
            sel &= np.where(af.c[:, 0] < 0, -1, 1) == side
        sel &= np.isin(af.slot, list(self.paint))
        if sel.sum() < 4:
            return None
        sel_idx = np.flatnonzero(sel)
        n = len(sel_idx)
        flat = af.P[sel_idx].reshape(-1, 3)
        r = af.params(region, flat, side_hint=np.full(len(flat), side), engine=engine)
        if r is None:
            return None
        a, b, _ = r
        h, w = shape
        T = np.stack([a * w, (1 - b) * h], 1).reshape(n, 3, 2)
        # triangles that straddle the wrap of the angle round an engine would smear across the grid
        span = T.max(1) - T.min(1)
        ok = span[:, 1] < h * 0.5 if region == ENGINE else np.ones(n, bool)
        slot_ix = np.array([self.slots.index(s) for s in af.slot[sel_idx]], np.float32)
        attr = np.concatenate([af.UV[sel_idx], np.repeat(slot_ix[:, None, None], 3, 1)], 2)
        img, mask = raster(T[ok], attr[ok], shape)
        if mask.mean() < 0.02:
            return None
        return fill_holes(img, mask)

    def look(self, region, side, a, b):
        """-> paint (n,3), weight (n,) for surface coordinates; weight 0 where the donor has none."""
        g = self.grids.get((region, side))
        n = len(a)
        if g is None:
            return np.zeros((n, 3), np.float32), np.zeros(n, np.float32)
        h, w = g.shape[:2]
        ix = np.clip((a * w).astype(int), 0, w - 1)
        iy = np.clip(((1 - b) * h).astype(int), 0, h - 1)
        cell = g[iy, ix]
        out = np.zeros((n, 3), np.float32); wt = np.zeros(n, np.float32)
        for si, s in enumerate(self.slots):
            m = np.abs(cell[:, 2] - si) < 0.5
            if not m.any() or s not in self.paint:
                continue
            out[m] = sample(self.paint[s], cell[m, 0], cell[m, 1])
            wt[m] = sample(self.bare[s][..., None], cell[m, 0], cell[m, 1])[:, 0]
        return out, wt


def paint_target(tgt, neutral, donor):
    """-> {slot: picture (h,w,3) uint8} of the target painted like the donor; slots left bare are omitted."""
    out = {}
    tw = tgt.window_band(neutral) or WINDOWS
    for s in sorted(set(tgt.slot)):
        if s not in neutral:
            continue
        Nt = load_rgb(os.path.join(OUT, neutral[s]))
        h, w = Nt.shape[:2]
        sel = np.flatnonzero((tgt.slot == s) & (tgt.region > 0))
        if not len(sel):
            continue
        uv = tgt.UV[sel]
        T = np.stack([uv[..., 0] * w, (1 - uv[..., 1]) * h], 2)
        attr = np.concatenate([tgt.P[sel], np.repeat(sel[:, None, None].astype(np.float32), 3, 1)], 2)
        img, mask = raster(T, attr, (h, w), wrap=True)
        ys, xs = np.nonzero(mask)
        pos = img[ys, xs, :3]
        tri = np.rint(img[ys, xs, 3]).astype(int)
        reg = tgt.region[tri]
        paint = np.zeros((len(ys), 3), np.float32); wt = np.zeros(len(ys), np.float32)
        for region in (FUSE, FIN, WINGLET, ENGINE):
            m = reg == region
            if not m.any():
                continue
            if region == ENGINE:
                for ei, e in enumerate(tgt.engines):
                    mm = m & (tgt.engine_of[tri] == ei)
                    if mm.any():
                        a, b, sd = tgt.params(ENGINE, pos[mm], engine=ei)
                        paint[mm], wt[mm] = donor.look(ENGINE, e['side'], a, b)
                continue
            if region == FIN:
                sd = np.where(tgt.N[tri[m], 0] < 0, -1, 1)
            else:
                sd = np.where(pos[m, 0] < 0, -1, 1)
            for side in (-1, 1):
                mm = np.flatnonzero(m)[sd == side]
                if not len(mm):
                    continue
                r = tgt.params(region, pos[mm], side_hint=np.full(len(mm), side))
                if r is None:
                    continue
                a, b, _ = r
                if region == FUSE:                       # titles and cheatlines keep their place against the windows
                    b = remap_angle(b, tw, donor.windows)
                paint[mm], wt[mm] = donor.look(region, side, a, b)
        if wt.max() < 0.05:
            continue
        D = np.clip(lum(Nt) / max(np.percentile(lum(Nt[mask]), 97), 0.3), 0.4, 1.0)
        res = Nt.copy()
        base = Nt[ys, xs]
        res[ys, xs] = base * (1 - wt[:, None]) + np.clip(paint * D[ys, xs][:, None], 0, 1) * wt[:, None]
        # Carry the edge paint a few pixels past the triangles so that seams do not show the background.
        grow = ndimage.binary_dilation(mask, iterations=3) & ~mask
        if grow.any():
            _, (iy, ix) = ndimage.distance_transform_edt(~mask, return_indices=True)
            gy, gx = np.nonzero(grow)
            res[gy, gx] = res[iy[gy, gx], ix[gy, gx]]
        out[s] = (np.clip(res, 0, 1) * 255 + 0.5).astype(np.uint8)
    return out


# ------------------------------------------------------------------------------------------ plan

def plan(index, only=None):
    """-> [(target airframe, airline, donor airframe)] for the liveries to make."""
    afs = index['airframes']
    have = {aid: {k for k in af.get('liveries', {}) if k != 'default' and (aid, k) not in DATED and not af.get('made', {}).get(k)}
            for aid, af in afs.items()}
    jobs = []
    for code, types in FLEET.items():
        donors = [aid for aid in afs if code in have[aid]]
        if not donors:
            continue
        for t in types.split():
            opts = index.get('typeOptions', {}).get(t) or ([index['types'][t]] if t in index['types'] else [])
            if not opts or any(code in have[o] for o in opts):
                continue
            tgt = opts[0]
            if only and tgt not in only:
                continue
            if 'default' not in afs[tgt].get('liveries', {}):
                continue
            fam = afs[tgt].get('family')
            pref = PREFER.get(code, '').split()
            # The airline's preferred liveries, then the same family (same artist's layout and
            # proportions), then the closest length.
            best = min(donors, key=lambda d: (bool(pref) and d not in pref, afs[d].get('family') != fam,
                                              abs(np.log(afs[d]['len'] / afs[tgt]['len']))))
            if (tgt, code, best) not in jobs:
                jobs.append((tgt, code, best))
    return jobs


_frames = {}


def frame(aid, index):
    if aid not in _frames:
        head, parts = read_model(os.path.join(OUT, index['airframes'][aid]['file']))
        _frames[aid] = Airframe(aid, head, parts)
    return _frames[aid]


def run(only=None, sheet=None, quiet=False):
    path = os.path.join(OUT, 'index.json')
    index = json.load(open(path))
    afs = index['airframes']
    # Forget liveries made by an earlier run (the build rewrites index.json, but a re-run must not stack).
    for af in afs.values():
        for k in list(af.get('made', {})):
            af['liveries'].pop(k, None); af.get('liveryNames', {}).pop(k, None)
        af.pop('made', None)
    jobs = plan(index, only)
    donors = {}
    made = []
    for tgt, code, dn in jobs:
        try:
            T = frame(tgt, index)
            key = (dn, code)
            if key not in donors:
                D = frame(dn, index)
                donors[key] = Donor(D, afs[dn]['liveries'][code], afs[dn]['liveries']['default'])
            pics = paint_target(T, afs[tgt]['liveries']['default'], donors[key])
        except Exception as e:                           # one failure must not stop the rest
            print(f'   ! {tgt} {code} from {dn}: {e}')
            continue
        if not pics:
            print(f'   ! {tgt} {code} from {dn}: nothing painted')
            continue
        fam = afs[tgt].get('family', afs[tgt].get('repo', ''))
        files = dict(afs[tgt]['liveries']['default'])
        size = 0
        for s, pic in pics.items():
            name = f'{fam}/{tgt}-made-{code}' + ('' if s == 'texture' else '-' + ''.join(ch for ch in s if ch.isalnum())) + '.jpg'
            Image.fromarray(pic).save(os.path.join(OUT, name), quality=88, optimize=True)
            files[s] = name
            size += os.path.getsize(os.path.join(OUT, name))
        af = afs[tgt]
        af['liveries'][code] = files
        af.setdefault('liveryNames', {})[code] = f"{index.get('airlines', {}).get(code, code)} (painted from the {afs[dn]['name']} livery)"
        af.setdefault('made', {})[code] = dn
        made.append((tgt, code, dn, files))
        if not quiet:
            print(f'   {tgt:7} {code}  from {dn:7} {size // 1024:5d} kB')
    tmp = path + '.tmp'
    with open(tmp, 'w') as f:
        json.dump(index, f, separators=(',', ':'))
    os.replace(tmp, path)
    if sheet and made:
        contact_sheet(made, afs, sheet)
    return made


def contact_sheet(made, afs, path):
    tiles = []
    for tgt, code, dn, files in made:
        main = files.get('texture') or next(iter(files.values()))
        im = Image.open(os.path.join(OUT, main)).convert('RGB')
        im.thumbnail((640, 640))
        tiles.append((f'{tgt} {code} <- {dn}', im))
    from PIL import ImageDraw
    cols = 4
    W = 640 * cols
    rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new('RGB', (W, rows * 400), 'black')
    d = ImageDraw.Draw(sheet)
    for i, (lab, im) in enumerate(tiles):
        x, y = (i % cols) * 640, (i // cols) * 400
        sheet.paste(im.resize((640, min(380, im.height))), (x, y + 20))
        d.text((x + 4, y + 4), lab, fill='yellow')
    sheet.save(path, quality=80)


def main():
    global OUT
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--only', nargs='*', help='target airframes to paint (default all)')
    ap.add_argument('--plan', action='store_true', help='list what would be made, make nothing')
    ap.add_argument('--sheet', help='write a contact sheet of the made pictures here')
    ap.add_argument('--models', help=f'models directory to work in (default {OUT})')
    a = ap.parse_args()
    if a.models:
        OUT = os.path.abspath(a.models)
    if a.plan:
        index = json.load(open(os.path.join(OUT, 'index.json')))
        for af in index['airframes'].values():
            for k in list(af.get('made', {})):
                af['liveries'].pop(k, None)
            af.pop('made', None)
        for j in plan(index, a.only):
            print(*j)
        return
    run(a.only, a.sheet)


if __name__ == '__main__':
    main()
