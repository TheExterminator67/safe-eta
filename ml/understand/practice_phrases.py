"""Practice sentences used while improving the reader (never for the reported score). Written by the team's AI assistant."""
EN=[('route',s) for s in '''hello there i would love a walk that ends at {to}
my friends are having dinner at {to} and i am stuck at {from}
right so we finished at {from} and now we need {to}
could i walk to {to} or is it too far
i think i want to try {to}
if i start walking from {from} can i make it to {to} {time}
help my mom get to {to}
we parked at {from} and we want to see {to}
need to pick up my son from {from} no actually go to {to}
{to} is my destination today
please plan a walk for me {time} to {to}
what about {to}
so i am by {from} trying to find my way to {to}
do you know the way to {to}
the kids want to go to {to} so lets do that
i would like you to guide me from {from} towards {to}
tomorrow i must go to {to}
i got off the bus at {from} and need to walk to {to}
can we do {from} to {to} in the shade
i live near {from} and i go to {to} every day
where exactly is {to}
is there a shady way to {to} from {from}
first {from} then {to}
i was told to go to {to}
put {to} in as the place i am going
i am leaving {from} now heading for {to}'''.split('\n')]
EN+=[('nearest',s) for s in '''what is the nearest {kind} to me
i have to find a {kind} fast
do you see a {kind} around
bring me to the closest {kind} please
where would i find a {kind}'''.split('\n')]
EN+=[(i,s) for i,l in dict(start="yes i want to begin|we are ready to walk|off we go",steps="give me the directions before we go|what turns do i make",next="i am at the corner now|alright and then",repeat="i missed that|could you say that once more",where="what road am i standing on|can you tell me where we are",left="how many metres to go|will it take much longer",stop="stop guiding me|i do not want to walk any more",besttime="would it be cooler in an hour|what is a good time to walk",heat="how warm is it outside|is the sun strong",help="tell me what you can do|i need some instructions",home="get me home|i want to return home",over="scrap that i want another place|lets start from zero",leave="turn the voice off now|please stop speaking to me",need="walking hurts my knees|i move with a wheelchair|i need somewhere to sit often",other="what is your favourite colour|the weather man said so|my name is ahmed").items() for s in l.split('|')]
AR=[('route',s) for s in '''انا موجود في {from} وودي اوصل {to}
هل يمكنك اخذي الى {to}
بغيت اروح {to} من عند {from}
نبي نتمشى الى {to} {time}
اوصف لي الطريق من {from} حتى {to}
لازم اكون في {to} {time}
طلعت من {from} ورايح {to}
احتاج الذهاب الى {to}'''.split('\n')]+[('nearest',s) for s in '''وين احصل {kind}
ابي {kind} قريب مني'''.split('\n')]+[(i,s) for i,l in dict(start="توكلنا على الله نبدا",next="وصلت الزاويه وبعدين",repeat="ممكن تعيد",where="وين احنا الحين",left="باقي كثير",heat="الشمس قويه",stop="ما ابغى اكمل",help="علمني كيف استخدمك",need="ركبتي توجعني من المشي").items() for s in l.split('|')]
