"""python3 ml/train.py : trains DARB's needs reader, tests it on held-out sentences, writes web/needs-model.js"""
import re,json,base64,sys,os,numpy as np,subprocess,tempfile
from data import *
DIM=4096
def norm(s):
    s=s.lower();s=re.sub('[\u064b-\u0652\u0640]','',s);s=re.sub('[إأآ]','ا',s).replace('ى','ي').replace('ة','ه').replace('’',"'")
    return ' '.join(re.sub("[^a-z0-9\u0621-\u064a' ]+",' ',s).replace("'",'').split())
def h(s):   # FNV-1a over UTF-16 code units, the same in JavaScript
    x=2166136261
    for c in s:x=((x^ord(c))*16777619)&0xffffffff
    return (x^(x>>15))%DIM
def feats(s):
    w=norm(s).split();f=set()
    for i,a in enumerate(w):
        f.add('w:'+a)
        if i+1<len(w):f.add('b:'+a+' '+w[i+1])
        if i+2<len(w):f.add('t:'+a+' '+w[i+1]+' '+w[i+2])
        p='<'+a+'>'
        for n in(3,4,5):
            for j in range(len(p)-n+1):f.add('c:'+p[j:j+n])
    return sorted({h(x) for x in f})
def X(ss):
    m=np.zeros((len(ss),DIM),np.float32)
    for i,s in enumerate(ss):
        f=feats(s)
        if f:m[i,f]=1/np.sqrt(len(f))
    return m
def Y(ls):return np.array([[int(k in l) for k in L] for l in ls])
def score(y,p):
    tp=(y&p).sum();fp=((1-y)&p).sum();fn=(y&(1-p)).sum();pr=tp/max(1,tp+fp);rc=tp/max(1,tp+fn)
    return dict(precision=round(float(pr),3),recall=round(float(rc),3),f1=round(float(2*pr*rc/max(1e-9,pr+rc)),3),exact=round(float((y==p).all(1).mean()),3),n=len(y))
from sklearn.linear_model import LogisticRegression
tr=make();cut=int(len(tr)*.9);ts=[t for t,_ in tr];ys=Y([y for _,y in tr]);A=X(ts)
W=np.zeros((len(L),DIM),np.float32);b=np.zeros(len(L),np.float32)
for i in range(len(L)):
    c=LogisticRegression(C=12,max_iter=400,class_weight=None).fit(A[:cut],ys[:cut,i]);W[i]=c.coef_[0];b[i]=c.intercept_[0]
sc=np.abs(W).max()/127;Q=np.clip(np.round(W/sc),-127,127).astype(np.int8)
def prob(m):return 1/(1+np.exp(-(m@(Q.T*sc)+b)))
print('generated sentences kept aside',score(ys[cut:],(prob(A[cut:])>.5).astype(int)))
tt=[t for t,_ in TEST];ty=Y([y for _,y in TEST]);P=prob(X(tt));pp=(P>.5).astype(int);en=np.array([not re.search('[\u0621-\u064a]',t) for t in tt])
res={'model':{'all':score(ty,pp),'english':score(ty[en],pp[en]),'arabic':score(ty[~en],pp[~en])}}
here=os.path.dirname(os.path.abspath(__file__));json.dump([[t,y] for t,y in TEST],open(here+'/test.json','w'),ensure_ascii=False)
kb=json.loads(subprocess.check_output(['node',here+'/baseline.js']));kp=Y(kb);res['keywords']={'all':score(ty,kp),'english':score(ty[en],kp[en]),'arabic':score(ty[~en],kp[~en])}
res['per_need']={k:score(ty[:,[i]],pp[:,[i]]) for i,k in enumerate(L)}
json.dump(res,open(here+'/results.json','w'),indent=1,ensure_ascii=False)
for k in('model','keywords'):print(k,res[k])
if '-v' in sys.argv:
    for t,y,p,q in zip(tt,ty,pp,P):
        if (y!=p).any():print([L[i] for i in np.where(y)[0]],'->',[L[i] for i in np.where(p)[0]],[ (L[i],round(float(q[i]),2)) for i in np.argsort(-q)[:3]],t)
open(here+'/../web/needs-model.js','w').write('/* DARB needs reader: logistic regression over letter and word pieces, trained by ml/train.py. Runs on the device. */\nwindow.DARB_NEEDS='+json.dumps({'labels':L,'dim':DIM,'scale':float(sc),'bias':[round(float(x),4) for x in b],'w':base64.b64encode(Q.tobytes()).decode(),'test':res['model'],'rules':res['keywords']})+';\n')
