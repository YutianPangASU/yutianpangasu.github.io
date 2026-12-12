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
    <family>/*.jpg       textures, downsized; one set of livery pictures per airline, plus liveries painted
                         for one real aircraft (TAILS) and, as <id>-made-<airline>.jpg, liveries carried over
                         from another airframe by tools/fleet_paint.py
    index.json           airframes, the ICAO types each serves, liveries by airline, `tails` (registration ->
                         airframe -> livery), file sizes, sources
    README.md, licenses/ credits and the upstream licence files, which must be published with the models

Axes: FlightGear has x aft, y right, z up; the output has x right, y up, z aft (nose toward -z), in
metres, origin on the ground under the middle of the aircraft.
"""
import argparse, json, math, os, re, shutil, struct, subprocess
import xml.etree.ElementTree as ET

import numpy as np
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = 300_000_000
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'web', 'models')

# Airline ICAO callsign prefixes the recipes use, for index.json. A livery is chosen by the prefix of the
# flight's callsign; an airline without one for an airframe gets that airframe's neutral default.
AIRLINES = {
    'AAL': 'American', 'DAL': 'Delta', 'UAL': 'United', 'SWA': 'Southwest', 'ASA': 'Alaska', 'JBU': 'JetBlue',
    'NKS': 'Spirit', 'FFT': 'Frontier', 'ACA': 'Air Canada', 'BAW': 'British Airways', 'DLH': 'Lufthansa',
    'AFR': 'Air France', 'KLM': 'KLM', 'UAE': 'Emirates', 'SKW': 'SkyWest', 'JAL': 'Japan Airlines',
    'QFA': 'Qantas', 'ANZ': 'Air New Zealand', 'CPA': 'Cathay Pacific', 'QTR': 'Qatar', 'SCX': 'Sun Country',
    'WJA': 'WestJet', 'AMX': 'Aeromexico', 'CMP': 'Copa', 'FDX': 'FedEx', 'UPS': 'UPS', 'HAL': 'Hawaiian', 'ICE': 'Icelandair',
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
    'b757': dict(dir='757-200', url='https://github.com/FGMEMBERS/757-200', commit='873a9a12ec1a2451ece37dff3bc1fbc888615042',
                 title='Boeing 757-200', files=['LICENSE', 'AUTHORS'],
                 authors='Liam Gathercole, Skyop and Isaias Prestes (original 757-200); Juuso Tapaninen (exterior and cockpit rework); '
                         'John Williams (variants, systems, additional models); winglets by evaair214; livery authors as listed in upstream AUTHORS',
                 licence='Upstream LICENSE: "either version 2 of the License, or any later version".'),
    'b717': dict(dir='717', url='https://github.com/FGMEMBERS/717', commit='5232761c52ca3673b055ecbdd0474c1bcb466e42',
                 title='Boeing 717-200', files=['LICENSE.txt', 'README.txt'],
                 authors='Skyop and Gary Neely (adapted from Gary Neely\'s MD-81 with his permission)',
                 licence='Upstream README: "licensed under the GNU GPL2"; it also asks anyone adapting the model to ask Gary Neely for permission.'),
    'cs': dict(dir='CSeries', url='https://github.com/GodBoyBr/CSeries', commit='867b3cc7bb062e1f2634aeb3abb3aea99374f641',
               title='Bombardier CSeries (Airbus A220)', files=['COPYING', 'README.md'],
               authors='ACJZA, Joshua Davidson (Octal450), Jonathan Redpath, D-ECHO, Pakistan-1, Gabriel Hernandez, Wesley Ou (C-FWES)',
               licence='Upstream README: "License: GPL2+".'),
    'b767': dict(dir='767-300', url='https://github.com/dogsaysmoo/767-300', commit='bc582834f42d8853e1dc1fc1ad12c147bf611e6f',
                 title='Boeing 767-300', files=['LICENCE', 'README', 'Thanks.txt'], spdx='GPL-3.0',
                 authors='Liam Gathercole and Isaias V. Prestes (model, animations), Juuso Tapaninen (cockpit), John Williams (FDM, systems); '
                         'see upstream Thanks.txt for livery and other credits',
                 licence='Upstream LICENCE is the GNU GPL version 3, so these files are under version 3.'),
    'a330': dict(dir='IDG-A33X', url='https://github.com/FGDATA/IDG-A33X', commit='1956d9b49272e510295949c8bf63b3f4bcd1c572',
                 title='IDG A33X (Airbus A330)', files=['LICENSE', 'THANKS.md'],
                 authors='it0uchpods Design Group: Joshua Davidson (it0uchpods), Jonathan Redpath (legoboyvdlp), Thorsten Herrmann (TH-555), '
                         'and the contributors to the repository',
                 licence='Upstream LICENSE is the GNU GPL version 2.'),
    'a350': dict(dir='A350XWB', url='https://github.com/FGMEMBERS/A350XWB', commit='04da937ab1ba0b07dabfd71d91aa33eb38316b90',
                 title='Airbus A350 XWB', files=['COPYING', 'README.md'], authors='Sbyx, Jormappapa and others',
                 licence='Upstream README: "Released under GPL2+".'),
    'b787f': dict(dir='787-family', url='https://github.com/IskenderWang/787-family', commit='02626b5b659d89b9399943ee167bbb0b46f0c871',
                  title='Boeing 787 family', files=['LICENSE', 'Authors.md'],
                  authors='IskenderWang, Marsdolphin, Pilot2938, Nicolás Castellán, Naviat and the 787-8 authors listed in upstream Authors.md',
                  licence='Upstream LICENSE is the GNU GPL version 2.'),
    # livery-only repositories: paint for the airframes above, by other authors
    'nav': dict(dir='FG-Liveries', url='https://github.com/naviat-dev/FG-Liveries', commit='eae9eaf1d079afd4a558ad115209d25cf9346205',
                title='FG-Liveries by naviat-dev (liveries only)', files=['LICENSE'],
                authors='naviat-dev', licence='Upstream LICENSE is the GNU GPL version 2.'),
    'p2938': dict(dir='Pilot2938-FG-liveries', url='https://github.com/Pilot2938/Pilot2938-FG-liveries',
                  commit='2edd25282b93a3a2d2d155864aecc2b781e75ad3',
                  title='FG-liveries by Pilot2938 (liveries only)', files=['LICENSE'],
                  authors='Pilot2938', licence='Upstream LICENSE is the GNU GPL version 2.'),
}
# One recipe per airframe. Keys:
#   repo, model      which repository, and the model XML inside it that FlightGear would load
#   name, types      display name and the ICAO type codes this model stands in for
#   size             real (wingspan, length) in metres, checked against the result
#   family           folder for textures (default: the repo key)
#   models           regexes on "<sub-model name>|<path>": which sub-models to descend into
#   props            FlightGear properties to set before evaluating `select` conditions (default 0)
#   show             regex: objects to keep although a `select` hides them by default
#   drop, drop_if    regexes on the object path, or a function of the part: objects to leave out
#   keep_tex         textured objects must use a file matching this (drops cabin fittings)
#   gear             regex for landing-gear objects that have no gear animation to identify them
#   compress         False: level the aircraft by pitching it instead of sliding the gear legs
#   coarsen, crease  {regex: grid in m} and {regex: angle}: simplify and smooth over-detailed parts
#   bake_parts       regex: objects painted by vertex colour instead of texture
#   liner            dark tube inside the nose where the windscreen glass is not part of the exterior model
#   inset            move glass behind the skin: dict(test=function, by=metres, zc=centreline height)
#   liveries         dir with the livery XMLs, the neutral default ('@white': made from the other liveries and
#                    those in white_from, see plain_white; None: no neutral, the model is only used for the
#                    airlines listed), and {airline ICAO prefix: file stem}; also
#                    reg       {livery: rectangles} painted registrations to blank (below); the viewer
#                              writes each aircraft's own registration where they were
#                    wipe      {livery: rectangles} other lettering to remove the same way (the maker's
#                              titles on a neutral livery)
#                    reg_left  liveries whose painted registration is still there (it sits on a busy
#                              background, or only one side was found): the viewer adds none to these,
#                              so that an aircraft never shows two different registrations
#   slot_px          {livery slot: pixels} when a livery has several pictures
# Registrations painted into the livery pictures, to blank: (x0, y0, x1, y1) as fractions, y down,
# one rectangle per line of lettering. Found with a scratch script that proposes small runs of text.
A320_REG = dict(AAL=[(0.6708, 0.1357, 0.7318, 0.1485), (0.2692, 0.3056, 0.3314, 0.3184)],
                UAL=[(0.6719, 0.0996, 0.7071, 0.1084), (0.2920, 0.2685, 0.3272, 0.2774)],
                JBU=[(0.6963, 0.1025, 0.7285, 0.1153), (0.2715, 0.2724, 0.3037, 0.2813)],
                NKS=[(0.8154, 0.0830, 0.8633, 0.0928), (0.1426, 0.2568, 0.1905, 0.2666)],
                FFT=[(0.7920, 0.1250, 0.8301, 0.1348), (0.1670, 0.2962, 0.2090, 0.3055)])
A319_REG = dict(AAL=[(0.6299, 0.1347, 0.6739, 0.1465), (0.3242, 0.3027, 0.3682, 0.3145)],
                UAL=[(0.6172, 0.0962, 0.6524, 0.1050), (0.3457, 0.2651, 0.3809, 0.2739)],
                FFT=[(0.7461, 0.1308, 0.7910, 0.1416), (0.2051, 0.2988, 0.2500, 0.3096)])
A321_REG = dict(AAL=[(0.7392, 0.0996, 0.7803, 0.1084), (0.2197, 0.2959, 0.2608, 0.3047)],
                DAL=[(0.7402, 0.0761, 0.7783, 0.0860), (0.2197, 0.2715, 0.2578, 0.2813), (0.1592, 0.7641, 0.1758, 0.7710), (0.8252, 0.7641, 0.8418, 0.7710)],
                JBU=[(0.7314, 0.0732, 0.7793, 0.0879), (0.2197, 0.2685, 0.2686, 0.2832)])
A21N_REG = dict(AAL=[(0.7417, 0.1030, 0.7783, 0.1114), (0.2197, 0.2993, 0.2564, 0.3076)],
                DAL=[(0.7412, 0.0791, 0.7783, 0.0889), (0.2197, 0.2734, 0.2569, 0.2832)],
                JBU=A321_REG['JBU'])
B738_REG = dict(AAL=[(0.2812, 0.0639, 0.3125, 0.0723), (0.7173, 0.1733, 0.7486, 0.1817)],
                DAL=[(0.8901, 0.2119, 0.9258, 0.2246), (0.8901, 0.2954, 0.9258, 0.3081), (0.0478, 0.7925, 0.0669, 0.7998), (0.9370, 0.7925, 0.9561, 0.7998)],
                UAL=[(0.2134, 0.0737, 0.2510, 0.0835), (0.7460, 0.1826, 0.7935, 0.1934)],
                SWA=[(0.2441, 0.0273, 0.2803, 0.0366), (0.7295, 0.1367, 0.7656, 0.1460), (0.1987, 0.0180, 0.2134, 0.0235), (0.7925, 0.1264, 0.8072, 0.1319)])
E170_REG = dict(DAL=[(0.2881, 0.3808, 0.3252, 0.4004), (0.6797, 0.7793, 0.7168, 0.7989)],
                FFT=[(0.1836, 0.4609, 0.2344, 0.4805), (0.7656, 0.8476, 0.8164, 0.8672)])
E175_REG = dict(DAL=[(0.2763, 0.3867, 0.3135, 0.4063), (0.6787, 0.7832, 0.7158, 0.8028)])
CRJ7_REG = dict(UAL=[(0.6225, 0.1128, 0.6563, 0.1211), (0.3452, 0.2959, 0.3789, 0.3042)])
CRJ9_REG = dict(DAL=[(0.6352, 0.1074, 0.6636, 0.1143), (0.3305, 0.2856, 0.3589, 0.2925), (0.0478, 0.1465, 0.0630, 0.1519), (0.9365, 0.3247, 0.9517, 0.3301)])
CRJ9_REG['SKW'] = CRJ9_REG['DAL']
B789_REG = dict(DAL=[(0.1142, 0.1733, 0.1524, 0.1826), (0.8398, 0.4326, 0.8780, 0.4419)])
B752_REG = dict(DAL=[(0.7217, 0.1660, 0.7573, 0.1739), (0.2427, 0.8550, 0.2779, 0.8628)],
    UAL=[(0.7417, 0.2036, 0.7774, 0.2114), (0.2221, 0.8926, 0.2573, 0.9004)],
    AAL=[(0.7031, 0.2090, 0.7354, 0.2168), (0.2646, 0.8979, 0.2969, 0.9058)])
B712_REG = dict(DAL=[(0.5859, 0.1357, 0.6309, 0.1475), (0.3696, 0.3574, 0.4146, 0.3692)])
B763_REG = dict(UAL=[(0.6987, 0.0356, 0.7276, 0.0435), (0.2700, 0.1719, 0.2989, 0.1797)],
    FDX=[(0.6650, 0.0405, 0.7022, 0.0479), (0.2959, 0.1767, 0.3330, 0.1841)],
    UPS=[(0.7988, 0.0512, 0.8399, 0.0615), (0.1577, 0.1865, 0.1988, 0.1968)])
A359_REG = dict(DAL=[(0.5908, 0.1992, 0.6343, 0.2105), (0.6352, 0.5224, 0.6787, 0.5332)])
A330_REG = {'2PW': dict(DAL=[(0.2402, 0.3457, 0.2842, 0.3623), (0.7187, 0.8066, 0.7627, 0.8233)]), '3PW': dict(DAL=[(0.0302, 0.0605, 0.0449, 0.0694), (0.9541, 0.5351, 0.9688, 0.5440)]), '2RR': dict(HAL=[(0.3193, 0.3535, 0.3511, 0.3672), (0.6523, 0.8164, 0.6841, 0.8301)])}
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
B777 = dict(models=[], keep_tex=r'^AFR\d', compress=False, reg_slot='fuselage.texture',
            drop=[r'LHEngChrome1', r'Cube', r'wiper', r'/cage\d', r'redlight', r'-on$'],
            coarsen={r'wheel|axle|gear': 0.07, r'entry\d': 0.05},
            crease={r'wheel|axle|gear': 80, r'entry\d': 50}, bake_parts=r'wheel|axle|gear',
            liner=dict(skin=r'/Fuselage$', start=0.6, end=4.0, shrink=0.88),
            gear=r'(FrtGear|FrtWheel|[LR]axle|[LR]Hwheel)',
            slot_px={'fuselage.texture': 1024, 'fuselage8.texture': 512, '*': 512})
# Every 777 livery is drawn over the same Air France picture; those that keep its registration have it here.
B777_REG = [(0.485, 0.497, 0.570, 0.526), (0.480, 0.622, 0.565, 0.650)]
B777_EML = [(0.590, 0.562, 0.665, 0.5825), (0.590, 0.689, 0.665, 0.7095)]         # others keep an Emirates one
B777_MORE = dict(AAL=[r + ('rowr',) for r in B777_EML], BAW=B777_EML, UAE=B777_EML, FDX=B777_EML, TAM=B777_REG,
                 KLM=[(0.580, 0.563, 0.657, 0.5825, 'rowr'), (0.580, 0.688, 0.657, 0.7075, 'rowr')],
                 THY=[(0.585, 0.5355, 0.657, 0.557), (0.585, 0.6615, 0.657, 0.683)],
                 ETH=[(0.583, 0.553, 0.662, 0.575, 'row'), (0.583, 0.678, 0.662, 0.700, 'row')],
                 CPA=[(0.471, 0.559, 0.538, 0.580, 'rowl'), (0.471, 0.683, 0.538, 0.704, 'rowl')])
B777_TITLES = [(0.016, 0.0802, 0.228, 0.0915), (0.016, 0.2040, 0.228, 0.2152)]      # "BOEING 777-200" on the plain livery
# The A330 comes with three engine makes; each airline's livery is painted for the one it flies.
A330_LIVERIES = {
    '2PW': dict(DAL='DAL', TAP='TAP', AUA='AUA', BEL='BEL'),
    '2RR': dict(HAL='HAL', AAL='AAL', ETD='ETD', FJI='FJI', AVA='AVA', CCA='CCA', CES='CES', TSC='TSC'),
    '2GE': dict(AFR='AFR', KLM='KLM', QFA='QFA', QTR='QTR', IBE='IBE', EIN='EIN', EVA='EVA', THY='THY'),
    '3PW': dict(DAL='DAL', KAL='KAL', AAR='AAR', THA='THA'),
    '3RR': dict(ACA='ACA2', DLH='DLH', CPA='CPA', SIA='SIA', SAS='SAS', SWR='SWR', VIR='VIR', CSN='CSN'),
    '3GE': dict(KLM='KLM', FIN='FIN', EIN='EIN', IBE='IBE', QFA='QFA2', QTR='QTR', PAL='PAL', CAL='CAL', THY='THY'),
}
B787F = dict(models=[r'^genx\|'], compress=False, reg_slot='texture-fuselage',
             drop=[r'/Cube', r'[lr]hfans$', r'/[lr]hfan$', r'wiper', r'reversergrid$'])
AIRFRAMES = {
    'b738': dict(repo='b738', model='Models/737-800.xml', name='Boeing 737-800', size=(35.8, 39.5),
                 types=['B738', 'B737', 'B739', 'B38M', 'B39M'],
                 models=[r'^(LeftWing|RightWing|NoseGear|VertStab|HorzStab|Winglet2)\|'],
                 drop=[r'windows\.int$'],
                 liveries=dict(reg=B738_REG, dir='Models/Liveries-800', default='blnk', map=dict(
                     AAL='AAL', DAL='DAL', UAL='UAL', SWA='SWA-new', ASA='ASA2', SCX='SCX-2018', ACA='ACA', WJA='WJA2', AMX='AMX-DJK',
                     CMP='CMP', BAW='BA', DLH='DLH', AFR='AFR', KLM='KLM'))),
    'a320': dict(repo='a320', model='Models/A320-200-CFM.xml', name='Airbus A320-200', size=(34.1, 37.6), types=['A320'],
                 models=A32X_MODELS, drop=A32X_DROP, props={'sim/multiplay/generic/int[12]': 0},
                 liveries=dict(reg=A320_REG, dir='Models/Liveries/A320', default='CFM/blank', map=dict(
                     AAL='CFM/AAL', DAL='CFM/DAL', UAL='nav:A320 family/A320/IAE/UAL4', JBU='IAE/JBU-tartan', NKS='IAE/NKS',
                     FFT='CFM/N201FR', ACA='CFM/ACA', BAW='CFM/BAW', DLH='CFM/DLH', AFR='CFM/F-GFKY'))),
    'a319': dict(repo='a320', family='a320', model='Models/A319-100-CFM.xml', name='Airbus A319-100', size=(34.1, 33.8), types=['A319'],
                 models=A32X_MODELS, drop=A32X_DROP, props={'sim/multiplay/generic/int[12]': 0},
                 liveries=dict(reg=A319_REG, dir='Models/Liveries/A319', default='@white', white_from=['CFM/Airbus'], map=dict(
                     AAL='CFM/AAL', DAL='CFM/DAL', UAL='nav:A320 family/A319/IAE/UAL2', FFT='CFM/N901FR', NKS='IAE/NKS2',
                     BAW='IAE/BAW', DLH='CFM/DLH', AFR='CFM/AFR'))),
    'a321': dict(repo='a320', family='a320', model='Models/A321-200-CFM.xml', name='Airbus A321-200', size=(34.1, 44.5), types=['A321'],
                 models=A32X_MODELS, drop=A32X_DROP, props={'sim/multiplay/generic/int[12]': 0},
                 liveries=dict(reg=A321_REG, dir='Models/Liveries/A321', default='@white', white_from=['CFM/Airbus', 'IAE/AAL', 'IAE/DLH'], map=dict(
                     AAL='CFM/AAL', DAL='nav:A320 family/A321/CFM/DAL', JBU='IAE/jetBlue', ACA='CFM/ACA-new', DLH='IAE/DLH',
                     AFR='CFM/AFR'))),
    'a20n': dict(repo='a320', family='a320', model='Models/A320neo-CFM.xml', name='Airbus A320neo', size=(35.8, 37.6), types=['A20N'],
                 models=A32X_MODELS, drop=A32X_DROP, props={'sim/multiplay/generic/int[12]': 1},
                 liveries=dict(reg=A320_REG, dir='Models/Liveries/A320', default='CFM-NEO/blank', map=dict(
                     AAL='CFM/AAL', DAL='CFM/DAL', UAL='nav:A320 family/A320/IAE/UAL4', JBU='IAE/JBU-tartan', NKS='IAE/NKS', FFT='CFM/N201FR',
                     ACA='CFM/ACA', BAW='CFM/BAW', DLH='CFM/DLH', AFR='CFM/F-GFKY'))),
    'a21n': dict(repo='a320', family='a320', model='Models/A321neo-CFM.xml', name='Airbus A321neo', size=(35.8, 44.5), types=['A21N'],
                 models=A32X_MODELS, drop=A32X_DROP, props={'sim/multiplay/generic/int[12]': 1},
                 liveries=dict(reg=A21N_REG, dir='Models/Liveries/A321', default='@white', white_from=['CFM-NEO/Airbus', 'CFM/AAL', 'IAE/DLH'], map=dict(
                     AAL='nav:A320 family/A321/CFM-NEO/AAL', DAL='nav:A320 family/A321/PW-NEO/DAL', JBU='IAE/jetBlue',
                     ACA='CFM/ACA-new', DLH='CFM-NEO/DLH', AFR='CFM/AFR'))),
    'e170': dict(repo='ejet', model='XMLs/ERJ-170.xml', name='Embraer 170', size=(26.0, 29.9), types=['E170'],
                 **EJET,
                 liveries=dict(reg=E170_REG, dir='Models/Liveries/ERJ170', default='Blank', map=dict(
                     DAL='DEL', UAL='N640RW', FFT='FRO', BAW='BA', AFR='AFR'))),
    'e175': dict(repo='ejet', model='XMLs/ERJ-175.xml', name='Embraer 175', size=(26.0, 31.7), types=['E75L', 'E75S', 'E175'],
                 **EJET,
                 liveries=dict(reg=E175_REG, dir='Models/Liveries/ERJ175', default='Blank', map=dict(DAL='DEL', UAL='ASH', ACA='ACA'))),
    'e190': dict(repo='ejet', model='XMLs/ERJ-190.xml', name='Embraer 190', size=(28.7, 36.2), types=['E190', 'E195'],
                 **EJET,
                 liveries=dict(dir='Models/Liveries/ERJ190', default='Blank', map=dict(
                     JBU='N267JB', ACA='ACA', KLM='KLC', DLH='DLH-CL', AFR='HOP'))),
    'crj7': dict(repo='crj', model='Models/CRJ700.xml', name='Bombardier CRJ700', size=(23.2, 32.3), types=['CRJ7'], **CRJ,
                 liveries=dict(reg=CRJ7_REG, dir='Models/Liveries/CRJ700', default='Blank', map=dict(UAL='ASH', AAL='EXK', BAW='DAN'))),
    'crj9': dict(repo='crj', model='Models/CRJ900.xml', name='Bombardier CRJ900', size=(24.9, 36.2), types=['CRJ9'], **CRJ,
                 liveries=dict(reg=CRJ9_REG, dir='Models/Liveries/CRJ900', default='Blank', map=dict(DAL='SKW', SKW='SKW', ACA='JZA-3'))),
    'b77w': dict(repo='b777', model='Models/777-300ER-v2.xml', name='Boeing 777-300ER', size=(64.8, 73.9), types=['B77W'], **B777,
                 liveries=dict(dir='Models/Liveries-300ER', default='AFR2blanc', map=dict(
                     AAL='AFR2american', BAW='AFR2Britsh', KLM='AFR2KLM', UAE='AFR2emirates', AFR='AFR2', CPA='AFR2CATHAY', QTR='AFR2QUA',
                     THY='AFR2Turkish', ETD='AFR2ETIHAD', AIC='AFR2India', TAM='AFR2LATAM', ETH='AFR2ETHIOPIAN'),
                     reg=dict(default=B777_REG, AFR=B777_REG, QTR=B777_REG, **B777_MORE), wipe=dict(default=B777_TITLES))),
    'b772': dict(repo='b777', model='Models/777-200ER-v2.xml', name='Boeing 777-200ER', size=(60.9, 63.7), types=['B772', 'B77L'], **B777,
                 liveries=dict(dir='Models/Liveries-200ER', default='AFR2blanc', map=dict(
                     AAL='AFR2american', BAW='AFR2Britsh', KLM='AFR2KLM', UAE='AFR2emirates', AFR='AFR2'),
                     reg=dict(default=B777_REG, AFR=B777_REG, **B777_MORE), wipe=dict(default=B777_TITLES))),
    'b77f': dict(repo='b777', family='b777', model='Models/777-200F-v2.xml', name='Boeing 777F', size=(64.8, 63.7), types=['B77F', 'B77L'], **B777,
                 liveries=dict(dir='Models/Liveries-F', default='AFR2blanc', map=dict(FDX='AFR2FEDEX'),
                               reg=dict(default=B777_REG, **B777_MORE), wipe=dict(default=B777_TITLES))),
    'b752': dict(repo='b757', model='Models/757-200.xml', name='Boeing 757-200', size=(38.1, 47.3), types=['B752', 'B753'],
                 models=[r'^(PW_engines|winglets)\|'], show=r'winglets', props={'sim/model/variant': 0},
                 slot_textures={'FIN.png': 'texture'}, compress=False, drop=[r'/Light$', r'wiper', r'/Door\d$'], coarsen={r'Tires': 0.035}, crease={r'Tires': 80},
                 liveries=dict(reg=B752_REG, dir='Models/Liveries', default='BLN', map=dict(
                     DAL='p2938:757/757-200/DAL3', UAL='p2938:757/757-200/UAL', AAL='p2938:757/757-200/AAL3', BAW='BAW', ICE='p2938:757/757-200/ICE'))),
    'b712': dict(repo='b717', model='Models/717-200.xml', name='Boeing 717-200', size=(28.4, 37.8), types=['B712'], models=[],
                 glass=r'Windows', drop=[r'DoorInt$'], compress=False, reg_at=0.60,       # ahead of the engines, not on the tail cone
                 liveries=dict(reg=B712_REG, dir='Models/Liveries', default='@white', white_from=['TRS'], map=dict(DAL='nav:717/DAL'))),
    'bcs1': dict(repo='cs', model='Models/CS100.xml', name='Airbus A220-100', size=(35.1, 35.0), types=['BCS1', 'BCS3'], models=[],
                 glass=r'/windows$', drop=[r'/interior$'], compress=False, slot_textures={'engines.png': 'texture-engine'},
                 liveries=dict(dir='Models/Liveries/CS100', default='@white', white_from=['default', 'bombardier'], map=dict(DAL='delta', SWR='swiss'))),
    'b763': dict(repo='b767', model='Models/767-300.xml', name='Boeing 767-300', size=(47.6, 54.9), types=['B763', 'B764'], models=[r'^winglets\|'],
                 show=r'winglets', compress=False,
                 liveries=dict(reg=B763_REG, dir='Models/Liveries', default='@white', white_from=['TFL', 'LOT', 'AUA', 'CFG'], map=dict(
                     DAL='DAL', UAL='nav:767/UAL7', ACA='ACA', BAW='BAW', AFR='AFR', KLM='KLM', JAL='JAL', ANZ='ANZ',
                     FDX='nav:767/FDX', UPS='nav:767/UPS', ICE='nav:767/ICE'))),
    **{f'a33{n}{eng.lower()}': dict(
        repo='a330', family='a330', model=f'Models/A330-{n}00-{eng}.xml', name=f'Airbus A330-{n}00 ({long})',
        size=(60.3, 58.8 if n == 2 else 63.7), types=['A332', 'A338'] if n == 2 else ['A333', 'A339'],
        models=[r'-main\.xml', r'pw4000|trent|cf6'], compress=False,
        liveries=dict(reg=A330_REG.get(f'{n}{eng}', {}), dir=f'Models/Liveries/A33{n}{eng}', default='White', map=A330_LIVERIES[f'{n}{eng}']))
       for n in (2, 3) for eng, long in (('PW', 'Pratt & Whitney'), ('RR', 'Rolls-Royce'), ('GE', 'General Electric'))},
    'a359': dict(repo='a350', model='Models/A350XWB-900.xml', name='Airbus A350-900', size=(64.8, 66.8), types=['A359', 'A35K'], models=[],
                 compress=False, reg_slot='bodyWork.texture',
                 liveries=dict(reg=A359_REG, dir='Models/Liveries', default='@white', white_from=['default', 'HVN', 'AVA'], map=dict(
                     DAL='nav:A350/DAL', AFR='nav:A350/AFR', CPA='nav:A350/CPA', QTR='nav:A350/QTR', FIN='nav:A350/FIN', JAL='nav:A350/JAL',
                     SIA='nav:A350/SIA', THY='nav:A350/THY', CAL='nav:A350/CAL', ETH='nav:A350/ETH', DLH='p2938:A350-family/DLH',
                     AAR='p2938:A350-family/AAR'))),
    'b789x': dict(repo='b787f', family='b787f', model='Models/787-9-GEnx.xml', name='Boeing 787-9 (GEnx)', size=(60.1, 62.8), types=['B789'], **B787F,
                  liveries=dict(dir='Models/Liveries-9/GEnx', default='BlankGEnx', map=dict(
                      UAL='nav:787/Liveries-9/GEnx/UAL-2019', DLH='DLH', KLM='KLM', THY='THY'))),
    'b788x': dict(repo='b787f', family='b787f', model='Models/787-8-GEnx.xml', name='Boeing 787-8 (GEnx)', size=(60.1, 56.7), types=['B788', 'B789'], **B787F,
                  liveries=dict(dir='Models/Liveries-8/GEnx', default='BlankGEnx', map=dict(
                      AAL='AAL', UAL='nav:787/Liveries-8/GEnx/UAL', ACA='ACA'))),
    'b78xx': dict(repo='b787f', family='b787f', model='Models/787-10-GEnx.xml', name='Boeing 787-10 (GEnx)', size=(60.1, 68.3), types=['B78X'], **B787F,
                  liveries=dict(dir='Models/Liveries-10/GEnx', default='BlankGEnx', map=dict(
                      UAL='nav:787/Liveries-10/GEnx/UAL-2019', KLM='KLM', EVA='EVA', ETD='ETD'))),
    'b789': dict(repo='b787', model='Models/787-9.xml', name='Boeing 787-9', size=(60.1, 62.8), types=['B789', 'B788', 'B78X'],
                 models=[], drop=[r'/Cube(\.\d+)?$'], compress=False,
                 liveries=dict(reg=B789_REG, dir='Models/Liveries', default='Blank', map=dict(
                     UAL='UAL', DAL='DAL', ACA='ACA-new-livery', BAW='BAW', KLM='KLM', JAL='JAL', QFA='QAN', ANZ='ANZ'))),
}
# More painted registrations, picked by reading the candidate runs of text with OCR (tesseract) and
# keeping those that look like a registration. Each was checked on a before/after sheet.
REG_OCR = {
    'a320': dict(BAW=[(0.708, 0.1406, 0.7422, 0.1514), (0.2578, 0.3105, 0.292, 0.3213)]),
    'a319': dict(BAW=[(0.625, 0.1484, 0.6719, 0.1592), (0.3232, 0.3135, 0.3701, 0.3242)]),
    'a321': dict(DLH=[(0.7197, 0.1054, 0.7569, 0.1153), (0.2402, 0.3017, 0.2774, 0.3115)],
               AFR=[(0.7607, 0.0713, 0.794, 0.0791), (0.2099, 0.2676, 0.2432, 0.2754)]),
    'a21n': dict(DLH=[(0.7148, 0.1064, 0.7559, 0.1172), (0.2392, 0.3017, 0.2803, 0.3125)]),
    'e190': dict(KLM=[(0.2651, 0.3935, 0.2954, 0.4073), (0.6841, 0.7978, 0.7144, 0.8115)],
               DLH=[(0.2436, 0.4736, 0.2808, 0.4903), (0.6977, 0.8789, 0.7349, 0.8955)]),
    'b763': dict(ACA=[(0.8012, 0.0503, 0.8277, 0.0572), (0.1704, 0.1894, 0.2031, 0.1968)],
               AFR=[(0.7334, 0.0415, 0.7539, 0.0474), (0.2475, 0.1777, 0.2681, 0.1836)]),
    'a332pw': dict(BEL=[(0.146, 0.3642, 0.1782, 0.3809), (0.8257, 0.8271, 0.8579, 0.8438)]),
    'a332rr': dict(FJI=[(0.271, 0.3506, 0.3013, 0.3653), (0.6841, 0.8154, 0.7144, 0.8301)],
               AVA=[(0.2392, 0.4013, 0.2807, 0.418), (0.7246, 0.8642, 0.7642, 0.8809)],
               CCA=[(0.2466, 0.3369, 0.2754, 0.3516), (0.727, 0.7998, 0.7559, 0.8145)]),
    'a332ge': dict(AFR=[(0.2417, 0.3418, 0.273, 0.3545), (0.7304, 0.8027, 0.7617, 0.8155)],
               KLM=[(0.2553, 0.3379, 0.2906, 0.3516), (0.7124, 0.7988, 0.7476, 0.8125)],
               EVA=[(0.1836, 0.3711, 0.21, 0.3838), (0.8335, 0.4023, 0.8599, 0.4151), (0.7915, 0.8349, 0.8179, 0.8477), (0.1416, 0.8662, 0.168, 0.8789)]),
    'a333pw': dict(KAL=[(0.1118, 0.289, 0.1402, 0.3037), (0.8589, 0.7636, 0.8872, 0.7774)],
               AAR=[(0.2236, 0.4326, 0.251, 0.4444), (0.748, 0.9072, 0.7754, 0.919)],
               THA=[(0.3564, 0.4482, 0.3906, 0.4629), (0.6084, 0.9228, 0.6426, 0.9375)]),
    'a333rr': dict(ACA=[(0.2207, 0.3486, 0.2495, 0.3623), (0.7495, 0.8242, 0.7783, 0.8379)],
               DLH=[(0.7378, 0.8779, 0.7632, 0.8897), (0.2328, 0.4028, 0.2662, 0.4146)],
               SIA=[(0.2246, 0.4121, 0.25, 0.4239), (0.749, 0.8867, 0.7744, 0.8985)],
               SAS=[(0.2241, 0.3984, 0.2539, 0.4121), (0.7451, 0.873, 0.7749, 0.8867)],
               SWR=[(0.2241, 0.4062, 0.2642, 0.4239), (0.7348, 0.8808, 0.7749, 0.8985)],
               VIR=[(0.2617, 0.4424, 0.2866, 0.4541), (0.7134, 0.917, 0.7383, 0.9287)],
               CSN=[(0.2246, 0.3564, 0.2515, 0.3701), (0.7475, 0.831, 0.7744, 0.8448)]),
    'a333ge': dict(FIN=[(0.2351, 0.3515, 0.27, 0.3653), (0.7238, 0.8261, 0.7588, 0.8399)],
               QFA=[(0.2251, 0.3525, 0.2544, 0.3672), (0.7451, 0.8261, 0.7744, 0.8408)],
               CAL=[(0.251, 0.3642, 0.2842, 0.375), (0.8559, 0.3672, 0.8892, 0.378), (0.1098, 0.8418, 0.1431, 0.8526), (0.7148, 0.8388, 0.7486, 0.8496)],
               THY=[(0.166, 0.3496, 0.1978, 0.3633), (0.8017, 0.8232, 0.8335, 0.8369)]),
    'a359': dict(JAL=[(0.4917, 0.1899, 0.5401, 0.2007), (0.729, 0.5127, 0.7774, 0.5239)],
               CAL=[(0.7729, 0.0552, 0.8091, 0.0645), (0.5908, 0.2007, 0.627, 0.21), (0.457, 0.3515, 0.4932, 0.3609), (0.6426, 0.5234, 0.6787, 0.5327)]),
    'a20n': dict(BAW=[(0.708, 0.1406, 0.7422, 0.1514), (0.2578, 0.3105, 0.292, 0.3213)]),
    'b789x': dict(UAL=[(0.2466, 0.0112, 0.272, 0.0186), (0.7295, 0.1543, 0.7549, 0.1612)],
               DLH=[(0.268, 0.0371, 0.2935, 0.044), (0.708, 0.1797, 0.7334, 0.1865)],
               THY=[(0.1631, 0.0112, 0.189, 0.0176), (0.813, 0.1543, 0.8409, 0.1607)]),
    'b788x': dict(UAL=[(0.2612, 0.0473, 0.291, 0.0557), (0.7104, 0.1904, 0.7403, 0.1988)],
               AAL=[(0.2783, 0.0444, 0.3052, 0.0518), (0.6963, 0.1875, 0.7232, 0.1944)],
               ACA=[(0.2641, 0.0112, 0.2905, 0.0186), (0.7119, 0.1538, 0.7373, 0.1612)]),
    'b78xx': dict(UAL=[(0.7724, 0.1543, 0.793, 0.1612), (0.207, 0.0112, 0.2316, 0.0181)],
               EVA=[(0.1289, 0.0376, 0.1543, 0.0445), (0.8511, 0.0371, 0.8765, 0.044), (0.125, 0.1797, 0.1509, 0.1865)]),
    'b738': dict(AMX=[(0.2368, 0.0688, 0.2788, 0.0821), (0.717, 0.1755, 0.765, 0.192)],
               CMP=[(0.2353, 0.0761, 0.291, 0.084), (0.7046, 0.1845, 0.76, 0.1924)]),
}
# A third pass, for the liveries the first two missed: the same kind of search, but only around the places
# where the other liveries of the airframe have their registration, and reading mirrored text as well.
REG_WIN = {
    'b738': dict(ASA=[(0.3013, 0.0227, 0.3525, 0.0343), (0.6583, 0.1345, 0.7099, 0.146)],
                 SCX=[(0.2764, 0.0265, 0.3219, 0.0386), (0.6812, 0.1357, 0.7267, 0.1478)],
                 WJA=[(0.1319, 0.0298, 0.1747, 0.0409), (0.8315, 0.1384, 0.8745, 0.1494)],
                 KLM=[(0.7133, 0.1407, 0.7635, 0.1515), (0.2429, 0.0318, 0.2931, 0.0426)]),
    'a320': dict(ACA=[(0.259, 0.3005, 0.31, 0.3125), (0.6981, 0.1306, 0.7438, 0.1427)],
                 AFR=[(0.2578, 0.2687, 0.3068, 0.2822), (0.6912, 0.0987, 0.7446, 0.1123)],
                 DAL=[(0.2759, 0.2724, 0.3216, 0.2832), (0.6715, 0.1025, 0.7225, 0.1135)],
                 DLH=[(0.2545, 0.3048, 0.3072, 0.3166), (0.6946, 0.1348, 0.7476, 0.1473)]),
    'a319': dict(AFR=[(0.323, 0.263, 0.3903, 0.2773), (0.6126, 0.097, 0.6794, 0.1114)],
                 DAL=[(0.3296, 0.2724, 0.3748, 0.2834), (0.6185, 0.1024, 0.6639, 0.1134)],
                 DLH=[(0.3222, 0.3111, 0.3804, 0.3242), (0.621, 0.1429, 0.6782, 0.1559)],
                 NKS=[(0.74, 0.093, 0.791, 0.1065, 'row'), (0.208, 0.265, 0.259, 0.278, 'row')]),
    'a20n': dict(ACA=[(0.259, 0.3005, 0.31, 0.3125), (0.6981, 0.1306, 0.7438, 0.1427)],
                 AFR=[(0.2578, 0.2687, 0.3068, 0.2822), (0.6912, 0.0987, 0.7446, 0.1123)],
                 DAL=[(0.2759, 0.2724, 0.3216, 0.2832), (0.6715, 0.1025, 0.7225, 0.1135)],
                 DLH=[(0.2545, 0.3048, 0.3072, 0.3166), (0.6946, 0.1348, 0.7476, 0.1466)]),
    'a21n': dict(AFR=[(0.2064, 0.2664, 0.2466, 0.2765), (0.7573, 0.0701, 0.7975, 0.0801)],
                 ACA=[(0.743, 0.0675, 0.7825, 0.0785), (0.2185, 0.2625, 0.2573, 0.2735)]),
    'e170': dict(AFR=[(0.276, 0.3827, 0.3187, 0.4024), (0.6821, 0.7715, 0.7251, 0.7912)],
                 BAW=[(0.2765, 0.4745, 0.3292, 0.4972), (0.6739, 0.8592, 0.7266, 0.8819)],
                 UAL=[(0.3037, 0.3715, 0.3503, 0.3922), (0.6745, 0.7644, 0.721, 0.7851)]),
    'e190': dict(JBU=[(0.2257, 0.3896, 0.2644, 0.4042), (0.7125, 0.7888, 0.7512, 0.8039)],
                 ACA=[(0.2262, 0.4541, 0.2827, 0.4766), (0.6955, 0.8603, 0.748, 0.883)]),
    'b763': dict(KLM=[(0.279, 0.17, 0.3319, 0.1831), (0.6659, 0.0332, 0.7189, 0.0463)],
                 ANZ=[(0.1519, 0.1964, 0.184, 0.205), (0.812, 0.0607, 0.8441, 0.0693)],
                 DAL=[(0.2615, 0.1758, 0.2928, 0.1828), (0.6915, 0.0388, 0.7228, 0.0462)],
                 ICE=[(0.2515, 0.1733, 0.282, 0.1806), (0.7135, 0.0388, 0.746, 0.0462)]),
    'a332pw': dict(AUA=[(0.15, 0.3661, 0.2099, 0.3822), (0.7932, 0.8272, 0.8529, 0.8434)],
                   TAP=[(0.1578, 0.3741, 0.2055, 0.4025), (0.7974, 0.8352, 0.8451, 0.8636)]),
    'a332rr': dict(AAL=[(0.2384, 0.3966, 0.2894, 0.4128), (0.7273, 0.8584, 0.7652, 0.8745)]),
    'a332ge': dict(QFA=[(0.2369, 0.338, 0.295, 0.3572), (0.7079, 0.8004, 0.7662, 0.8195)],
                   EIN=[(0.2405, 0.413, 0.2705, 0.4255), (0.7338, 0.873, 0.7628, 0.886)],
                   QTR=[(0.7227, 0.8514, 0.7641, 0.8683), (0.239, 0.3893, 0.2804, 0.4062)]),
    'a333rr': dict(CPA=[(0.2169, 0.3966, 0.2498, 0.4132), (0.7447, 0.8703, 0.7775, 0.8859)]),
    'a333ge': dict(KLM=[(0.2195, 0.3415, 0.2995, 0.3623), (0.6991, 0.8162, 0.779, 0.837)],
                   PAL=[(0.2496, 0.4022, 0.2923, 0.4173), (0.708, 0.8738, 0.7508, 0.8889)],
                   QTR=[(0.2197, 0.3966, 0.2554, 0.4112), (0.7442, 0.8703, 0.7798, 0.8859)]),
    'b789x': dict(KLM=[(0.2187, 0.0126, 0.2826, 0.0233), (0.7191, 0.1551, 0.783, 0.1651)]),
    'b789': dict(ANZ=[(0.1266, 0.1974, 0.1544, 0.2055), (0.841, 0.4571, 0.8687, 0.4651)],
                 KLM=[(0.2155, 0.1679, 0.2511, 0.1787), (0.7449, 0.4278, 0.7804, 0.4386)]),
    'a359': dict(AFR=[(0.5876, 0.1977, 0.6276, 0.2081), (0.6419, 0.5205, 0.6819, 0.5309)],
                 CPA=[(0.5877, 0.2294, 0.6243, 0.2388), (0.6455, 0.5522, 0.6822, 0.5616)],
                 ETH=[(0.5012, 0.2299, 0.5418, 0.2389), (0.7273, 0.5527, 0.7679, 0.5616)],
                 QTR=[(0.5876, 0.2262, 0.6278, 0.2349), (0.6425, 0.5492, 0.6828, 0.5579)],
                 SIA=[(0.6019, 0.2341, 0.6453, 0.2435), (0.6244, 0.5569, 0.6678, 0.5662)],
                 DLH=[(0.5749, 0.2245, 0.6095, 0.232), (0.66, 0.5473, 0.6946, 0.5548)],
                 THY=[(0.726, 0.5117, 0.7736, 0.5221), (0.4959, 0.1889, 0.5435, 0.1993)]),
    'crj7': dict(AAL=[(0.611, 0.1075, 0.659, 0.1185, 'row'), (0.342, 0.2905, 0.389, 0.3015, 'row')]),
    'e175': dict(UAL=[(0.779, 0.873, 0.821, 0.8965, 'rowr'), (0.183, 0.4805, 0.224, 0.504, 'rowl')],
                 ACA=[(0.671, 0.8515, 0.729, 0.8755), (0.274, 0.458, 0.332, 0.4805)]),
    'a321': dict(ACA=[(0.743, 0.0675, 0.7825, 0.0785), (0.2185, 0.2625, 0.2573, 0.2735)]),
}
for _aid, _more in list(REG_OCR.items()) + list(REG_WIN.items()):
    _lv = AIRFRAMES[_aid]['liveries']
    _lv['reg'] = {**_lv.get('reg', {}), **_more}
# Liveries whose painted registration is still there (see reg_left above): it sits on a busy pattern or
# across a stripe, only one side could be found, or the picture could not be checked.
REG_LEFT = {'b752': ['ICE'], 'a332rr': ['TSC', 'CES', 'ETD'], 'a332ge': ['IBE', 'THY'], 'a333ge': ['EIN', 'IBE'],
            'a359': ['AAR', 'FIN'], 'b78xx': ['ETD', 'KLM'], 'b789': ['JAL'], 'b77w': ['AIC', 'ETD']}
for _aid, _left in REG_LEFT.items():
    AIRFRAMES[_aid]['liveries']['reg_left'] = _left

# Liveries upstream painted for one real aircraft, mostly special schemes (heritage jets, named
# aircraft, alliance colours): {airframe: {registration: livery}}. The viewer gives such a livery
# to the aircraft with that registration and to no other; it keeps its painted registration. Left
# out: aircraft since repainted (United's tulip N640RW and N502MJ, the old American Eagle N515AE,
# Continental's Eco-Skies N76516), retired or written off (N106US, N944UW), and schemes of airlines
# that do not fly to the US airports in Tarmac.
TAILS = {
    'b738': {'N3755D': 'N3755D', 'N560AS': 'N560AS', 'N76516': 'N76516-3', 'N8642E': 'N8642E', 'N905NN': 'N905NN',
             'N916NN': 'N916NN', 'N917NN': 'N917NN', 'C-GAWS': 'C-GAWS', 'C-GWSZ': 'C-GWSZ'},
    'a319': {'N742PS': 'CFM/BROKEN/N742PS', 'N744P': 'CFM/BROKEN/N744P', 'N745VJ': 'CFM/BROKEN/N745VJ',
             'N838AW': 'IAE/BROKEN/N838AW', 'N905FR': 'CFM/N905FR', 'N954FR': 'CFM/N954FR'},
    'a320': {'N220FR': 'CFM/BROKEN/N220FR', 'N221FR': 'CFM/BROKEN/N221FR', 'N227FR': 'CFM/BROKEN/N227FR',
             'N531JL': 'IAE/BROKEN/N531JL', 'N764JB': 'IAE/BROKEN/N764JB', 'N475UA': 'IAE/N475UA', 'N569JB': 'IAE/N569JB',
             'N655JB': 'IAE/N655JB', 'N958JB': 'IAE/N958JB'},
    'a321': {'N578UW': 'IAE/N578UW'},
    'e190': {'N178JB': 'N178JB', 'N265JB': 'N265JB', 'N274JB': 'N274JB'},
    'b752': {'N604AA': 'p2938:757/757-200/AAL', 'N174AA': 'p2938:757/757-200/AAL2', 'N757AF': 'N757AF'},
    'b789x': {'N38950': 'nav:787/Liveries-9/GEnx/UAL'},
    'b78xx': {'N14001': 'nav:787/Liveries-10/GEnx/UAL'},
}
for _aid, _tails in TAILS.items():
    _lv = AIRFRAMES[_aid]['liveries']
    _lv['map'] = {**_lv['map'], **_tails}
    _lv['reg_left'] = list(_lv.get('reg_left', [])) + list(_tails)
# Volaris: its one upstream livery, for the standard paint (tools/fleet_paint.py carries it to the A320s).
AIRFRAMES['a319']['liveries']['map']['VOI'] = 'IAE/VOI'
REG_RX = re.compile(r'\b(N[1-9]\d{0,4}[A-Z]{0,2}|C-[FG][A-Z]{3}|[A-Z]-[A-Z]{4}|[A-Z]{2}-[A-Z]{3})\b')


def tail_index(airframes):
    """{registration: {airframe: livery}}: the TAILS liveries, and airline liveries whose name says
    which aircraft they were painted for."""
    out = {}
    for aid, a in airframes.items():
        for lid, name in a.get('liveryNames', {}).items():
            if lid not in a.get('liveries', {}):
                continue
            if REG_RX.fullmatch(lid):
                out.setdefault(lid, {})[aid] = lid
                continue
            m = REG_RX.search(name)
            if m and lid != 'default':
                out.setdefault(m.group(1), {}).setdefault(aid, lid)
    return out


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
    txt = re.sub(r'<!--.*?-->', '', txt.lstrip('\ufeff'), flags=re.S)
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
        # An <animation> with a <name> and no <type> only names a set of objects for later animations.
        sets = {}
        for a in root.findall('animation'):
            if a.findtext('name') and not (a.findtext('type') or '').strip():
                sets[a.findtext('name').strip()] = [(o.text or '').strip() for o in a.findall('object-name')]
        for a in root.findall('animation'):
            typ = (a.findtext('type') or '').strip()
            names = [m for o in a.findall('object-name') for m in sets.get((o.text or '').strip(), [(o.text or '').strip()])]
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


def blank_rects(im, rects):
    """Paint over the registration an upstream livery has painted in (every aircraft of that airline
    would otherwise wear the same one; the viewer draws each aircraft's own instead). rects are
    (x0, y0, x1, y1[, 'row']) as fractions of the picture, y down, each around one line of lettering. Inside a
    rectangle only the thin strokes go: every pixel that differs from a wide median of its
    surroundings is replaced by that median, so stripes and colour boundaries under the lettering stay."""
    im = im.copy()
    W, H = im.size
    for r in rects:
        x0, y0 = int(r[0] * W), int(r[1] * H)
        x1, y1 = int(math.ceil(r[2] * W)), int(math.ceil(r[3] * H))
        if len(r) > 4:
            # 'row', 'rowl', 'rowr': lettering right above or below a stripe, or bold, where the wide
            # median fails. Each row of the rectangle is repainted with the usual colour of that row just
            # outside the rectangle (on both sides, or only left or right when a flag sits on the other).
            m = int(1.5 * (y1 - y0))
            side = [np.asarray(im.crop((max(0, x0 - m), y0, x0, y1))), np.asarray(im.crop((x1, y0, min(W, x1 + m), y1)))]
            A = side[0] if r[4] == 'rowl' else side[1] if r[4] == 'rowr' else np.concatenate(side, axis=1)
            fill = np.repeat(np.median(A, axis=1).astype(np.uint8)[:, None, :], x1 - x0, axis=1)
            im.paste(Image.fromarray(fill), (x0, y0))
            continue
        k = max(5, int(1.5 * (y1 - y0)) | 1)
        box = (max(0, x0 - k), max(0, y0 - k), min(W, x1 + k), min(H, y1 + k))
        crop = im.crop(box)
        if k > 121:                                         # large lettering: take the median at a reduced scale
            small = crop.resize((max(1, crop.size[0] * 61 // k), max(1, crop.size[1] * 61 // k)), Image.BOX)
            med = small.filter(ImageFilter.MedianFilter(61)).resize(crop.size, Image.BILINEAR)
        else:
            med = crop.filter(ImageFilter.MedianFilter(k))
        d = np.abs(np.asarray(crop).astype(np.int16) - np.asarray(med).astype(np.int16)).max(2)
        mask = Image.fromarray(((d > 14) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))
        inside = Image.new('L', crop.size, 0)
        inside.paste(255, (x0 - box[0], y0 - box[1], x1 - box[0], y1 - box[1]))
        mask = Image.fromarray(np.minimum(np.asarray(mask), np.asarray(inside)))
        crop.paste(med, (0, 0), mask)
        im.paste(crop, box[:2])
    return im


def plain_white(paths):
    """A neutral, unpainted version of an airframe's livery picture, for airframes whose upstream
    default is a manufacturer's demonstration scheme or missing. Nothing is drawn: every pixel is taken
    from one of the upstream liveries (the lightest at that spot, which removes titles, flags and
    registrations wherever at least one livery is bare there), and paint that is coloured in all of
    them (fins, bellies) is set to white. Panel lines, doors, windows and the unpainted parts that the
    liveries share are kept."""
    ims = [load_image(p).convert('RGB') for p in paths]
    W, H = max((im.size for im in ims), key=lambda s: s[0] * s[1])
    f = min(1.0, 2048 / max(W, H))
    W, H = round(W * f), round(H * f)
    A = np.stack([np.asarray(im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS), dtype=np.int16) for im in ims])
    luma = A[..., 0] * 3 + A[..., 1] * 6 + A[..., 2]
    out = np.take_along_axis(A, luma.argmax(0)[None, :, :, None], 0)[0]
    hi, lo = out.max(2), out.min(2)
    differs = (A.max(0) - A.min(0)).max(2) > 40             # paint differs between liveries; shared hardware does not
    strong = (hi - lo) > (0.22 if len(ims) >= 4 else 0.3) * np.maximum(hi, 1)
    light = (out[..., 0] * 3 + out[..., 1] * 6 + out[..., 2]) > 1100
    coloured = (strong & (differs | (len(ims) < 4))) | (differs & light)
    out[coloured] = 255
    return Image.fromarray(out.astype(np.uint8))


def save_texture(src, dst, max_px, quality=80, blank=None):
    """Downsize to RGB JPEG. The alpha channel of FlightGear liveries is a reflection mask, not opacity."""
    im = src if isinstance(src, Image.Image) else load_image(src).convert('RGB')
    if blank:
        im = blank_rects(im, blank)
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

GEAR_DOWN = {f'gear/gear{i}/position-norm': 1 for i in ('', '[1]', '[2]', '[3]', '[4]')}    # properties every recipe starts from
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


def reg_spots(groups, group_tex, origin, start, painted=None, slot_tex=None):
    """Where the viewer should write an aircraft's registration, as [{p: point on the skin, n: outward
    normal, uv, tex}, ...], one per side. Returns (general, by livery):
    - by livery: where that livery had its own registration painted (the rectangles blanked in the
      picture, looked up on the mesh through its texture coordinates), so the new one sits in its place;
    - general: for liveries that never had one, a spot on each side of the rear fuselage at its widest
      height, as far aft as there are two metres of clear skin, found by casting sideways rays."""
    P, UV, TEX = [], [], []
    for (key, gear, glass, two), g in groups.items():
        if gear or glass:
            continue
        p = (np.concatenate(g['pos']) - origin).reshape(-1, 3, 3)
        P.append(p); UV.append(np.concatenate(g['uv']).reshape(-1, 3, 2)); TEX += [group_tex.get((key, gear, glass, two))] * len(p)
    if not P:
        return []
    P = np.concatenate(P); UV = np.concatenate(UV)
    zmin, zmax = P[:, :, 2].min(), P[:, :, 2].max()
    L = zmax - zmin
    tz0, tz1 = P[:, :, 2].min(1), P[:, :, 2].max(1)
    ty0, ty1 = P[:, :, 1].min(1), P[:, :, 1].max(1)
    ylo, yhi = P[:, :, 1].min(), P[:, :, 1].max()

    def cast(y, z, side):
        cand = np.flatnonzero((tz0 <= z) & (tz1 >= z) & (ty0 <= y) & (ty1 >= y))
        if not len(cand):
            return None
        A = P[cand]
        a, b, c = A[:, 0][:, [2, 1]], A[:, 1][:, [2, 1]], A[:, 2][:, [2, 1]]
        v0, v1, v2 = b - a, c - a, np.array([z, y]) - a
        den = v0[:, 0] * v1[:, 1] - v1[:, 0] * v0[:, 1]
        ok = np.abs(den) > 1e-12
        den = np.where(ok, den, 1.0)
        u = (v2[:, 0] * v1[:, 1] - v1[:, 0] * v2[:, 1]) / den
        v = (v0[:, 0] * v2[:, 1] - v2[:, 0] * v0[:, 1]) / den
        hit = ok & (u >= 0) & (v >= 0) & (u + v <= 1)
        if not hit.any():
            return None
        x = A[:, 0, 0] + u * (A[:, 1, 0] - A[:, 0, 0]) + v * (A[:, 2, 0] - A[:, 0, 0])
        x = np.where(hit, x, -side * np.inf)
        k = int(np.argmin(x) if side < 0 else np.argmax(x))
        return float(x[k]), int(cand[k]), float(u[k]), float(v[k])

    heights = np.arange(ylo + 0.3, yhi, 0.07)

    def widest(z, side):
        best = None
        for y in heights:
            h = cast(y, z, side)
            if h and h[0] * side > 0 and (best is None or abs(h[0]) > abs(best[1][0])):
                best = (y, h)
        return best

    ref = [widest(zmin + f * L, -1) for f in (0.14, 0.17)]
    ref = [abs(b[1][0]) for b in ref if b]
    if not ref:
        return [], {}
    R = min(ref)

    by_livery = {}
    on_slot = np.array([t == slot_tex for t in TEX])
    for lid, rects in (painted or {}).items():
        spots = {}
        for r in rects:
            uv = np.array([(r[0] + r[2]) / 2, 1 - (r[1] + r[3]) / 2])
            a, b, c = UV[:, 0], UV[:, 1], UV[:, 2]
            v0, v1, v2 = b - a, c - a, uv - a
            den = v0[:, 0] * v1[:, 1] - v1[:, 0] * v0[:, 1]
            ok = (np.abs(den) > 1e-14) & on_slot
            den = np.where(ok, den, 1.0)
            u = (v2[:, 0] * v1[:, 1] - v1[:, 0] * v2[:, 1]) / den
            v = (v0[:, 0] * v2[:, 1] - v2[:, 0] * v0[:, 1]) / den
            for k in np.flatnonzero(ok & (u >= 0) & (v >= 0) & (u + v <= 1)):
                p = P[k, 0] + u[k] * (P[k, 1] - P[k, 0]) + v[k] * (P[k, 2] - P[k, 0])
                nrm = np.cross(P[k, 1] - P[k, 0], P[k, 2] - P[k, 0])
                if abs(p[0]) < 0.35 * R or np.linalg.norm(nrm) < 1e-12:
                    continue                                # the fin, or a horizontal surface: not a fuselage side
                side = 1 if p[0] > 0 else -1
                nrm = nrm / np.linalg.norm(nrm)
                if nrm[0] * side < 0:
                    nrm = -nrm
                if nrm[0] * side < 0.45 or (side in spots and abs(spots[side]['p'][0]) >= abs(p[0])):
                    continue
                spots[side] = {'p': [round(float(x), 3) for x in p], 'n': [round(float(x), 4) for x in nrm],
                               'uv': [round(float(uv[0]), 5), round(float(uv[1]), 5)], 'tex': slot_tex}
        if len(spots) == 2:
            by_livery[lid] = [spots[-1], spots[1]]
        else:
            print(f'   ! {lid}: painted registration found on {len(spots)} side(s) of the mesh; using the general spot')
    f = start
    while f > 0.5:
        z = zmin + f * L
        spots = []
        for side in (-1, 1):
            best = None
            for y in heights:                               # widest point of the fuselage itself
                h = cast(y, z, side)
                if h and h[0] * side > 0.45 * R and abs(h[0]) <= 1.08 * R and (best is None or abs(h[0]) > abs(best[1][0])):
                    best = (y, h)
            if not best:
                break
            y, h = best
            row = [cast(y + dy, z + dz, side) for dz in (-1.1, -0.55, 0.0, 0.55, 1.1) for dy in (-0.18, 0.18)]
            if any(r is None or not (0.4 * R < r[0] * side <= 1.08 * R) for r in row):
                break
            xs = [(row[2 * i][0] + row[2 * i + 1][0]) / 2 for i in range(5)]
            if max(abs(xs[i + 1] - xs[i]) for i in range(4)) > 0.2:
                break
            slope = (xs[4] - xs[0]) / 2.2
            n = np.array([float(side), -float(side) * slope])       # outward, square to the skin in plan view
            n /= np.linalg.norm(n)
            k = h[1]
            uv = UV[k, 0] + h[2] * (UV[k, 1] - UV[k, 0]) + h[3] * (UV[k, 2] - UV[k, 0])
            spots.append({'p': [round(h[0], 3), round(float(y), 3), round(float(z), 3)], 'n': [round(float(n[0]), 4), 0.0, round(float(n[1]), 4)],
                          'uv': [round(float(uv[0]), 5), round(float(uv[1]), 5)], 'tex': TEX[k]})
        if len(spots) == 2:
            return spots, by_livery
        f -= 0.02
    # no clear skin there (windows, engines): write it where one of the liveries has its own
    return (list(next(iter(by_livery.values()))) if by_livery else []), by_livery


def livery_table(af, repo, used_slots, src):
    """-> {livery id: {'name', 'slots': {slot: abs path}, 'stem', 'repo'}}, read from upstream livery XML
    files. A stem written 'key:path/NAME' comes from a livery-only repository in REPOS."""
    lv = af.get('liveries')
    if not lv:
        return {}
    out = {}
    base = os.path.join(repo, os.path.dirname(af['model']))
    for lid, stem in ([('default', lv['default'])] if lv.get('default') and lv['default'] != '@white' else []) + sorted(lv.get('map', {}).items()):
        ext = None
        if ':' in stem:
            ext, rest = stem.split(':', 1)
            x = os.path.join(repo_path(src, ext), rest + '.xml')
        else:
            x = os.path.join(repo, lv['dir'], stem + '.xml')
        if not os.path.isfile(x):
            print(f'   ! livery {stem} missing'); continue
        root = load_xml(x)
        model = root.find('sim/model')
        if model is None or model.find('livery') is None:
            continue
        slots = {}
        found = []                                        # (slot, path as written)
        for node in model:
            for k in node:
                if k.tag.startswith('texture') and (k.text or '').strip():
                    found.append((slot_name(node.tag, k.tag), k.text))
                for kk in k:                              # e.g. livery/bodyWork/texture
                    if kk.tag.startswith('texture') and (kk.text or '').strip():
                        found.append((slot_name(k.tag, kk.tag), kk.text))
        for slot, text in found:
            if slot not in used_slots:                    # e.g. night light maps, which the viewer does not use
                continue
            rel = text.strip().lstrip('/')
            # livery packs keep the picture next to its XML, whatever path the XML names
            tries = [os.path.join(os.path.dirname(x), os.path.basename(rel))]
            tries += [os.path.join(b, rel) for b in (base, repo, os.path.join(repo, 'Models'), os.path.join(repo, lv['dir']))]
            tries.append(os.path.join(base, os.path.basename(rel)))
            for cand in tries:
                t = find_texture(os.path.normpath(cand))
                if t:
                    slots[slot] = t
                    break
            else:
                print(f'   ! livery {stem}: texture {rel} not found')
        if slots:
            out[lid] = {'name': (model.findtext('livery/name') or stem).strip(), 'slots': slots, 'stem': stem, 'repo': ext}
    return out


def build_airframe(aid, af, src, out_dir):
    repo = repo_path(src, af['repo'])
    fam = af.get('family', af['repo'])
    parts = collect(repo, af['model'], {**GEAR_DOWN, **af.get('props', {})}, lambda n, p: want_model(af, n, p))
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
    liveries = livery_table(af, repo, used_slots, src)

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

    group_tex = {}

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
        group_tex[(key, gear, glass, two)] = m['tex']

    # liveries
    lv_out = {}
    lv_bytes = []
    written = {}                          # source picture -> output file; liveries often share some
    slot_px = af.get('slot_px', {})
    regs = af.get('liveries', {}).get('reg', {})          # painted registrations to blank, per livery
    wipes = af.get('liveries', {}).get('wipe', {})        # other lettering to remove, per livery
    reg_slot = af.get('reg_slot', 'texture')
    if af.get('liveries', {}).get('default') == '@white':
        # No plain upstream livery: make the neutral one from the others (see plain_white).
        extra = livery_table({**af, 'liveries': {**af['liveries'], 'default': None, 'map': {
            f'_{i}': st for i, st in enumerate(af['liveries'].get('white_from', []))}}}, repo, used_slots, src)
        pool = list(liveries.values()) + list(extra.values())
        slots = {}
        for slot in sorted(used_slots):
            paths = sorted({L['slots'][slot] for L in pool if slot in L['slots']})
            if paths:
                slots[slot] = plain_white(paths)
        liveries = {'default': {'name': 'Plain white (made from the liveries below)', 'slots': slots, 'stem': '@white', 'repo': None}, **liveries}
    for lid, L in liveries.items():
        files = {}
        for slot in sorted(used_slots):
            t = L['slots'].get(slot)
            if t is None:
                continue
            if isinstance(t, Image.Image):
                name = f'{fam}/{aid}-white' + ('' if slot == reg_slot else '-' + re.sub(r'[^A-Za-z0-9]', '', slot)) + '.jpg'
                lv_bytes.append(save_texture(t, os.path.join(out_dir, name), slot_px.get(slot, slot_px.get('*', af.get('tex_max', TEX_MAX)))))
                files[slot] = name
                continue
            if t not in written:
                stem = re.sub(r'[^A-Za-z0-9_-]', '', os.path.splitext(os.path.basename(t))[0])
                name = f'{fam}/{aid}-{stem}.jpg'
                n = 2
                while name in written.values():
                    name = f'{fam}/{aid}-{stem}-{n}.jpg'; n += 1
                written[t] = name
                lv_bytes.append(save_texture(t, os.path.join(out_dir, name), slot_px.get(slot, slot_px.get('*', af.get('tex_max', TEX_MAX))),
                                             blank=(list(regs.get(lid, [])) + list(wipes.get(lid, []))) if slot == reg_slot else None))
            files[slot] = written[t]
        if files:
            lv_out[lid] = {'name': L['name'], 'source': L['stem'], 'files': files, 'repo': L['repo']}
    if liveries and af['liveries'].get('default') and 'default' not in lv_out:
        raise SystemExit(f'{aid}: default livery missing')
    # a livery that lacks a slot falls back to the default livery's file
    for lid, L in lv_out.items():
        for slot, f in lv_out.get('default', {}).get('files', {}).items():
            L['files'].setdefault(slot, f)

    reg_general, reg_by = reg_spots(groups, group_tex, origin, af.get('reg_at', 0.84), regs, 'livery:' + reg_slot)
    for lid in af.get('liveries', {}).get('reg_left', []):
        if lid in lv_out and lid not in regs:
            reg_by[lid] = []                              # still wears its painted one: add none
    header = {
        'v': 1, 'id': aid, 'name': af['name'], 'span': round(float(span), 2), 'len': round(float(length), 2),
        'height': round(float(height), 2), 'step': step, 'min': [float(x) for x in lo_o],
        'max': [float(x) for x in (hi - origin)], 'lights': lights, 'strobes': [r3(tipL), r3(tipR)],
        'beacon': r3([0, float(b2[:, 1].min()) - 0.05 if len(b2) else 0.0, 0]), 'meshes': meshes,
        'reg': reg_general, 'regBy': reg_by,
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
        'liveryRepos': {lid: L['repo'] for lid, L in lv_out.items() if L.get('repo')},
        'liveryBytes': sum(lv_bytes),
    }


DONE_TEX = {}


def write_notices(out, src, index):
    """README.md and the upstream licence files that must travel with the converted models."""
    used = sorted({a['repo'] for a in index['airframes'].values()})
    packs = sorted({k for a in index['airframes'].values() for k in a.get('liveryRepos', {}).values()})
    L = ['# Detailed aircraft models', '',
         'The files in this folder are conversions of aircraft made by the [FlightGear](https://www.flightgear.org) '
         'flight simulator community. They are **not** covered by the licence of the rest of Tarmac.', '',
         '- **Licence:** GNU General Public License, version 2 or (at your option) any later version (GPL-2.0-or-later), '
         'the licence FlightGear aircraft are published under, except where a source below names another version '
         '(the Boeing 767-300 is under version 3). The exact wording of each upstream licence file is noted below, '
         'and the files themselves are copied into `licenses/`.',
         '- **Derived works:** every `.bin` geometry file and every `.jpg` texture here is derived from the upstream '
         'models and liveries named below and is distributed under the same licence. If you pass these files on, keep '
         'this notice and the `licenses/` folder with them.',
         '- **Source and converter:** the upstream repositories at the commits listed below are the source. The '
         'conversion is done by `tools/fg_models.py` in the Tarmac source, which records what it keeps and drops for '
         'each airframe (exterior only, gear down, flaps up, doors closed; textures downsized to JPEG). It also paints '
         'over the registration that many liveries carry, so that the viewer can write each aircraft\'s own; a copy of '
         'the converter is published next to these files.',
         '- **Liveries carried between airframes:** where an airline has no upstream livery for an airframe it flies, '
         '`tools/fleet_paint.py` (also published next to these files) paints one by carrying the airline\'s upstream '
         'livery over from another airframe: the files named `*-made-*.jpg`, which `index.json` lists under `made` with '
         'the airframe they were taken from. They are derived from that livery and the target airframe\'s neutral one.',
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
              f'- Licence: {r.get("spdx", "GPL-2.0-or-later")}. {r["licence"]} Copy in `licenses/{key}/`.',
              '- Converted files:']
        for aid, a in afs:
            other = a.get('liveryRepos', {})
            lv = sorted(k + (f' (from {REPOS[other[k]]["authors"]})' if k in other else '') for k in a['liveries'] if k != 'default')
            lv = ', '.join((['neutral default'] if 'default' in a['liveries'] else []) + lv) or 'none'
            L.append(f'  - `{a["file"]}` {a["name"]}, for ICAO types {", ".join(a["types"])}; '
                     f'liveries: {lv} (textures in `{a.get("family", a["repo"])}/`)')
        L.append('')
    for key in packs:
        r = REPOS[key]
        L += [f'### {r["title"]}', '',
              f'- Repository: <{r["url"]}>',
              f'- Commit: `{r["commit"]}`',
              f'- Author, as credited upstream: {r["authors"]}.',
              f'- Licence: {r.get("spdx", "GPL-2.0-or-later")}. {r["licence"]} Copy in `licenses/{key}/`.',
              '- Liveries used, painted for the models above:']
        for aid, a in index['airframes'].items():
            mine = sorted(k for k, v in a.get('liveryRepos', {}).items() if v == key)
            if mine:
                L.append(f'  - {a["name"]} (`{a["file"]}`): {", ".join(mine)}')
        L.append('')
    for key in used + packs:
        r = REPOS[key]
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
    index['airframes'] = {k: index['airframes'][k] for k in AIRFRAMES if k in index['airframes']}
    options = {}
    for first in (True, False):                      # the airframe built for a type comes before stand-ins
        for aid, a in index['airframes'].items():
            for t in a['types']:
                if (t == a['types'][0]) == first:
                    options.setdefault(t, []).append(aid)
    # `types` names the first choice for a type; `typeOptions` lists every airframe that can stand for
    # it, in order: the viewer takes the first one that has the airline's livery (engine variants).
    index['types'] = {t: v[0] for t, v in options.items()}
    index['typeOptions'] = {t: v for t, v in options.items() if len(v) > 1}
    index['airlines'] = AIRLINES
    index['sources'] = {k: {'url': r['url'], 'commit': r['commit'], 'license': r.get('spdx', 'GPL-2.0-or-later')} for k, r in REPOS.items()
                        if any(a['repo'] == k or k in a.get('liveryRepos', {}).values() for a in index['airframes'].values())}
    write_notices(out, args.src, index)
    with open(idx_path, 'w') as f:
        json.dump(index, f, indent=1)
    # Every airline's standard paint on every airframe it flies, where upstream has none
    # (tools/fleet_paint.py), then which aircraft wear a livery of their own.
    import fleet_paint
    fleet_paint.OUT = out
    print('standard airline paint made from other airframes:')
    fleet_paint.run()
    with open(idx_path) as f:
        index = json.load(f)
    index['tails'] = tail_index(index['airframes'])
    total = 0
    for root, _, files in os.walk(out):
        total += sum(os.path.getsize(os.path.join(root, f)) for f in files)
    index['totalBytes'] = total
    with open(idx_path, 'w') as f:
        json.dump(index, f, indent=1)
    print(f'{len(index["tails"])} aircraft with a livery of their own; total {total / 1e6:.1f} MB in {out}')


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
    parts = collect(repo, af['model'], {**GEAR_DOWN, **af.get('props', {})}, lambda n, p: True if args.all else want_model(af, n, p))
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
    full = '/'.join(pt.names)
    if pt.hidden and not (af.get('show') and re.search(af['show'], full, re.I)):
        return False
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
