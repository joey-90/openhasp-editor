"""Checks that reading and writing plates inside YAML files never disturbs anything else."""
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / "openhasp_editor" / "app"))
os.environ["DATA_DIR"] = tempfile.mkdtemp()
import server as S  # noqa: E402

n=0
def ok(t,x):
    global n;n+=not x;print('ok  ' if x else 'FAIL',t)
def fails(f):
    try:f();return ''
    except S.Fail as e:return str(e)
A='''# my config
default_config:

openhasp:
  # lounge first
  plate_lounge:
    objects:
      - obj: "p1b1" # Lamp
        properties:
          "val": "{{ 1 }}"
          "text": >
            {% if x %}
              a
            {% endif %}

  # the bedroom one
  plate_bedroom:
    objects:
      - obj: "p1b1"
        event:
          "down":
            - service: light.toggle
              entity_id: light.a

automation: !include automations.yaml
'''
f=S.sections(A);ok('two plates found',[x['plate'] for x in f]==['plate_lounge','plate_bedroom'])
L=S.pick_section(A,'plate_lounge');p=S.parse_yaml(L);ok('section stands alone',p['plate']=='plate_lounge' and p['blocks'][0]['ind']==6)
ok('unchanged round trip',S.splice(A,'plate_lounge',L)==A and S.splice(A,'plate_bedroom',S.pick_section(A,'plate_bedroom'))==A)
e=L.replace('{{ 1 }}','{{ 0 }}');o=S.splice(A,'plate_lounge',e);ok('only one line changes',sum(a!=b for a,b in zip(A.split('\n'),o.split('\n')))==1 and len(A)==len(o))
top='\n'.join(l[2:] for l in e.split('\n'));ok('indent follows the file',S.splice(A,'plate_lounge',top)==o)
ok('ambiguous asks',"several plates" in fails(lambda:S.pick_section(A)));ok('missing plate',"no plate called" in fails(lambda:S.splice(A,'plate_x',L)))
B=A.replace('openhasp:\n','').replace('default_config:\n\n','').replace('automation: !include automations.yaml\n','');B='\n'.join(l[2:] if l.startswith('  ') else l for l in B.split('\n'))
ok('several at top level',len(S.sections(B))==2 and S.splice(B,'plate_bedroom',S.pick_section(B,'plate_bedroom'))==B)
W=(ROOT / 'example' / 'kitchen.yaml').read_text();ok('single file kept whole',S.pick_section(W)==W and S.splice(W,'plate_kitchen',W.replace('Ceiling','Hall'))==W.replace('Ceiling','Hall'))
ok('old copy with openhasp: header',S.splice(A.split('  # the bedroom')[0],'plate_lounge','openhasp:\n'+e).count('{{ 0 }}')==1)
ok('include is not a plate',S.sections('openhasp: !include x.yaml\n')==[]);ok('bad yaml is reported','Line' in fails(lambda:S.sections('a:\n - b\n  c: [')))
print('failures',n)
sys.exit(bool(n))
