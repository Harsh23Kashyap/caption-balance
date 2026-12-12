import hashlib,json,subprocess
from pathlib import Path
pin=json.loads(Path('SOURCE_PIN.json').read_text());p=Path('build/artifact')
if not p.exists():subprocess.run(['git','clone','--filter=blob:none',pin['repository'],str(p)],check=True)
subprocess.run(['git','-C',str(p),'checkout',pin['commit']],check=True)
for name,h in pin['files'].items():assert hashlib.sha256((p/name).read_bytes()).hexdigest()==h,name
print('All pinned author artifact files verified')
