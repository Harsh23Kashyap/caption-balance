import json,hashlib
from pathlib import Path
r=json.loads(Path('results/first/records.json').read_text());r['rows']=json.loads(Path('study/inputs.json').read_text())['sensitive'];b=(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n').encode();Path('website/data.json').write_bytes(b);Path('website/release.json').write_text(json.dumps({'sha256':hashlib.sha256(b).hexdigest()})+'\n')
