"""Build the original Ergos display font (square 5x7 glyph grid).
Requires fonttools. The runtime uses the committed WOFF, not Python.
Normal long text uses the device's system font, not this display face.
"""
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

patterns = {
    "A":"01110 11011 10001 10001 11111 10001 10001",
    "B":"11110 10001 10001 11110 10001 10001 11110",
    "C":"01111 11000 10000 10000 10000 11000 01111",
    "D":"11110 10011 10001 10001 10001 10011 11110",
    "E":"11111 10000 10000 11110 10000 10000 11111",
    "F":"11111 10000 10000 11110 10000 10000 10000",
    "G":"01111 11000 10000 10111 10001 11001 01111",
    "H":"10001 10001 10001 11111 10001 10001 10001",
    "I":"111 010 010 010 010 010 111",
    "J":"00111 00010 00010 00010 00010 10010 01100",
    "K":"10001 10011 10110 11100 10110 10011 10001",
    "L":"10000 10000 10000 10000 10000 10000 11111",
    "M":"10001 11011 11111 10101 10001 10001 10001",
    "N":"10001 11001 11001 10101 10011 10011 10001",
    "O":"01110 11011 10001 10001 10001 11011 01110",
    "P":"11110 10011 10001 10011 11110 10000 10000",
    "Q":"01110 11011 10001 10001 10101 11011 01111",
    "R":"11110 10011 10001 10011 11110 10011 10001",
    "S":"01111 10000 10000 01110 00001 00001 11110",
    "T":"11111 00100 00100 00100 00100 00100 00100",
    "U":"10001 10001 10001 10001 10001 11011 01110",
    "V":"10001 10001 10001 10001 10001 01010 00100",
    "W":"10001 10001 10001 10101 11111 11011 10001",
    "X":"10001 10001 01010 00100 01010 10001 10001",
    "Y":"10001 10001 01010 00100 00100 00100 00100",
    "Z":"11111 00001 00010 00100 01000 10000 11111",
    "0":"01110 11011 10001 10101 10001 11011 01110",
    "1":"010 110 010 010 010 010 111",
    "2":"01110 10001 00001 00110 01000 10000 11111",
    "3":"11110 00001 00001 01110 00001 00001 11110",
    "4":"10010 10010 10010 11111 00010 00010 00010",
    "5":"11111 10000 10000 11110 00001 00001 11110",
    "6":"01111 10000 10000 11110 10001 10001 01110",
    "7":"11111 00001 00010 00100 01000 01000 01000",
    "8":"01110 10001 10001 01110 10001 10001 01110",
    "9":"01110 10001 10001 01111 00001 00001 11110",
    "-":"000 000 000 111 000 000 000",
    "·":"0 0 0 1 0 0 0",
    ".":"0 0 0 0 0 0 1",
    ":":"0 0 1 0 0 1 0",
    "!":"1 1 1 1 1 0 1",
    "?":"01110 10001 00001 00110 00100 00000 00100",
    "/":"00001 00001 00010 00100 01000 10000 10000",
    "&":"01100 10010 10100 01000 10101 10010 01101",
    "'":"1 1 0 0 0 0 0",
}
accents = {"Ä":("A","01010","00000"), "Ö":("O","01010","00000"), "Ü":("U","01010","00000"),
           "É":("E","00110","01000"), "È":("E","01100","00010"), "Ê":("E","00100","01010"),
           "À":("A","01100","00010"), "Á":("A","00110","01000"), "Ç":("C",None,None)}
def rect(pen,x,y,s=90):
    pen.moveTo((x,y)); pen.lineTo((x,y+s)); pen.lineTo((x+s,y+s)); pen.lineTo((x+s,y)); pen.closePath()
def glyph(lines,accent=None,cedilla=False):
    pen=TTGlyphPen(None); width=max(map(len,lines))
    for row,line in enumerate(lines):
        for col,val in enumerate(line):
            if val=="1": rect(pen,45+col*90,(6-row)*90)
    if accent:
        for row,line in enumerate(accent):
            for col,val in enumerate(line):
                if val=="1": rect(pen,45+col*90,(9-row)*90)
    if cedilla: rect(pen,45+2*90,-90);rect(pen,45+1*90,-180)
    return pen.glyph(), (width+1)*90,45

glyphs={".notdef":TTGlyphPen(None).glyph(),"space":TTGlyphPen(None).glyph()}
metrics={".notdef":(540,0),"space":(270,0)}; cmap={32:"space"}
for char,pattern in patterns.items():
    name=f"uni{ord(char):04X}"; g,w,lsb=glyph(pattern.split());glyphs[name]=g;metrics[name]=(w,lsb);cmap[ord(char)]=name
    if char.isalpha():cmap[ord(char.lower())]=name
for char,(base,a,b) in accents.items():
    name=f"uni{ord(char):04X}";g,w,lsb=glyph(patterns[base].split(),(a,b) if a else None,char=="Ç")
    glyphs[name]=g;metrics[name]=(w,lsb);cmap[ord(char)]=name;cmap[ord(char.lower())]=name
cmap[0x2013]=cmap[ord("-")];cmap[0x2014]=cmap[ord("-")];cmap[0x2019]=cmap[ord("'")]
fb=FontBuilder(1000,isTTF=True);fb.setupGlyphOrder(list(glyphs));fb.setupCharacterMap(cmap);fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics(metrics);fb.setupHorizontalHeader(ascent=930,descent=-180)
fb.setupNameTable({"familyName":"Ergos Pixel","styleName":"Regular","uniqueFontIdentifier":"ErgosPixel-1.0","fullName":"Ergos Pixel Regular","psName":"ErgosPixel-Regular","version":"Version 1.0"})
fb.setupOS2(sTypoAscender=930,sTypoDescender=-180,usWinAscent=930,usWinDescent=180);fb.setupPost()
fb.font.flavor="woff";fb.font.recalcTimestamp=False
fb.font["head"].created=0;fb.font["head"].modified=0
target=Path(__file__).resolve().parents[1]/"site/src/ergos-pixel.woff"
fb.save(target)
print(target, target.stat().st_size)
