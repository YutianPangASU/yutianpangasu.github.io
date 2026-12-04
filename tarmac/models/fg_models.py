#!/usr/bin/env python3
"""Convert FlightGear community airliners (GPL) into compact models for the Tarmac viewer.

    python3 -I tools/fg_models.py fetch   --src DIR [repo ...]  # download the pinned commits into DIR
    python3 -I tools/fg_models.py inspect --src DIR b738        # list every object and what the XML does to it
    python3 -I tools/fg_models.py inspect --src DIR b738 --models   # only the tree of sub-models
    python3 -I tools/fg_models.py build   --src DIR [b738 ...]  # write web/models/ (no names: clean, build all)

DIR should be a directory outside the project. Everything under it is treated as data: nothing in it
is executed, and this script should be run with `python3 -I` so nothing is imported from it either.
Needs git for `fetch` (the 777 repository alone is several GB), and Pillow and numpy.

A FlightGear aircraft is one or more AC3D (.ac) files stitched together by XML: sub-models with
offsets, objects shown or hidden by `select` animations, textures swapped by `material` animations
(the liveries). The .ac files hold everything at once (cockpit, cabin, tug, stairs, light cones),
so each airframe below has a small recipe saying which sub-models and objects make up the exterior
with the gear down, flaps up and doors closed. `inspect` prints what is needed to write one, and
FG_STATS=30 in the environment makes `build` list the heaviest objects.

Output in web/models/ (all of it derived from the upstream aircraft, so GPL like them):
    <id>.bin             "TMDL" + uint32 header length + JSON header + one binary buffer, read by web/js/hifi.js
    <family>/*.jpg       textures, downsized; one set of livery pictures per airline
    index.json           airframes, the ICAO types each serves, liveries by airline, file sizes, sources
    README.md, licenses/ credits and the upstream licence files, which must be published with the models

Axes: FlightGear has x aft, y right, z up; the output has x right, y up, z aft (nose toward -z), in
metres, origin on the ground under the middle of the aircraft.
"""
import argparse, json, math, os, re, shutil, struct, subprocess
import xml.etree.ElementTree as ET

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = 300_000_000
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'web', 'models')

# Airline ICAO callsign prefixes the recipes use, for index.json. A livery is chosen by the prefix of the
# flight's callsign; an airline without one for an airframe gets that airframe's neutral default.
AIRLINES = {
    'AAL': 'American', 'DAL': 'Delta', 'UAL': 'United', 'SWA': 'Southwest', 'ASA': 'Alaska', 'JBU': 'JetBlue',
    'NKS': 'Spirit', 'FFT': 'Frontier', 'ACA': 'Air Canada', 'BAW': 'British Airways', 'DLH': 'Lufthansa',
    'AFR': 'Air France', 'KLM': 'KLM', 'UAE': 'Emirates', 'SKW': 'SkyWest', 'JAL': 'Japan Airlines',
    'QFA': 'Qantas', 'ANZ': 'Air New Zealand', 'CPA': 'Cathay Pacific', 'QTR': 'Qatar',
}

# ---------------------------------------------------------------- recipes

REPOS = {
    'a320': dict(dir='A320Family', url='https://github.com/Bombbird2001/A320Family', commit='f30d0f9c5d35072f1ffa0a45cd0dadcc3fe4a9e3',
                 title='IDG A32X (Airbus A320 family)', files=['LICENSE'],
                 authors='it0uchpods Design Group: Joshua Davidson (it0uchpods), Jonathan Redpath (legoboyvdlp), '
                         'Thorsten Herrmann (TH-555), and the contributors to the repository',
                 licence='Upstream LICENSE is the GNU GPL version 2.'),
    'b738': dict(dir='737-800YV', url='https://github.com/YV3399/737-800YV', commit='9d967d89dd2ee0ae1bf01d00c49839a574aa9da5',
                 title='Boeing 737-800YV', files=['LICENSE', 'THANKS'],
                 authors='YV3399 and contributors. Upstream THANKS credits D-ECHO, Omega13a (most of the liveries), ACJZA, '
                         'David Culp, Syd Adams, Innis Cunningham (3D), Michael Soitanen, KJ7NLL, pakistan-1, Kaito, CaptB, '
                         'Diego Kzañaz, Fil0s0v, japanair772 and others',
                 licence='Upstream LICENSE is the GNU GPL version 2.'),
    'ejet': dict(dir='E-jet-family', url='https://github.com/FGMEMBERS/E-jet-family', commit='45be9f83c479c5df6a03b117513aae740ffe9cc3',
                 title='Embraer E-jet family', files=['License.txt', 'Thanks.txt'],
                 authors='Narendran Muraleedharan. Upstream Thanks.txt credits Skyop, HanselVB, AndersG, Brandano, Geir, '
                         'the livery team (James, Tristan, Chris) and Jonathan',
                 licence='Upstream License.txt is the GNU GPL version 2.'),
    'crj': dict(dir='CRJ700-family', url='https://github.com/FGMEMBERS/CRJ700-family', commit='4862db2fe6e4ebab817ccf387c63f847bcf49c5a',
                title='Bombardier CRJ700 family', files=['LICENSE'],
                authors='Ryan Miller (3D model and flight model). Liveries and models also by "Zbyszek", "SP-LEC", "07-BUT", '
                        'Roland Hader ("Quix0r"), Robert Maheu and Thomas Ito-haigh; thanks to Emilian Huminiuc, Vivian Meazza and Syd Adams',
                licence='Upstream LICENSE: "All models, textures, markup and scripts licensed under the GNU General Public License, version 2 or above."'),
    'b777': dict(dir='Boeing-777-Flightgear', sub='777-VMD', url='https://github.com/franck-vmd/Boeing-777-Flightgear',
                 commit='cfa61378d1210a33e0520d4459d0baf1cf1511f5',
                 title='Boeing 777 (777-VMD)', files=['LICENSE', '777-VMD/AUTHORS'],
                 authors='Franck VMD (3D models, UV mapping, liveries), building on the earlier FlightGear 777 by Syd Adams, '
                         'Justin Smithies, Karla, Wojciech Kaczmarski, Leszek Tejwan, Joshua Davidson and Jonathan Redpath',
                 licence='Upstream LICENSE is the GNU GPL version 2.'),
    'b787': dict(dir='787-9', url='https://github.com/FGMEMBERS/787-9', commit='f58fce9fa08517f2fb1c19fc39bbb11773d4473c',
                 title='Boeing 787-9', files=['LICENSE', 'COPYING', '787-9-authors.md', 'Authors-of-the-787-8.txt'],
                 authors='Jonathan Redpath (787-9 conversion, 3D), "MSA-S23", "evaair", "gabrielyv"; original 787-8 by Omega95, '
                         'Redneck, Jentron, Joshua W (model) and the others listed in upstream Authors-of-the-787-8.txt',
                 licence='Upstream LICENSE and COPYING are the GNU GPL version 2.'),
}
# One recipe per airframe. Keys:
#   repo, model      which repository, and the model XML inside it that FlightGear would load
#   name, types      display name and the ICAO type codes this model stands in for
#   size             real (wingspan, length) in metres, checked against the result
#   family           folder for textures (default: the repo key)
#   models           regexes on "<sub-model name>|<path>": which sub-models to descend into
#   props            FlightGear properties to set before evaluating `select` conditions (default 0)
#   drop, drop_if    regexes on the object path, or a function of the part: objects to leave out
#   keep_tex         textured objects must use a file matching this (drops cabin fittings)
#   gear             regex for landing-gear objects that have no gear animation to identify them
#   compress         False: level the aircraft by pitching it instead of sliding the gear legs
#   coarsen, crease  {regex: grid in m} and {regex: angle}: simplify and smooth over-detailed parts
#   bake_parts       regex: objects painted by vertex colour instead of texture
#   liner            dark tube inside the nose where the windscreen glass is not part of the exterior model
#   inset            move glass behind the skin: dict(test=function, by=metres, zc=centreline height)
#   liveries         dir with the livery XMLs, the neutral default, and {airline ICAO prefix: file stem}
#   slot_px          {livery slot: pixels} when a livery has several pictures
A32X_MODELS = [r'Fuselages/[\w-]+/(fuselage|hstab|vstab)\.xml', r'LandingGears/', r'Wings/', r'Engines/XMLs/', r'Engines/NEO/']
A32X_DROP = [r'int$', r'CargoHold', r'nav-glass', r'staticDisch', r'\.axis$']
EJET_MODELS = [r'^Aircraft\|']
EJET_DROP = [r'door\.[lr]\d\.in$']
EJET_GEAR = r'/(gear|tire)\.[nlr]$|geardoor'



def ejet_cabin_glass(pt):
    """The E-jets' cabin window panes, which lie exactly in the skin; they are moved a centimetre
    inward (see 'inset') so pane and skin edges do not flicker."""
    glass = max((pt.mats[s[1]]['trans'] for s in pt.surfs if s[1] < len(pt.mats)), default=0) > 0.4
    return glass and (pt.V[:, 0].max() - pt.V[:, 0].min() > 3.0 or pt.V[:, 0].min() > 0)


EJET = dict(models=EJET_MODELS, drop=EJET_DROP, gear=EJET_GEAR, compress=False,
            inset=dict(test=ejet_cabin_glass, by=0.01, zc=0.7))
CRJ = dict(models=[r'^(Nose gear|Main gears|Engine \d)\|'], gear=r'^(Nose gear|Main gears)/', compress=False,
           drop=[r'^(Left|Right)DoorInt$', r'^Stair', r'^RAT', r'Wires?$'])
B777 = dict(models=[], keep_tex=r'^AFR\d', compress=False,
            drop=[r'LHEngChrome1', r'Cube', r'wiper', r'/cage\d', r'redlight', r'-on$'],
            coarsen={r'wheel|axle|gear': 0.07, r'entry\d': 0.05},
            crease={r'wheel|axle|gear': 80, r'entry\d': 50}, bake_parts=r'wheel|axle|gear',
            liner=dict(skin=r'/Fuselage$', start=0.6, end=4.0, shrink=0.88),
            gear=r'(FrtGear|FrtWheel|[LR]axle|[LR]Hwheel)',
            slot_px={'fuselage.texture': 1024, 'fuselage8.texture': 512, '*': 512})
AIRFRAMES = {
    'b738': dict(repo='b738', model='Models/737-800.xml', name='Boeing 737-800', size=(35.8, 39.5),
                 types=['B738', 'B737', 'B739', 'B38M', 'B39M'],
                 models=[r'^(LeftWing|RightWing|NoseGear|VertStab|HorzStab|Winglet2)\|'],
                 drop=[r'windows\.int$'],
                 liveries=dict(dir='Models/Liveries-800', default='blnk', map=dict(
                     AAL='AAL', DAL='DAL', UAL='UAL', SWA='SWA-new', ASA='ASA2', ACA='ACA', BAW='BA', DLH='DLH', AFR='AFR', KLM='KLM'))),
    'a320': dict(repo='a320', model='Models/A320-200-CFM.xml', name='Airbus A320-200', size=(34.1, 37.6), types=['A320'],
                 models=A32X_MODELS, drop=A32X_DROP, props={'sim/multiplay/generic/int[12]': 0},
                 liveries=dict(dir='Models/Liveries/A320', default='CFM/blank', map=dict(
                     AAL='CFM/AAL', DAL='CFM/DAL', UAL='IAE/UAL3', JBU='IAE/JBU-tartan', NKS='IAE/NKS', FFT='CFM/N201FR',
                     ACA='CFM/ACA', BAW='CFM/BAW', DLH='CFM/DLH', AFR='CFM/F-GFKY'))),
    'a319': dict(repo='a320', family='a320', model='Models/A319-100-CFM.xml', name='Airbus A319-100', size=(34.1, 33.8), types=['A319'],
                 models=A32X_MODELS, drop=A32X_DROP, props={'sim/multiplay/generic/int[12]': 0},
                 liveries=dict(dir='Models/Liveries/A319', default='CFM/Airbus', map=dict(
                     AAL='CFM/AAL', DAL='CFM/DAL', FFT='CFM/N901FR', NKS='IAE/NKS2', BAW='IAE/BAW', DLH='CFM/DLH', AFR='CFM/AFR'))),
    'a321': dict(repo='a320', family='a320', model='Models/A321-200-CFM.xml', name='Airbus A321-200', size=(34.1, 44.5), types=['A321'],
                 models=A32X_MODELS, drop=A32X_DROP, props={'sim/multiplay/generic/int[12]': 0},
                 liveries=dict(dir='Models/Liveries/A321', default='CFM/Airbus', map=dict(
                     AAL='CFM/AAL', JBU='IAE/jetBlue', ACA='CFM/ACA-new', DLH='IAE/DLH', AFR='CFM/AFR'))),
    'a20n': dict(repo='a320', family='a320', model='Models/A320neo-CFM.xml', name='Airbus A320neo', size=(35.8, 37.6), types=['A20N'],
                 models=A32X_MODELS, drop=A32X_DROP, props={'sim/multiplay/generic/int[12]': 1},
                 liveries=dict(dir='Models/Liveries/A320', default='CFM-NEO/blank', map=dict(
                     AAL='CFM/AAL', DAL='CFM/DAL', UAL='IAE/UAL3', JBU='IAE/JBU-tartan', NKS='IAE/NKS', FFT='CFM/N201FR',
                     ACA='CFM/ACA', BAW='CFM/BAW', DLH='CFM/DLH', AFR='CFM/F-GFKY'))),
    'a21n': dict(repo='a320', family='a320', model='Models/A321neo-CFM.xml', name='Airbus A321neo', size=(35.8, 44.5), types=['A21N'],
                 models=A32X_MODELS, drop=A32X_DROP, props={'sim/multiplay/generic/int[12]': 1},
                 liveries=dict(dir='Models/Liveries/A321', default='CFM-NEO/Airbus', map=dict(
                     AAL='CFM/AAL', JBU='IAE/jetBlue', ACA='CFM/ACA-new', DLH='CFM-NEO/DLH', AFR='CFM/AFR'))),
    'e170': dict(repo='ejet', model='XMLs/ERJ-170.xml', name='Embraer 170', size=(26.0, 29.9), types=['E170'],
                 **EJET,
                 liveries=dict(dir='Models/Liveries/ERJ170', default='Blank', map=dict(
                     DAL='DEL', UAL='N640RW', FFT='FRO', BAW='BA', AFR='AFR'))),
    'e175': dict(repo='ejet', model='XMLs/ERJ-175.xml', name='Embraer 175', size=(26.0, 31.7), types=['E75L', 'E75S', 'E175'],
                 **EJET,
                 liveries=dict(dir='Models/Liveries/ERJ175', default='Blank', map=dict(DAL='DEL', UAL='ASH', ACA='ACA'))),
    'e190': dict(repo='ejet', model='XMLs/ERJ-190.xml', name='Embraer 190', size=(28.7, 36.2), types=['E190', 'E195'],
                 **EJET,
                 liveries=dict(dir='Models/Liveries/ERJ190', default='Blank', map=dict(
                     JBU='N267JB', ACA='ACA', KLM='KLC', DLH='DLH-CL', AFR='HOP'))),
    'crj7': dict(repo='crj', model='Models/CRJ700.xml', name='Bombardier CRJ700', size=(23.2, 32.3), types=['CRJ7'], **CRJ,
                 liveries=dict(dir='Models/Liveries/CRJ700', default='Blank', map=dict(UAL='ASH', AAL='EXK', BAW='DAN'))),
    'crj9': dict(repo='crj', model='Models/CRJ900.xml', name='Bombardier CRJ900', size=(24.9, 36.2), types=['CRJ9'], **CRJ,
                 liveries=dict(dir='Models/Liveries/CRJ900', default='Blank', map=dict(DAL='SKW', SKW='SKW', ACA='JZA-3'))),
    'b77w': dict(repo='b777', model='Models/777-300ER-v2.xml', name='Boeing 777-300ER', size=(64.8, 73.9), types=['B77W'], **B777,
                 liveries=dict(dir='Models/Liveries-300ER', default='AFR2blanc', map=dict(
                     AAL='AFR2american', BAW='AFR2Britsh', KLM='AFR2KLM', UAE='AFR2emirates', AFR='AFR2', CPA='AFR2CATHAY', QTR='AFR2QUA'))),
    'b772': dict(repo='b777', model='Models/777-200ER-v2.xml', name='Boeing 777-200ER', size=(60.9, 63.7), types=['B772', 'B77L'], **B777,
                 liveries=dict(dir='Models/Liveries-200ER', default='AFR2blanc', map=dict(
                     AAL='AFR2american', BAW='AFR2Britsh', KLM='AFR2KLM', UAE='AFR2emirates', AFR='AFR2'))),
    'b789': dict(repo='b787', model='Models/787-9.xml', name='Boeing 787-9', size=(60.1, 62.8), types=['B789', 'B788', 'B78X'],
                 models=[], drop=[r'/Cube(\.\d+)?$'], compress=False,
                 liveries=dict(dir='Models/Liveries', default='Blank', map=dict(
                     UAL='UAL', DAL='DAL', ACA='ACA-new-livery', BAW='BAW', KLM='KLM', JAL='JAL', QFA='QAN', ANZ='ANZ'))),
}

# ---------------------------------------------------------------- AC3D


class Obj:
    __slots__ = ('kind', 'name', 'texture', 'texrep', 'texoff', 'crease', 'loc', 'rot', 'verts', 'surfs', 'kids')

    def __init__(self, kind):
        self.kind = kind; self.name = ''; self.texture = None
        self.texrep = (1.0, 1.0); self.texoff = (0.0, 0.0); self.crease = 61.0
        self.loc = (0.0, 0.0, 0.0); self.rot = None
        self.verts = []; self.surfs = []; self.kids = []


def parse_ac(path):
    """Return (materials, root object). Materials are dicts with rgb and trans."""
    with open(path, 'rb') as f:
        raw = f.read().decode('latin-1')
    lines = raw.split('\n')
    n = len(lines)
    if not lines or not lines[0].startswith('AC3D'):
        raise ValueError(f'not an AC3D file: {path}')
    mats = []
    pos = 1

    def unq(s):
        s = s.strip()
        return s[1:-1] if len(s) >= 2 and s[0] == '"' and s[-1] == '"' else s

    def read_obj():
        nonlocal pos
        o = Obj(lines[pos].split()[1])
        pos += 1
        while pos < n:
            ln = lines[pos].strip()
            pos += 1
            if not ln:
                continue
            key, _, rest = ln.partition(' ')
            if key == 'name':
                o.name = unq(rest)
            elif key == 'data':
                need = int(rest)
                got = 0
                while got < need and pos < n:
                    got += len(lines[pos]) + 1
                    pos += 1
            elif key == 'texture':
                if o.texture is None:
                    m = re.match(r'\s*"([^"]*)"|\s*(\S+)', rest)
                    o.texture = m.group(1) if m.group(1) is not None else m.group(2)
            elif key == 'texrep':
                o.texrep = tuple(float(v) for v in rest.split()[:2])
            elif key == 'texoff':
                o.texoff = tuple(float(v) for v in rest.split()[:2])
            elif key == 'crease':
                o.crease = float(rest)
            elif key == 'loc':
                o.loc = tuple(float(v) for v in rest.split()[:3])
            elif key == 'rot':
                o.rot = [float(v) for v in rest.split()[:9]]
            elif key == 'numvert':
                nv = int(rest)
                o.verts = [tuple(float(v) for v in lines[pos + i].split()[:3]) for i in range(nv)]
                pos += nv
            elif key == 'numsurf':
                for _ in range(int(rest)):
                    flags = int(lines[pos].split()[1], 16); pos += 1
                    mat = 0
                    while not lines[pos].startswith('refs'):
                        if lines[pos].startswith('mat'):
                            mat = int(lines[pos].split()[1])
                        pos += 1
                    nr = int(lines[pos].split()[1]); pos += 1
                    refs = []
                    for i in range(nr):
                        p = lines[pos + i].split()
                        refs.append((int(p[0]), float(p[1]), float(p[2])))
                    pos += nr
                    o.surfs.append((flags, mat, refs))
            elif key == 'kids':
                for _ in range(int(rest)):
                    while pos < n and not lines[pos].startswith('OBJECT'):
                        pos += 1
                    if pos >= n:
                        break
                    o.kids.append(read_obj())
                return o
        return o

    root = None
    while pos < n:
        ln = lines[pos]
        if ln.startswith('MATERIAL'):
            m = re.search(r'rgb\s+(\S+)\s+(\S+)\s+(\S+).*?emis\s+(\S+)\s+(\S+)\s+(\S+).*?trans\s+(\S+)', ln)
            mats.append({'rgb': tuple(float(m.group(i)) for i in (1, 2, 3)),
                         'emis': tuple(float(m.group(i)) for i in (4, 5, 6)), 'trans': float(m.group(7))})
            pos += 1
        elif ln.startswith('MAT '):                      # AC3Dc block form
            d = {'rgb': (1, 1, 1), 'emis': (0, 0, 0), 'trans': 0.0}
            pos += 1
            while pos < n and not lines[pos].startswith('ENDMAT'):
                p = lines[pos].split()
                if p and p[0] in ('rgb', 'emis'):
                    d[p[0]] = tuple(float(v) for v in p[1:4])
                elif p and p[0] == 'trans':
                    d['trans'] = float(p[1])
                pos += 1
            mats.append(d)
            pos += 1
        elif ln.startswith('OBJECT'):
            root = read_obj()
            break
        else:
            pos += 1
    return mats, root


# ---------------------------------------------------------------- FlightGear model XML

def load_xml(path):
    with open(path, 'rb') as f:
        txt = f.read().decode('utf-8', 'replace')
    txt = re.sub(r'<!--.*?-->', '', txt, flags=re.S)
    txt = re.sub(r'<\?xml[^>]*\?>', '', txt)
    txt = re.sub(r'<!DOCTYPE[^>]*>', '', txt)
    txt = re.sub(r'&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)', '&amp;', txt)
    return ET.fromstring(txt.strip())


def slot_name(base, prop):
    """Name of a livery texture slot: 'texture' for sim/model/livery/texture, 'fuselage1.texture' for
    sim/model/fuselage1/texture (some aircraft spread a livery over several property nodes)."""
    node = norm_prop(base).rstrip('/').split('/')[-1] or 'livery'
    return prop.strip() if node == 'livery' else f'{node}.{prop.strip()}'


def norm_prop(p):
    return re.sub(r'\[0\]', '', (p or '').strip().lstrip('/'))


def cond_props(el, out=None):
    out = [] if out is None else out
    if el is not None:
        for p in el.iter('property'):
            out.append(norm_prop(p.text))
    return out


def _num(v):
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).strip().lower()
    if s in ('true',):
        return 1.0
    if s in ('false', ''):
        return 0.0
    try:
        return float(s)
    except ValueError:
        return None


def eval_cond(el, props):
    """FlightGear <condition>: every child must hold. Unknown properties read as 0 / empty."""
    def operand(e):
        if e.tag == 'property':
            return props.get(norm_prop(e.text), 0)
        return (e.text or '').strip()

    def cmp(e):
        kids = [k for k in e if k.tag in ('property', 'value')]
        if len(kids) < 2:
            return None, None
        a, b = operand(kids[0]), operand(kids[1])
        na, nb = _num(a), _num(b)
        if na is not None and nb is not None:
            return na, nb
        return str(a), str(b)

    def one(e):
        t = e.tag
        if t == 'and':
            return all(one(k) for k in e)
        if t == 'or':
            return any(one(k) for k in e)
        if t == 'not':
            return not all(one(k) for k in e)
        if t == 'property':
            v = props.get(norm_prop(e.text), 0)
            nv = _num(v)
            return bool(nv) if nv is not None else bool(v)
        a, b = cmp(e)
        if a is None:
            return True
        try:
            if t == 'equals': return a == b
            if t == 'not-equals': return a != b
            if t == 'greater-than': return a > b
            if t == 'less-than': return a < b
            if t == 'greater-than-equals': return a >= b
            if t == 'less-than-equals': return a <= b
        except TypeError:
            return False
        return True

    return all(one(k) for k in el)


def fg_matrix(off):
    """4x4 for an <offsets> block, in FlightGear model axes (x aft, y right, z up)."""
    g = lambda k: float((off.findtext(k) or '0').strip() or 0) if off is not None else 0.0
    h, p, r = (math.radians(g(k)) for k in ('heading-deg', 'pitch-deg', 'roll-deg'))
    def rot(a, ax):
        c, s = math.cos(a), math.sin(a)
        m = np.eye(4)
        i, j = [(1, 2), (2, 0), (0, 1)][ax]
        m[i, i] = c; m[i, j] = -s; m[j, i] = s; m[j, j] = c
        return m
    m = rot(h, 2) @ rot(p, 1) @ rot(r, 0)
    m[:3, 3] = [g('x-m'), g('y-m'), g('z-m')]
    return m


AC_TO_FG = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)   # ac: x aft, y up, z left


class Part:
    """One leaf object of one .ac file, in FlightGear model axes."""
    __slots__ = ('name', 'names', 'src', 'chain', 'V', 'surfs', 'texture', 'texrep', 'texoff', 'crease', 'mats',
                 'slot', 'hidden', 'why', 'anims')


def collect(repo_dir, xml_rel, props, want_model, M=None, chain=(), parts=None, hidden=False, depth=0, inherit=None):
    """Walk a model XML and its sub-models. want_model(name, path) says whether to descend."""
    parts = [] if parts is None else parts
    M = np.eye(4) if M is None else M
    xml_path = os.path.join(repo_dir, xml_rel)
    base = os.path.dirname(xml_path)

    def resolve(p):
        p = p.strip().replace('\\', '/')
        if p.startswith('Aircraft/'):
            return os.path.join(repo_dir, p.split('/', 2)[2])
        return os.path.normpath(os.path.join(base, p))

    if xml_rel.lower().endswith('.ac'):
        root, ac_path = None, xml_path
    else:
        root = load_xml(xml_path)
        if root.get('include'):
            inc = load_xml(resolve(root.get('include')))
            for k in list(inc):
                root.append(k)
        p = root.findtext('path')
        ac_path = resolve(p) if p else None
        off = root.find('offsets')
        if off is not None:
            M = M @ fg_matrix(off)

    # Animations in a parent XML also reach objects inside its sub-models.
    sel, slot, other = ({k: (set(v) if isinstance(v, set) else list(v) if isinstance(v, list) else v) for k, v in d.items()}
                        for d in (inherit or ({}, {}, {})))
    if root is not None:
        for a in root.findall('animation'):
            typ = (a.findtext('type') or '').strip()
            names = [(o.text or '').strip() for o in a.findall('object-name')]
            if typ == 'select':
                c = a.find('condition')
                ok = True if c is None else eval_cond(c, props)
                for nm in names:
                    sel.setdefault(nm, []).append((ok, sorted(set(cond_props(c)))))
            elif typ == 'material':
                tp = a.findtext('texture-prop')
                if tp:
                    for nm in names:
                        slot[nm] = slot_name(a.findtext('property-base'), tp)
            elif typ in ('rotate', 'translate', 'spin', 'scale', 'textranslate', 'texmultiple'):
                pr = norm_prop(a.findtext('property') or '')
                for nm in names:
                    other.setdefault(nm, set()).add(f'{typ}:{pr}' if pr else typ)

    if ac_path and os.path.isfile(ac_path) and ac_path.lower().endswith('.ac'):
        mats, world = parse_ac(ac_path)
        src = os.path.relpath(ac_path, repo_dir)
        acdir = os.path.dirname(ac_path)

        def walk(o, T, names):
            L = np.eye(4)
            if o.rot:
                L[:3, :3] = np.array(o.rot).reshape(3, 3).T
            L[:3, 3] = o.loc
            T = T @ L
            names = names + ([o.name] if o.name else [])
            if o.verts and o.surfs:
                pt = Part()
                pt.name = o.name; pt.names = list(chain) + names; pt.src = src; pt.chain = chain
                V = np.array(o.verts, float)
                V = np.c_[V, np.ones(len(V))] @ (M @ AC_TO_FG @ T).T
                pt.V = V[:, :3]
                pt.surfs = o.surfs; pt.mats = mats
                pt.texture = os.path.normpath(os.path.join(acdir, o.texture)) if o.texture else None
                pt.texrep = o.texrep; pt.texoff = o.texoff; pt.crease = o.crease
                pt.slot = next((slot[nm] for nm in reversed(pt.names) if nm in slot), None)
                pt.hidden = hidden; pt.why = []; pt.anims = set()
                for nm in pt.names:
                    for ok, pr in sel.get(nm, []):
                        if not ok:
                            pt.hidden = True
                        pt.why.append(('show' if ok else 'HIDE') + '(' + ','.join(pr) + ')')
                    pt.anims |= other.get(nm, set())
                parts.append(pt)
            for k in o.kids:
                walk(k, T, names)

        walk(world, np.eye(4), [])
    elif ac_path and not ac_path.lower().endswith('.ac') and os.path.isfile(ac_path) and depth < 6:
        # <path> pointing at another XML
        collect(repo_dir, os.path.relpath(ac_path, repo_dir), props, want_model, M, chain, parts, hidden, depth + 1, (sel, slot, other))

    if root is not None and depth < 6:
        for m in root.findall('model'):
            p = m.findtext('path')
            if not p:
                continue
            name = (m.findtext('name') or '').strip()
            target = resolve(p)
            rel = os.path.relpath(target, repo_dir)
            if not os.path.isfile(target) or not want_model(name, rel):
                continue
            c = m.find('condition')
            hid = hidden or (c is not None and not eval_cond(c, props))
            for ok, _ in sel.get(name, []):
                hid = hid or not ok
            collect(repo_dir, rel, props, want_model, M @ fg_matrix(m.find('offsets')), chain + ((name,) if name else ()),
                    parts, hid, depth + 1, (sel, slot, other))
    return parts


def list_models(repo_dir, xml_rel, depth=0, seen=None):
    """Print the sub-model tree of a model XML."""
    seen = set() if seen is None else seen
    path = os.path.join(repo_dir, xml_rel)
    if xml_rel in seen or not xml_rel.lower().endswith('.xml') or not os.path.isfile(path) or depth > 5:
        return
    seen.add(xml_rel)
    try:
        root = load_xml(path)
    except ET.ParseError as e:
        print('  ' * depth + f'!! {xml_rel}: {e}')
        return
    base = os.path.dirname(path)
    print('  ' * depth + f'{xml_rel}  ac={root.findtext("path")}')
    for m in root.findall('model'):
        p = (m.findtext('path') or '').strip()
        if not p:
            continue
        t = os.path.join(repo_dir, p.split('/', 2)[2]) if p.startswith('Aircraft/') else os.path.normpath(os.path.join(base, p))
        rel = os.path.relpath(t, repo_dir)
        off = m.find('offsets')
        o = ' '.join(f'{k.tag}={k.text.strip()}' for k in off if (k.text or '').strip() not in ('0', '0.0', '')) if off is not None else ''
        c = m.find('condition')
        print('  ' * (depth + 1) + f'- [{(m.findtext("name") or "").strip()}] {rel} {o}' + (f'  cond({",".join(sorted(set(cond_props(c))))})' if c is not None else ''))
        list_models(repo_dir, rel, depth + 2, seen)



# ---------------------------------------------------------------- geometry

def earclip(P):
    """Triangulate one roughly planar polygon (k,3); returns index triples into P. Handles concave
    outlines and the "keyhole" polygons modellers use for a panel with window holes, where the outline
    runs in to each hole and back out along the same edge."""
    k = len(P)
    if k == 3:
        return [(0, 1, 2)]
    n = np.zeros(3)
    for i in range(k):                                  # Newell normal
        a, b = P[i], P[(i + 1) % k]
        n += np.array([(a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1])])
    ax = int(np.argmax(np.abs(n)))
    u, v = [(1, 2), (2, 0), (0, 1)][ax]
    Q = P[:, [u, v]] if n[ax] >= 0 else P[:, [v, u]]     # counter-clockwise in the projection plane
    Q = [(float(x), float(y)) for x, y in Q]
    scale = max(max(abs(x), abs(y)) for x, y in Q) or 1.0
    eps = 1e-10 * scale * scale
    cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    same = lambda p, q: abs(p[0] - q[0]) + abs(p[1] - q[1]) < 1e-7 * scale
    idx = list(range(k))
    out = []
    while len(idx) > 3:
        m = len(idx)
        best = None
        for i in range(m):
            a, b, c = idx[i - 1], idx[i], idx[(i + 1) % m]
            A, B, C = Q[a], Q[b], Q[c]
            area = cross(A, B, C)
            if area <= eps:
                continue
            ok = True
            for j in idx:
                if j == a or j == b or j == c:
                    continue
                X = Q[j]
                if same(X, A) or same(X, B) or same(X, C):
                    continue
                if cross(A, B, X) >= -eps and cross(B, C, X) >= -eps and cross(C, A, X) >= -eps:
                    ok = False
                    break
            if ok:
                best = i
                break
        if best is None:
            # No clean ear. Drop a vertex that adds no area (a spike or a point on a straight edge);
            # failing that, cut the most convex corner so the loop always ends.
            flat = [i for i in range(m) if abs(cross(Q[idx[i - 1]], Q[idx[i]], Q[idx[(i + 1) % m]])) <= eps]
            if flat:
                idx.pop(flat[0])
                continue
            best = max(range(m), key=lambda i: cross(Q[idx[i - 1]], Q[idx[i]], Q[idx[(i + 1) % m]]))
            if cross(Q[idx[best - 1]], Q[idx[best]], Q[idx[(best + 1) % m]]) <= eps:
                break
        out.append((idx[best - 1], idx[best], idx[(best + 1) % m]))
        idx.pop(best)
    if len(idx) == 3:
        out.append((idx[0], idx[1], idx[2]))
    return out


def part_triangles(pt):
    """-> T (m,3) vertex indices, UV (m,3,2), C (m,3) material colour, smooth (m,), trans (m,), two-sided (m,)"""
    T, UV, C, S, TR, TW = [], [], [], [], [], []
    V = pt.V
    rx, ry = pt.texrep
    ox, oy = pt.texoff
    for flags, mat, refs in pt.surfs:
        if flags & 0xF or len(refs) < 3:
            continue
        m = pt.mats[mat] if mat < len(pt.mats) else {'rgb': (1, 1, 1), 'trans': 0}
        ids = [r[0] for r in refs]
        if max(ids) >= len(V):
            continue
        tris = [(0, 1, 2)] if len(refs) == 3 else earclip(V[ids])
        for a, b, c in tris:
            T.append((ids[a], ids[b], ids[c]))
            UV.append([(refs[i][1] * rx + ox, refs[i][2] * ry + oy) for i in (a, b, c)])
            C.append(m['rgb']); S.append(bool(flags & 0x10)); TR.append(m['trans']); TW.append(bool(flags & 0x20))
    if not T:
        return None
    return np.array(T), np.array(UV, float), np.array(C, float), np.array(S), np.array(TR, float), np.array(TW)


def corner_normals(P, T, smooth, crease_deg):
    """Per-corner normals: faces meeting at a vertex are averaged when within the crease angle."""
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    ln = np.linalg.norm(fn, axis=1)
    fu = fn / np.maximum(ln, 1e-20)[:, None]
    N = np.repeat(fu[:, None, :], 3, axis=1).copy()
    _, inv = np.unique(np.round(P / 2e-4).astype(np.int64), axis=0, return_inverse=True)
    vert = inv.ravel()[T].ravel()
    face = np.repeat(np.arange(len(T)), 3)
    order = np.argsort(vert, kind='stable')
    sv = vert[order]
    starts = np.flatnonzero(np.r_[True, sv[1:] != sv[:-1]])
    sizes = np.diff(np.r_[starts, len(sv)])
    cosc = math.cos(math.radians(min(max(crease_deg, 0.0), 180.0))) - 1e-6
    Nf = N.reshape(-1, 3)
    for k in np.unique(sizes):
        if k < 2:
            continue
        g = starts[sizes == k]
        corners = order[g[:, None] + np.arange(k)[None, :]]            # (groups, k)
        F = face[corners]
        a = fu[F]
        mask = (np.einsum('gik,gjk->gij', a, a) >= cosc) & smooth[F][:, :, None] & smooth[F][:, None, :]
        mask |= np.eye(k, dtype=bool)[None]
        acc = np.einsum('gij,gjk->gik', mask.astype(float), fn[F])
        acc /= np.maximum(np.linalg.norm(acc, axis=2), 1e-20)[:, :, None]
        Nf[corners.ravel()] = acc.reshape(-1, 3)
    return Nf.reshape(-1, 3, 3)


FG_TO_TARMAC = np.array([[0, 1, 0], [0, 0, 1], [1, 0, 0]], float)     # FG x aft, y right, z up -> x right, y up, z aft

# ---------------------------------------------------------------- textures

_img_cache = {}


def find_texture(path):
    if path and os.path.isfile(path):
        return path
    if path:                                             # case-insensitive, and .png/.dds/.jpg siblings
        d, f = os.path.split(path)
        if os.path.isdir(d):
            stem = os.path.splitext(f)[0].lower()
            for cand in sorted(os.listdir(d)):
                cs, ce = os.path.splitext(cand)
                if cand.lower() == f.lower() or (cs.lower() == stem and ce.lower() in ('.png', '.dds', '.jpg', '.jpeg', '.rgb')):
                    return os.path.join(d, cand)
    return None


def load_image(path):
    im = _img_cache.get(path)
    if im is None:
        im = Image.open(path)
        im.load()
        if im.mode not in ('RGB', 'RGBA'):
            im = im.convert('RGBA' if 'A' in im.getbands() or 'transparency' in im.info else 'RGB')
        _img_cache[path] = im
        if len(_img_cache) > 40:
            _img_cache.pop(next(iter(_img_cache)))
    return im


def save_texture(src, dst, max_px, quality=80):
    """Downsize to RGB JPEG. The alpha channel of FlightGear liveries is a reflection mask, not opacity."""
    im = load_image(src).convert('RGB')
    w, h = im.size
    f = min(1.0, max_px / max(w, h))
    if f < 1:
        im = im.resize((max(1, round(w * f)), max(1, round(h * f))), Image.LANCZOS)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    im.save(dst, 'JPEG', quality=quality, optimize=True, progressive=True)
    return os.path.getsize(dst)


def sample_texture(path, uv):
    """Colour of the texture at each uv (n,2), linear 0..1."""
    im = load_image(path).convert('RGB')
    small = _img_cache.get((path, 's'))
    if small is None:
        small = np.asarray(im.resize((min(im.size[0], 256), min(im.size[1], 256)), Image.BOX), float) / 255.0
        _img_cache[(path, 's')] = small
    h, w = small.shape[:2]
    x = np.clip(((uv[:, 0] % 1.0) * w).astype(int), 0, w - 1)
    y = np.clip(((1.0 - (uv[:, 1] % 1.0)) * h).astype(int), 0, h - 1)
    return small[y, x]


# ---------------------------------------------------------------- build

GEAR_RX = re.compile(r'gear/gear(\[\d+\])?/(position-norm|rollspeed|compression)|gear/(nose|main|left|right)', re.I)
GLASS_RGB = (0.09, 0.12, 0.17)
BAKE_AREA = 14.0          # textures covering less than this many square metres become vertex colours
TEX_MAX = 1024
TEX_MINOR = 512


def is_gear(af, pt):
    full = '/'.join(pt.names)
    rx = af.get('gear')
    if rx and re.search(rx, full, re.I):
        return True
    nogear = af.get('nogear')
    if nogear and re.search(nogear, full, re.I):
        return False
    return any(GEAR_RX.search(a) for a in pt.anims)


def level_gear(af, parts):
    """The .ac files hold each leg fully extended, as in flight. On the ground the legs that carry more
    weight are compressed further, so slide the moving parts of the longer legs up until every leg
    reaches the same height, the way FlightGear's compression animation does. A model whose gear
    has no such animation is pitched by the small angle that puts all its wheels on the ground."""
    gear = [p for p in parts if is_gear(af, p)]
    if not gear:
        return
    xs = np.concatenate([p.V[:, 0] for p in gear])
    xmid = (xs.min() + xs.max()) / 2
    legs = {}
    for pt in gear:
        c = (pt.V.min(0) + pt.V.max(0)) / 2
        name = 'nose' if abs(c[1]) < 1.0 and c[0] < xmid else 'main'
        key = (name, 0 if name == 'nose' else int(np.sign(round(c[1], 1))), round(c[0] / 4) if name == 'main' else 0)
        leg = legs.setdefault(key, {'all': [], 'moving': []})
        leg['all'].append(pt)
        if any(re.search(r'translate:gear/gear(\[\d+\])?/compression', a) for a in pt.anims):
            leg['moving'].append(pt)
    if len(legs) < 2:
        return
    bottom = lambda leg: min(p.V[:, 2].min() for p in leg['all'])
    target = max(bottom(leg) for leg in legs.values())
    for key, leg in sorted(legs.items()):
        d = target - bottom(leg)
        # only parts that reach below the target can be what is compressed (tyres, axle, oleo)
        if 0.005 < d < 0.6 and leg['moving'] and af.get('compress', True):
            for p in leg['moving']:
                p.V = p.V + np.array([0.0, 0.0, d])
            print(f'   gear {key[0]} {key[1]:+d}: compressed {d * 100:.0f} cm')
    nose = [leg for k, leg in legs.items() if k[0] == 'nose']
    main = [leg for k, leg in legs.items() if k[0] == 'main']
    if nose and main:
        zn, zm = min(bottom(l) for l in nose), min(bottom(l) for l in main)
        low = lambda legs_: np.concatenate([p.V for l in legs_ for p in l['all']])
        xn = low(nose); xn = xn[xn[:, 2] < zn + 0.05][:, 0].mean()
        xm = low(main); xm = xm[xm[:, 2] < zm + 0.05][:, 0].mean()
        ang = math.atan2(zn - zm, xm - xn)               # nose-down positive
        if 0.0005 < abs(ang) < 0.06:
            c, s_ = math.cos(ang), math.sin(ang)
            R = np.array([[c, 0, -s_], [0, 1, 0], [s_, 0, c]])
            pivot = np.array([xm, 0, zm])
            for p in parts:
                p.V = (p.V - pivot) @ R.T + pivot
            print(f'   pitched {math.degrees(ang):+.2f} deg to put every wheel on the ground')


def make_liner(parts, spec):
    """A dark tube just inside the skin, for a model whose windscreen glass lives in the cockpit model
    we leave out: without it the cockpit windows are holes you can see straight through.
    spec: skin (regex for the skin objects), start and end (metres aft of the nose), shrink."""
    skin = [p for p in parts if re.search(spec['skin'], '/'.join(p.names))]
    if not skin:
        return None
    V = np.concatenate([p.V for p in skin])
    nose = V[:, 0].min()
    seg = 24
    rings = []
    for x in np.arange(nose + spec['start'], nose + spec['end'] + 1e-6, 0.2):
        sl = V[np.abs(V[:, 0] - x) < 0.35]
        if len(sl) < 12:
            continue
        zc = (sl[:, 2].min() + sl[:, 2].max()) / 2
        ang = np.arctan2(sl[:, 2] - zc, sl[:, 1])
        rad = np.hypot(sl[:, 1], sl[:, 2] - zc)
        sector = np.floor((ang + math.pi) / (2 * math.pi) * seg).astype(int) % seg
        r = np.full(seg, np.nan)
        for j in range(seg):                              # the skin's smallest radius in each direction
            if (sector == j).any():
                r[j] = rad[sector == j].min()
        r = np.where(np.isnan(r), np.nanmin(r), r)
        r = np.minimum(np.minimum(r, np.roll(r, 1)), np.roll(r, -1)) * spec['shrink']
        rings.append([(x, r[j] * math.cos(t), zc + r[j] * math.sin(t))
                      for j, t in enumerate(-math.pi + (np.arange(seg) + 0.5) * 2 * math.pi / seg)])
    if len(rings) < 2:
        return None
    verts = np.array([v for r in rings for v in r])
    surfs = []
    for i in range(len(rings) - 1):
        for j in range(seg):
            a0, a1 = i * seg + j, i * seg + (j + 1) % seg
            surfs.append((0x30, 0, [(a0, 0, 0), (a1, 0, 0), (a1 + seg, 0, 0), (a0 + seg, 0, 0)]))
    for i in (0, len(rings) - 1):                         # end caps
        surfs.append((0x30, 0, [(i * seg + j, 0, 0) for j in range(seg)]))
    pt = Part()
    pt.name = 'liner'; pt.names = ['liner']; pt.src = ''; pt.chain = ()
    pt.V = verts; pt.surfs = surfs; pt.mats = [{'rgb': GLASS_RGB, 'emis': (0, 0, 0), 'trans': 0.0}]
    pt.texture = None; pt.texrep = (1.0, 1.0); pt.texoff = (0.0, 0.0); pt.crease = 80.0
    pt.slot = None; pt.hidden = False; pt.why = []; pt.anims = set()
    return pt


def livery_table(af, repo, used_slots):
    """-> {livery id: {'name':..., 'slots': {slot: abs path}}}, read from the upstream livery XML files."""
    lv = af.get('liveries')
    if not lv:
        return {}
    out = {}
    base = os.path.join(repo, os.path.dirname(af['model']))
    for lid, stem in [('default', lv['default'])] + sorted(lv.get('map', {}).items()):
        x = os.path.join(repo, lv['dir'], stem + '.xml')
        if not os.path.isfile(x):
            print(f'   ! livery {stem} missing'); continue
        root = load_xml(x)
        model = root.find('sim/model')
        if model is None or model.find('livery') is None:
            continue
        slots = {}
        for node in model:
            for k in node:
                if k.tag.startswith('texture') and (k.text or '').strip():
                    rel = k.text.strip().lstrip('/')
                    slot = slot_name(node.tag, k.tag)
                    if slot not in used_slots:           # e.g. night light maps, which the viewer does not use
                        continue
                    for b in (base, repo, os.path.join(repo, 'Models'), os.path.join(repo, lv['dir'])):
                        t = find_texture(os.path.normpath(os.path.join(b, rel)))
                        if t:
                            slots[slot] = t
                            break
                    else:
                        print(f'   ! livery {stem}: texture {rel} not found')
        if slots:
            out[lid] = {'name': (model.findtext('livery/name') or stem).strip(), 'slots': slots, 'stem': stem}
    return out


def build_airframe(aid, af, src, out_dir):
    repo = repo_path(src, af['repo'])
    fam = af.get('family', af['repo'])
    parts = collect(repo, af['model'], af.get('props', {}), lambda n, p: want_model(af, n, p))
    parts = [p for p in parts if keep_part(af, p)]

    # Which texture files are livery slots: the files that livery-animated objects use. Upstream lists
    # are sometimes sloppy (a wing panel listed with the fuselage), so the bulk of a file's vertices decides.
    votes = {}
    for pt in parts:
        if pt.texture:
            v = votes.setdefault(pt.texture, {})
            v[pt.slot] = v.get(pt.slot, 0) + len(pt.V)
    slot_of = {}
    for tex, v in votes.items():
        slot = max(v, key=v.get)
        if slot:
            slot_of[tex] = slot
    for tex, slot in af.get('slot_textures', {}).items():
        for pt in parts:
            if pt.texture and os.path.basename(pt.texture) == tex:
                slot_of[pt.texture] = slot
    used_slots = set(slot_of.values())
    liveries = livery_table(af, repo, used_slots)

    if af.get('liner'):
        liner = make_liner(parts, af['liner'])
        if liner:
            parts.append(liner)

    level_gear(af, parts)

    # Move chosen parts toward the fuselage centreline (glass that should sit behind the skin).
    ins = af.get('inset')
    if ins:
        for pt in parts:
            if ins['test'](pt):
                d = np.c_[np.zeros(len(pt.V)), -pt.V[:, 1], ins['zc'] - pt.V[:, 2]]
                pt.V = pt.V + d / np.maximum(np.linalg.norm(d, axis=1), 1e-9)[:, None] * ins['by']

    # Coarsen over-detailed small parts (wheels, door hardware): snap their vertices to a grid; the
    # triangles that collapse are dropped below.
    for rx, grid in af.get('coarsen', {}).items():
        for pt in parts:
            if re.search(rx, '/'.join(pt.names), re.I):
                pt.V = np.round(pt.V / grid) * grid

    tri = {}
    area = {}
    stats = []
    for i, pt in enumerate(parts):
        r = part_triangles(pt)
        if r is None:
            continue
        T = r[0]
        a2 = np.linalg.norm(np.cross(pt.V[T[:, 1]] - pt.V[T[:, 0]], pt.V[T[:, 2]] - pt.V[T[:, 0]]), axis=1)
        ok = a2 > 1e-9                                    # zero-area triangles add nothing
        if not ok.any():
            continue
        r = tuple(x[ok] for x in r)
        tri[i] = r
        T = r[0]
        stats.append((len(T), '/'.join(pt.names)[-40:]))
        a = 0.5 * a2[ok].sum()
        tex = find_texture(pt.texture)
        if tex:
            area[tex] = area.get(tex, 0) + a

    groups = {}
    for i, pt in enumerate(parts):
        if i not in tri:
            continue
        T, UV, C, S, TR, TW = tri[i]
        P = pt.V @ FG_TO_TARMAC.T
        crease = pt.crease
        for rx, deg in af.get('crease', {}).items():      # shade faceted hardware smoothly: rounder, and fewer vertices
            if re.search(rx, '/'.join(pt.names), re.I):
                crease, S = deg, np.ones_like(S)
        N = corner_normals(P, T, S, crease)
        pos = P[T].reshape(-1, 3)
        nor = N.reshape(-1, 3)
        uv = UV.reshape(-1, 2)
        col = np.repeat(C, 3, axis=0)
        glass = float(TR.mean()) > 0.4 or bool(af.get('glass') and re.search(af['glass'], '/'.join(pt.names), re.I))
        gear = is_gear(af, pt)
        tex = find_texture(pt.texture)
        key = None
        bake = bool(af.get('bake_parts') and re.search(af['bake_parts'], '/'.join(pt.names), re.I))
        if glass:
            col = np.tile(GLASS_RGB, (len(pos), 1)); tex = None
        elif tex and pt.texture in slot_of and liveries and not bake:
            key = 'livery:' + slot_of[pt.texture]
        elif tex and not bake and area.get(tex, 0) >= af.get('bake_area', BAKE_AREA):
            key = tex
        elif tex:
            # Small or mechanical parts: paint each vertex with the texture colour around it instead of
            # shipping the picture. One colour per vertex, so texture seams no longer split the mesh.
            c = col * sample_texture(tex, uv)
            _, vid = np.unique(np.round(pos / 1e-3).astype(np.int64), axis=0, return_inverse=True)
            vid = vid.ravel()
            acc = np.zeros((vid.max() + 1, 3)); cnt = np.zeros(vid.max() + 1)
            np.add.at(acc, vid, c); np.add.at(cnt, vid, 1)
            col = (acc / np.maximum(cnt, 1)[:, None])[vid]
        # AC3D marks each surface one- or two-sided. Keeping that matters: a shell modelled as an outer
        # and an inner skin in the same place flickers if both are drawn from both sides.
        two = np.repeat(TW | glass, 3)
        if key is None:
            uv = np.zeros_like(uv)
        for side in (False, True):
            sel = two == side
            if sel.any():
                g = groups.setdefault((key, gear, glass, side), {'pos': [], 'nor': [], 'uv': [], 'col': []})
                g['pos'].append(pos[sel]); g['nor'].append(nor[sel]); g['uv'].append(uv[sel]); g['col'].append(col[sel])

    if not groups:
        raise SystemExit(f'{aid}: nothing left after filtering')
    if os.environ.get('FG_STATS'):
        for n, name in sorted(stats, reverse=True)[:int(os.environ['FG_STATS'])]:
            print(f'      {n:7d} triangles  {name}')
    allpos = np.concatenate([np.concatenate(g['pos']) for g in groups.values()])
    gearpos = [np.concatenate(g['pos']) for (k, gear, gl, tw), g in groups.items() if gear]
    lo, hi = allpos.min(0), allpos.max(0)
    ground = np.concatenate(gearpos)[:, 1].min() if gearpos else lo[1]
    origin = np.array([0.0, ground, (lo[2] + hi[2]) / 2])
    span, length, height = hi[0] - lo[0], hi[2] - lo[2], hi[1] - ground
    lo_o = lo - origin
    step = float((hi - lo).max() / 65535.0)

    # Light positions measured from the mesh: wingtips, tail cone, belly.
    q = allpos - origin
    tipL = q[np.argmin(q[:, 0])]; tipR = q[np.argmax(q[:, 0])]
    mid = q[np.abs(q[:, 0]) < 0.6]
    tail = mid[np.argmax(mid[:, 2] - 0.3 * np.abs(mid[:, 1] - np.median(mid[:, 1])))]
    nongear = np.concatenate([np.concatenate(g['pos']) for (k, gear, gl, tw), g in groups.items() if not gear]) - origin
    b2 = nongear[(np.abs(nongear[:, 0]) < 0.6) & (np.abs(nongear[:, 2]) < 3.0)]
    r3 = lambda v: [round(float(x), 2) for x in v]
    lights = [r3(tipL) + [1, 0.1, 0.1], r3(tipR) + [0.1, 1, 0.2], r3(tail) + [1, 1, 1]]

    tex_dir = os.path.join(out_dir, fam)
    tex_names = {}
    blob = bytearray()
    meshes = []
    tex_bytes = 0

    def put(arr):
        while len(blob) % 4:
            blob.append(0)
        off = len(blob)
        blob.extend(arr.tobytes())
        return off

    for (key, gear, glass, two), g in sorted(groups.items(), key=lambda kv: (str(kv[0][0]),) + kv[0][1:]):
        pos = np.concatenate(g['pos']) - origin
        nor = np.concatenate(g['nor']); uv = np.concatenate(g['uv']); col = np.concatenate(g['col'])
        qp = np.round((pos - lo_o) / step).astype(np.int64)
        qn = np.round(np.clip(nor, -1, 1) * 127).astype(np.int64)
        uvmin = uv.min(0); uvr = np.maximum(uv.max(0) - uvmin, 1e-9)
        qu = np.round((uv - uvmin) / uvr * 65535).astype(np.int64)
        qc = np.round(np.clip(col, 0, 1) * 255).astype(np.int64)
        rows = np.concatenate([qp, qn, qu, qc], axis=1)
        uniq, inv = np.unique(rows, axis=0, return_inverse=True)
        inv = inv.ravel()
        # drop degenerate triangles
        t = inv.reshape(-1, 3)
        t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
        nv = len(uniq)
        m = {'gear': gear, 'glass': glass, 'two': bool(two), 'nv': int(nv), 'ni': int(t.size)}
        if key is None:
            m['tex'] = None
        elif key.startswith('livery:'):
            m['tex'] = key
        else:
            name = tex_names.get(key)
            if name is None:
                stem = re.sub(r'[^A-Za-z0-9_.-]', '_', os.path.splitext(os.path.basename(key))[0])
                name = f'{fam}/t-{stem}.jpg'
                n = 2
                while name in tex_names.values():
                    name = f'{fam}/t-{stem}{n}.jpg'; n += 1
                tex_names[key] = name
                dst = os.path.join(out_dir, name)
                if not (os.path.isfile(dst) and DONE_TEX.get(dst) == key):
                    save_texture(key, dst, af.get('tex_minor', TEX_MINOR))
                    DONE_TEX[dst] = key
                tex_bytes += os.path.getsize(dst)
            m['tex'] = name
        m['pos'] = put(uniq[:, 0:3].astype('<u2'))
        m['nor'] = put(uniq[:, 3:6].astype('i1'))
        if key is not None:
            m['uv'] = put(uniq[:, 6:8].astype('<u2'))
            m['uvMin'] = [float(x) for x in uvmin]; m['uvRange'] = [float(x) for x in uvr]
        c = uniq[:, 8:11]
        if (c == c[0]).all():
            m['color'] = [round(float(x) / 255, 3) for x in c[0]]
        else:
            m['col'] = put(c.astype('u1'))
        if nv > 65535:
            m['idx'] = put(t.astype('<u4')); m['idx32'] = True
        else:
            m['idx'] = put(t.astype('<u2')); m['idx32'] = False
        meshes.append(m)

    # liveries
    lv_out = {}
    lv_bytes = []
    written = {}                          # source picture -> output file; liveries often share some
    slot_px = af.get('slot_px', {})
    for lid, L in liveries.items():
        files = {}
        for slot in sorted(used_slots):
            t = L['slots'].get(slot)
            if not t:
                continue
            if t not in written:
                stem = re.sub(r'[^A-Za-z0-9_-]', '', os.path.splitext(os.path.basename(t))[0])
                name = f'{fam}/{aid}-{stem}.jpg'
                n = 2
                while name in written.values():
                    name = f'{fam}/{aid}-{stem}-{n}.jpg'; n += 1
                written[t] = name
                lv_bytes.append(save_texture(t, os.path.join(out_dir, name), slot_px.get(slot, slot_px.get('*', af.get('tex_max', TEX_MAX)))))
            files[slot] = written[t]
        if files:
            lv_out[lid] = {'name': L['name'], 'source': L['stem'], 'files': files}
    if liveries and 'default' not in lv_out:
        raise SystemExit(f'{aid}: default livery missing')
    # a livery that lacks a slot falls back to the default livery's file
    for lid, L in lv_out.items():
        for slot, f in lv_out.get('default', {}).get('files', {}).items():
            L['files'].setdefault(slot, f)

    header = {
        'v': 1, 'id': aid, 'name': af['name'], 'span': round(float(span), 2), 'len': round(float(length), 2),
        'height': round(float(height), 2), 'step': step, 'min': [float(x) for x in lo_o],
        'max': [float(x) for x in (hi - origin)], 'lights': lights, 'strobes': [r3(tipL), r3(tipR)],
        'beacon': r3([0, float(b2[:, 1].min()) - 0.05 if len(b2) else 0.0, 0]), 'meshes': meshes,
    }
    hj = json.dumps(header, separators=(',', ':')).encode()
    hj += b' ' * (-len(hj) % 4)
    path = os.path.join(out_dir, f'{aid}.bin')
    with open(path, 'wb') as f:
        f.write(b'TMDL' + struct.pack('<I', len(hj)) + hj + bytes(blob))
    nv = sum(m['nv'] for m in meshes); nt = sum(m['ni'] for m in meshes) // 3
    print(f'{aid}: {len(parts)} objects, {nv} vertices, {nt} triangles, {len(meshes)} meshes, '
          f'{os.path.getsize(path) / 1e6:.2f} MB geometry, {tex_bytes / 1e3:.0f} kB shared textures, '
          f'{len(lv_out)} liveries ({sum(lv_bytes) / 1e3:.0f} kB), span {span:.1f} m, length {length:.1f} m, height {height:.1f} m')
    want = af.get('size')
    if want and (abs(span - want[0]) > 0.04 * want[0] or abs(length - want[1]) > 0.04 * want[1]):
        print(f'   ! size differs from the real aircraft ({want[0]} x {want[1]} m)')
    return {
        'name': af['name'], 'file': f'{aid}.bin', 'bytes': os.path.getsize(path), 'types': af['types'],
        'span': header['span'], 'len': header['len'], 'repo': af['repo'], 'family': fam,
        'textures': sorted(set(m['tex'] for m in meshes if m['tex'] and not m['tex'].startswith('livery:'))),
        'textureBytes': tex_bytes, 'liveries': {lid: L['files'] for lid, L in lv_out.items()},
        'liveryNames': {lid: L['name'] for lid, L in lv_out.items()},
        'liveryBytes': sum(lv_bytes),
    }


DONE_TEX = {}


def write_notices(out, src, index):
    """README.md and the upstream licence files that must travel with the converted models."""
    used = sorted({a['repo'] for a in index['airframes'].values()})
    L = ['# Detailed aircraft models', '',
         'The files in this folder are conversions of aircraft made by the [FlightGear](https://www.flightgear.org) '
         'flight simulator community. They are **not** covered by the licence of the rest of Tarmac.', '',
         '- **Licence:** GNU General Public License, version 2 or (at your option) any later version (GPL-2.0-or-later), '
         'the licence FlightGear aircraft are published under. The exact wording of each upstream licence file is noted '
         'below, and the files themselves are copied into `licenses/`.',
         '- **Derived works:** every `.bin` geometry file and every `.jpg` texture here is derived from the upstream '
         'models and liveries named below and is distributed under the same licence. If you pass these files on, keep '
         'this notice and the `licenses/` folder with them.',
         '- **Source and converter:** the upstream repositories at the commits listed below are the source. The '
         'conversion is done by `tools/fg_models.py` in the Tarmac source, which records what it keeps and drops for '
         'each airframe (exterior only, gear down, flaps up, doors closed; textures downsized to JPEG).',
         '- **No warranty.** Not for navigation or any operational use.',
         '- Airline names and logos on the liveries are trademarks of their owners and appear only because the '
         'upstream liveries depict real aircraft. No affiliation or endorsement is implied.', '',
         '## Sources', '']
    for key in used:
        r = REPOS[key]
        afs = [(aid, a) for aid, a in index['airframes'].items() if a['repo'] == key]
        L += [f'### {r["title"]}', '',
              f'- Repository: <{r["url"]}>',
              f'- Commit: `{r["commit"]}`',
              f'- Authors, as credited upstream: {r["authors"]}.',
              f'- Licence: GPL-2.0-or-later. {r["licence"]} Copy in `licenses/{key}/`.',
              '- Converted files:']
        for aid, a in afs:
            lv = ', '.join(sorted(k for k in a['liveries'] if k != 'default')) or 'none'
            L.append(f'  - `{a["file"]}` {a["name"]}, for ICAO types {", ".join(a["types"])}; '
                     f'liveries: neutral default, {lv} (textures in `{a.get("family", a["repo"])}/`)')
        L.append('')
        d = os.path.join(out, 'licenses', key)
        os.makedirs(d, exist_ok=True)
        for f in r['files']:
            p = os.path.join(src, r['dir'], f)
            if os.path.isfile(p):
                shutil.copyfile(p, os.path.join(d, os.path.basename(f)))
            else:
                print(f'   ! {key}: upstream file {f} not found')
    with open(os.path.join(out, 'README.md'), 'w') as f:
        f.write('\n'.join(L))


def cmd_build(args):
    out = args.out
    os.makedirs(out, exist_ok=True)
    idx_path = os.path.join(out, 'index.json')
    index = {'airframes': {}}
    if os.path.isfile(idx_path) and args.airframes:
        with open(idx_path) as f:
            index = json.load(f)
    elif not args.airframes:
        # A full build starts clean, so files from earlier recipes do not linger in the published folder.
        for name in os.listdir(out):
            p = os.path.join(out, name)
            if os.path.isdir(p) and (name == 'licenses' or name in {a.get('family', a['repo']) for a in AIRFRAMES.values()}):
                shutil.rmtree(p)
            elif name.endswith('.bin') or name in ('index.json', 'README.md'):
                os.remove(p)
    for aid in (args.airframes or list(AIRFRAMES)):
        af = AIRFRAMES[aid]
        if not af.get('types'):
            continue
        index['airframes'][aid] = build_airframe(aid, af, args.src, out)
    index['airframes'] = {k: v for k, v in index['airframes'].items() if k in AIRFRAMES}
    types = {}
    for aid, a in index['airframes'].items():
        for t in a['types']:
            types.setdefault(t, aid)
    index['types'] = types
    index['airlines'] = AIRLINES
    index['sources'] = {k: {'url': r['url'], 'commit': r['commit'], 'license': 'GPL-2.0-or-later'} for k, r in REPOS.items()
                        if any(a['repo'] == k for a in index['airframes'].values())}
    write_notices(out, args.src, index)
    total = 0
    for root, _, files in os.walk(out):
        total += sum(os.path.getsize(os.path.join(root, f)) for f in files)
    index['totalBytes'] = total
    with open(idx_path, 'w') as f:
        json.dump(index, f, indent=1)
    print(f'total {total / 1e6:.1f} MB in {out}')


def cmd_fetch(args):
    """Fetch each repository at its pinned commit. Nothing fetched is executed."""
    os.makedirs(args.src, exist_ok=True)
    for key, r in REPOS.items():
        if args.repos and key not in args.repos:
            continue
        d = os.path.join(args.src, r['dir'])
        git = ['git', '-c', 'core.hooksPath=/dev/null', '-C', d]
        if os.path.isdir(os.path.join(d, '.git')):
            head = subprocess.run(git + ['rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
            if head == r['commit']:
                print(f'{key}: already at {head[:10]}'); continue
        else:
            os.makedirs(d, exist_ok=True)
            subprocess.run(git + ['init', '-q'], check=True)
            subprocess.run(git + ['remote', 'add', 'origin', r['url'] + '.git'], check=True)
        print(f'{key}: fetching {r["url"]} at {r["commit"][:10]}')
        subprocess.run(git + ['fetch', '-q', '--depth', '1', 'origin', r['commit']], check=True)
        subprocess.run(git + ['checkout', '-q', 'FETCH_HEAD'], check=True)


# ---------------------------------------------------------------- command line

def cmd_inspect(args):
    af = AIRFRAMES[args.airframe]
    repo = repo_path(args.src, af['repo'])
    if args.models:
        list_models(repo, af['model'])
        return
    parts = collect(repo, af['model'], af.get('props', {}), lambda n, p: True if args.all else want_model(af, n, p))
    print(f'{"object":34} {"src":28} {"nv":>6} {"tex":22} {"slot":10} {"x0":>6} {"x1":>6} {"y0":>6} {"y1":>6} {"z0":>6} {"z1":>6}  select / animations')
    for pt in parts:
        lo, hi = pt.V.min(0), pt.V.max(0)
        keep = keep_part(af, pt)
        mark = ' ' if keep else 'x'
        tr = max((pt.mats[s[1]]['trans'] for s in pt.surfs), default=0)
        print(f'{mark}{"/".join(pt.names)[-33:]:33} {os.path.basename(pt.src)[:28]:28} {len(pt.V):6d} '
              f'{(os.path.basename(pt.texture) if pt.texture else "-")[:22]:22} {(pt.slot or "-")[:10]:10} '
              f'{lo[0]:6.1f} {hi[0]:6.1f} {lo[1]:6.1f} {hi[1]:6.1f} {lo[2]:6.1f} {hi[2]:6.1f}  '
              f'{"T%.2f " % tr if tr else ""}{" ".join(pt.why)} {" ".join(sorted(pt.anims))[:90]}')


def repo_path(src, key):
    r = REPOS[key]
    return os.path.join(src, r['dir'], r.get('sub', ''))


def want_model(af, name, rel):
    return any(re.search(rx, name + '|' + rel, re.I) for rx in af.get('models', []))


def keep_part(af, pt):
    if pt.hidden:
        return False
    full = '/'.join(pt.names)
    for rx in af.get('drop', []):
        if re.search(rx, full, re.I):
            return False
    fn = af.get('drop_if')
    if fn and fn(pt):
        return False
    keep = af.get('keep_tex')            # textured objects must use one of these files (drops cabin fittings)
    if keep and pt.texture and not re.search(keep, os.path.basename(pt.texture), re.I):
        return False
    return True


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    for name in ('fetch', 'inspect', 'build'):
        sp = sub.add_parser(name)
        sp.add_argument('--src', required=True, help='directory holding the downloaded FlightGear aircraft')
        if name == 'inspect':
            sp.add_argument('airframe')
            sp.add_argument('--models', action='store_true', help='print the sub-model tree only')
            sp.add_argument('--all', action='store_true', help='descend into every sub-model, not just the recipe')
        if name == 'fetch':
            sp.add_argument('repos', nargs='*', help=f'which to fetch (default all): {" ".join(REPOS)}')
        if name == 'build':
            sp.add_argument('airframes', nargs='*')
            sp.add_argument('--out', default=OUT)
    args = ap.parse_args()
    {'inspect': cmd_inspect, 'build': cmd_build, 'fetch': cmd_fetch}[args.cmd](args)


if __name__ == '__main__':
    main()
