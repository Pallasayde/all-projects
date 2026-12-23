# Joins the parts into one playable page: python3 build.py  ->  ../Third-Eye-Idle/index.html
# (Run make_balance.py first if you changed any numbers.)
import os
here = os.path.dirname(os.path.abspath(__file__))
def part(name): return open(os.path.join(here, name), encoding="utf-8").read()
page = ('<!doctype html>\n<html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
        + part('head.html') + '</head><body>\n' + part('body.html')
        + '<script type="application/json" id="balance">\n' + part('balance.json') + '\n</script>\n'
        + '<script>\n' + part('rules.js') + '\n</script>\n'
        + '<script>\n' + part('ui.js') + '\n</script>\n</body></html>\n')
open(os.path.join(here, '..', 'Third-Eye-Idle', 'index.html'), 'w', encoding="utf-8").write(page)
print(len(page), "bytes -> Third-Eye-Idle/index.html")
