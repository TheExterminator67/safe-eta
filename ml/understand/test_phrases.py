"""Test sentences for DARB's sentence reader. Written before the training sentences and never used for training.
They were written by the team's AI assistant, not collected from real people. {to} {from} {time} {kind} are filled with
place names that the model never sees in training."""
EN=[('route',s) for s in '''what's the best way for me to reach {to} if i'm standing outside {from}
could we head over to {to} i just left {from}
my sister is waiting for me at {to} and i'm still at {from}
i was wondering if you could help me find {to}
okay so i'm currently at {from} and i need to be at {to} by {time}
is it possible to walk from {from} all the way to {to}
get me from {from} over to {to} please
i'd rather go to {to} today
we are visiting {to} {time} and we start from {from}
plan something from {from} ending at {to}
i left my bag at {to} so i have to go back there
how long would it take to walk to {to} from {from}
which way is {to}
i am with my grandmother and we want to walk to {to}
point me towards {to}
from {from} i'd like to end up at {to} {time}
i've got an appointment at {to} {time}
umm can you like take me to {to} from here
set {to} as my destination and {from} as the start
i just want a shaded walk to {to}
i use a wheelchair and i want to go to {to} from {from}
yeah so basically {to} is where i want to go
start me off at {from} and finish at {to}
leave {from} {time} and go to {to}
i need to meet someone near {to}
sorry i meant {to}
no no take me to {to} instead
the place is called {to}
i'm outside {from} which way to {to}
walk me home no wait to {to}
tell me how to go to {to} from {from} without stairs
i want to go to this place {to} from this place {from}'''.split('\n')]
EN+=[('nearest',s) for s in '''i really need a {kind}
is there a {kind} around here
where can i find the closest {kind}
any {kind} close to me
i'm looking for a {kind} nearby
get me to a {kind} quickly'''.split('\n')]
EN+=[(i,s) for i,l in dict(start="i'm good to go now|okay let's do it|we can leave now",steps="read me the turns first|what does the whole route look like|tell me every turn",next="i've done that what comes after|okay what now|keep going",repeat="sorry what was that|say it one more time|i didn't get that",where="which street am i on|tell me my position|do you know where i am right now",left="am i nearly there|how much further is it|how many minutes until i get there",stop="that's enough for today|i want to finish the walk|cancel the walk",besttime="when should i leave to avoid the sun|what hour has the most shade|is it better to go in the evening",heat="is it too hot to walk right now|what's the temperature outside|will i be ok in this weather",help="how does this work|what can you do|i don't know what to say",home="i want to go back home|bring me to my house",over="forget that and begin again|i changed my mind about everything",leave="switch the voice off|i don't want to talk any more",need="i get tired quickly and need to sit down a lot|i can't use stairs|i am in a wheelchair",other="what is the capital of france|tell me a joke|did you watch the football").items() for s in l.split('|')]
AR=[('route',s) for s in '''كيف أوصل {to} وأنا الحين في {from}
لو سمحت أبغى أروح {to} من {from}
أنا واقف عند {from} وأريد الوصول إلى {to}
عندي موعد في {to} {time}
وين {to}
نريد نمشي من {from} لين {to}
ممكن تدلني على {to}
ودني {to} {time}
الوجهة {to} والبداية {from}
أختي تنتظرني في {to}'''.split('\n')]+[('nearest',s) for s in '''أدور على {kind} قريب
فيه {kind} هنا'''.split('\n')]+[(i,s) for i,l in dict(start="يلا نمشي",next="وبعدين وين",repeat="ما سمعت عيد مرة ثانية",where="أنا في أي شارع",left="كم باقي وأوصل",heat="الجو حار برا",besttime="متى أفضل وقت أطلع",stop="خلاص أنهي المشوار",help="كيف أستخدمك",need="ما أقدر أطلع درج").items() for s in l.split('|')]
