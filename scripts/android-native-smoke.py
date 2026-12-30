"""Guest-only native Android smoke test on a disposable CI emulator."""
import json, os, re, subprocess, time, xml.etree.ElementTree as ET
from pathlib import Path

PACKAGE = 'net.trrb.mobile'
OUT = Path('android-native-artifacts')
OUT.mkdir(exist_ok=True)
def adb(*args, binary=False):
    return subprocess.check_output(['adb', *args], timeout=30, text=not binary)
def snapshot(name):
    adb('shell','uiautomator','dump','/sdcard/native-qa.xml')
    xml = adb('exec-out','cat','/sdcard/native-qa.xml')
    (OUT/(name+'.xml')).write_text(xml)
    return ET.fromstring(xml)
def node(root, identifier):
    return next((n for n in root.iter('node') if n.get('resource-id','').split('/')[-1]==identifier),None)
def wait_for(name, predicate, timeout=90):
    deadline=time.monotonic()+timeout
    while time.monotonic()<deadline:
        root=snapshot(name)
        if predicate(root): return root
        time.sleep(2)
    raise AssertionError(name+' did not reach its expected native UI state')
def capture(name):
    (OUT/(name+'.png')).write_bytes(adb('exec-out','screencap','-p',binary=True))
results=[]
try:
    adb('shell','am','force-stop',PACKAGE)
    adb('logcat','-c')
    adb('shell','am','start','-W','-n',PACKAGE+'/.MainActivity')
    tabs=['home','america','immigration','legal','profile']
    wait_for('initial-tabs',lambda root:all(node(root,'tab-'+t) is not None for t in tabs),120)
    for tab in tabs:
        root=snapshot('before-'+tab)
        target=node(root,'tab-'+tab)
        assert target is not None,tab+' tab missing'
        bounds=list(map(int,re.findall(r'\d+',target.get('bounds',''))))
        assert len(bounds)==4,tab+' bounds missing'
        adb('shell','input','tap',str((bounds[0]+bounds[2])//2),str((bounds[1]+bounds[3])//2))
        wait_for(tab,lambda root:node(root,'tab-'+tab) is not None and node(root,'tab-'+tab).get('selected')=='true')
        if tab=='immigration':
            wait_for('jobs-loaded',lambda root:sum(n.get('class')=='android.widget.EditText' for n in root.iter('node'))>=2)
        assert adb('shell','pidof',PACKAGE).strip(),tab+' terminated the app'
        capture(tab)
        results.append({'tab':tab,'status':'PASS'})
finally:
    (OUT/'results.json').write_text(json.dumps({'package':PACKAGE,'source':os.environ.get('GITHUB_SHA'),'checks':results},indent=2))
    (OUT/'logcat.txt').write_text(adb('logcat','-d','-t','2500'))
    capture('final-state')
