from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
site=root/'study-site'
html=(site/'index.html').read_text()
html=re.sub(r'<link [^>]*href="https://[^>]*>', '', html)
html=re.sub(r'<link rel="stylesheet" href="([\w-]+\.css)">',lambda m:'<style>'+(site/m[1]).read_text()+'</style>',html)
html=re.sub(r'<script src="([\w-]+\.js)"></script>',lambda m:'<script>'+(site/m[1]).read_text().replace('</script>',r'<\/script>')+'</script>',html)
(root/'Study Sync Portable.html').write_text(html)
