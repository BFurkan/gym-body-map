"""Draws the muscle figure (front and back) as SVG and writes it to tools/anatomy.json.
Each muscle is a left-side path plus the fibre angle; the right side is mirrored automatically.
Edit FRONT or BACK, run  python tools/anatomy.py , then paste the "front", "back" and "defs"
strings into the two <svg> elements in index.html."""
import re,json
C=110
def mirror(d):
    toks=re.findall(r'[MLQCZz]|-?\d+\.?\d*',d)
    out=[];nums=[]
    def flush():
        for i in range(0,len(nums),2): out.append(f"{2*C-float(nums[i]):g} {nums[i+1]}")
        nums.clear()
    for t in toks:
        if t in 'MLQCZz': flush(); out.append(t)
        else: nums.append(t)
    flush(); return ' '.join(out)
# silhouette (fascia/tendon colour) — left half pieces, mirrored
SIL=[
 'M110 62 L98 62 Q82 70 72 76 Q58 80 54 96 L50 150 Q44 190 44 232 Q48 246 58 244 Q66 210 70 168 L74 128 Q78 170 82 210 L78 228 Q72 280 80 330 Q78 380 86 426 L84 440 L104 444 L104 426 Q108 380 104 334 Q110 300 110 260 Z',
]
HEAD='<ellipse cx="110" cy="38" rx="18" ry="22"/><rect x="101" y="54" width="18" height="12" rx="4"/>'
# muscles: key -> list of (path, fibre angle)
FRONT={
 'traps':[('M98 62 Q90 70 78 77 L98 79 Z',20)],
 'shoulders':[('M78 76 Q60 76 56 94 Q54 112 61 124 Q66 104 84 92 Q84 82 78 76 Z',80)],
 'chest':[('M108 80 L86 80 Q76 86 72 98 Q72 116 86 123 Q100 126 108 120 Z',-20)],
 'biceps':[('M61 124 Q53 142 56 160 Q62 169 68 160 Q73 140 67 122 Z',90)],
 'forearms':[('M55 166 Q46 192 48 222 Q52 232 58 228 Q66 202 67 168 Q62 162 55 166 Z',95)],
 'obliques':[('M81 128 L91 132 L90 142 L80 138 Z',-30),('M79 142 L90 146 L89 156 L78 152 Z',-30),('M80 158 Q76 180 82 196 Q88 206 96 210 L96 160 Q88 154 80 158 Z',60)],
 'abs':[('M98 126 L108 126 L108 146 L98 146 Q96 136 98 126 Z',90),('M98 149 L108 149 L108 168 L98 168 Z',90),('M98 171 L108 171 L108 190 L98 190 Z',90),('M98 193 L108 193 L108 220 Q100 214 98 193 Z',90)],
 'quads':[('M84 224 Q74 252 77 292 Q80 318 90 324 Q88 282 93 238 Z',100),('M94 220 Q87 262 92 310 Q98 320 104 310 Q107 262 101 222 Z',95),('M101 288 Q99 306 104 318 Q110 314 108 298 Z',60)],
 'calves':[('M87 342 Q81 372 86 400 Q90 416 95 418 Q95 380 97 344 Z',95),('M98 344 Q101 380 100 414 L104 414 Q106 380 104 344 Z',95)],
}
BACK={
 'traps':[('M110 58 L98 62 Q88 70 77 77 L98 98 L110 142 Z',30)],
 'shoulders':[('M78 76 Q60 76 56 94 Q54 112 61 124 Q66 104 84 92 Q84 82 78 76 Z',80)],
 'back':[('M80 92 Q92 92 100 106 L94 120 Q82 116 77 104 Z',-15),('M77 110 Q74 142 84 176 Q96 190 108 198 L108 150 Q96 130 82 118 Z',50)],
 'triceps':[('M61 124 Q53 142 56 160 Q63 169 69 160 Q74 140 68 122 Z',90)],
 'forearms':[('M55 166 Q46 192 48 222 Q52 232 58 228 Q66 202 67 168 Q62 162 55 166 Z',95)],
 'lowerback':[('M100 150 Q97 180 101 206 L108 208 L108 152 Z',90)],
 'glutes':[('M84 208 Q77 226 84 246 Q98 258 110 250 L110 212 Q96 204 84 208 Z',-40)],
 'hamstrings':[('M84 256 Q78 288 86 322 Q94 328 98 320 Q98 286 96 258 Z',95),('M98 258 Q103 290 102 322 Q108 320 108 302 Q108 272 106 256 Z',95)],
 'calves':[('M86 338 Q80 362 86 386 Q94 394 98 384 Q98 358 96 338 Z',90),('M98 338 Q104 362 102 386 Q108 382 108 362 Q108 346 104 336 Z',90)],
}
ANG=set()
def view(M):
    s=['<g class="body">']
    for p in SIL: s.append(f'<path d="{p}"/><path d="{mirror(p)}"/>')
    s.append(HEAD+'</g>')
    for k,parts in M.items():
        g=[]
        for d,a in parts:
            md=mirror(d)
            ANG.add(a);ANG.add(-a)
            g.append(f'<path d="{d}"/><path d="{d}" class="f" fill="url(#f{a})"/>')
            g.append(f'<path d="{md}"/><path d="{md}" class="f" fill="url(#f{-a})"/>')
        s.append(f'<g class="m" data-m="{k}">'+''.join(g)+'</g>')
    return ''.join(s)
front=view(FRONT); back=view(BACK)
defs='<defs>'+''.join(f'<pattern id="f{a}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate({a})"><line x1="0" y1="0" x2="0" y2="4" class="fl"/></pattern>' for a in sorted(ANG))+'</defs>'
import pathlib
out=pathlib.Path(__file__).with_name('anatomy.json')
json.dump({'front':front,'back':back,'defs':defs},open(out,'w'),indent=1)
print('wrote',out)
