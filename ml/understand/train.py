"""python3 ml/understand/train.py : trains DARB's sentence reader, scores it once on the locked test, writes web/listen-model.js.
A small convolutional network. Each word becomes the sum of hashed letter-group vectors, so new and misspelt names still work."""
import re,json,base64,sys,os,time,numpy as np,torch,torch.nn as nn,torch.nn.functional as F
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from data import *
torch.manual_seed(3);np.random.seed(3);torch.set_num_threads(2)
DIM=4096;E=28;H=56;ML=32;MF=14
TAGS=['O','B-TO','I-TO','B-FROM','I-FROM','B-TIME','I-TIME','B-KIND','I-KIND'];INTS=['route','nearest','start','steps','next','repeat','where','left','stop','besttime','heat','help','home','over','leave','need','other']
_c={}
def feats(w):
    if w not in _c:
        p='<'+w+'>';f=['w:'+w]
        for n in(2,3,4):f+=[p[i:i+n] for i in range(len(p)-n+1)]
        if w.isdigit():f+=['#num','#n%d'%len(w)]
        _c[w]=[h32(x)%DIM for x in f[:MF-1]]+[h32('#ar' if re.match('[\u0621-\u064a]',w) else '#la')%DIM]
    return _c[w]
def enc(S):
    X=np.zeros((len(S),ML,MF),np.int64);M=np.zeros((len(S),ML,MF),np.float32);T=np.full((len(S),ML),-1);I=np.zeros(len(S),np.int64);L=np.zeros((len(S),ML),np.float32)
    for i,(it,w,t) in enumerate(S):
        I[i]=INTS.index(it)
        for j,x in enumerate(w[:ML]):
            f=feats(x);X[i,j,:len(f)]=f;M[i,j,:len(f)]=1/len(f)**.5;T[i,j]=TAGS.index(t[j]);L[i,j]=1
    return [torch.tensor(z) for z in(X,M,T,I,L)]
class Net(nn.Module):
    def __init__(s):
        super().__init__();s.e=nn.Embedding(DIM,E);nn.init.normal_(s.e.weight,0,.25);s.c1=nn.Conv1d(E,H,5,padding=2);s.c2=nn.Conv1d(H,H,5,padding=2);s.c3=nn.Conv1d(H,H,5,padding=4,dilation=2);s.t=nn.Linear(H+E,len(TAGS));s.i=nn.Linear(H*2,len(INTS))
    def forward(s,X,M,L,dr=0.):
        x=(s.e(X)*M.unsqueeze(-1)).sum(2)*L.unsqueeze(-1);z=F.dropout(x,dr,s.training).transpose(1,2);m=L.unsqueeze(1);a=F.relu(s.c1(z))*m;b=(F.relu(s.c2(F.dropout(a,dr,s.training)))+a)*m;c=(F.relu(s.c3(F.dropout(b,dr,s.training)))+b)*m
        return s.t(torch.cat([c.transpose(1,2),x],-1)),s.i(torch.cat([(c-1e4*(1-m)).max(2)[0],c.sum(2)/L.sum(1,keepdim=True).clamp(min=1)],1))
def spans(w,t):
    o={};k=None
    for x,y in zip(w,t):
        if y[0]=='B' and y[2:] not in o:k=y[2:];o[k]=[x]
        elif y[0]=='I' and y[2:]==k:o[k].append(x)
        else:k=None
    return {a:' '.join(b) for a,b in o.items()}
def decode(lt):   # best legal label path: an I- label may only follow its own B- or I-
    n,k=lt.shape;D=lt[0].copy();D[[i for i in range(k) if TAGS[i][0]=='I']]-=1e3;bk=[]
    for j in range(1,n):
        T=np.full((k,k),0.)
        for a in range(k):
            for b in range(k):
                if TAGS[b][0]=='I' and TAGS[a][2:]!=TAGS[b][2:]:T[a,b]=-1e3
        S=D[:,None]+T;bk.append(S.argmax(0));D=S.max(0)+lt[j]
    p=[int(D.argmax())]
    for b in bk[::-1]:p.append(int(b[p[-1]]))
    return [TAGS[i] for i in p[::-1]]
def predict(net,S):
    net.eval();X,M,T,I,L=enc(S)
    with torch.no_grad():a,b=net(X,M,L)
    a=a.numpy();b=b.numpy();return [(INTS[int(b[i].argmax())],spans(w,decode(a[i,:min(len(w),ML)]))) for i,(_,w,_) in enumerate(S)]
def rules(w):   # the keyword approach it replaces
    s=' '.join(w);s=re.sub(r'^(um|uh|ok|okay|hey|hi|hello|so|please|hey darb)\s+','',s);o={}
    m=re.search(r'\bfrom (.+?) to (.+)$',s) or re.search('(?:^| )من (.+?) الي (.+)$',s)
    if m:o={'FROM':m[1],'TO':m[2]}
    else:
        m=re.search(r'\bto (.+?)(?: from (.+))?$',s) or re.search('(?:^| )الي (.+?)(?: من (.+))?$',s)
        if m:o={'TO':m[1]};o.update({'FROM':m[2]} if m[2] else {})
    for i,r in [('nearest','nearest|closest|اقرب'),('where','where am i|اين انا'),('repeat','repeat|again|كرر'),('next','next|التالي'),('left','how far|how long|كم'),('stop',r'\bstop|\bend\b|finish|توقف'),('start',r'\bstart|begin|ready|ابدا'),('steps','steps|route|directions|خطوات'),('besttime','later|best time|لاحقا'),('heat',r'\bhot\b|weather|temperature|حار'),('help','help|مساعد'),('home','home|البيت'),('over','start over|new walk|من جديد'),('leave','voice'),('need','wheelchair|stairs|blind|كرسي')]:
        if not o and re.search(r,s):return i,o
    return 'route',(o or {'TO':s})
def score(P,S):
    r=dict(n=len(S));ok=sum(p[0]==g[0] for p,g in zip(P,S));R=[(p[1],spans(g[1],g[2])) for p,g in zip(P,S) if g[0]=='route'];k=lambda d:{x:d.get(x) for x in('TO','FROM')}
    r['intent']=round(ok/len(S),3);r['places_exact']=round(sum(k(a)==k(b) for a,b in R)/max(1,len(R)),3);r['all_exact']=round(sum(p[0]==g[0] and p[1]==spans(g[1],g[2]) for p,g in zip(P,S))/len(S),3);return r
if __name__=='__main__':
    assert open(os.path.join(HERE,'test_phrases.sha')).read().strip()==__import__('hashlib').sha256(open(os.path.join(HERE,'test_phrases.py'),'rb').read()).hexdigest()[:16],'the locked test was changed'
    S=make(int(os.environ.get('N',160000)));V=make(3000,seed=99);X,M,T,I,L=enc(S);net=Net();B=256;EP=int(os.environ.get('EP',7));opt=torch.optim.AdamW(net.parameters(),3e-3,weight_decay=.01);sch=torch.optim.lr_scheduler.OneCycleLR(opt,4e-3,total_steps=EP*(len(S)//B+1));t0=time.time()
    for ep in range(EP):
        net.train();tot=0
        for ix in torch.randperm(len(S)).split(B):
            m=M[ix];m=m*(torch.rand(m.shape[:2]).unsqueeze(-1)>.06)   # now and then hide a word, so context has to do the work
            a,b=net(X[ix],m,L[ix],.15);l=F.cross_entropy(a.reshape(-1,len(TAGS)),T[ix].reshape(-1),ignore_index=-1)+.6*F.cross_entropy(b,I[ix]);opt.zero_grad();l.backward();nn.utils.clip_grad_norm_(net.parameters(),1.);opt.step();sch.step();tot+=float(l.detach())*len(ix)
        print('epoch',ep+1,'loss',round(tot/len(S),4),'generated check',score(predict(net,V),V),round(time.time()-t0),'s',flush=True)
    D=test(seed=5,mod='practice_phrases');PD=predict(net,D);print('practice',score(PD,D),'rules',score([rules(w) for _,w,_ in D],D),flush=True)
    for p,g in zip(PD,D):
        if os.environ.get('SHOW') and (p[0]!=g[0] or p[1]!=spans(g[1],g[2])):print('  ',g[0],'|',' '.join(g[1]),'|',p)
    if not os.environ.get('FINAL'):torch.save(net.state_dict(),'/tmp/net.pt');sys.exit()
    # weights as 8-bit numbers
    out={};q={}
    for n,p in net.state_dict().items():
        a=p.numpy();s=float(np.abs(a).max())/127;z=np.clip(np.round(a/s),-127,127).astype(np.int8);p.copy_(torch.tensor(z*s));q[n]=[list(a.shape),s,base64.b64encode(z.tobytes()).decode()]
    G=test();P=predict(net,G);BL=[rules(w) for _,w,_ in G];ar=[bool(re.search('[\u0621-\u064a]',' '.join(w))) for _,w,_ in G];sub=lambda Z,f:[z for z,k in zip(Z,ar) if k==f]
    res=dict(test_sentences=len(G),model=score(P,G),model_en=score(sub(P,False),sub(G,False)),model_ar=score(sub(P,True),sub(G,True)),rules=score(BL,G),rules_en=score(sub(BL,False),sub(G,False)),rules_ar=score(sub(BL,True),sub(G,True)),note='Test wording was written before training and locked. Its place names never appear in training. Written by the team\'s AI assistant, not collected from users.',scored='Second scoring of the locked test. A first version trained on narrower wording scored 0.363 on places. It was improved using a separate practice set only.')
    print(json.dumps(res,indent=1));json.dump(res,open(os.path.join(HERE,'results.json'),'w'),indent=1,ensure_ascii=False)
    json.dump([dict(words=g[1],intent=g[0],want=spans(g[1],g[2]),got=p[1],gotIntent=p[0]) for p,g in zip(P,G)],open(os.path.join(HERE,'test_output.json'),'w'),ensure_ascii=False)
    open(os.path.join(W,'listen-model.js'),'w').write('/* DARB sentence reader: 8-bit weights, made by ml/understand/train.py */\nwindow.DARB_LISTEN='+json.dumps(dict(tags=TAGS,ints=INTS,dim=DIM,E=E,H=H,mf=MF,score=dict(n=len(G),places=res['model']['places_exact'],rules=res['rules']['places_exact'],intent=res['model']['intent']),w=q))+';\n');print('size',os.path.getsize(os.path.join(W,'listen-model.js'))//1024,'KB')
