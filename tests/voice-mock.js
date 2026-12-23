// a stand-in voice and microphone for the tests: replies arrive word by word, the way Chrome sends them
window.__said=[];window.__replies=[];window.__listens=0;window.__quick=1;
const syn={speaking:false,getVoices:()=>[],cancel(){},speak(u){window.__said.push(u.text);setTimeout(()=>u.onend&&u.onend(),5)}};
Object.defineProperty(window,'speechSynthesis',{configurable:true,value:syn});
window.SpeechSynthesisUtterance=function(t){this.text=t};
window.webkitSpeechRecognition=window.SpeechRecognition=function(){
  const one=(a,f)=>Object.assign(a.map(x=>({transcript:x})),{isFinal:f});
  this.start=()=>{window.__listens++;setTimeout(()=>{if(this.dead)return;this.onaudiostart&&this.onaudiostart();const r=window.__replies.shift();setTimeout(()=>{if(this.dead)return;
    if(r===undefined){this.onerror&&this.onerror({error:'no-speech'});this.onend&&this.onend();return}
    const a=[].concat(r),w=a[0].split(' ');for(let i=1;i<w.length&&this.onresult;i++)this.onresult({results:[one([w.slice(0,i).join(' ')],false)]});this.onresult&&this.onresult({results:[one(a,true)]});if(window.__cut){this.onend&&this.onend()}},5)},2)};
  this.abort=()=>{this.dead=true};this.stop=()=>{}};
