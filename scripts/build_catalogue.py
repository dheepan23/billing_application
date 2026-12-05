"""Builds src/data/catalogue.json from the prepared Excel catalogue plus Tamil names
transcribed from the PDF (the Excel has no Tamil column; the PDF text layer uses a legacy
font encoding, so Tamil was read from the rendered pages). Run: npm run catalogue [xlsx path]"""
import json, sys, openpyxl

XLSX = sys.argv[1] if len(sys.argv) > 1 else '../crackers_shop_price_catalog_2026.xlsx'

# Tamil names exactly as printed (stem only; the piece-count suffix is copied from the English name).
T = """1|2 3/4" குருவி வெடி
2|3 1/2" லட்சுமி
3|4" லட்சுமி
4|4" லட்சுமி ஸ்பெஷல் லட்சுமி வெடி
5|5" ஸ்பெஷல் வெடி
6|6" ஸ்பெஷல் வெடி பைட்டர்
7|2 சவுண்டு வெடி
8|கோல்டு லட்சுமி
9|சக்கரம் பெரியது
10|சக்கரம் பெரியது
11|சக்கரம் அசோகா
12|சக்கரம் ஸ்பெஷல்
13|சக்கரம் டீலக்ஸ்
14|பூச்சட்டி பெரியது
15|பூச்சட்டி ஸ்பெஷல்
16|பூச்சட்டி அசோகா
17|பூச்சட்டி டீலக்ஸ் கலர்
18|பூச்சட்டி சூப்பர் டீலக்ஸ் கலர்
19|கலர்கோட்டி
20|த்ரி கலர்
21|46 செமீ. சாட்டை
22|120 செமீ சாட்டை
23|7" மேஜிக் பென்சில்
24|10" டீலக்ஸ் பென்சில்
25|அசார்டு கார்டூன்
26|பிக் பாம்
27|ஹைட்ரஜன் பாம்
28|கிங் பாம் 3 பிளே
29|கிளாசிக் 5 பிளே
30|ஜூராசிக் 7 பிளே
31|புல்லட் பாம்
32|கலர் ராக்கெட்
33|ராக்கெட் பாம்
34|.லூனிக் ராக்கெட்
35|3 சவுண்ட் ராக்கெட்
36|28 சோர்சா வெடி
37|28 ஜெயிண்ட் வெடி
38|56 ஜெயிண்ட் வெடி
39|24 டீலக்ஸ் வெடி
40|36 டீலக்ஸ் வெடி
41|சிவப்பு பிஜிலி
42|வரி பிஜிலி
43|100 வாலா சரவெடி
44|200 வாலா சரவெடி
45|300 வாலா சரவெடி
46|1000 வாலா சரவெடி
47|2000 வாலா சரவெடி
48|5000 வாலா சரவெடி
49|7 செமீ. சாதா கம்பி
50|7 செமீ. கலர் கம்பி
51|7 செமீ. பச்சை கம்பி
52|7 செமீ. சிவப்பு கம்பி
53|10 செமீ. சாதா கம்பி
54|10 செமீ. கலர் கம்பி
55|10 செமீ. பச்சை கம்பி
56|10 செமீ. சிவப்பு கம்பி
57|12 செமீ. சாதா கம்பி
58|12 செமீ. கலர் கம்பி
59|12 செமீ. பச்சை கம்பி
60|12 செமீ. சிவப்பு கம்பி
61|15 செமீ. சாதா கம்பி
62|15 செமீ. கலர் கம்பி
63|30 செமீ. சாதா கம்பி
64|30 செமீ. கலர் கம்பி
65|50 செமீ. சாதா கம்பி
66|செவன் ஷாட் (5 பீஸ்)
67|டிஸ்கோ வீல் (5 பீஸ்)
68|சிட் புட்
69|சீதா கீதா
70|சைரன்
71|சோட்டா பேன்சி 5 வகைகள்
72|2" பேன்சி (5 வகை)
73|2 1/2" பேன்சி (5 வகை)
74|3 1/2" பேன்சி (5 வகை)
75|4" பேன்சி (5 வகை)
76|பேக்கிங் 3 பீஸ்
77|டபுள் பால் பேன்சி (4 வகை)
78|5" பேன்சி ஸ்கை சாட்
79|கேன்ட் சாட்
80|ட்ரோன்
81|பீகாக்
82|ஸ்மோக் கலர்புல் (3 பீஸ்)
83|பட்டர் பிளை
84|பீகாக் பெதர் 5 பீஸ்
85|ஸ்கை சாட் 10 பீஸ்
86|மொர்குரி (3 பீஸ்0
87|கோல்டன் ரெயின் 5 பீஸ்
88|குரோர்பதி 2 பீஸ்
89|பேட் & பால்
90|பிளாக் மணி 2 பீஸ்
91|கோல்டன்
92|ஜூனியர் கிரீன்
93|ஹெலிகாப்டர்
94|எமோஜி கிராக்கர்ஸ்
95|லைவ் ஷோபால் R+G கிராக்ளிங்
96|பேப்பர் பாம் சுமால்
97|பேப்பர் பாம் மீடியம்
98|பேப்பர் பிக்
99|பார்ட்டி மேரேஜ்
100|பம்பரம்
101|வெங்காய வெடி
102|லாலி பாப்
103|கூல் கலெக்சன்
104|ஷவர் லிங்கா
105|சிலிண்டர்
106|போட்டோ ப்ளாஸ்
107|வேல்
108|கிதார்
109|கடா
110|கார் (2 பீஸ்)
111|12 சாட்
112|25 சாட் ரைடர்
113|25 சாட் டீலக்ஸ்
114|30 சாட் மல்டி கலர்
115|60 சாட்
116|120 சாட்
117|240 சாட்
118|சூப்பர் டீலக்ஸ் மேட்ச்
119|கிளாசிக் மேட்ச்
120|மெகா விஜபி மேட்ச்
121|ரோல் கேப்
122|பாம்பு மாத்திரை பெரியது"""
tamil = {int(a): b for a, b in (l.split('|', 1) for l in T.splitlines())}
assert len(tamil) == 122

# Items needing manual verification, with the reason shown to the shop owner.
REVIEW = {
  101: "Printed unit is '50 BOX' (unusual). Preserved as printed - confirm the intended meaning.",
  72: "English name says 6 varieties; the printed Tamil name says 5 (வகை). Both kept as printed - confirm.",
  73: "English name says 6 varieties; the printed Tamil name says 5 (வகை). Both kept as printed - confirm.",
  74: "English name says 6 varieties; the printed Tamil name says 5 (வகை). Both kept as printed - confirm.",
  75: "English name says 6 varieties; the printed Tamil name says 5 (வகை). Both kept as printed - confirm.",
  86: "Printed Tamil name has a stray '0' where ')' is expected. Preserved as printed.",
}

wb = openpyxl.load_workbook(XLSX, data_only=True)
out = []
for sn, cat, name, rate, unit, page, note in wb['Products'].iter_rows(min_row=2, values_only=True):
    t = tamil[sn]
    if ' - ' in name:                      # e.g. "Ground Chakakar Big - 25 Pcs"
        t = f"{t} - {name.split(' - ', 1)[1]}"
    out.append(dict(sourceSerial=sn, category=cat, name=name, tamilName=t, price=float(rate),
                    unit=unit, sourcePage=page, needsReview=sn in REVIEW,
                    reviewNote=REVIEW.get(sn) or (note or '')))
for name, rate, unit, note in wb['Combo Packs'].iter_rows(min_row=2, values_only=True):
    out.append(dict(sourceSerial=None, category='COMBO PACKS', name=name, tamilName='', price=float(rate),
                    unit=unit, sourcePage=5, needsReview=False,
                    reviewNote='Independent product. The price list does not state the contents; none were assumed.'))
assert len(out) == 125
json.dump(out, open('src/data/catalogue.json', 'w'), ensure_ascii=False, indent=1)
print('wrote', len(out), 'items')
