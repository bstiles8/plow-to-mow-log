#!/bin/sh
# Copies the app into site/ with the font, icons and PDF maker built in, so nothing loads after the page opens.
cd "$(dirname "$0")" || exit 1
mkdir -p site
cp node_modules/jspdf/dist/jspdf.umd.min.js site/jspdf.js
# The PDF reader that shows docs on the page. Renamed to .js so any host serves it as a script.
cp node_modules/pdfjs-dist/legacy/build/pdf.min.mjs site/pdf.js
cp node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs site/pdf.worker.js
cp src/manifest.webmanifest src/*.png site/
python3 - <<'P' || exit 1
import base64,hashlib,os,re
f=base64.b64encode(open('node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2','rb').read()).decode()
open('site/style.css','w').write(open('src/style.css').read().replace('__FONT__',f))
def icon(m):
    s=open('node_modules/lucide-static/icons/%s.svg'%m.group(1)).read()
    inner=re.sub(r'\s+',' ',s[s.index('>',s.index('<svg'))+1:s.rindex('</svg>')]).replace(' />','/>').replace('> <','><').strip()
    return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">'+inner+'</svg>'
for n in ('index.html','app.js'):
    open('site/'+n,'w').write(re.sub(r'\{\{i:([a-z0-9-]+)\}\}',icon,open('src/'+n).read()))
# The offline copy is named after everything in it, so any change to the app gives phones a new one.
h=hashlib.sha256()
for n in sorted(os.listdir('site')):
    if n!='sw.js':h.update(n.encode()+open('site/'+n,'rb').read())
open('site/sw.js','w').write(open('src/sw.js').read().replace('__BUILD__',h.hexdigest()[:12]))
P
