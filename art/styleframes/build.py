# python build.py <folder with palette jpgs>  ->  mixer.html (self-contained)
import base64,io,json,sys
from PIL import Image
b=lambda d,t:f'data:image/{t};base64,'+base64.b64encode(d).decode()
im=Image.open('../../public/uv-logo.png').convert('RGBA'); im=im.crop((505,255,1360,1615)); im.thumbnail((200,200)); o=io.BytesIO(); im.save(o,'PNG')
imgs={k:b(open(f'{sys.argv[1]}/{k}.jpg','rb').read(),'jpeg') for k in('lagoon','abyss','clay','violet','emerald','dawn','violet-m')}
open('mixer.html','w',encoding='utf8').write(open('ui.html',encoding='utf8').read().replace('%LOGO%',b(o.getvalue(),'png')).replace('%IMG%',json.dumps(imgs)))
