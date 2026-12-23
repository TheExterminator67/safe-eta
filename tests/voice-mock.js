window.__said=[];window.__replies=[];window.__listens=0;
const syn={speaking:false,getVoices:()=>[],cancel(){},speak(u){window.__said.push(u.text);setTimeout(()=>u.onend&&u.onend(),5)}};
Object.defineProperty(window,'speechSynthesis',{configurable:true,value:syn});
window.SpeechSynthesisUtterance=function(t){this.text=t};
window.webkitSpeechRecognition=window.SpeechRecognition=function(){this.start=()=>{window.__listens++;const r=window.__replies.shift();setTimeout(()=>{if(this.dead)return;if(r===undefined){this.onerror&&this.onerror({error:'no-speech'});this.onend&&this.onend();return}const a=[].concat(r);this.onresult({results:[a.map(x=>({transcript:x}))]});this.onend&&this.onend()},5)};this.abort=()=>{this.dead=true};this.stop=()=>{}};
