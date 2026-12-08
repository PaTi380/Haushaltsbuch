import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
src=open('fewo.src.html',encoding='utf-8').read()
# Mietbedingungen: eine Quelle mit der Homepage (für den Anhang der Buchungsbestätigung)
mb=open('../_homepage/site/mietbedingungen.js',encoding='utf-8').read()
head=src[:src.index('<div class="app"')]; body=src[src.index('<div class="app"'):]
fb='<script src="https://www.gstatic.com/firebasejs/10.12.5/firebase-app-compat.js"></script><script src="https://www.gstatic.com/firebasejs/10.12.5/firebase-auth-compat.js"></script><script src="https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore-compat.js"></script>\n<script src="config.js"></script>\n'
# Hausregeln (deutsch verbindlich) aus der Homepage-Übersetzungsdatei – gehen zusammen mit den Mietbedingungen in die Buchungsbestätigung
i18=open('../_homepage/site/i18n.js',encoding='utf-8').read()
ra=i18.index('\nrules:['); rb=i18.index('\ntips:[',ra)
hr='window.HR = '+i18[ra+len('\nrules:'):rb].rstrip().rstrip(',')+';\n'
fb+='<script>\n'+mb+hr+'</script>\n'
out='<!doctype html>\n<html lang="de">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<link rel="manifest" href="manifest.json">\n<link rel="icon" href="icon.svg">\n'+fb+head+'</head>\n<body>\n'+body+'\n</body>\n</html>\n'
open('out/fewo.html','w',encoding='utf-8').write(out)
print(len(out))
