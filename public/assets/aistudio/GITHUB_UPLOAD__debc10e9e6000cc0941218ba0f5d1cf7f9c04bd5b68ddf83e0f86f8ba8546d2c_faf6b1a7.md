# GitHub पर कैसे डालें

`repo\` folder पहले से GitHub-ready है (सिर्फ़ source, कोई build/binary नहीं, `.gitignore` मौजूद)।

## तरीका 1 — GitHub Desktop (सबसे आसान)

1. GitHub Desktop खोलो → **File → Add local repository**
2. Path: `C:\Users\shwet\Desktop\ShwettPlus_Source\repo`
3. अगर बोले "not a git repository" → **create a repository** पर click करो, name: `shwett-plus`
4. Commit message: `Shwett Plus source — messenger hub + S.TV+ IPTV module`
5. **Publish repository** → private रखना है तो "Keep this code private" tick करो।

## तरीका 2 — command line

```powershell
cd C:\Users\shwet\Desktop\ShwettPlus_Source\repo
git init
git add .
git commit -m "Shwett Plus source - messenger hub + S.TV+ IPTV module"
git branch -M main

# GitHub पर पहले खाली repo बनाओ (naam: shwett-plus), फिर:
git remote add origin https://github.com/<tumhara-username>/shwett-plus.git
git push -u origin main
```

## ध्यान रखना

- `signing\` folder **हटा दिया गया है** — private key कभी push मत करना।
- `.gitignore` में `node_modules/`, `dist/`, `*.log`, `signing/` पहले से हैं।
- Push के बाद repo में सिर्फ़ ~12 MB जाएगा — ठीक है।
- अगर "file exceeds 100 MB" error आए तो कुछ गलत add हो गया है — बताओ, मैं ठीक कर दूँगा।

## जिस repo का link तुमने बताया

इस बातचीत में कोई GitHub link नहीं आया (ना YouTube वाला, ना theme/scroll वाला)।
जो मिला वो ये है:

| जगह | क्या है |
|---|---|
| `D:\04_Windows\Windows_MultiMessenger` | Shwett Plus का असली source (git repo है, पर कोई remote नहीं) |
| `C:\Users\shwet\Desktop\youtube-pro` | YouTube/YT-Music React app (Vite + Capacitor), कोई `.git` नहीं |
| `E:\` drive | **इस PC पर मौजूद ही नहीं है** (सिर्फ़ C, D, Z drives हैं) |

यानी "E drive वाला source" नहीं मिला — शायद वो D drive पर ही है या किसी और PC पर।
`youtube-pro` ही वो YouTube project है जिसे `youtube.js` की जगह डालना है — अगर यही है तो बता दो, मैं merge शुरू कर दूँगा।
