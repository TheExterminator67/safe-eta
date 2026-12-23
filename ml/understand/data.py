"""Training sentences for DARB's sentence reader, made from patterns and real Abu Dhabi place names. Not from real people."""
import re,json,random,os
HERE=os.path.dirname(os.path.abspath(__file__));W=os.path.join(HERE,'..','..','web')
def norm(s):
    s=s.lower();s=re.sub(r'\b([ap])\.?\s?m\b\.?',r'\1m',s);s=re.sub('[\u064b-\u0652\u0640]','',s);s=re.sub('[إأآ]','ا',s).replace('ى','ي').replace('ة','ه').replace('’',"'").replace("'",'').replace('&',' and ')
    return re.sub('[^a-z0-9\u0621-\u064a]+',' ',s).split()
def h32(s):
    x=2166136261
    for c in s:x=((x^ord(c))*16777619)&0xffffffff
    return x^(x>>15)
def places():
    t=open(os.path.join(W,'places.js')).read();L=json.loads(t[t.index('DARB_PLACES=')+12:].rstrip().rstrip(';')).split('\n');en=[];ar=[]
    for l in L:
        a=l.split('|')
        for x in [a[0]]+a[2].split('~'):
            if x and re.search('[a-zA-Z]{2}',x) and 0<len(norm(x))<=6:en.append(x)
        if a[1] and 0<len(norm(a[1]))<=6:ar.append(a[1])
    t=open(os.path.join(W,'names.js')).read();en+=[x.split('|')[0] for x in re.search('STREETS="(.*)"',t)[1].split(';')]*3
    held=lambda x:h32(' '.join(norm(x)))%7==0
    return [x for x in en if not held(x)],[x for x in ar if not held(x)],sorted({x for x in en if held(x)}),sorted({x for x in ar if held(x)})
KEN='mosque|pharmacy|hospital|clinic|doctor|supermarket|grocery store|grocery|shop|atm|bank|cash machine|toilet|bathroom|washroom|restroom|park|mall|shopping mall|cafe|coffee shop|restaurant|place to eat|bus stop|bus station|petrol station|gas station|police station|hotel|school|beach|bench|seat|place to sit|place to rest|taxi'.split('|')
KAR='مسجد|صيدليه|مستشفى|عياده|سوبرماركت|بقاله|صراف|بنك|حمام|دوره مياه|حديقه|مول|مقهى|كوفي|مطعم|موقف باص|محطه باص|محطه بنزين|مركز شرطه|فندق|مدرسه|شاطئ|مقعد|مكان للجلوس'.split('|')
N='one two three four five six seven eight nine ten eleven twelve'.split()
def ten(r):
    k=r.choice(N+[str(i) for i in range(1,13)]*2);return r.choice([f'at {k} pm',f'at {k} am',f'at {k}',f'at {k} thirty',f'at {r.randint(1,12)}:{r.choice(["00","15","30","45"])} pm',f'around {k} pm',f'at half past {k}',f'at {k} in the evening',f'at {k} in the morning',f'by {k} pm','tomorrow morning','tomorrow evening','tomorrow at '+k,'tonight','this evening','this afternoon','after sunset','before sunset','in the morning','in the evening','around noon','at noon',f'in {k} minutes','in an hour','in half an hour',f'in {k} hours','now','right now','later','later today','after maghrib','tomorrow',f'at {r.randint(13,21)}:00',f'{k} pm',f'{k} oclock'])
def tar(r):return r.choice(['الساعه '+str(r.randint(1,12)),'الساعه '+r.choice(['الخامسه','السادسه','السابعه','الثامنه','الرابعه'])+r.choice(['',' مساء',' صباحا']),'الساعه '+str(r.randint(1,12))+' مساء','بكرا الصبح','غدا صباحا','غدا','اليوم المسا','بعد المغرب','بعد العصر','الليله','الان','الحين','بعد ساعه','بعد نص ساعه','المساء','الظهر'])
TO='''i want to go to {to}|take me to {to}|i need to get to {to}|can you take me to {to}|how do i get to {to}|directions to {to}|route to {to}|walk to {to}|show me the way to {to}|i would like to walk to {to}|lets go to {to}|go to {to}|get me to {to}|navigate to {to}|find a walk to {to}|i have to be at {to}|bring me to {to}|going to {to}|heading to {to}|i wanna go to {to}|im trying to reach {to}|my destination is {to}|{to}|{to}|{to}|{to} please|to {to}|guide me to {to}|i want {to}|where is {to}|how far is {to}|i am going to {to}|can we go to {to}|could you guide me to {to}|find {to}|search for {to}|i want to visit {to}|i want to see {to}|help me get to {to}|id like to go to {to}|i need to go to {to}|please take me to {to}|walking to {to}|the destination is {to}|i want to walk to {to}|open {to}|i should be at {to}|meet me at {to}|my friend is at {to}|i have a meeting at {to}|i am late for {to}|is {to} far|show me {to}|i want to eat at {to}|drop me at {to}|i work at {to}'''.split('|')
FROM='''from {from}|starting from {from}|starting at {from}|im at {from}|i am near {from}|im in {from} now|leaving from {from}|and im at {from}|beginning at {from}|i am at {from}|start from {from}|im next to {from}|i will start at {from}|and i start from {from}|im coming from {from}|my start is {from}|right now im at {from}|i am standing at {from}|start point {from}'''.split('|')
BOTH='''from {from} to {to}|i am at {from} and i want to go to {to}|how do i get from {from} to {to}|im at {from} take me to {to}|between {from} and {to}|i am in {from} i need to get to {to}|walk from {from} to {to}|route from {from} to {to}|i want to go from {from} to {to}|take me from {from} to {to}|going from {from} to {to}|directions from {from} to {to}|i need a walk from {from} to {to}|starting at {from} going to {to}|start at {from} and go to {to}|im near {from} how do i get to {to}|{from} to {to}|we are at {from} and we need to go to {to}|show me a walk from {from} to {to}|the start is {from} and the end is {to}|my start is {from} and my destination is {to}|i want to walk between {from} and {to}|i am coming from {from} and going to {to}|start {from} end {to}|make the start {from} and the destination {to}|i came from {from} now i want {to}|find the way from {from} to {to}|how far is it from {from} to {to}'''.split('|')
FIX='''no {to}|no i said {to}|no i meant {to}|not that {to}|change it to {to}|actually {to}|i said {to}|no the other one {to}|wrong i want {to}|no from {from}|the start is {from}|change the start to {from}|no i am at {from}|actually im at {from}|no from {from} to {to}|no it is {to}|instead go to {to}|make it {to}'''.split('|')
NEAR='''nearest {kind}|the nearest {kind}|take me to the nearest {kind}|find me a {kind}|where is the nearest {kind}|closest {kind}|is there a {kind} near me|i need a {kind}|{kind} near me|find the closest {kind}|show me a {kind} nearby|i want to go to the nearest {kind}|i need to find a {kind}|go to the closest {kind}|which {kind} is near|a {kind} please|where is a {kind}|i want a {kind}|can you find a {kind}|look for a {kind}|any {kind} here|take me to a {kind}|are there any {kind} nearby'''.split('|')
NEED='''i use a wheelchair|im in a wheelchair|i am blind|i cannot see|no stairs|without stairs|i walk slowly|i get tired easily|with a lot of shade|in the shade|i need to rest often|with my mother|with my kids|i use a cane|without crossing big roads|avoid the sun|i cant walk far|with benches|its hot|i cant take the heat'''.split('|')
FILL=['','','','','','um','uh','ok','okay','hey','hi','hello','so','please','hey darb','well','right','okay so','darb','yes','alright','excuse me','now','listen']
INT=dict(
start="start|begin|lets go|go|start the walk|begin the walk|im ready|ready|start now|lets start|okay start|yes start|start walking|we can start|go ahead|start navigation|lets walk|take me there now|begin now|good to go",
steps="steps|read the steps|tell me the route|whole route|read the route|what are the directions|read all the steps|describe the route|how do i walk there|list the turns|tell me the directions|what is the route|read it to me first|give me all the turns",
next="next|next step|continue|what next|done|okay next|what is next|go on|im there what now|finished that|next one|then what|carry on|i turned|what do i do next",
repeat="repeat|say that again|again|repeat that|pardon|what did you say|say again|come again|one more time|i did not hear you|can you repeat|sorry|what|please repeat that",
where="where am i|what street is this|where am i now|what is my location|which road is this|tell me where i am|my position|what is around me|what place is this|am i on the right street",
left="how far|how far is it|how long|how much is left|how long is left|how many metres|how many steps left|when will i arrive|how long will it take|is it far|how much longer|are we there yet|how many minutes|am i close|how many more steps",
stop="stop|stop the walk|end|end the walk|finish|im done|stop walking|quit the walk|end navigation|stop now|i want to stop|no more walking",
besttime="when is the best time to go|what is the best time|best time to walk|when should i go|when is it cooler|when is there more shade|is it better later|what time has less sun|when can i go safely|should i wait|tell me the best time to leave|when is it shady|find a cooler time|later|leave later|go later",
heat="how hot is it|what is the temperature|is it hot|is it safe to walk|what is the weather|is it dangerous outside|how is the weather|is it too hot|can i walk in this heat|how much sun is there|is it sunny|weather today|how hot will it be",
help="help|what can i say|what can i ask|help me|how do i use this|what do you do|options|how do you work|what are the commands|instructions please|i need help using this|explain how this works",
home="take me home|go home|home|i want to go home|walk home|directions home|navigate home|lets go home|bring me home|show me the way home",
over="start over|new walk|go back|cancel that|new place|change the place|begin again|start again|forget it|different place|another place|reset|clear that|i want another walk",
leave="leave voice mode|turn off voice|stop talking|exit voice|close voice mode|voice off|be quiet|exit|quit|turn yourself off|stop listening|shut down",
need="i use a wheelchair|i am in a wheelchair now|im blind|i cannot see well|no stairs please|i walk slowly|i get tired easily|i need to rest every 100 metres|i use a cane|i cant walk more than 300 metres|i feel dizzy in the heat|my knees hurt|i need shade|i cant hear well|avoid stairs|not more than three minutes in the sun|i am old and slow|i need benches|i am colour blind|i have a walker",
other="what is your name|who made you|play some music|what is two plus two|how are you|i love you|good morning|thank you|thanks|call my mother|send a message|what day is it|tell me a story|open the window|turn on the light|who won the match|i am hungry|i am bored|what is the time|translate this|hello|hi there|blah blah|the the the|and then he said|yeah i know|what do you think|see you later|nice to meet you")
AINT=dict(start="ابدا|يلا|جاهز|انا جاهز|ابدا المشوار|خلنا نبدا|نبدا الان|انطلق",steps="خطوات|اقرا الخطوات|وصف الطريق|كيف الطريق|قل لي الطريق كامل|الاتجاهات",next="التالي|الخطوه التاليه|كمل|بعدين|وبعدها|خلصت|شو بعد",repeat="كرر|اعد|مره ثانيه|شو قلت|ماذا قلت|عيد|لم اسمع",where="اين انا|وين انا|ما هذا الشارع|موقعي|شو اسم الشارع|حدد موقعي",left="كم باقي|كم بقي|متى اوصل|كم المسافه|هل اقتربت|كم دقيقه|بعيد",stop="توقف|قف|انه المشوار|وقف|انتهيت|خلصنا",besttime="ما افضل وقت|متى يكون ابرد|متى اطلع|متى الجو احسن|لاحقا|وقت فيه ظل",heat="كم الحراره|هل الجو حار|كيف الجو|كيف الطقس|هل المشي امن|درجه الحراره",help="مساعده|ساعدني|ماذا اقول|كيف يعمل|شو تقدر تسوي|التعليمات",home="خذني للبيت|البيت|ارجع البيت|ابغى اروح البيت|ودني البيت",over="من جديد|مشوار جديد|الغ|مكان ثاني|غير المكان|ابدا من جديد",leave="اخرج من وضع الصوت|اطفئ الصوت|اسكت|اغلاق|لا تتكلم",need="انا على كرسي متحرك|بدون درج|امشي ببطء|انا كفيف|اتعب بسرعه|احتاج ارتاح كثير|عندي عصا|ما اتحمل الحر",other="شو اسمك|شكرا|كيف حالك|شغل موسيقى|مرحبا|السلام عليكم|من صنعك|كم الساعه|انا جوعان")
ATO='''اريد الذهاب الى {to}|خذني الى {to}|ابغى اروح {to}|كيف اوصل الى {to}|كيف اروح {to}|اتجاهات الى {to}|{to}|{to}|{to} لو سمحت|الى {to}|ودي اروح {to}|وديني {to}|اين {to}|اريد {to}|الطريق الى {to}|دلني على طريق {to}|اوصلني الى {to}|اريد المشي الى {to}|لازم اروح {to}|ممكن توصلني {to}|اريد ان اذهب الى {to}|عندي اجتماع في {to}|صديقي في {to}'''.split('|')
AFROM='''من {from}|انا في {from}|انا عند {from}|ابدا من {from}|انا الان في {from}|انا جنب {from}|والبدايه من {from}|انا قريب من {from}'''.split('|')
ABOTH='''من {from} الى {to}|انا في {from} واريد الذهاب الى {to}|خذني من {from} الى {to}|كيف اوصل من {from} الى {to}|اريد الذهاب من {from} الى {to}|انا عند {from} ابغى اروح {to}|ابغى اروح من {from} الى {to}|الطريق من {from} الى {to}|من {from} ل {to}|بين {from} و {to}|البدايه {from} والنهايه {to}|امشي من {from} الى {to}'''.split('|')
AFIX='''لا {to}|لا قصدي {to}|غير الى {to}|قلت {to}|لا من {from}|البدايه {from}|لا انا في {from}'''.split('|')
ANEAR='''اقرب {kind}|خذني الى اقرب {kind}|وين اقرب {kind}|اين اقرب {kind}|اريد {kind}|{kind} قريب|ابحث عن {kind}|احتاج {kind}|هل يوجد {kind} قريب|ابغى {kind}|ودني اقرب {kind}'''.split('|')
ANEED='انا على كرسي متحرك|بدون درج|امشي ببطء|في الظل|مع امي|انا كفيف|اتعب بسرعه'.split('|')
AFILL=['','','','','طيب','لو سمحت','يا درب','مرحبا','اه','الان','من فضلك','السلام عليكم']

# --- free composition: opener + wish + movement + place + tail, so wording is not limited to the fixed patterns above ---
SUBJ='i|we|my family|my mother|my father|my wife|my friend|my kids|me and my friend|my brother|the children|everybody|my grandfather'.split('|')
WISH='want to|need to|have to|would like to|would love to|must|should|am trying to|are trying to|was hoping to|plan to|am planning to|wish to|decided to|feel like|think i should|think i will|are supposed to|am supposed to|will|wanted to|hope to|prefer to|got to|gotta|wanna'.split('|')
MOVE='go to|get to|walk to|reach|head to|head for|visit|see|be at|arrive at|travel to|move to|come to|return to|go back to|make it to|stop at|stop by|end up at|end at|find|try|check out|pop into|get over to|walk over to|walk up to|make my way to|find my way to|go towards|walk towards|go and see|meet someone at|have lunch at|have dinner at|pick up something from|buy something at|pray at|work at|study at'.split('|')
ASK='can you|could you|would you|can you please|will you|i want you to|i would like you to|i need you to|are you able to|is it possible to|kindly|just|please|maybe you can|try to|you should|darb can you|darb please|let us|lets'.split('|')
DO='take me to|bring me to|guide me to|guide me towards|lead me to|walk me to|send me to|show me how to get to|show me the way to|tell me the way to|tell me how to reach|help me get to|help me reach|help me find|get me to|get us to|give me directions to|give me the way to|find me a route to|plan a walk to|make a walk to|plan me a route to|find the shady way to|find the coolest way to|calculate the way to|point me to|direct me to|navigate me to|navigate us to|set the destination to|put the destination as|change the destination to|look up|search|get directions to|start a walk to'.split('|')
STAND='i am at|i am in|i am near|i am by|i am next to|i am outside|i am inside|i am standing by|i am standing in front of|i am sitting at|i am staying at|i live near|i live in|i live at|i am leaving|i am just leaving|i left|i just left|i am coming out of|i got off at|i got off the bus at|we are at|we are in|we are near|we parked at|i parked at|my car is at|we just finished at|we finished at|i am stuck at|i am waiting at|i am around|i am close to|i am right by|i am across from|starting point is|my starting point is|the starting point is|my location is|start me at|set the start to|put the start as|start us at|begin at|begin from|leaving|departing from|coming from|i will leave from|i will be at|i am now at|i am currently at|i am currently in|we start at|we will start from|my hotel is|i arrived at|i am still at|i came out of|i walked out of'.split('|')
LINK='and|and then|and now|so|then|but|and from there|because|ok so|now'.split('|')
TAIL='please|thanks|thank you|today|now please|if you can|if possible|as soon as possible|quickly|fast|slowly|with my kids|with my friends|with my mother|every day|again|instead|or is it too far|if it is not too far|is it far|how long will it take|how far is that|by walking|on foot|walking|in the shade|without the sun|with shade|safely|the easy way|the shortest way|the coolest way|for lunch|for dinner|for prayer|for a meeting|for work|because i am late|i am late|i think|you know|or something|and back|for me|with you|right away|before it gets hot|and avoid the sun|and i want to rest on the way|if that is ok|do you know it|do you know the way|like yesterday|for the first time|okay|alright|this time|first|directly|next|from here|from where i am|from my location|from my place'.split('|')
PRE='hello there|good morning|good evening|right so|look|listen|tell me|i was thinking|you know what|my friend told me that|i think|honestly|basically|actually|to be honest|sorry|sorry to bother you|one question|i have a question|quick question|now|today|well|you see|here is the thing|alright then|yes please|no|no no|wait|um well|like|hmm|let me think|i am tired|i am a tourist|this is my first time here|i am new here|i am lost|it is hot|yalla|habibi|salam|as salam alaykum'.split('|')
Q='where is|where exactly is|how far is|how do i find|how can i reach|how can i get to|how to go to|how to get to|how would i get to|how should i go to|what is the way to|what is the best way to|which way to|which direction is|do you know|do you know where is|have you heard of|is there a way to|is there a shady route to|is there a good walk to|can i walk to|could i walk to|can we walk to|is it ok to walk to|should i walk to|how long does it take to get to|how many minutes to|what about|how about|why not|i mean|i was talking about|it is called|the name is|the place is|my destination will be|the destination should be|we are going to|we are heading to|i am heading for|i am on my way to|i am walking to|i am visiting|i am meeting my friend at|my appointment is at|my doctor is at|my school is|my work is at|my house is near|there is a party at|the event is at|i forgot my phone at|i lost my keys at|my car is near'.split('|')
AFTER='is where i want to go|is where i am going|is where i need to be|is the place i want|is the place|is my destination|is the destination|is where we are going|is what i said|that is where i want to go|would be nice|sounds good|is my next stop|is where i have to go|is where i work|please take me there|take me there|i want to go there|lets go there|how do i get there|how far is it|is it far|can i walk there|guide me there'.split('|')
B2=[' {from} to {to}',' {from} until {to}',' {from} till {to}',' {from} all the way to {to}',' {from} towards {to}',' {from} up to {to}',' {from} over to {to}',' {from} and end at {to}',' {from} and finish at {to}',' {from} ending at {to}',' {from} then to {to}',' {from} and go to {to}',' {from} and walk to {to}',' {from} and the destination is {to}']
B3='can i walk from|could we go from|is it far from|a walk from|a route from|a shady walk from|go from|get from|walk me from|guide me from|lead me from|travel from|the way from|the best way from|the shortest way from|how long is it from|how many minutes from|how to go from|how can i get from|i am walking from|we are going from|i need to go from|we want to walk from|please plan a walk from|make a route from|start from|begin at|starting from|starting at|start me off at|leave from|leaving from|something from|directions please from'.split('|')
KQ='where can i get|where could i find|where do i find|do you know a|do you see a|is there any|are there any|i am looking for a|i am looking for the nearest|i am searching for a|i must find a|i have to find a|we need a|we are looking for a|my son needs a|my mother needs a|take us to the nearest|bring me to the nearest|bring me to a|guide me to the closest|get me to the nearest|show me the closest|tell me where the nearest|what is the nearest|what is the closest|which is the closest|find us a|i would like a|i want to find a|i want to go to a|i need to go to a|i need to use a|can we stop at a|lets find a|lets go to a|is there some|a|the closest|some|any'.split('|')
KT='around here|around|near here|near me|nearby|close by|close to me|close to here|near to me|here|fast|quickly|now|right now|please|in this area|in the area|on the way|next to me|within walking distance|that is open|that is close|for me|as soon as possible|not far|not too far|i can walk to|with shade|urgently|anywhere|around this place|somewhere'.split('|')
ASTAND='انا موجود في|انا واقف في|انا واقف قدام|انا ساكن في|انا ساكن قرب|طلعت من|توني طالع من|نحن في|احنا في|احنا عند|انا حاليا في|انا قدام|مكاني|موقعي|البدايه من|ببدا من|نبدا من|انا خارج من|سيارتي عند|انا قاعد في|انطلق من|وصلت'.split('|')
AGO='اريد ان اصل الى|اريد الوصول الى|ابي اروح|ابي اوصل|بغيت اروح|نبي نروح|نبغى نروح|نريد ان نذهب الى|نريد الذهاب الى|احتاج اروح|احتاج الوصول الى|احتاج ان اذهب الى|لازم اكون في|لازم اوصل|يجب ان اصل الى|ودي ازور|ودي اوصل|ودي اشوف|نبي نتمشى الى|نمشي الى|ابغى امشي الى|ابغى اوصل|حاب اروح|حابين نروح|رايح|رايح الى|متوجه الى|ذاهب الى|هل يمكنك اخذي الى|هل يمكنني المشي الى|هل تستطيع ان توصلني الى|ممكن تاخذني الى|ممكن توديني|ممكن توصف لي طريق|اوصف لي الطريق الى|ارشدني الى|وجهني الى|ساعدني اوصل الى|شو الطريق الى|شلون اروح|شلون اوصل|كيف يمكنني الوصول الى|كيف نوصل|وين يقع|اين يقع|وين مكان|كم يبعد|الوجهه|وجهتي|المكان اسمه|ابحث لي عن طريق الى|ودنا|خذنا الى|وصلني|روح الى|موعدي في|اهلي في|دوامي في|انتظرهم في'.split('|')
ALINK='و|والحين|والان|وبعدين|بس|وعندي مشوار|لاني'.split('|')
ATAIL='لو سمحت|من فضلك|شكرا|بسرعه|الحين|اليوم|في الظل|مشي|على الاقدام|مع عيالي|مع اهلي|مع امي|قبل الحر|بدون شمس|اذا ممكن|هل هو بعيد|بعيد ولا قريب|كل يوم|مره ثانيه|بدون درج|من هنا|من مكاني'.split('|')
AB=['من {from} حتى {to}','من {from} لين {to}','من {from} الى {to}','من عند {from} الى {to}','بديت من {from} ورايح {to}','من {from} لحد {to}','بين {from} وبين {to}','{from} الى {to}','من {from} وانتهي في {to}','{to} من عند {from}','{to} من {from}','اطلع من {from} واوصل {to}']
AKQ='وين احصل|وين القى|وين اجد|ابي|ابغى اروح|اين اجد|احتاج الى|نحتاج|ادور|ادور على|ابحث عن|هل هناك|فيه|في|اريد اقرب|دلني على اقرب|وصلني اقرب|خذنا الى اقرب|ما هو اقرب|شو اقرب|وين يوجد|لازم الاقي|امي تحتاج|ولدي يحتاج'.split('|')
AKT='قريب|قريب مني|قريب من هنا|هنا|جنبي|بسرعه|الحين|لو سمحت|في المنطقه|حولي|في الطريق|من فضلك|ضروري'.split('|')
MORE=dict(
start="we are ready|i am ready to walk|lets begin the walk|i want to start walking|please start the walk|off we go|here we go|ok i am ready to go|begin walking|yes begin|start guiding me|you can start now|lets go now|i am leaving now start|start please|ready to leave|set off",
steps="what turns do i take|give me the directions first|what is the way|read the way to me|tell me the way step by step|which streets will i take|explain the way|walk me through the route|what streets do we use|how does the route go|say the steps before we start|tell me about the route|give me all the steps",
next="i turned what now|i am at the corner|i reached the corner|i did it|i am at the end of the street|i crossed the road|after that|what is after this|where do i turn now|what is my next turn|which way now|left or right|move on|i passed it|i finished this step|reached it|got it next|and after this",
repeat="i missed it|i missed what you said|could you repeat it|i could not hear|say it again please|tell me again|what was that again|repeat the last one|can you say it again|too fast|i do not understand|huh|excuse me what",
where="where are we|where are we now|can you tell me where i am|what road am i on|which street am i on now|name of this street|find my location|locate me|where did we get to|i am lost where am i|what is this place|what building is this|am i lost|where is here",
left="how much more|how long until we arrive|how many metres to go|is there a lot left|what is the distance left|how far do i still have to go|how much longer do i walk|when do we get there|when do i arrive|is it close|did we arrive|how much time is left|will it take long|how many minutes left",
stop="stop guiding me|i do not want to continue|i want to end this|please stop the walk|finish the walk|enough walking|i am finished|i have arrived stop|end it here|that is enough|we are done|cancel navigation|i quit walking",
besttime="when is it best to walk|is it cooler tonight|would it be better in the evening|what time is good for walking|when will it be cooler|when does the sun go down|will there be more shade later|when should we leave|is morning better|is there a better time|what hour is best|at what time is it coolest|when will the street be shaded|should i go earlier or later|find me a better time",
heat="how hot is it outside|how warm is it|what is the weather like|is the sun strong|is the sun very strong|is it dangerous to walk now|can i go out in this heat|temperature now|what is the temperature now|how many degrees is it|is it humid|will the heat hurt me|is it burning outside|is it ok to walk in the sun now|tell me the weather",
help="what are you able to do|tell me what i can say|what can you help me with|give me instructions|how do i talk to you|teach me how to use this|what does this app do|i am confused|i need instructions|show me how to use it|which commands are there|what do i say now|how can you help",
home="get me home|i need to go home|i want to return home|back home|take me back home|can you take me home|how do i get home|return home|go to my home|bring us home|i am going home|walk me home please|take me to my house|my house please",
over="another destination|i want to change where i am going|choose another place|scrap that|clear everything|delete that|i want a new walk|not this one start again|wrong place start again|from the beginning|restart|start from zero|let me choose again|different destination please",
leave="turn off the voice|turn the voice off now|stop speaking|please stop speaking|no more talking|end voice mode|get out of voice mode|leave this mode|switch off the microphone|close this|i am done talking|goodbye|bye|bye bye",
need="i have a wheelchair|i move with a wheelchair|my mother uses a wheelchair|i am in a chair|i have bad knees|my knees hurt|my back hurts when i walk|walking hurts me|my legs are weak|i cannot climb stairs|i cannot do steps|i need a ramp|i need a place to sit often|i need to sit down every few minutes|i must rest a lot|i get out of breath|i am pregnant|i am old|i am an old man|i use crutches|i have a stroller|i have a baby with me|the sun makes me sick|i get dizzy|i cannot stay in the sun|i need a lot of shade|i am deaf|i have low vision|i cannot see the screen|i am scared of big roads|i do not like crossing roads|i cannot walk for long|i can only walk 200 metres|keep me out of the sun|i have a heart problem|loud places bother me",
other="how old are you|what is your favourite food|my name is ali|i like football|the weather man said so|are you a robot|are you real|tell me the news|sing a song|set an alarm|open the camera|take a photo|call me a taxi please|how much does it cost|who is the president|what is ten times five|i went there last year|he said it was good|she is my sister|it was nice|maybe|not sure|never mind|nothing|just talking|it is blue|good night|happy birthday|testing testing|one two three|check check")
AMORE=dict(
start="توكلنا على الله|خل نبدا|خلينا نمشي|يلا نروح|ابدا الان|نبدا المشي|انا جاهز نبدا|بسم الله نبدا|هيا بنا|ابدا الملاحه|امش",
steps="شو الخطوات|عطني الطريق|اشرح لي الطريق|كيف امشي|اي شارع اخذ|اقرا الطريق|قول الخطوات قبل ما نبدا|ما هي الاتجاهات",
next="شو الخطوه الجايه|وصلت الزاويه|وين الف الحين|وبعد هذا|قطعت الشارع|الحين شو|خلصت هذا|يمين ولا يسار|ثم ماذا|اللي بعده",
repeat="ممكن تعيد|ما سمعتك|لم افهم|ما فهمت|قولها مره ثانيه|اعد من فضلك|عيدها|نعم شو قلت|كرر لو سمحت",
where="وين احنا|وين احنا الحين|اين نحن|انا ضايع|اي شارع هذا|شو هذا المكان|في اي مكان انا|اين موقعي الان",
left="باقي كثير|كم متر باقي|كم الوقت الباقي|قربنا نوصل|وصلنا|هل هو بعيد|متى نوصل|كم دقيقه باقي|كم باقي لين نوصل",
stop="ما ابغى اكمل|ما ابي امشي|بس خلاص|انهي الملاحه|اريد التوقف|وصلت خلاص|يكفي|كافي",
besttime="متى يبرد الجو|المسا احسن ولا الصبح|اي ساعه احسن|متى يخف الحر|شو احسن وقت للمشي|متى يكون فيه ظل|هل انتظر",
heat="الشمس قويه|كم درجه الحراره|الجو حار اليوم|كيف الجو برا|هل الشمس قويه|الحر شديد|هل امشي في هذا الحر|كم الحراره الحين",
help="علمني كيف استخدمك|شو اقول|كيف استخدم التطبيق|شو تسوي|بماذا تساعدني|احتاج تعليمات|اشرح لي كيف يعمل",
home="ابغى ارجع البيت|رجعني البيت|بغيت اروح البيت|الى المنزل|خذني الى المنزل|ابي بيتي",
over="ابغى مكان ثاني|غير الوجهه|امسح|ابدا من البدايه|مكان غير هذا|بدلت رايي|الغي كل شي",
leave="اطفي الصوت|سكر الصوت|وقف الكلام|مع السلامه|اطلع من وضع الصوت|خلاص اسكت",
need="عندي كرسي متحرك|امي على كرسي متحرك|ركبتي توجعني|رجلي توجعني|ما اقدر امشي كثير|ما اقدر اصعد الدرج|احتاج اجلس كل شوي|انا كبير في السن|ما اشوف زين|الشمس تتعبني|ظهري يوجعني|احتاج ظل كثير|انا حامل|معي عربه اطفال|اخاف من الشوارع الكبيره|لا استطيع صعود السلالم",
other="كم عمرك|احبك|شو الاخبار|صباح الخير|مساء الخير|اسمي احمد|اتصل بامي|غني لي|من انت|ما ادري|يمكن|ولا شي|كيف العائله|الاكل لذيذ")
def pick(r,l,p=1.):return r.choice(l) if r.random()<p else ''
def freeroute(r,a):
    if a:
        u=r.random()
        if u<.3:x=[pick(r,AGO),r.choice(AB)]
        elif u<.55:x=[pick(r,ASTAND)+' {from}',pick(r,ALINK,.6),pick(r,AGO)+' {to}']
        elif u<.65:x=[pick(r,AGO)+' {to}',pick(r,ALINK,.4),pick(r,ASTAND)+' {from}']
        else:x=[pick(r,AGO)+' {to}']
        return x+[pick(r,ATAIL,.3)]
    s=lambda:r.choice([r.choice(SUBJ)+' '+r.choice(WISH)+' '+r.choice(MOVE),'i '+r.choice(WISH)+' '+r.choice(MOVE),r.choice(ASK)+' '+r.choice(DO),r.choice(DO),r.choice(Q),'to','i want','i need'])+' {to}'
    u=r.random();b=pick(r,PRE,.25)
    if u<.3:x=[s()]
    elif u<.4:x=['{to} '+r.choice(AFTER)]
    elif u<.62:x=[r.choice(STAND)+' {from}',pick(r,LINK,.7),s()]
    elif u<.72:x=[s(),pick(r,LINK,.5),r.choice(STAND)+' {from}']
    elif u<.8:x=[s(),'from {from}']
    else:x=[pick(r,B3+['i '+w+' go from' for w in WISH[:8]]+[a+' take me from' for a in ASK[:8]],.9)+r.choice(B2)]
    return [b]+x+[pick(r,TAIL,.35)]
SW=[('kh','k'),('k','q'),('q','k'),('gh','g'),('h',''),('th','t'),('dh','d'),('z','s'),('s','z'),('ee','i'),('i','ee'),('oo','u'),('u','oo'),('a','e'),('e','a'),('w','v'),('y','i'),('f','v'),('p','b'),('b','p'),('d','t'),('t','d'),('aa','a'),('ou','o'),('r','')]
def rough(r,ws):   # how a speech recogniser might spell an unfamiliar name
    ws=list(ws);o=[]
    for w in ws:
        if re.match('[a-z]',w) and r.random()<.35:
            for _ in range(r.choice([1,1,2])):
                a,b=r.choice(SW)
                if a in w and len(w)>3:i=w.index(a);w=w[:i]+b+w[i+len(a):]
        if w and w!='al' or r.random()<.75:o.append(w)
    if len(o)>1 and o[0] in('al','el') and r.random()<.25:o=[o[0]+o[1]]+o[2:]
    return [x for x in o if x] or ws
def common():
    from wordfreq import top_n_list
    bad=set('to from at near towards nearest closest and between reach'.split());return [w for w in top_n_list('en',3000) if re.fullmatch('[a-z]{2,12}',w) and w not in bad],[norm(w)[0] for w in top_n_list('ar',2500) if norm(w) and re.fullmatch('[\u0621-\u064a]{2,10}',norm(w)[0]) and norm(w)[0] not in('من','الي','عند','في','اقرب')]
KEEP=set('to from at in near by towards until till reach leaving start starting begin beginning destination end between nearest closest no not i من الي عند في اقرب لين حتي البدايه'.split())
def make(n=60000,seed=7):
    r=random.Random(seed);en,ar,_,_=places();out=[];CE,CA=common()
    def chatter(w,t,a):   # swap or add everyday words outside the names, so names are told apart from ordinary talk
        W=CA if a else CE;o=[];q=[]
        for x,y in zip(w,t):
            if y=='O' and x not in KEEP and r.random()<.1:x=r.choice(W)
            o.append(x);q.append(y)
        if r.random()<.12:k=r.randint(1,5);o=[r.choice(W) for _ in range(k)]+o;q=['O']*k+q
        if r.random()<.1 and q[-1]=='O':k=r.randint(1,4);o+=[r.choice(W) for _ in range(k)];q+=['O']*k
        return o,q
    def fill(p,nm,kind,tm,noise=True):
        w=[];t=[]
        for part in re.split(r'(\{\w+\})',p):
            if part in('{to}','{from}'):x=norm(r.choice(nm));x=rough(r,x) if noise and r.random()<.45 else x;k=part[1:-1].upper()
            elif part=='{kind}':x=norm(r.choice(kind));k='KIND'
            elif part=='{time}':x=norm(tm(r));k='TIME'
            else:w+=(x:=norm(part));t+=['O']*len(x);continue
            if k=='TO' and re.match('[a-z]',x[0]) and x[0] not in('the','al') and r.random()<.12:w.append('the');t.append('O')
            if k=='KIND' and re.match('[a-z]',x[0]) and r.random()<.05:x[-1]+='s'
            w+=x;t+=['B-'+k]+['I-'+k]*(len(x)-1)
        return w,t
    while len(out)<n:
        a=r.random()<.3;nm=ar if a else en;K=KAR if a else KEN;tm=tar if a else ten;F=AFILL if a else FILL;ND=ANEED if a else NEED;u=r.random();parts=[r.choice(F)]
        if r.random()<.42:it,u='route',2;parts+=freeroute(r,a)
        elif r.random()<.1:
            it,u='nearest',2;parts+=[pick(r,PRE,.2) if not a else '',r.choice(AKQ if a else KQ)+' {kind}',pick(r,AKT if a else KT,.7)]
        elif u<.24:it='route';parts+=[r.choice(ATO if a else TO)]
        elif u<.44:it='route';parts+=[r.choice(ABOTH if a else BOTH)]
        elif u<.56:it='route';x=[r.choice(ATO if a else TO),r.choice(AFROM if a else FROM)];parts+=x if r.random()<.7 else x[::-1]
        elif u<.59:it='route';parts+=[r.choice(AFROM if a else FROM)]
        elif u<.64:it='route';parts+=[r.choice(AFIX if a else FIX)]
        elif u<.76:it='nearest';parts+=[r.choice(ANEAR if a else NEAR)]
        else:it=r.choice(list(INT));parts+=[r.choice([(AINT if a else INT)[it],(AMORE if a else MORE)[it]][r.random()<.6].split('|'))]
        if it=='route':
            if r.random()<.22:parts.insert(r.choice([1,len(parts),len(parts)]),'{time}')
            if r.random()<.12:parts.insert(r.choice([1,len(parts)]),r.choice(ND))
        elif it=='nearest' and r.random()<.1:parts.append(r.choice(ND))
        if r.random()<.1:parts.append('please' if not a else 'من فضلك')
        w,t=fill(' '.join(p for p in parts if p),nm,K,tm)
        if r.random()<(.5 if it in('route','nearest') else .12):w,t=chatter(w,t,a)
        if w and len(w)<=30:out.append((it,w,t))
    return out
def test(seed=11,each=4,mod='test_phrases'):
    T=__import__(mod);r=random.Random(seed);_,_,en,ar=places();o=[]
    for ph,nm,K,tm in((T.EN,en,KEN,ten),(T.AR,ar,KAR,tar)):
        for it,p in ph:
            for _ in range(each if '{' in p else 1):
                w=[];t=[]
                for part in re.split(r'(\{\w+\})',p):
                    if part[:1]=='{':x=norm(tm(r) if part=='{time}' else r.choice(K if part=='{kind}' else nm));k=part[1:-1].upper();w+=x;t+=['B-'+k]+['I-'+k]*(len(x)-1)
                    else:x=norm(part);w+=x;t+=['O']*len(x)
                o.append((it,w,t))
    return o
