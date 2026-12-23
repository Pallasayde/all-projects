# Generates balance.json (v3) next to this script. Edit numbers here, then rerun:  python make_balance.py
import json, os
B = {"version": 3}
B["exploration"] = {"baseSpeed": 4, "dharmaPerM2": 0.125, "offlineRateBase": 0.25, "eventSpeedExponent": 0.5}
# Each step into a realm's worlds multiplies size and gains by that realm's growth.
B["worlds"] = {"baseSize": 1.2e7,
  "realms": [{"id": "earth", "name": "Earth", "count": 1, "sizeGrowth": 1, "multGrowth": 1},
             {"id": "space", "name": "Space", "count": 9, "sizeGrowth": 2.5, "multGrowth": 3},
             {"id": "astral", "name": "Astral", "count": 99, "sizeGrowth": 1.5, "multGrowth": 1.6},
             {"id": "divine", "name": "Divine", "count": 999, "sizeGrowth": 1.15, "multGrowth": 1.2, "requiresKarma": 0}]}
B["events"] = {"baseInterval": 10, "basePrajna": 4, "travelSeconds": 5.5, "defaultCatchRate": 0.8}
B["karma"] = {"lossPerM2": 1e5, "lossPerPrajna": 2500}
names = [("Root","Muladhara"),("Sacral","Svadhisthana"),("Solar Plexus","Manipura"),("Heart","Anahata"),("Throat","Vishuddha"),("Third Eye","Ajna"),("Crown","Sahasrara")]
B["chakras"] = [{"name": n, "sanskrit": s, "cost": 1800 * 120**k} for k, (n, s) in enumerate(names)]
B["bar"] = {"fillBoostPerSquare": 1.3, "lapBoost": 1, "lapCostMult": 1e6, "lapSiddhiMult": 3}
B["reincarnation"] = {"shaktiScale": 1, "shaktiExponent": 0.3, "siddhiPerChakra": [1, 2, 4, 8, 16, 32, 64]}

# ---- flag shops: additive upgrades only (Dharma, reset every life)
B["shops"] = [
 {"id":"red","stat":"passion","statName":"Passion","syllable":"ह्रीः","effect":"Prajna per observation",
  "upgrades":[{"id":"passion1","name":"Open Heart","add":0.25,"baseCost":8,"growth":1.5}]},
 {"id":"green","stat":"volition","statName":"Volition","syllable":"अ","effect":"Exploration speed and how often events appear",
  "upgrades":[{"id":"volition1","name":"Light Body","add":0.2,"baseCost":5,"growth":1.45}]},
 {"id":"yellow","stat":"sensation","statName":"Sensation","syllable":"त्रं","effect":"How much each Prajna fills the chakra bar",
  "upgrades":[{"id":"sensation1","name":"Subtle Senses","add":0.25,"baseCost":12,"growth":1.55},
              {"id":"shaktiConv1","name":"Fertile Ground","affects":"shaktiConv","add":0.2,"baseCost":150,"growth":3.5,"desc":"Shakti at your next reincarnation"}]},
 {"id":"blue","stat":"perception","statName":"Perception","syllable":"हूँ","effect":"Dharma earned per m² explored",
  "upgrades":[{"id":"perception1","name":"Clear Sight","add":0.25,"baseCost":6,"growth":1.45},
              {"id":"siddhiConv1","name":"Clear Seeing","affects":"siddhiConv","add":0.2,"baseCost":200,"growth":3.5,"desc":"Siddhi at your next reincarnation"}]},
 {"id":"white","stat":"selflessness","statName":"Selflessness","syllable":"ॐ","effect":"Divides the Karma you lose",
  "upgrades":[{"id":"selfless1","name":"Quiet Ego","add":0.02,"baseCost":30,"growth":1.6}]},
]

# ---- Shakti wheel. Spokes by compass point; the north spoke leads to the spine.
W = []
W.append({"id":"w_hub","pos":"hub","name":"Stillness","kind":"offlineRate","add":0.075,"max":10,"baseCost":2,"growth":2.2,
          "desc":"Offline gains, as a share of your online rate"})
statSpokes = [("w","passion","Passion","#e0523f"),("sw","volition","Volition","#5ad62a"),("s","sensation","Sensation","#e2dd2b"),
              ("se","perception","Perception","#239fdc"),("e","selflessness","Selflessness","#c4c4c4")]
for pos, st, nm, col in statSpokes:
    if st == "selflessness":
        W.append({"id":"w_"+st,"pos":pos,"ring":1,"name":"Deep "+nm,"kind":"selflessAdd","add":0.5,"max":5,"baseCost":2,"growth":4.5,"color":col,
                  "desc":"Selflessness, which divides Karma losses"})
        W.append({"id":"w_"+st+"2","pos":pos,"ring":2,"name":"Humble Flag","kind":"flagBoost","target":"selfless1","add":0.005,"baseCost":20,"growth":2.5,"color":col,
                  "desc":"Extra Selflessness from each white-flag level"})
    else:
        W.append({"id":"w_"+st,"pos":pos,"ring":1,"name":"Great "+nm,"kind":"statMult","stat":st,"mult":2,"max":5,"baseCost":1,"growth":4.5,"color":col,
                  "desc":"Multiplies "+nm})
        W.append({"id":"w_"+st+"2","pos":pos,"ring":2,"name":nm+" Flag","kind":"flagBoost","target":st+"1","add":0.05,"baseCost":10,"growth":2.5,"color":col,
                  "desc":"Extra "+nm+" from each flag level"})
W.append({"id":"w_fertile","pos":"nw","ring":1,"name":"Fertile Ground","kind":"shaktiConv","mult":1.25,"max":5,"baseCost":3,"growth":4,"color":"#a7a11d","desc":"Shakti from unspent Prajna"})
W.append({"id":"w_fertile2","pos":"nw","ring":2,"name":"Fertile Flag","kind":"flagBoost","target":"shaktiConv1","add":0.05,"baseCost":25,"growth":2.6,"color":"#a7a11d","desc":"Extra Shakti from each yellow-flag Fertile Ground level"})
W.append({"id":"w_clear","pos":"ne","ring":1,"name":"Clear Seeing","kind":"siddhiConvAll","mult":1.25,"max":5,"baseCost":3,"growth":4,"color":"#1d77a8","desc":"Siddhi from every chakra"})
W.append({"id":"w_clear2","pos":"ne","ring":2,"name":"Seeing Flag","kind":"flagBoost","target":"siddhiConv1","add":0.05,"baseCost":25,"growth":2.6,"color":"#1d77a8","desc":"Extra Siddhi from each blue-flag Clear Seeing level"})
B["shaktiTree"] = W

# ---- Siddhi spine: one row per chakra. Left = ida (away), right = pingala (playing).
S = []
def node(id, row, slot, name, kind, desc, **k):
    d = {"id": id, "row": row, "slot": slot, "name": name, "kind": kind, "desc": desc}; d.update(k); S.append(d)
for r, (n, _) in enumerate(names):
    node(f"sp_c{r}", r, "c", f"{n} Siddhi", "siddhiConv", f"Siddhi from a full {n} chakra", chakra=r, mult=1.25, max=8, baseCost=2 + 2*r, growth=2.6)
lt = [ # left tan (away)
 ("l_dream","Dream Witness","offlinePrajna","Observe events while away, as a share of your online rate",dict(add=0.05,max=10,baseCost=3,growth=2.2)),
 ("l_inherit","Inheritance","startDharma","Dharma at the start of each life",dict(value=200,valueMult=6,max=5,baseCost=4,growth=2.5)),
 ("l_gift","Pilgrim's Gift","worldGift","Prajna when you finish exploring a world, in events' worth",dict(value=5,valueMult=2,max=5,baseCost=6,growth=2.5)),
 ("l_kindle","Kindled Shakti","shaktiConv","Shakti from unspent Prajna",dict(mult=1.2,max=5,baseCost=10,growth=3)),
 ("l_roots","Deep Roots","deepRoots","How strongly each world multiplies Dharma",dict(add=0.04,max=5,baseCost=16,growth=3)),
 ("l_oldsoul","Old Soul","startWorld","Start each life further out",dict(add=1,max=5,baseCost=30,growth=3)),
 ("l_longdream","Long Dream","offlinePrajnaMult","Prajna observed while away",dict(mult=1.5,max=5,baseCost=60,growth=3)),
]
rt = [ # right tan (playing)
 ("r_pace","Pilgrim's Pace","dharmaOnline","Dharma while playing",dict(mult=1.3,max=5,baseCost=2,growth=2.2)),
 ("r_twin","Twin Visions","doubleEvent","Chance an observed event counts twice",dict(add=0.08,max=5,baseCost=4,growth=2.5)),
 ("r_eager","Eager Eye","eventRate","How often events appear",dict(mult=1.1,max=5,baseCost=6,growth=2.5)),
 ("r_momentum","Momentum","momentum","Prajna per event, for each full chakra square this life",dict(add=0.05,max=5,baseCost=10,growth=3)),
 ("r_open","Open Hand","prajnaMult","Prajna per event",dict(mult=1.3,max=5,baseCost=16,growth=3)),
 ("r_wide","Wide Sight","dharmaAll","Dharma, playing or away",dict(mult=1.3,max=5,baseCost=30,growth=3)),
 ("r_wheel","Turning Wheel","lapSiddhi","Siddhi multiplier for each lap of the bar",dict(add=0.5,max=5,baseCost=60,growth=3)),
]
lb = [ # left blue Karma (exploring and away)
 ("kl_rest","Rest","karmaOffline","Karma per minute away",dict(value=200,valueMult=2,baseCost=1,growth=2)),
 ("kl_devotion","Devotion","karmaChakra","Karma per chakra square filled",dict(value=1e5,valueMult=3,baseCost=3,growth=2.2)),
 ("kl_rest2","Deep Rest","karmaOffline","Karma per minute away",dict(value=5e4,valueMult=2,baseCost=8,growth=2.2)),
 ("kl_effort","Right Effort","karmaM2","Karma per m² explored",dict(value=20,valueMult=1.6,baseCost=12,growth=2.8)),
 ("kl_effort2","Right Effort II","karmaM2","Karma per m² explored",dict(value=200,valueMult=1.6,baseCost=40,growth=2.8)),
 ("kl_devotion2","Great Devotion","karmaChakra","Karma per chakra square filled",dict(value=1e9,valueMult=3,baseCost=80,growth=2.5)),
 ("kl_effort3","Right Effort III","karmaM2","Karma per m² explored",dict(value=2000,valueMult=1.6,baseCost=200,growth=2.8)),
]
rb = [ # right blue Karma (playing)
 ("kr_presence","Presence","karmaOnline","Karma per minute playing",dict(value=2000,valueMult=2,baseCost=1,growth=2)),
 ("kr_kind","Kindness","karmaObs","Karma per event observed",dict(value=500,valueMult=2,baseCost=3,growth=2)),
 ("kr_kind2","Great Kindness","karmaObs","Karma per event observed",dict(value=1e5,valueMult=2,baseCost=8,growth=2.2)),
 ("kr_mind","Right Mindfulness","karmaPrajna","Karma per Prajna gained",dict(value=0.5,valueMult=1.6,baseCost=12,growth=2.8)),
 ("kr_mind2","Right Mindfulness II","karmaPrajna","Karma per Prajna gained",dict(value=5,valueMult=1.6,baseCost=40,growth=2.8)),
 ("kr_presence2","Great Presence","karmaOnline","Karma per minute playing",dict(value=1e7,valueMult=2,baseCost=80,growth=2.5)),
 ("kr_mind3","Right Mindfulness III","karmaPrajna","Karma per Prajna gained",dict(value=50,valueMult=1.6,baseCost=200,growth=2.8)),
]
for r in range(7):
    for slot, lst in (("lt", lt), ("rt", rt), ("lb", lb), ("rb", rb)):
        id_, nm, kind, desc, kw = lst[r]; node(id_, r, slot, nm, kind, desc, **kw)
B["siddhiTree"] = S

# ---- Karma lotus: 40 nodes on a 5/8 Fibonacci spiral. Node i opens when node i-5 or i-8 has a level.
L = []
def lot(name, kind, desc, **k):
    d = {"id": "lo%d" % len(L), "name": name, "kind": kind, "desc": desc}; d.update(k); L.append(d)
for st, nm in [("passion","Passion"),("volition","Volition"),("sensation","Sensation"),("perception","Perception")]:
    lot("Eternal " + nm, "statMult", "Multiplies " + nm + ", forever", stat=st, mult=1.5, max=5)
lot("Eternal Selflessness", "selflessAdd", "Selflessness, which divides Karma losses", add=0.5, max=5)
cycle = [
 ("Merit", "goodKarma", "All good Karma", dict(mult=1.25)),
 ("Abundance", "dharmaAll", "Dharma, playing or away", dict(mult=1.5)),
 ("Insight", "prajnaMult", "Prajna per event", dict(mult=1.5)),
 ("Strength", "shaktiConv", "Shakti from unspent Prajna", dict(mult=1.25)),
 ("Attainment", "siddhiConvAll", "Siddhi from every chakra", dict(mult=1.25)),
 ("Wakefulness", "offlineRate", "Offline gains, as a share of your online rate", dict(add=0.05)),
 ("Seed of Shakti", "startShakti", "Shakti at the start of each cycle", dict(value=20, valueMult=4)),
 ("Seed of Siddhi", "startSiddhi", "Siddhi at the start of each cycle", dict(value=10, valueMult=4)),
 ("Swift Bar", "chakraCost", "Prajna needed to fill each chakra", dict(mult=0.8)),
 ("Light Purse", "flagCost", "Cost of flag upgrades", dict(mult=0.85)),
 ("Wheel of Return", "lapSiddhi", "Siddhi multiplier for each lap of the bar", dict(add=0.5)),
 ("Many Visions", "eventRate", "How often events appear", dict(mult=1.1)),
 ("Gentle Tread", "selflessAdd", "Selflessness, which divides Karma losses", dict(add=0.25)),
 ("Old Soul", "startWorld", "Start each life further out", dict(add=1)),
 ("Remembrance", "keepFlags", "Flag upgrade levels kept at reincarnation", dict(add=0.05)),
]
i = 0
while len(L) < 40:
    nm, kind, desc, kw = cycle[i % len(cycle)]; tier = i // len(cycle)
    kw = dict(kw)
    if tier: nm = nm + " " + "I" * (tier + 1)
    lot(nm, kind, desc, **kw); i += 1
for n, d in enumerate(L):
    ring = n // 5
    d["baseCost"] = 1e3 * (8 ** ring)          # Karma; scaled at runtime by lotusCostScale
    d["growth"] = 3
    if "max" not in d:
        if d["kind"] in ("offlineRate",): d["max"] = 5
        elif d["kind"] in ("startWorld", "keepFlags"): d["max"] = 5
        elif n < 32: d["max"] = 5
B["lotusTree"] = L
B["ascension"] = {"lotusCostScale": 1e12}
B["bot"] = {"onlineHoursPerLife": 1, "offlineHoursPerLife": 23}
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "balance.json")
json.dump(B, open(out, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
print(len(W), "wheel", len(S), "spine", len(L), "lotus ->", out)
