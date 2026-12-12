# Detailed aircraft models

The files in this folder are conversions of aircraft made by the [FlightGear](https://www.flightgear.org) flight simulator community. They are **not** covered by the licence of the rest of Tarmac.

- **Licence:** GNU General Public License, version 2 or (at your option) any later version (GPL-2.0-or-later), the licence FlightGear aircraft are published under, except where a source below names another version (the Boeing 767-300 is under version 3). The exact wording of each upstream licence file is noted below, and the files themselves are copied into `licenses/`.
- **Derived works:** every `.bin` geometry file and every `.jpg` texture here is derived from the upstream models and liveries named below and is distributed under the same licence. If you pass these files on, keep this notice and the `licenses/` folder with them.
- **Source and converter:** the upstream repositories at the commits listed below are the source. The conversion is done by `tools/fg_models.py` in the Tarmac source, which records what it keeps and drops for each airframe (exterior only, gear down, flaps up, doors closed; textures downsized to JPEG). It also paints over the registration that many liveries carry, so that the viewer can write each aircraft's own; a copy of the converter is published next to these files.
- **Liveries carried between airframes:** where an airline has no upstream livery for an airframe it flies, `tools/fleet_paint.py` (also published next to these files) paints one by carrying the airline's upstream livery over from another airframe: the files named `*-made-*.jpg`, which `index.json` lists under `made` with the airframe they were taken from. They are derived from that livery and the target airframe's neutral one.
- **No warranty.** Not for navigation or any operational use.
- Airline names and logos on the liveries are trademarks of their owners and appear only because the upstream liveries depict real aircraft. No affiliation or endorsement is implied.

## Sources

### IDG A32X (Airbus A320 family)

- Repository: <https://github.com/Bombbird2001/A320Family>
- Commit: `f30d0f9c5d35072f1ffa0a45cd0dadcc3fe4a9e3`
- Authors, as credited upstream: it0uchpods Design Group: Joshua Davidson (it0uchpods), Jonathan Redpath (legoboyvdlp), Thorsten Herrmann (TH-555), and the contributors to the repository.
- Licence: GPL-2.0-or-later. Upstream LICENSE is the GNU GPL version 2. Copy in `licenses/a320/`.
- Converted files:
  - `a320.bin` Airbus A320-200, for ICAO types A320; liveries: neutral default, AAL, ACA, AFR, AVA, BAW, DAL, DLH, EIN, FFT, JBU, N220FR, N221FR, N227FR, N475UA, N531JL, N569JB, N655JB, N764JB, N958JB, NKS, SWR, UAL (from naviat-dev), VOI (textures in `a320/`)
  - `a319.bin` Airbus A319-100, for ICAO types A319; liveries: neutral default, AAL, ACA, AFR, BAW, DAL, DLH, FFT, N742PS, N744P, N745VJ, N838AW, N905FR, N954FR, NKS, UAL (from naviat-dev), VOI (textures in `a320/`)
  - `a321.bin` Airbus A321-200, for ICAO types A321; liveries: neutral default, AAL, ACA, AFR, BAW, DAL (from naviat-dev), DLH, EIN, FFT, IBE, JBU, N578UW, NKS, THY (textures in `a320/`)
  - `a20n.bin` Airbus A320neo, for ICAO types A20N; liveries: neutral default, AAL, ACA, AFR, AVA, BAW, DAL, DLH, FFT, JBU, NKS, SAS, TAP, UAL (from naviat-dev), VOI (textures in `a320/`)
  - `a21n.bin` Airbus A321neo, for ICAO types A21N; liveries: neutral default, AAL (from naviat-dev), ACA, AFR, ASA, BAW, DAL (from naviat-dev), DLH, EIN, FFT, HAL, IBE, JBU, NKS, SAS, SWR, TAP, THY, UAL, VOI (textures in `a320/`)

### IDG A33X (Airbus A330)

- Repository: <https://github.com/FGDATA/IDG-A33X>
- Commit: `1956d9b49272e510295949c8bf63b3f4bcd1c572`
- Authors, as credited upstream: it0uchpods Design Group: Joshua Davidson (it0uchpods), Jonathan Redpath (legoboyvdlp), Thorsten Herrmann (TH-555), and the contributors to the repository.
- Licence: GPL-2.0-or-later. Upstream LICENSE is the GNU GPL version 2. Copy in `licenses/a330/`.
- Converted files:
  - `a332pw.bin` Airbus A330-200 (Pratt & Whitney), for ICAO types A332, A338; liveries: neutral default, AUA, BEL, DAL, TAP (textures in `a330/`)
  - `a332rr.bin` Airbus A330-200 (Rolls-Royce), for ICAO types A332, A338; liveries: neutral default, AAL, AVA, CCA, CES, ETD, FJI, HAL, TSC (textures in `a330/`)
  - `a332ge.bin` Airbus A330-200 (General Electric), for ICAO types A332, A338; liveries: neutral default, AFR, EIN, EVA, IBE, KLM, QFA, QTR, THY (textures in `a330/`)
  - `a333pw.bin` Airbus A330-300 (Pratt & Whitney), for ICAO types A333, A339; liveries: neutral default, AAR, DAL, EVA, KAL, TAP, THA (textures in `a330/`)
  - `a333rr.bin` Airbus A330-300 (Rolls-Royce), for ICAO types A333, A339; liveries: neutral default, ACA, CPA, CSN, DLH, SAS, SIA, SWR, VIR (textures in `a330/`)
  - `a333ge.bin` Airbus A330-300 (General Electric), for ICAO types A333, A339; liveries: neutral default, CAL, EIN, FIN, IBE, KLM, PAL, QFA, QTR, THY (textures in `a330/`)

### Airbus A350 XWB

- Repository: <https://github.com/FGMEMBERS/A350XWB>
- Commit: `04da937ab1ba0b07dabfd71d91aa33eb38316b90`
- Authors, as credited upstream: Sbyx, Jormappapa and others.
- Licence: GPL-2.0-or-later. Upstream README: "Released under GPL2+". Copy in `licenses/a350/`.
- Converted files:
  - `a359.bin` Airbus A350-900, for ICAO types A359, A35K; liveries: neutral default, AAR (from Pilot2938), AFR (from naviat-dev), AIC, BAW, CAL (from naviat-dev), CPA (from naviat-dev), DAL (from naviat-dev), DLH (from Pilot2938), ETD, ETH (from naviat-dev), FIN (from naviat-dev), IBE, JAL (from naviat-dev), PAL, QTR (from naviat-dev), SAS, SIA (from naviat-dev), THY (from naviat-dev), VIR (textures in `a350/`)

### Boeing 717-200

- Repository: <https://github.com/FGMEMBERS/717>
- Commit: `5232761c52ca3673b055ecbdd0474c1bcb466e42`
- Authors, as credited upstream: Skyop and Gary Neely (adapted from Gary Neely's MD-81 with his permission).
- Licence: GPL-2.0-or-later. Upstream README: "licensed under the GNU GPL2"; it also asks anyone adapting the model to ask Gary Neely for permission. Copy in `licenses/b717/`.
- Converted files:
  - `b712.bin` Boeing 717-200, for ICAO types B712; liveries: neutral default, DAL (from naviat-dev), HAL (textures in `b717/`)

### Boeing 737-800YV

- Repository: <https://github.com/YV3399/737-800YV>
- Commit: `9d967d89dd2ee0ae1bf01d00c49839a574aa9da5`
- Authors, as credited upstream: YV3399 and contributors. Upstream THANKS credits D-ECHO, Omega13a (most of the liveries), ACJZA, David Culp, Syd Adams, Innis Cunningham (3D), Michael Soitanen, KJ7NLL, pakistan-1, Kaito, CaptB, Diego Kzañaz, Fil0s0v, japanair772 and others.
- Licence: GPL-2.0-or-later. Upstream LICENSE is the GNU GPL version 2. Copy in `licenses/b738/`.
- Converted files:
  - `b738.bin` Boeing 737-800, for ICAO types B738, B737, B739, B38M, B39M; liveries: neutral default, AAL, ACA, AFR, AMX, ASA, BAW, C-GAWS, C-GWSZ, CMP, DAL, DLH, KLM, N3755D, N560AS, N76516, N8642E, N905NN, N916NN, N917NN, SCX, SWA, UAL, WJA (textures in `b738/`)

### Boeing 757-200

- Repository: <https://github.com/FGMEMBERS/757-200>
- Commit: `873a9a12ec1a2451ece37dff3bc1fbc888615042`
- Authors, as credited upstream: Liam Gathercole, Skyop and Isaias Prestes (original 757-200); Juuso Tapaninen (exterior and cockpit rework); John Williams (variants, systems, additional models); winglets by evaair214; livery authors as listed in upstream AUTHORS.
- Licence: GPL-2.0-or-later. Upstream LICENSE: "either version 2 of the License, or any later version". Copy in `licenses/b757/`.
- Converted files:
  - `b752.bin` Boeing 757-200, for ICAO types B752, B753; liveries: neutral default, AAL (from Pilot2938), BAW, DAL (from Pilot2938), FDX, ICE (from Pilot2938), N174AA (from Pilot2938), N604AA (from Pilot2938), N757AF, UAL (from Pilot2938), UPS (textures in `b757/`)

### Boeing 767-300

- Repository: <https://github.com/dogsaysmoo/767-300>
- Commit: `bc582834f42d8853e1dc1fc1ad12c147bf611e6f`
- Authors, as credited upstream: Liam Gathercole and Isaias V. Prestes (model, animations), Juuso Tapaninen (cockpit), John Williams (FDM, systems); see upstream Thanks.txt for livery and other credits.
- Licence: GPL-3.0. Upstream LICENCE is the GNU GPL version 3, so these files are under version 3. Copy in `licenses/b767/`.
- Converted files:
  - `b763.bin` Boeing 767-300, for ICAO types B763, B764; liveries: neutral default, ACA, AFR, ANZ, BAW, DAL, FDX (from naviat-dev), ICE (from naviat-dev), JAL, KLM, UAL (from naviat-dev), UPS (from naviat-dev) (textures in `b767/`)

### Boeing 777 (777-VMD)

- Repository: <https://github.com/franck-vmd/Boeing-777-Flightgear>
- Commit: `cfa61378d1210a33e0520d4459d0baf1cf1511f5`
- Authors, as credited upstream: Franck VMD (3D models, UV mapping, liveries), building on the earlier FlightGear 777 by Syd Adams, Justin Smithies, Karla, Wojciech Kaczmarski, Leszek Tejwan, Joshua Davidson and Jonathan Redpath.
- Licence: GPL-2.0-or-later. Upstream LICENSE is the GNU GPL version 2. Copy in `licenses/b777/`.
- Converted files:
  - `b77w.bin` Boeing 777-300ER, for ICAO types B77W; liveries: neutral default, AAL, ACA, AFR, AIC, ANZ, BAW, CAL, CPA, ETD, ETH, EVA, JAL, KAL, KLM, PAL, QTR, SIA, SWR, TAM, THY, UAE, UAL (textures in `b777/`)
  - `b772.bin` Boeing 777-200ER, for ICAO types B772, B77L; liveries: neutral default, AAL, ACA, AFR, ANZ, BAW, CAL, KLM, UAE, UAL (textures in `b777/`)
  - `b77f.bin` Boeing 777F, for ICAO types B77F, B77L; liveries: neutral default, FDX (textures in `b777/`)

### Boeing 787-9

- Repository: <https://github.com/FGMEMBERS/787-9>
- Commit: `f58fce9fa08517f2fb1c19fc39bbb11773d4473c`
- Authors, as credited upstream: Jonathan Redpath (787-9 conversion, 3D), "MSA-S23", "evaair", "gabrielyv"; original 787-8 by Omega95, Redneck, Jentron, Joshua W (model) and the others listed in upstream Authors-of-the-787-8.txt.
- Licence: GPL-2.0-or-later. Upstream LICENSE and COPYING are the GNU GPL version 2. Copy in `licenses/b787/`.
- Converted files:
  - `b789.bin` Boeing 787-9, for ICAO types B789, B788, B78X; liveries: neutral default, ACA, ANZ, BAW, DAL, JAL, KLM, QFA, UAL (textures in `b787/`)

### Boeing 787 family

- Repository: <https://github.com/IskenderWang/787-family>
- Commit: `02626b5b659d89b9399943ee167bbb0b46f0c871`
- Authors, as credited upstream: IskenderWang, Marsdolphin, Pilot2938, Nicolás Castellán, Naviat and the 787-8 authors listed in upstream Authors.md.
- Licence: GPL-2.0-or-later. Upstream LICENSE is the GNU GPL version 2. Copy in `licenses/b787f/`.
- Converted files:
  - `b789x.bin` Boeing 787-9 (GEnx), for ICAO types B789; liveries: neutral default, AFR, AMX, ASA, DLH, ETD, EVA, HAL, KAL, KLM, N38950 (from naviat-dev), QTR, THY, UAL (from naviat-dev), VIR, WJA (textures in `b787f/`)
  - `b788x.bin` Boeing 787-8 (GEnx), for ICAO types B788, B789; liveries: neutral default, AAL, ACA, AIC, AMX, AVA, QTR, UAL (from naviat-dev) (textures in `b787f/`)
  - `b78xx.bin` Boeing 787-10 (GEnx), for ICAO types B78X; liveries: neutral default, ETD, EVA, KLM, N14001 (from naviat-dev), SIA, UAL (from naviat-dev) (textures in `b787f/`)

### Bombardier CRJ700 family

- Repository: <https://github.com/FGMEMBERS/CRJ700-family>
- Commit: `4862db2fe6e4ebab817ccf387c63f847bcf49c5a`
- Authors, as credited upstream: Ryan Miller (3D model and flight model). Liveries and models also by "Zbyszek", "SP-LEC", "07-BUT", Roland Hader ("Quix0r"), Robert Maheu and Thomas Ito-haigh; thanks to Emilian Huminiuc, Vivian Meazza and Syd Adams.
- Licence: GPL-2.0-or-later. Upstream LICENSE: "All models, textures, markup and scripts licensed under the GNU General Public License, version 2 or above." Copy in `licenses/crj/`.
- Converted files:
  - `crj7.bin` Bombardier CRJ700, for ICAO types CRJ7; liveries: neutral default, AAL, BAW, DAL, UAL (textures in `crj/`)
  - `crj9.bin` Bombardier CRJ900, for ICAO types CRJ9; liveries: neutral default, AAL, ACA, DAL, SKW (textures in `crj/`)

### Bombardier CSeries (Airbus A220)

- Repository: <https://github.com/GodBoyBr/CSeries>
- Commit: `867b3cc7bb062e1f2634aeb3abb3aea99374f641`
- Authors, as credited upstream: ACJZA, Joshua Davidson (Octal450), Jonathan Redpath, D-ECHO, Pakistan-1, Gabriel Hernandez, Wesley Ou (C-FWES).
- Licence: GPL-2.0-or-later. Upstream README: "License: GPL2+". Copy in `licenses/cs/`.
- Converted files:
  - `bcs1.bin` Airbus A220-100, for ICAO types BCS1, BCS3; liveries: neutral default, ACA, DAL, JBU, SWR (textures in `cs/`)

### Embraer E-jet family

- Repository: <https://github.com/FGMEMBERS/E-jet-family>
- Commit: `45be9f83c479c5df6a03b117513aae740ffe9cc3`
- Authors, as credited upstream: Narendran Muraleedharan. Upstream Thanks.txt credits Skyop, HanselVB, AndersG, Brandano, Geir, the livery team (James, Tristan, Chris) and Jonathan.
- Licence: GPL-2.0-or-later. Upstream License.txt is the GNU GPL version 2. Copy in `licenses/ejet/`.
- Converted files:
  - `e170.bin` Embraer 170, for ICAO types E170; liveries: neutral default, AAL, AFR, BAW, DAL, FFT, UAL (textures in `ejet/`)
  - `e175.bin` Embraer 175, for ICAO types E75L, E75S, E175; liveries: neutral default, AAL, ACA, ASA, DAL, UAL (textures in `ejet/`)
  - `e190.bin` Embraer 190, for ICAO types E190, E195; liveries: neutral default, AAL, ACA, AFR, DLH, JBU, KLM, N178JB, N265JB, N274JB (textures in `ejet/`)

### FG-Liveries by naviat-dev (liveries only)

- Repository: <https://github.com/naviat-dev/FG-Liveries>
- Commit: `eae9eaf1d079afd4a558ad115209d25cf9346205`
- Author, as credited upstream: naviat-dev.
- Licence: GPL-2.0-or-later. Upstream LICENSE is the GNU GPL version 2. Copy in `licenses/nav/`.
- Liveries used, painted for the models above:
  - Airbus A320-200 (`a320.bin`): UAL
  - Airbus A319-100 (`a319.bin`): UAL
  - Airbus A321-200 (`a321.bin`): DAL
  - Airbus A320neo (`a20n.bin`): UAL
  - Airbus A321neo (`a21n.bin`): AAL, DAL
  - Boeing 717-200 (`b712.bin`): DAL
  - Boeing 767-300 (`b763.bin`): FDX, ICE, UAL, UPS
  - Airbus A350-900 (`a359.bin`): AFR, CAL, CPA, DAL, ETH, FIN, JAL, QTR, SIA, THY
  - Boeing 787-9 (GEnx) (`b789x.bin`): N38950, UAL
  - Boeing 787-8 (GEnx) (`b788x.bin`): UAL
  - Boeing 787-10 (GEnx) (`b78xx.bin`): N14001, UAL

### FG-liveries by Pilot2938 (liveries only)

- Repository: <https://github.com/Pilot2938/Pilot2938-FG-liveries>
- Commit: `2edd25282b93a3a2d2d155864aecc2b781e75ad3`
- Author, as credited upstream: Pilot2938.
- Licence: GPL-2.0-or-later. Upstream LICENSE is the GNU GPL version 2. Copy in `licenses/p2938/`.
- Liveries used, painted for the models above:
  - Boeing 757-200 (`b752.bin`): AAL, DAL, ICE, N174AA, N604AA, UAL
  - Airbus A350-900 (`a359.bin`): AAR, DLH
