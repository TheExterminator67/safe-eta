"""Drives the app in a real browser: python3 -m http.server -d web 8771, then python3 tests/ui.test.py AXE_JS_PATH
Without internet it uses the bundled neighbourhood."""
import asyncio,sys,json
from playwright.async_api import async_playwright
AXE=open(sys.argv[1]).read();U="http://127.0.0.1:8771/app.html";ok=0
def T(n,c,x=""):
    global ok
    print(("ok   " if c else "FAIL ")+n,x if not c or x else "");ok+=bool(c);bad.append(n) if not c else None
bad=[]
async def axe(pg,n):
    await pg.evaluate(AXE);r=await pg.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+' '+v.impact+' '+v.nodes.slice(0,3).map(n=>n.target.join(' ')).join(' | ')))")
    T("axe "+n,not r,str(r) if r else "")
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"]);errs=[]
    async def new(w=390,h=844,**k):
        c=await b.new_context(viewport={"width":w,"height":h},**k);g=await c.new_page();g.on("pageerror",lambda e:errs.append(str(e)));await g.goto(U);await g.wait_for_function("window.DARB");await g.evaluate("DARB.ready");await g.evaluate("DARB.S.live=false;DARB.S.month=6;DARB.S.minute=840");await g.wait_for_timeout(200);return g
    async def ex(g,i): await g.click("#b-ex");await g.click(f"[data-ex='{i}']");await g.wait_for_function("DARB.res");await g.wait_for_timeout(200)
    async def limits(g,**k):
        await g.click("#b-needs");
        for q in("sun","gap","len"):await g.fill("#n-"+q,str(k.get(q,"")))
        await g.click("#f-needs [type=submit]");await g.wait_for_timeout(150)
    st="DARB.res.status"
    # keyboard only, no mouse, no map
    g=await new();await g.keyboard.press("Tab");T("first Tab stop offers voice mode",await g.evaluate("document.activeElement.id")=="b-voice");await g.keyboard.press("Tab");await g.keyboard.press("Enter")
    T("the next one removes the map and moves to the field",await g.evaluate("document.activeElement.id=='q'&&getComputedStyle(document.querySelector('.mapbox')).display=='none'"))
    await g.keyboard.type("world tr");await g.keyboard.press("ArrowDown");await g.keyboard.press("Enter");await g.wait_for_function("DARB.res");await g.wait_for_timeout(200)
    T("typing + arrows + Enter reaches a route",await g.evaluate("DARB.S.screen=='route'&&document.activeElement.id=='h-route'"))
    T("the result is announced in words",await g.evaluate("/DARB: \\d+ min, \\d+ m.*Fastest/.test(document.getElementById('live').textContent)"),await g.inner_text("#live"))
    T("written steps are open without a map",await g.locator("#steps li").count()>=4)
    for _ in range(40):
        await g.keyboard.press("Tab")
        if await g.evaluate("document.activeElement.dataset.do=='start'"):break
    await g.keyboard.press("Enter");await g.wait_for_timeout(150);n=0
    while await g.evaluate("DARB.nav.legs[Math.max(0,DARB.nav.i)].mod!='arrive'") and n<20:
        await g.focus("#g-next");await g.keyboard.press("Enter");n+=1;await g.wait_for_timeout(40)
    await g.wait_for_timeout(100);T("whole walk finished by keyboard, no map",n<20,await g.inner_text("#h-go"))
    # limits through the real form
    g=await new();await ex(g,1);full=await g.evaluate("DARB.res.darb.len")
    for k,lo,hi in(("len",300,int(full)+1),("sun",0,30),("gap",10,2000)):
        await limits(g,**{k:lo});a=await g.evaluate(st+"+DARB.res.nearest.verdict.items.map(x=>x.k)");await limits(g,**{k:hi});c=await g.evaluate(st);T(f"field {k} works alone ({lo} / {hi})",c=="fits" and a!="fits"+k,a+" / "+c)
    await limits(g,len=100);T("no match hides Start",await g.locator("[data-do=start]").count()==0 and "No matching route" in await g.inner_text("#verdict"))
    await limits(g);T("clearing limits restores the walk",await g.evaluate(st)=="fits" and await g.locator("[data-do=start]").count()==1)
    await g.click("#b-needs");await g.fill("#n-sun","abc");await g.click("#f-needs [type=submit]");T("a bad number is refused with a message and focus",await g.evaluate("document.activeElement.id=='n-sun'&&document.getElementById('e-sun').textContent.length>5&&document.getElementById('d-needs').open"));await g.keyboard.press("Escape")
    await limits(g,sun=4);await g.click("#cards [value=fast]",force=True);await g.wait_for_timeout(100);T("a fastest walk over the limit can be viewed but not started",await g.evaluate("DARB.res.fastest.verdict.status")=="over" and await g.locator("[data-do=start]").count()==0)
    # Fatima's story
    g=await new();await ex(g,2);T("Fatima: no match first",await g.evaluate(st)=="none");await g.click("[data-do=cool]");await g.click("[data-do=gap]");T("then: cannot confirm",await g.evaluate(st)=="unknown");await g.click("[data-do=later]");T("then: a later start fits",await g.evaluate(st)=="fits",await g.inner_text("#when-t"));T("her saved limit was not changed",await g.evaluate("DARB.S.needs.gap")==150)
    # other states
    g=await new();await g.fill("#q","zzz");await g.keyboard.press("Enter");T("unknown place explains itself",await g.is_visible("#q-msg"));await g.fill("#q","ansari");await g.keyboard.press("Enter");T("start = destination is refused",await g.evaluate("DARB.S.screen=='home'"))
    await g.fill("#q","qasr");await g.keyboard.press("Enter");await g.wait_for_function("DARB.res");await g.evaluate("DARB.S.minute=660;document.getElementById('r-time').value=660;document.getElementById('r-time').dispatchEvent(new Event('input'))");T("identical routes show one card",await g.locator(".card").count()==1)
    g=await new();await g.click("#b-tap");await g.wait_for_timeout(200);await g.mouse.click(200,600);await g.wait_for_timeout(600);T("picking on the map plans a walk",await g.evaluate("DARB.S.screen")=="route")
    g=await new();await g.evaluate("delete window.SpeechRecognition;delete window.webkitSpeechRecognition;window.SpeechRecognition=undefined;window.webkitSpeechRecognition=undefined");await g.click("#b-mic");await g.wait_for_timeout(150);T("no microphone: message, and focus in the field",await g.is_visible("#q-msg") and await g.evaluate("document.activeElement.id=='q'"))
    g=await new();await g.evaluate("window.__quick=1;window.webkitSpeechRecognition=window.SpeechRecognition=function(){this.start=()=>setTimeout(()=>this.onresult({results:[[{transcript:'take me to world trade center mall'}]]}),50)}");await g.click("#b-mic");await g.wait_for_timeout(500);T("speech is confirmed before it is used",await g.is_visible("#confirm") and await g.evaluate("DARB.S.screen")=="home",await g.inner_text("#confirm-t"));await g.click("#c-yes");T("yes plans the walk",await g.evaluate("DARB.S.screen")=="route")
    # what each disability option really changes
    async def on(*ks):
        g=await new()
        for k in ks:
            await g.click(f"#chips [data-help={k}]")
        return g
    async def plan(g):await g.fill("#q","world");await g.press("#q","Enter");await g.wait_for_function("DARB.res");await g.wait_for_timeout(200)
    cls="document.documentElement.classList.contains"
    g=await on("wheel");await plan(g);T("wheelchair: no stairs, slower, and says ramps are unknown",await g.evaluate("DARB.S.needs.noStairs&&DARB.S.needs.pace=='wheelchair'&&DARB.res.status=='unknown'") and "Ramps" in await g.inner_text("#verdict"))
    g=await on("cane");await plan(g);T("cane: no stairs, slowest pace, prefers rests",await g.evaluate("DARB.S.needs.noStairs&&DARB.S.needs.pace=='walker'&&DARB.S.needs.soft==200"))
    g=await on("blind");await plan(g);T("blind: no map, voice, step counts, written steps open",await g.evaluate(cls+"('nomap')&&DARB.S.needs.voice&&!document.getElementById('steps').hidden") and "steps" in await g.inner_text("#steps"));await g.click("[data-do=start]");await g.wait_for_timeout(150);T("blind: the first instruction is announced with a step count",await g.evaluate("/about \\d+ steps/.test(document.getElementById('live').textContent)"),await g.inner_text("#live"))
    g=await on("low");T("low vision: larger text, high contrast, voice",await g.evaluate(cls+"('big')&&"+cls+"('hc')&&DARB.S.needs.voice&&getComputedStyle(document.documentElement).fontSize=='21px'"))
    g=await on("colour");await plan(g);T("colour blind: blue and orange, with words on the route",await g.evaluate("getComputedStyle(document.querySelector('.rib .shade')).backgroundColor=='rgb(0, 58, 140)'") and await g.locator(".runlab").count()>0)
    await g.click('#b-back');await ex(g,1);T("opening an example keeps colour-blind mode on",await g.evaluate("DARB.S.help.colour===true&&getComputedStyle(document.querySelector('.rib .shade')).backgroundColor=='rgb(0, 58, 140)'"));await g.click('#b-back');await ex(g,4);await g.click('#vm-x');await g.click('#b-back');await ex(g,5);T("the blind example does not stay on for the next one",await g.evaluate("!DARB.S.help.blind&&DARB.S.help.colour&&DARB.S.help.wheel"))
    g=await on("deaf");await g.wait_for_timeout(1700);await plan(g);await g.click("[data-do=start]");await g.click("#g-next");T("deaf: the screen flashes at a turn, no voice needed",await g.evaluate("document.getElementById('flash').classList.contains('on')&&!DARB.S.needs.voice"))
    g=await on("simple");await plan(g);T("simple: one card, fewer buttons, no motion",await g.locator(".card").count()==1 and not await g.is_visible("#b-cmp") and await g.evaluate(cls+"('still')"));await g.click("[data-do=both]");T("simple: the fastest walk can still be shown",await g.locator(".card").count()==2)
    g=await new();await plan(g);a=await g.evaluate("DARB.res.darb.min");g=await on("tired");await plan(g);T("tires easily: slower pace, heat counts more",await g.evaluate("DARB.res.darb.min")>a and await g.evaluate("DARB.S.needs.sens==2"))
    g=await on("wheel","blind","deaf");T("options combine",await g.evaluate("DARB.S.needs.pace=='wheelchair'&&DARB.S.needs.nomap&&DARB.S.needs.flash&&DARB.S.needs.voice"))
    for k in("wheel","blind","deaf"):await g.click(f"#chips [data-help={k}]")
    T("and every option can be undone",await g.evaluate("DARB.S.needs.pace=='adult'&&!DARB.S.needs.nomap&&!DARB.S.needs.voice&&!DARB.S.needs.noStairs&&!"+cls+"('nomap')"))
    # AI reader, documents, sharing, heat, best time
    g=await new();await g.click("#b-tell");await g.fill("#tell-q","I walk with a cane and cannot take the heat. Rest every 150 m, no more than 400 metres.");await g.click("#f-tell [type=submit]");T("the AI only suggests until it is confirmed",await g.evaluate("!DARB.S.help.cane"));await g.click("#tell-use");T("confirmed needs and limits are used",await g.evaluate("DARB.S.help.cane&&DARB.S.help.tired&&DARB.S.needs.gap==150&&DARB.S.needs.len==400"))
    await g.click("#b-tell");await g.fill("#tell-q","take me to the mall");await g.click("#f-tell [type=submit]");T("nothing found is said plainly",await g.locator("#tell-use").count()==0);await g.keyboard.press("Escape")
    g=await new();await g.click("#b-needs");await g.evaluate("document.querySelectorAll('#d-needs details')[1].open=true");await g.click("#n-doc");await g.click("[data-doc=a-wheelchair]");await g.wait_for_selector("#doc-use",timeout=15000);await g.click("#doc-use");T("a health document fills in needs after approval",await g.evaluate("DARB.S.help.wheel===true"))
    g=await new();await ex(g,2);T("heat warning in four languages",await g.locator("[data-warn]").count()==3);await g.click("#b-when");await g.click("#b-best");await g.wait_for_selector(".bars",timeout=9000);T("best time chart has every hour",await g.locator(".bars button").count()==14,await g.inner_text("#best p"))
    await g.click("[data-do=cool]");await g.click("[data-do=gap]");await g.wait_for_selector(".fix [data-do=later]",timeout=9000);await g.click(".fix [data-do=later]");await g.click("[data-do=start]");await g.click("#g-share");T("sharing only prepares a message",("wa.me" in await g.get_attribute("#share-wa","href")) and "World Trade" in await g.input_value("#share-t"),await g.input_value("#share-t"))
    # look, front page links, city page
    g=await new();a=await g.evaluate("getComputedStyle(document.body).backgroundColor");await g.click("#b-look");T("dark and light can be switched on the first screen",await g.evaluate("getComputedStyle(document.body).backgroundColor")!=a and await g.inner_text("#b-look")=="Light mode")
    g=await b.new_page();await g.goto(U+"#help-colour");await g.wait_for_function("window.DARB");await g.evaluate("DARB.ready");T("a front page card opens the app with its option on",await g.evaluate("DARB.S.help.colour===true"))
    await g.goto(U.replace("app.html","city.html"));await g.wait_for_timeout(300);await axe(g,"city page shade");x=await g.inner_text("#big");await g.click(".tabs label:nth-of-type(2)");T("city page switches between shade and seats","24%" in x and "836 m" in await g.inner_text("#big"),await g.inner_text("#big"));await axe(g,"city page seats")
    # colour-blind mode is visible at once, before any route
    for dk in("light","dark"):
        g=await new(color_scheme=dk);look="[...document.querySelectorAll('#b-mic,#b-tell,.logo')].map(e=>getComputedStyle(e).color+getComputedStyle(e).backgroundColor).join()";a=await g.evaluate(look);await g.click("#chips [data-help=colour]");T("colour-blind mode changes the first screen at once, "+dk,a!=await g.evaluate(look) and await g.is_visible(".samp"));await axe(g,"colour-blind home "+dk)
        await g.click("[data-do=seeit]");await g.wait_for_function("DARB.res");await g.wait_for_timeout(300);T("and shows it on a walk, "+dk,await g.locator(".runlab").count()>0);await axe(g,"colour-blind route "+dk)
    # voice mode, with a stand-in microphone and voice: a whole trip without looking or aiming
    async def talk(*say,q="",lang=None):
        c=await b.new_context(viewport={"width":390,"height":844});g=await c.new_page();g.on("pageerror",lambda e:errs.append(str(e)));await g.add_init_script(path="tests/voice-mock.js")
        if lang:await g.add_init_script("localStorage.setItem('darb-lang','1')")
        await g.goto(U+q);await g.wait_for_function("window.DARB");await g.evaluate("DARB.ready");await g.evaluate("DARB.S.live=false;DARB.S.month=6;DARB.S.minute=840");await g.evaluate("a=>window.__replies=a.map(x=>[x])",list(say));return g
    said="window.__said.join(' ')"
    async def tap(g,x):await g.evaluate("x=>window.__replies=[[x]]",x);n=await g.evaluate("window.__said.length");await g.keyboard.press("Space");await g.wait_for_timeout(350);return " ".join(await g.evaluate("n=>window.__said.slice(n)",n))
    g=await talk("take me to the world trade centre please","yes","yes","start","ready");await g.keyboard.press("Space");await g.wait_for_function("DARB.nav",timeout=15000);await g.wait_for_timeout(500);x=await g.evaluate(said)
    T("voice: space, then talking, plans and starts a walk","World Trade Center Mall" in x and "minutes in direct sun" in x and "about 650 steps" in x);T("voice: the safety words come before the walk",x.index("I can’t see cars")<x.index("Start walking"));T("voice: says it is a practice walk without GPS","practice walk" in x)
    T("voice: where am I",("on or near" in await tap(g,"where am I")));T("voice: how far","metres left" in await tap(g,"how far is it"));T("voice: next","Turn" in await tap(g,"next"));T("voice: repeat","Turn" in await tap(g,"say that again"))
    for _ in range(12):
        if await g.evaluate("DARB.nav.legs[DARB.nav.i].mod=='arrive'"):break
        await tap(g,"next")
    T("voice: arrives","You have arrived" in await g.inner_text("#vm-said"));await axe(g,"voice mode")
    x=await tap(g,"emergency");T("voice: emergency never calls by itself","I will not call" in x and "998" in await g.inner_text("#vm-state"))
    for heard,want in(("kasser al hosen","Qasr Al Hosn"),("gasr al husn","Qasr Al Hosn"),("the hamdan street","Hamdan Bin Mohammed Street"),("banana island","I don’t know a place called banana island")):
        g=await talk(heard);await g.keyboard.press("Space");await g.wait_for_timeout(900);x=await g.evaluate(said);T("voice: hears “"+heard+"”",want in x,x[-150:] if want not in x else "")
    g=await talk("yes","qasr al hosn");await g.keyboard.press("Space");await g.wait_for_timeout(900);x=await g.evaluate(said);T("voice: a stray yes is not looked up as a place","Please say the name of a place" in x and "to Qasr Al Hosn. Is that right?" in x,x[-160:])
    async def full(*say,url=""):   # the whole city's place list, without its street map
        c=await b.new_context(viewport={"width":1280,"height":800});await c.route("**/data/index.json",lambda r:r.fulfill(json={"tiles":[],"regions":[]}));g=await c.new_page();g.on("pageerror",lambda e:errs.append(str(e)));await g.add_init_script(path="tests/voice-mock.js")
        await g.goto(U+url);await g.wait_for_function("window.DARB");await g.evaluate("DARB.ready");await g.evaluate("a=>window.__replies=a.map(x=>[x])",list(say));return g
    g=await full();T("the place list covers the city",await g.evaluate("DARB.places().length")>4900,str(await g.evaluate("DARB.places().length")))
    # the left side is what Chrome really wrote down when test voices said these sentences
    for x,to,fr in(("I want to go to Al Wahda Mall from casser alhasa","Al Wahda Mall","Qasr Al Hosn"),("Can you take me from Eddie Hightowers to the Cornish police","Abu Dhabi Corniche","Etihad Towers"),("From Albatin to casserole wedding at 5:00 p.m.","Qasr Al Watan","Al Bateen"),("How do I get to the Shakespeare Grand Mosque","Sheikh Zayed Grand Mosque",""),("Take me to amalamar ramp Park","Umm Al Emarat Park",""),("Walk to mushrooift Mall after Sunset","Mushrif Mall",""),("I want to go to this place Madinat Zayed from this place Al Danah","Madinat Zayed Shopping Centre","Al Danah"),("I want to go to Dalma Mall","Dalma Mall",""),("أبغى أروح مول الوحدة من قصر الحصن","Al Wahda Mall","Qasr Al Hosn"),("أبغى أروح مول الوحدة من قصر الحصن الساعة خمسة","Al Wahda Mall","Qasr Al Hosn"),("tell me a joke","",""),("how are you today","",""),("أنا في البطين وأبي أروح الكورنيش الساعة خمسة","Abu Dhabi Corniche","Al Bateen")):
        r=await g.evaluate("s=>{const A=DARB.understand([s],'to'),n=l=>l.length===1?(l[0].n||[l[0].name])[0]:l.length?'many':'';return [n(A.toL),n(A.fromL)]}",x);T("understands “"+x+"”",r==[to,fr],str(r) if r!=[to,fr] else "")
    g=await full("from al bateen to yas mall","yes");await g.keyboard.press("Space");await g.wait_for_timeout(1500);x=await g.evaluate(said);T("voice: too far to walk is said, with a bus stop instead","too far for a walk" in x and "nearest bus stop on my map" in x,x[-200:] if "too far" not in x else "")
    g=await full("i am at qasr al hosn","nearest mosque");await g.keyboard.press("Space");await g.wait_for_timeout(1500);x=await g.evaluate(said);T("voice: the start first, then the nearest mosque","Starting from Qasr Al Hosn" in x and "Mosque. Is that right?" in x,x[-200:] if "Mosque. Is" not in x else "")
    g=await full("take me to nmc hospital","two");await g.keyboard.press("Space");await g.wait_for_timeout(1500);x=await g.evaluate(said);T("voice: asks which one when names are close","Say the number" in x and "Going to NMC Royal Hospital Al Bateen".lower() in x.lower(),x[-300:] if "Say the number" not in x else "")
    g=await talk("i want to go to the world trade center from qasr al hosn at five pm","yes");await g.keyboard.press("Space");await g.wait_for_timeout(500);x=await g.evaluate(said);m=await g.evaluate("[...document.querySelectorAll('#vm-ai mark')].map(e=>e.className+':'+e.firstChild.textContent).join('|')")
    T("voice: one sentence sets start, destination and time","From Qasr Al Hosn to World Trade Center Mall, leaving at 5:00 pm. Is that right?" in x.replace("\n"," "),x[-200:]);T("voice: the AI’s reading is shown","k-to:world trade center" in m and "k-from:qasr al hosn" in m and "k-time:at five pm" in m,m);await axe(g,"voice mode with the AI’s reading")
    await g.wait_for_function("DARB.res",timeout=15000);T("voice: and plans it for that time",await g.evaluate("DARB.S.minute")==1020)
    g=await talk("take me to qasr al hosn","no","from the world trade center","yes");await g.keyboard.press("Space");await g.wait_for_function("DARB.res",timeout=15000);T("voice: a correction keeps the rest of the trip",await g.evaluate("[DARB.S.from.n[0],DARB.S.to.n[0]].join('>')")=="World Trade Center Mall>Qasr Al Hosn")
    g=await talk("take me to world trade center","yes","when is it cooler","yes");await g.keyboard.press("Space");await g.wait_for_function("window.__replies.length==0",timeout=20000);await g.wait_for_timeout(900);x=await g.evaluate(said);T("voice: the coolest hour is offered and used","Do you want to leave then?" in x and await g.evaluate("DARB.S.minute")!=840 and x.count("I found a walk")==2,x[-200:] if "leave then" not in x else "")
    g=await new();await ex(g,1);await g.evaluate("document.querySelector('#b-when').click()");lost=[]
    for m in range(12):
        await g.select_option("#s-month",str(m));await g.wait_for_timeout(120)
        if not await g.evaluate("!!DARB.res&&!DARB.res.none&&/°C/.test(document.querySelector('#when-t').textContent)"):lost.append(m)
    T("every month can be chosen",not lost,str(lost))
    # the pitch demo, in order: an example's limits end with the example, and Space opens voice mode even if Blind is already on
    g=await talk("take me to world trade center","yes");await g.click("#b-tell");await g.fill("#tell-q","I walk with a cane and I get dizzy in the heat");await g.click("#f-tell [type=submit]");await g.click("#tell-use");await ex(g,2);T("demo: Fatima’s limits apply in her example",await g.evaluate("DARB.S.own.len")==400);await g.click("#b-back")
    T("demo: and end with it, while the person’s own choices stay",await g.evaluate("!DARB.S.own.len&&!DARB.S.own.sun&&DARB.S.help.cane===true&&DARB.S.help.tired===true"));await g.keyboard.press("Space");await g.wait_for_function("DARB.res",timeout=15000);await g.wait_for_timeout(500);x=await g.evaluate(said);T("demo: Space then starts voice mode and the trip works","I found a walk to World Trade Center" in x,x[-200:] if "I found" not in x else "")
    await g.click("#vm-x");await g.evaluate("window.__replies=[['nearest school']]");await g.click("#b-back");await g.keyboard.press("Space");await g.wait_for_timeout(200);T("demo: Space works again with Blind already on",await g.is_visible("#vm"))
    g=await talk("i use a wheelchair","yes");await g.keyboard.press("Space");await g.wait_for_timeout(900);x=await g.evaluate(said);T("voice: a need is checked before it is used","I will plan for: Wheelchair. Is that right?" in x and await g.evaluate("DARB.S.needs.pace")=="wheelchair")
    g=await talk("take me to","qasr al hosn");await g.evaluate("window.__cut=1");await g.keyboard.press("Space");await g.wait_for_timeout(700);x=await g.evaluate(said);T("mic: Chrome stopping early does not lose the sentence","to Qasr Al Hosn. Is that right?" in x,x[-120:])
    T("mic: DARB’s own voice and stutters are thrown away",await g.evaluate("""JSON.stringify([DarbEar.unEcho('is that right yes please','To B. Is that right?'),DarbEar.unEcho('where do you want to go','Where do you want to go?'),DarbEar.unStutter('go to go to go to the mall'),DarbEar.join(['take','take me','take me to'])])""")=='["yes please","","go to the mall","take me to"]')
    c=await b.new_context(viewport={"width":390,"height":844});g=await c.new_page();g.on("pageerror",lambda e:errs.append(str(e)));await g.add_init_script(path="tests/voice-mock.js");await g.goto(U);await g.wait_for_function("window.DARB");await g.evaluate("DARB.ready");await g.evaluate("window.__replies=[['from the world trade center to qasr al hosn please']]");await g.click("#b-mic");await g.wait_for_selector("#confirm:not([hidden])");T("Speak on the first screen understands a whole trip","From World Trade Center Mall to Qasr Al Hosn." in await g.inner_text("#confirm-t") and await g.locator("#ai-said mark").count()==2);await axe(g,"first screen with the AI’s reading");await g.click("#c-yes");await g.wait_for_function("DARB.res");T("and plans it",await g.evaluate("DARB.S.to.n[0]")=="Qasr Al Hosn")
    g=await new();await g.fill("#q","from qasr al hosn to world trade center at 5 pm");await g.keyboard.press("Enter");await g.wait_for_selector("#confirm:not([hidden])");T("a typed sentence works too","leaving at 5:00 pm" in await g.inner_text("#confirm-t"))
    g=await talk();await g.keyboard.press("Space");await g.wait_for_timeout(1500);T("voice: silence is handled","I didn’t hear you" in await g.evaluate(said) and await g.evaluate("DARB.V.state")=="idle")
    g=await talk(q="#voice");T("voice: the link waits for a tap",await g.is_visible("#vm") and "Tap anywhere to start" in await g.inner_text("#vm-said"));await g.click("#vm-go");await g.wait_for_timeout(300);T("voice: then it talks","Where do you want to go" in await g.evaluate(said))
    g=await talk("yes","yes","yes","start","ready");await g.click("#b-needs");await g.click("#n-fatima");await g.click("#f-needs [type=submit]");await g.evaluate("DARB.S.live=false;DARB.S.month=6;DARB.S.minute=840;window.__replies.unshift(['world trade center'],['yes'],['yes'])");await g.evaluate("document.activeElement.blur()");await g.keyboard.press("Space");await g.wait_for_function("DARB.nav",timeout=20000);x=await g.evaluate(said);T("voice: Fatima’s limits are changed only when she agrees",x.count("I can change one thing")==2 and "Say “later”" in x or "I can change one thing" in x,x[-10:])
    g=await talk("مركز التجارة","نعم","نعم","ابدأ","جاهز",lang="ar");await g.keyboard.press("Space");await g.wait_for_function("DARB.nav",timeout=15000);T("voice: works in Arabic","درب" in await g.evaluate(said))
    # a health document from the first screen: suggestions first, nothing changes until the person agrees
    g=await new();await g.click("#b-doc");await g.wait_for_timeout(150);T("the document reader says it is not linked to UAE PASS yet","Not linked to UAE PASS" in await g.inner_text("#d-doc"));await g.click("[data-doc=b-older-adult]");await g.wait_for_selector("#doc-use",timeout=20000);await axe(g,"health document");T("a document only suggests","{}"==await g.evaluate("JSON.stringify(DARB.S.help)"),await g.inner_text("#doc-out"));await g.click("#doc-use");await g.wait_for_timeout(200);T("after a yes, the settings are used",await g.evaluate("Object.values(DARB.S.help).some(Boolean)&&!document.getElementById('d-doc').open"),await g.evaluate("JSON.stringify(DARB.S.help)"));await g.keyboard.press("Space");await g.wait_for_timeout(200);T("then Space starts voice mode, as in the pitch demo",await g.is_visible("#vm"))
    # the pitch demo, exactly as written: a sample April day, the document, then one spoken sentence
    g=await talk("take me from Ansari Medical Centre to World Trade Center at three pm",q="#month-4");await g.evaluate("DARB.S.month=3");await g.click("#b-doc");await g.click("[data-doc=b-older-adult]");await g.click("#doc-use");await g.keyboard.press("Space");await g.wait_for_timeout(1000);await g.keyboard.press("ArrowRight");await g.wait_for_function("DARB.res");await g.wait_for_timeout(900);await g.click("#vm-x");x=await g.inner_text("#s-route");T("pitch demo: April stays, and DARB has about half the sun","15 April" in x and "2 to 3 min in direct sun" in x and "5 to 6 min in direct sun" in x and "12 min, 393 m" in x,x[:260].replace("\n"," | "))
    # an idea for 2056: shade drones, always marked as an idea
    g=await new();T("2056: no drone and no 2056 button before a walk is planned",await g.is_hidden("#b-fut2") and await g.locator(".dr").count()==0)
    await g.click("#b-ex");await g.click("[data-ex='1']");await g.wait_for_function("DARB.res");await g.wait_for_timeout(300);T("2056: off until asked",await g.locator(".dr").count()==0 and await g.get_attribute("#b-fut2","aria-pressed")=="false")
    await g.click("#b-fut2");await g.wait_for_timeout(300);x=await g.inner_text("#fut");k=await g.evaluate("(()=>{const o=[];DARB.res.darb.segs.forEach(s=>{if(s.kind!='sun'&&s.kind!='maybe')return;const l=o[o.length-1];if(l&&s.from-l.to<8)l.to=s.to;else o.push({from:s.from,to:s.to})});const q=o.filter(x=>x.to-x.from>=6);return [q.length,Math.round(q.reduce((a,x)=>a+x.to-x.from,0)),q.reduce((a,x)=>a+Math.max(1,Math.round((x.to-x.from)/70)),0)]})()")
    T("2056: one tap shows drones over the sunny parts, with DARB's own numbers",await g.locator("#map .dr.on").count()==k[2] and (f"{k[1]} m" in x) and "Not real yet" in x and "does not control any drone" in x,str(k)+x[:200].replace("\n"," "));await axe(g,"2056 view")
    await g.click("#b-lang");await g.wait_for_timeout(200);T("2056: in Arabic too","غير حقيقية بعد" in await g.inner_text("#fut"));await g.click("#b-lang");await g.click("#b-fut");await g.wait_for_timeout(200);T("2056: one tap goes back to today",await g.locator(".dr").count()==0 and await g.is_hidden("#fut"))
    await g.click("#b-back");await g.click("#b-ex");await g.click("[data-ex='6']");await g.wait_for_function("DARB.S.screen=='route'");await g.wait_for_timeout(400);await g.click("[data-do=start]");await g.evaluate("DARB.nav.play=false");await g.wait_for_timeout(200);a=await g.inner_text("#g-fut")
    async def at(d):
        await g.evaluate("d=>{DARB.nav.d=d;DARB.nav.play=true}",d);await g.wait_for_timeout(120);await g.evaluate("DARB.nav.play=false");await g.wait_for_timeout(900);return await g.inner_text("#g-fut"),await g.locator(".me ~ .dr.on").count()
    s1=await at(110);s2=await at(230);T("2056 walk: a drone waits, comes over her in the sun, and leaves in the shade","waits" in a and s1[1]==1 and "over you" in s1[0] and s2[1]==0 and "waits" in s2[0],str((a,s1,s2)));await axe(g,"2056 walk")
    await g.click("#g-exit");await g.click("#b-back");T("2056: the example does not stay on",not await g.evaluate("DARB.S.fut"));await g.click("#b-real");T("2056: listed as not real under What is real?","They do not exist" in await g.inner_text("#d-real"))
    c=await b.new_context(viewport={"width":390,"height":844});g=await c.new_page();await g.goto(U.replace("app.html","city.html"));await g.check("[value=drones]");await g.wait_for_timeout(300);T("City 2056: drones on the sunniest stretches, marked as an idea",await g.locator("#cmap .dr").count()==10 and "Not real yet" in await g.inner_text("#say"));await axe(g,"city drones");await g.check("[value=shade]");T("City 2056: shade view is unchanged",await g.locator("#cmap .dr").count()==0 and await g.is_hidden("#tag"))
    # blind: the phone's own screen reader, or DARB's voice; swipes; the phone's own settings
    g=await new();await g.click("#chips [data-help=blind]");await g.wait_for_timeout(200);T("blind: asks who should speak, and puts the focus there",await g.evaluate("document.activeElement.dataset.do=='sr'&&document.getElementById('vm').hidden") and "read the screen" in await g.inner_text("#live"));await axe(g,"blind choice")
    await g.evaluate("window.__tts=0;speechSynthesis.speak=()=>{window.__tts++};0");await g.keyboard.press("Enter");await g.wait_for_timeout(200);T("screen reader: DARB goes quiet and says how to move",await g.evaluate("!DARB.S.needs.voice&&DARB.S.needs.nomap&&DARB.S.needs.count&&document.activeElement.id=='h-home'") and "Double-tap" in await g.inner_text("#live"))
    await plan(g);T("screen reader: the result is put into words for it",await g.evaluate("/DARB: \\d+ min/.test(document.getElementById('live').textContent)"));await g.click("[data-do=start]");await g.wait_for_timeout(200);a=await g.inner_text("#live");await g.click("#g-next");await g.wait_for_timeout(200);c=await g.inner_text("#live");T("screen reader: every new step is put into words for it, and DARB's own voice stays off",len(a)>10 and len(c)>10 and a!=c and await g.evaluate("window.__tts")==0,a+" / "+c)
    async def swipe(g,dx,dy,hold=0):
        await g.mouse.move(190,300);await g.mouse.down();
        if hold:await g.wait_for_timeout(hold)
        else:await g.mouse.move(190+dx/2,300+dy/2);await g.mouse.move(190+dx,300+dy)
        n=await g.evaluate("window.__said.length");await g.mouse.up();await g.wait_for_timeout(450);return " ".join(await g.evaluate("n=>window.__said.slice(n)",0 if hold else n))
    g=await talk("take me to the world trade centre please");await g.keyboard.press("Space");await g.wait_for_timeout(1200);await axe(g,"voice mode with swipes shown")
    for _ in range(5):
        if await g.evaluate("!!DARB.nav"):break
        await swipe(g,120,8);await g.wait_for_timeout(700)
    T("swipe right means yes, all the way into the walk",await g.evaluate("!!DARB.nav&&DARB.V.on"));i="DARB.nav.legs[Math.max(0,DARB.nav.i)].txt";a=await g.evaluate(i);x=await swipe(g,120,5);c=await g.evaluate(i);T("swipe right: next step",a!=c and "Turn" in x,x);await swipe(g,-120,5);T("swipe left: the step before",await g.evaluate(i)==a);T("swipe up: where am I","on or near" in await swipe(g,4,-130));x=await swipe(g,4,130);T("swipe down: says it again",a in x,x)
    x=await swipe(g,0,0,1500);T("hold: emergency, and letting go never calls",await g.evaluate("DARB.V.em>0") and "I will not call" in x and "app.html" in g.url,x[-120:]);await swipe(g,-120,0);T("a swipe cancels the emergency",await g.evaluate("!DARB.V.em"))
    g=await talk("take me to the world trade centre please");await g.keyboard.press("Space");await g.wait_for_timeout(1200);await g.keyboard.press("ArrowLeft");await g.wait_for_timeout(400);T("arrow keys do the same: left is no","What should I change" in await g.evaluate(said))
    g=await new(locale="ar-AE");T("an Arabic phone opens DARB in Arabic",await g.evaluate("document.documentElement.dir")=="rtl");await g.click("#b-lang");await g.reload();await g.wait_for_function("window.DARB");T("but the person's own choice wins",await g.evaluate("document.documentElement.dir")=="ltr")
    c=await b.new_context(viewport={"width":390,"height":844},contrast="more");g=await c.new_page();await g.goto(U);await g.wait_for_function("window.DARB");T("a phone set to strong contrast gets it at once",await g.evaluate("document.documentElement.classList.contains('hc')"));await g.click("#b-needs");await g.evaluate("document.querySelectorAll('#d-needs details')[0].open=true");await g.click("#n-hc");await g.click("#f-needs [type=submit]");T("and it can be turned off",not await g.evaluate("document.documentElement.classList.contains('hc')"))
    g=await new();await g.add_init_script("delete window.SpeechRecognition;delete window.webkitSpeechRecognition");await g.reload();await g.wait_for_function("window.DARB");await g.evaluate("DARB.ready;DARB.V.fast=true;window.SpeechRecognition=window.webkitSpeechRecognition=undefined");await g.click("#chips [data-help=blind]");await g.click("[data-do=vm]");await g.wait_for_timeout(500);T("voice: without a microphone, typing works","type your answer" in await g.inner_text("#vm-said") and await g.evaluate("document.activeElement.id")=="vm-q")
    # what the earlier version saved is kept
    for v in("+971 50 123 4567","0501234567","971501234567"):
        c=await b.new_context(viewport={"width":390,"height":844});g=await c.new_page();g.on("pageerror",lambda e:errs.append(str(e)));await g.add_init_script("if(!sessionStorage.seen){sessionStorage.seen=1;localStorage.setItem('darb-contact',%r);localStorage.setItem('darb-home',JSON.stringify({name:'My home',lat:24.4851,lon:54.3561}))}"%v)
        await g.goto(U);await g.wait_for_function("window.DARB");await g.evaluate("DARB.ready");await g.click("#chips [data-help=colour]");await g.reload();await g.wait_for_function("window.DARB");await g.evaluate("DARB.ready")
        T("a saved contact and home survive ("+v+")",await g.evaluate("[localStorage.getItem('darb-contact'),DARB.S.needs.tel,DARB.S.home&&DARB.S.home.name].join('|')")==v+"|"+v+"|My home")
    # GPS
    c=await b.new_context(viewport={"width":390,"height":844},geolocation={"latitude":24.48510,"longitude":54.35619,"accuracy":8},permissions=["geolocation"]);g=await c.new_page();g.on("pageerror",lambda e:errs.append(str(e)));await g.goto(U);await g.wait_for_function("window.DARB");await g.evaluate("DARB.ready");await ex(g,1);pts=await g.evaluate("(()=>{const m=DARB.res.darb.r.pts,pj=DARB.ctx.pj;return m.map(p=>pj.inv(p[0],p[1]))})()")
    await g.evaluate("document.querySelector('[data-do=start]').click()");await g.evaluate("document.getElementById('g-gps').click()");await g.wait_for_timeout(500);T("GPS mode shows its accuracy",await g.evaluate("DARB.nav.mode")=="gps",await g.inner_text("#g-mode"))
    for q in pts[::2]+[pts[-1]]:await c.set_geolocation({"latitude":q[0],"longitude":q[1],"accuracy":8});await g.wait_for_timeout(45)
    await g.wait_for_timeout(300);T("following the route by GPS reaches the end","arrived" in (await g.inner_text("#h-go")).lower(),await g.inner_text("#h-go"))
    await g.click("#g-exit");await g.evaluate("document.querySelector('[data-do=start]').click()");await c.set_geolocation({"latitude":pts[0][0],"longitude":pts[0][1],"accuracy":8});await g.evaluate("document.getElementById('g-gps').click()");await g.wait_for_timeout(300);n0=await g.evaluate("DARB.S.from.me||0")
    for i in range(5):await c.set_geolocation({"latitude":24.4843+i*1e-5,"longitude":54.3561,"accuracy":8});await g.wait_for_timeout(120)
    T("leaving the route finds a new one",not n0 and await g.evaluate("DARB.S.from.me")==1 and await g.evaluate("!!DARB.nav&&DARB.nav.mode=='gps'"))
    # accessibility + reflow in every state
    for nm,kw in(("light",{}),("dark",{"color_scheme":"dark"})):
        g=await new(**kw);await axe(g,nm+" home");await ex(g,1);await axe(g,nm+" route");await g.click("#b-cmp");await axe(g,nm+" compare");await g.keyboard.press("Escape");await g.click("#b-needs");await g.evaluate("document.querySelector('#d-needs details').open=true");await axe(g,nm+" needs");await g.keyboard.press("Escape");await g.click("[data-do=start]");await axe(g,nm+" walk");await g.click("#g-help");await axe(g,nm+" help");await g.keyboard.press("Escape");await g.click("#g-exit");await g.click("#b-back");await ex(g,2);await axe(g,nm+" no match")
    g=await new();await g.click("#b-lang");await ex(g,2);T("Arabic is right to left",await g.evaluate("document.documentElement.dir=='rtl'"));await axe(g,"Arabic no match");left=await g.evaluate("[...document.querySelectorAll('[data-t]')].filter(e=>!WORDS[e.dataset.t]).map(e=>e.dataset.t)");T("every label has both languages",not left,str(left) if left else "")
    for w,h,big in((320,640,False),(320,640,True),(640,400,True),(1280,800,True)):
        g=await new(w,h)
        if big:await g.click("#chips [data-help=low]")
        r=[]
        for step in(None,"route","go"):
            if step=="route":
                await ex(g,2);await g.click("#b-needs");await g.evaluate(f"document.getElementById('n-big').checked={str(big).lower()}");await g.click("#f-needs [type=submit]");await g.click("[data-do=cool]");await g.click("[data-do=gap]")
            if step=="go":await g.click("[data-do=start]")
            await g.wait_for_timeout(120)
            if big:assert await g.evaluate("document.documentElement.classList.contains('big')")
            r.append(await g.evaluate("[document.documentElement.scrollWidth-innerWidth,[...document.querySelectorAll('#panel *,.bar *')].filter(e=>e.offsetParent&&!e.closest('svg')&&((e.getBoundingClientRect().right>innerWidth+1||(e.matches('button,a')&&e.scrollWidth>e.clientWidth+2))||e.getBoundingClientRect().left<-1)).length]"))
        T(f"no sideways scrolling at {w}x{h}{' large text' if big else ''}",all(x[0]<=0 and x[1]==0 for x in r),str(r) if any(x[0]>0 or x[1] for x in r) else "")
    g=await new();await ex(g,1);small=await g.evaluate("[...document.querySelectorAll('button,a,input,select,label.card')].filter(e=>e.offsetParent&&!e.closest('.leaflet-control-attribution')&&!e.closest('.card')).map(e=>[e.id||e.textContent.trim().slice(0,20),Math.round(e.getBoundingClientRect().height)]).filter(x=>x[1]<44)");T("targets are at least 44 px high",not small,str(small) if small else "")
    T("no script errors",not errs,str(errs[:3]) if errs else "");print(ok,"passed,",len(bad),"failed",bad);await b.close()
asyncio.run(main())
