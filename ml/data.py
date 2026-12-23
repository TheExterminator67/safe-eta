"""Training sentences are generated from phrases below. TEST sentences were written separately, before the first training run, and never used for training or tuning.
All sentences were written for this project by Claude, not collected from people. That is the main limit of the results."""
import random
L=['wheel','cane','blind','low','colour','deaf','simple','tired','slow','rest']
EN={
'wheel':['use a wheelchair','am in a wheelchair','use a power chair','use an electric wheelchair','push a manual wheelchair','use a mobility scooter','get around on wheels','cannot walk so I use a chair with wheels','am a wheelchair user','roll everywhere in my chair','have a motorised chair','am paralysed from the waist down'],
'cane':['walk with a stick','use a cane','use a walking stick','use crutches','use a walker','walk with a frame','use a rollator','lean on a stick','hold on to a walking frame','have bad knees and use a stick','am on crutches after surgery','cannot manage stairs','find steps very hard','use a zimmer frame','have trouble with stairs'],
'blind':['am blind','cannot see at all','have no sight','use a white cane','have a guide dog','use a screen reader','use VoiceOver on my phone','use TalkBack','lost my sight','am totally blind','was born blind','cannot see the map','navigate by sound because I cannot see'],
'low':['have low vision','cannot read small text','see very little','have blurry vision','am partially sighted','need bigger letters','have weak eyesight','can only see large print','have glaucoma','struggle to read the screen','need high contrast','have macular degeneration','have cataracts'],
'colour':['am colour blind','am color blind','cannot tell red from green','mix up red and green','have trouble telling colours apart','cannot see the difference between colours','have colour blindness','am red-green colourblind','see green and orange as the same'],
'deaf':['am deaf','am hard of hearing','cannot hear the directions','use hearing aids','have a cochlear implant','use sign language','lost my hearing','cannot hear well','do not hear alarms','have hearing loss','need vibration instead of sound'],
'simple':['get lost easily','get confused by many turns','need simple directions','am autistic','have dementia','get overwhelmed by too much information','have a learning disability','need one step at a time','forget directions quickly','panic when a route is complicated','find busy screens hard','have ADHD and lose track','need clear short instructions'],
'tired':['get dizzy in the heat','faint in the sun','cannot stand the heat','feel sick when it is hot','overheat quickly','have heart failure','have MS and heat makes it worse','get exhausted in the sun','am pregnant and the heat is hard','need as much shade as possible','burn easily in the sun','take medicine that makes heat dangerous','get headaches from the sun'],
'slow':['walk slowly','am elderly','am 74 years old','am an old man','cannot walk fast','take small steps','need more time to walk','am not quick on my feet','am 80','walk at a slow pace','am a grandmother'],
'rest':['need to sit down often','get out of breath','need benches on the way','cannot walk far without a break','get tired after a short walk','have to stop and rest','need a place to sit every few minutes','run out of breath quickly','have COPD','need many breaks','can only walk a short distance']}
AR={
'wheel':['أستخدم كرسي متحرك','أنا على كرسي متحرك','أتنقل بالكرسي المتحرك','عندي كرسي كهربائي','لا أستطيع المشي وأستخدم كرسيا','أستعمل سكوتر للتنقل','أنا مقعد'],
'cane':['أمشي بعصا','أستخدم عكاز','أستعمل عكازات','أستخدم مشاية','لا أقدر على الدرج','السلالم صعبة علي','ركبتي تؤلمني وأستخدم عصا','صعود الدرج متعب لي'],
'blind':['أنا كفيف','أنا أعمى','لا أرى أبدا','لا أبصر','أستخدم العصا البيضاء','أستخدم قارئ الشاشة','فقدت بصري','معي كلب مرشد'],
'low':['نظري ضعيف','ضعيف البصر','لا أستطيع قراءة الخط الصغير','أحتاج خطا كبيرا','أرى بصعوبة','بصري ضعيف جدا','النص صغير علي'],
'colour':['عندي عمى ألوان','لا أميز الأحمر من الأخضر','لا أفرق بين الألوان','أخلط بين الألوان'],
'deaf':['أنا أصم','لا أسمع','سمعي ضعيف','أستخدم سماعة أذن','أتكلم لغة الإشارة','لا أسمع التنبيهات','فقدت السمع'],
'simple':['أضيع بسهولة','أحتاج اتجاهات بسيطة','أنا مصاب بالتوحد','أنسى الطريق','كثرة المنعطفات تربكني','أحتاج خطوة واحدة كل مرة','أتوتر من الطرق المعقدة','أمي عندها خرف'],
'tired':['لا أتحمل الحر','أدوخ في الشمس','الحر يتعبني','يغمى علي من الحرارة','أحتاج ظلا كثيرا','الشمس تؤذيني','أنا حامل والحر صعب','عندي مرض في القلب والحر خطير'],
'slow':['أمشي ببطء','أنا كبير في السن','عمري سبعون سنة','خطواتي بطيئة','جدتي كبيرة في العمر','لا أستطيع المشي بسرعة'],
'rest':['أحتاج أن أجلس كثيرا','أتعب بسرعة من المشي','أحتاج استراحات','ينقطع نفسي','لا أمشي مسافة طويلة','أحتاج مقاعد في الطريق']}
PRE=['I ','I ','I ','hi I ','hello, I ','well I ','honestly I ','my doctor says I ','just so you know I ','I think I ']
THIRD=[('My mother ',),('My father ',),('My grandmother ',),('My friend ',),('My son ',),('She ',),('He ',)]
def third(p):
    w=p.split(' ',1);v=w[0];r=' '+w[1] if len(w)>1 else ''
    m={'am':'is','have':'has','use':'uses','cannot':'cannot','can':'can','do':'does','was':'was','need':'needs','get':'gets','push':'pushes','mix':'mixes','lean':'leans','hold':'holds','find':'finds','struggle':'struggles','see':'sees','lost':'lost','forget':'forgets','panic':'panics','navigate':'navigates','faint':'faints','feel':'feels','overheat':'overheats','burn':'burns','take':'takes','walk':'walks','run':'runs','roll':'rolls'}
    return m.get(v,v)+r.replace(' my ',' their ').replace(' I ',' they ')
NEU=['take me to the mall','I want to go to the park','where is the nearest metro','I walk fine','I have no problems','nothing special','I like walking by the sea','I need to be there at 5','my friend is waiting for me','is it far from here','I am healthy and fit','hello','thank you','how long does it take','I want the fastest way','can you find a coffee shop','I am going with my family','it is a nice day','show me the route','I am a student','my name is Ahmed','I want to see the city','the bus was late','I walk every day for exercise','how do I use this app','I am in a hurry','I love sunny days','I can climb stairs with no trouble','my hearing is fine','I can see well','my eyes are fine','أريد الذهاب إلى المول','أنا بخير','لا شيء','أمشي بشكل جيد','شكرا','أين أقرب مقهى','كم يستغرق الطريق','أريد أسرع طريق','ليس عندي أي مشكلة','مرحبا','صحتي جيدة','أحب المشي']
NEG=[('I am not blind',[]),('I am not deaf',[]),('I do not use a wheelchair',[]),('I do not need a wheelchair',[]),('no, I do not use a stick',[]),('I am not colour blind',[]),('the heat does not bother me',[]),('I do not mind the sun',[]),('I never get tired',[]),('I do not need rests',[]),('I do not get lost',[]),('I do not walk slowly',[]),('لست كفيفا',[]),('لا أستخدم كرسيا متحركا',[]),('لست أصم',[]),('الحر لا يزعجني',[]),('لا أحتاج راحة',[])]
def typo(s,r):
    if len(s)<8 or r.random()>.22:return s
    i=r.randrange(1,len(s)-2);c=r.random()
    return s[:i]+s[i+1:] if c<.4 else (s[:i]+s[i+1]+s[i]+s[i+2:] if c<.8 else s[:i]+s[i]+s[i:])
def make(n=9000,seed=7):
    r=random.Random(seed);out=[]
    for _ in range(n):
        k=r.random();ar=r.random()<.33;src=AR if ar else EN
        if k<.16:t=r.choice(NEU);y=[]
        elif k<.24:
            t,y=r.choice(NEG)
            if r.random()<.5:
                q=r.choice(L);same=t[0]>'z';t=t+(' لكن ' if same else ' but ')+(r.choice(AR[q]) if same else 'I '+r.choice(EN[q]));y=[q]
        else:
            m=r.choice([1,1,1,2,2,3]);y=r.sample(L,m);ps=[r.choice(src[q]) for q in y]
            if ar:t=(' و' if r.random()<.6 else '، ').join(ps)
            elif r.random()<.3:t=r.choice(THIRD)[0]+' and '.join(third(p) for p in ps)
            else:t=r.choice(PRE)+(' and ' if r.random()<.6 else ', I ').join(ps)
            if r.random()<.25:t+=' '+r.choice(NEU)
            elif r.random()<.12:t=r.choice(NEU)+'. '+t
        t=typo(t,r);t=t.lower() if r.random()<.4 else t
        out.append((t,y))
    return out
TEST=[
("I've been in a chair since my accident, so kerbs are a nightmare",['wheel']),("Mum uses her power wheelchair outdoors",['wheel']),("need step free, I'm on wheels",['wheel']),("My husband had a spinal injury and can't walk any more, we take his chair",['wheel']),("scooter user here",['wheel']),
("I lean on my stick the whole way",['cane']),("Just had a hip replacement, still on crutches for six weeks",['cane']),("stairs kill my knees",['cane']),("grandpa shuffles along with his walking frame",['cane','slow']),("I can't do steps without a handrail",['cane']),
("I'm totally blind and travel with a long white cane",['blind']),("my phone reads everything to me because I have no vision",['blind']),("I have a labrador guide dog",['blind']),("can't see the map, I need you to talk me through it",['blind']),("My brother lost his eyesight last year",['blind']),
("the writing on here is too tiny for me",['low']),("my eyes are getting bad, everything is fuzzy",['low']),("Partially sighted, please make things big",['low']),("I have retinitis and see only the middle",['low']),("can you make the text larger",['low']),
("red and green look identical to me",['colour']),("I'm colourblind",['colour']),("I can't tell which line is which colour on the map",['colour']),("deuteranopia",['colour']),
("I don't hear anything on my left and little on my right",['deaf']),("Deaf since birth, I sign",['deaf']),("please don't rely on sound, I wear two hearing aids",['deaf']),("I can't hear announcements",['deaf']),
("too many turns and I lose my way",['simple']),("my son has autism and noisy complicated places upset him",['simple']),("dad has early alzheimers and forgets where he is going",['simple']),("tell me one thing at a time please",['simple']),("I get anxious when directions are long",['simple']),
("ten minutes in the sun and my head spins",['tired']),("I have MS, hot weather makes my legs stop working",['tired']),("Seven months pregnant and this heat is awful",['tired']),("my skin can't take the sun",['tired']),("summer afternoons make me feel faint",['tired']),
("I'm 78 and I take my time",['slow']),("we go at granny's speed",['slow']),("I am not a fast walker anymore",['slow']),
("I need to catch my breath every couple of minutes",['rest']),("is there somewhere to sit along the way, I can't stand for long",['rest']),("my lungs are bad so I stop a lot",['rest']),("a hundred metres is about my limit before I have to sit",['rest']),
("I'm deaf and I use a wheelchair",['deaf','wheel']),("Fatima is 72, walks slowly and needs a bench now and then",['slow','rest']),("old, half blind and tired in this weather",['low','slow','tired']),("I walk with a cane and can't take the heat",['cane','tired']),("my daughter is blind and gets overwhelmed easily",['blind','simple']),("bad hearing, bad knees",['deaf','cane']),
("I can walk for hours, no trouble",[]),("just show me how to get to Qasr Al Hosn",[]),("we are two adults and a dog",[]),("I'm not disabled",[]),("I don't use a wheelchair anymore, I recovered",[]),("what time is it",[]),("I want a nice view",[]),("meeting my deaf friend there, but the walk is for me and I'm fine",[]),("my eyesight is perfect",[]),("I enjoy the heat",[]),("which bus goes to Khalidiyah",[]),("all good, nothing to add",[]),
("ما أقدر أمشي، عندي كرسي",['wheel']),("والدي يتحرك بكرسي متحرك كهربائي",['wheel']),("أتكئ على عصا وأنا أمشي",['cane']),("ما أقدر أطلع درج",['cane']),("أنا مكفوف وأحتاج من يصف لي الطريق",['blind']),("ما أشوف شي",['blind']),("عيوني ضعيفة والكتابة صغيرة",['low']),("كبّر الخط لو سمحت",['low']),("الألوان عندي متشابهة، خصوصا الأحمر والأخضر",['colour']),("ما أسمع زين",['deaf']),("أخوي أصم ويستخدم لغة الإشارة",['deaf']),("أتلخبط إذا كانت اللفات كثيرة",['simple']),("ولدي عنده توحد",['simple']),("الحر يدوخني",['tired']),("ما أتحمل الشمس أبدا",['tired']),("أنا عجوز وأمشي شوي شوي",['slow']),("لازم أرتاح كل شوي",['rest']),("أحتاج كرسي أجلس عليه في الطريق كل فترة",['rest']),("أمشي بعكاز والحر يتعبني",['cane','tired']),("جدي عمره ثمانين ونظره ضعيف",['slow','low']),("أبي أروح السوق",[]),("ما عندي مشاكل صحية",[]),("كيف الجو اليوم",[]),("أنا رياضي وأحب الجري",[])]
