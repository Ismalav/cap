# Assemble des captures côte à côte : python scripts/planche.py sortie largeur a b c
import sys
from PIL import Image
o,w,*n=sys.argv[1:]; w=int(w)
im=[Image.open(f"captures/{x}.png").convert("RGB") for x in n]
im=[i.resize((w,int(i.height*w/i.width))) for i in im]
r=Image.new("RGB",(w*len(im)+8*(len(im)-1),max(i.height for i in im)),"#888")
for k,i in enumerate(im): r.paste(i,(k*(w+8),0))
r.save(f"captures/{o}.png")
