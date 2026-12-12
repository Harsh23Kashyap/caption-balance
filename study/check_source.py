import json,openpyxl
from pathlib import Path
saved=json.loads(Path('study/inputs.json').read_text())
for key,name in [('sensitive','context_sensitive.xlsx'),('pooled','different_context.xlsx')]:
 w=openpyxl.load_workbook(Path('build/artifact/datasets')/name,data_only=True,read_only=True);s=w.active;s.reset_dimensions();rows=list(s.iter_rows(values_only=True));headers=rows[0];fields=list(saved[key][0]);got=[{k:r[headers.index(k)] for k in fields} for r in rows[1:]]
 assert got==saved[key],name
 assert all(len(r['hypothesis'])==r['hypothesis_length'] for r in got)
print('All68matched rows in both source workbooks equal frozen inputs')
