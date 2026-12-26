import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendPasswordResetEmail,signOut,updateProfile} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,collection,collectionGroup,doc,getDoc as readDoc,getDocs as readDocs,setDoc as putDoc,addDoc as insertDoc,updateDoc as patchDoc,deleteDoc,writeBatch,query,where,serverTimestamp,Timestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {holiday} from "./holidays.js";
import {drawQR} from "./qr.js";
const VERSION='1.3.6';
document.querySelector('#app-version').textContent='v'+VERSION;
const app=initializeApp({apiKey:'AIzaSyDPxLUXCkG8q_lNhKa2-PtrLDax4M8sylk',authDomain:'darymilanes.firebaseapp.com',projectId:'darymilanes',storageBucket:'darymilanes.firebasestorage.app',messagingSenderId:'84079496673',appId:'1:84079496673:web:a3b7148e64b5f99f1256a0'});
const auth=getAuth(app),db=getFirestore(app),main=document.querySelector('#main'),logout=document.querySelector('#logout');let user, timer;let currentName='';let calendarTrips=[];
const trips=collection(db,'travelmate_travels'), trip=id=>doc(trips,id), sub=(id,k)=>collection(trip(id),k), code=new URLSearchParams(location.search).get('i');
const el=(tag,text,parent=main)=>{const x=document.createElement(tag);if(text)x.textContent=text;parent.append(x);return x};
function notify(s){const n=document.querySelector("#notice");n.textContent=s;n.hidden=false;clearTimeout(timer);timer=setTimeout(()=>n.hidden=true,3000)}
function run(fn){return async e=>{e?.preventDefault();const b=e?.currentTarget;if(b?.tagName==='BUTTON')b.disabled=true;try{await fn(e)}catch(err){console.error(err);notify(err.code==='permission-denied'?'Access denied. Check your permissions or invitation status.':err.message||'Something went wrong')}finally{if(b)b.disabled=false}}}
function button(p,t,fn){const b=el('button',t,p);b.type='button';b.onclick=run(fn);decorateButton(b,t);return b}
function field(p,label,type='text',value=''){const l=el('label',label,p),i=el('input','',l);i.type=type;i.value=value;i.required=true;return i}
function date(p,label){const i=field(p,label);i.readOnly=true;i.classList.add('date-control');i.placeholder='Select date';i.value=today();let d=new Date();const panel=el('div','',p);panel.hidden=true;panel.className='date-panel';function draw(){panel.replaceChildren();const bar=el('div','',panel);bar.className='month-bar';button(bar,'‹',()=>{d.setMonth(d.getMonth()-1,1);draw()});el('strong',d.toLocaleDateString(undefined,{month:'long',year:'numeric'}),bar);button(bar,'›',()=>{d.setMonth(d.getMonth()+1,1);draw()});const g=el('div','',panel);g.className='calendar';for(const w of ['Su','Mo','Tu','We','Th','Fr','Sa'])el('small',w,g);for(let j=0;j<new Date(d.getFullYear(),d.getMonth(),1).getDay();j++)button(g,'',()=>{}).disabled=true;for(let j=1;j<=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();j++){const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(j).padStart(2,'0')}`;const b=button(g,String(j),()=>{i.value=key;panel.hidden=true});markDate(b,key,i.value)}el('small','Blue: today · Green dot: travel · Red dot: holiday',panel)}i.onclick=()=>{panel.hidden=!panel.hidden;if(i.value)d=new Date(i.value+'T12:00:00');draw()};i.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();i.click()}};return i}
const recent=new Map();
let navigation=0,visibleTrip='';
function resetReads(){recent.clear();creationTimes.clear()}
function reuse(key,read,ttl=15000){
 const old=recent.get(key);
 if(old&&old.until>Date.now())return old.value;
 const entry={until:Infinity};
 entry.value=Promise.resolve().then(read).then(result=>{
   entry.until=Date.now()+ttl;
   return result
 },error=>{if(recent.get(key)===entry)recent.delete(key);throw error});
 if(recent.size>=300)recent.delete(recent.keys().next().value);
 recent.set(key,entry);
 return entry.value
}
function getDoc(ref){
 if(ref.path.startsWith('travelmate_invitations/'))return readDoc(ref);
 return reuse(ref.path,()=>readDoc(ref))
}
function getDocs(ref){return ref.path?reuse(ref.path,()=>readDocs(ref)):readDocs(ref)}
function invalidate(ref){
 const path=ref.path;
 recent.delete(path);
 recent.delete(ref.parent?.path);
 if(path.split('/').length<=2||path.includes('/members/'))recent.delete('list')
}
async function writeThrough(fn,ref,...args){
 const result=await fn(ref,...args);
 invalidate(ref);
 return result
}
const setDoc=(...args)=>writeThrough(putDoc,...args),addDoc=(...args)=>writeThrough(insertDoc,...args),updateDoc=(...args)=>writeThrough(patchDoc,...args);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)recent.clear()});
function screen(title){navigation++;visibleTrip='';main.replaceChildren();el("h1",title);return el("section")}
function authScreen(){const p=screen('Welcome to TravelMate');const email=field(p,'Email','email'),pw=field(p,'Password','password');const eye=button(p,'',()=>{pw.type=pw.type==='password'?'text':'password';eye.setAttribute('aria-label',pw.type==='password'?'Show password':'Hide password');eye.setAttribute('aria-pressed',String(pw.type==='text'))});eye.className='password-eye';eye.setAttribute('aria-label','Show password');eye.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';pw.parentElement.classList.add('password-wrap');pw.parentElement.append(eye);button(p,'Sign in',()=>signInWithEmailAndPassword(auth,email.value,pw.value));button(p,'Create account',()=>createUserWithEmailAndPassword(auth,email.value,pw.value));button(p,'Reset password',async()=>{await sendPasswordResetEmail(auth,email.value);notify('Password reset email requested.')})}
let page='Home';
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const fmt=d=>new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
const status=t=>t.archived?'Archived':today()<t.start?'Upcoming':today()>t.end?'Completed':'Ongoing';
const moneyText=(n,c)=>new Intl.NumberFormat('en-PH',{style:'currency',currency:c||'PHP',minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100);
function navPage(n){page=n;document.querySelectorAll('#bottom button').forEach(b=>b.classList.toggle('active',b.dataset.page===n));}
function loadTrips(){return reuse('list',fetchTrips)}
async function fetchTrips(){const uid=user.uid;
const [own,shared]=await Promise.all([getDocs(query(trips,where('owner','==',uid))),getDocs(query(collectionGroup(db,'members'),where('uid','==',uid))).catch(()=>null)]);
if(uid!==user?.uid)return [];const map=new Map(own.docs.map(x=>{
 if(recent.size<300&&!recent.has(x.ref.path))recent.set(x.ref.path,{value:Promise.resolve(x),until:Date.now()+15000});
 return [x.id,x.data()]
}));try{if(!shared)throw Error();await Promise.all(shared.docs.map(async x=>{const id=x.data().travelId;if(!id||map.has(id)||x.ref.path!==`travelmate_travels/${id}/members/${uid}`)return;try{const s=await getDoc(trip(id));if(s.exists())map.set(id,s.data())}catch(e){console.warn(e)}}))}catch(e){notify('Shared travels could not load. Check the membership index.');}return calendarTrips=[...map].map(([id,t])=>({id,...t})).sort((a,b)=>a.start.localeCompare(b.start));}
function tile(p,label,value,signedValue){const x=el('div','',p);x.className='tile';const caption=el('small',label,x);const hints={'Net contributions':'Contributions less refunds paid to contributors.','Remaining balance (pool)':'Money remaining in the shared pool.','Total expenses':'Pool and personally paid expenses combined.','Planned budget':'Total of active budget categories.'};if(hints[label])info(caption,hints[label]);const v=el('h2',String(value),x);if(label==='Net contributions')v.classList.add('contribution-blue');else if(label==='Remaining balance (pool)'&&typeof signedValue==='number')balanceTone(v,signedValue);else if(typeof signedValue==='number')tone(v,signedValue)}
function tripCard(p,t){const x=el('article','',p);x.className='trip-card';const badge=el('span',status(t),x);badge.className='pill';el('h2',t.name,x);el('p','⌖ '+t.destination,x);el('small',fmt(t.start)+' – '+fmt(t.end),x);if(status(t)==='Upcoming')el('p',Math.round((Date.parse(t.start)-Date.parse(today()))/86400000)+' days to go',x);clickCard(x,t.id);}
async function home(){navPage('Home');const p=screen('Hello, '+currentName.split(' ')[0]+'!');const heading=main.querySelector('h1');const bar=el('div','',main);bar.className='home-heading';main.insertBefore(bar,heading);bar.append(heading);const refresh=button(bar,'',refreshApp);refresh.className='refresh-app';refresh.setAttribute('aria-label','Refresh application');refresh.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.34 6.66M20 4v7h-7"/></svg>';const list=await loadTrips();if(!p.isConnected)return;const g=el('div','',p);g.className='stats';for(const s of ['Upcoming','Ongoing','Completed'])tile(g,s,list.filter(t=>status(t)===s).length);floatingAdd(p);el('h2','Upcoming adventures',p);const next=list.filter(t=>['Upcoming','Ongoing'].includes(status(t)));if(!next.length)el('p','No upcoming adventures yet.',p);next.forEach(t=>tripCard(p,t));}
async function allTravels(){navPage('Travels');const p=screen('Your travels');floatingAdd(p);button(p,'Monthly calendar',travelCalendar).className='secondary';const list=await loadTrips();if(!p.isConnected)return;const search=field(p,'Search travels');search.placeholder='Name or destination';const sort=choice(p,'Sort',['Earliest first','Latest first','Name']);const f=choice(p,'Filter',['All','Upcoming','Ongoing','Completed','Archived']);const area=el('div','',p);function draw(){area.replaceChildren();const rows=list.filter(t=>(f.value==='All'?!t.archived:status(t)===f.value)&&`${t.name} ${t.destination}`.toLowerCase().includes(search.value.toLowerCase())).sort((a,b)=>sort.value==='Name'?a.name.localeCompare(b.name):sort.value==='Latest first'?b.start.localeCompare(a.start):a.start.localeCompare(b.start));if(!rows.length)el('p','No travels found.',area);rows.forEach(t=>tripCard(area,t))}f.onchange=sort.onchange=search.oninput=draw;draw()}
function attachOptions(i,panel){
 const dialog=i.closest('dialog');
 i.setAttribute('aria-expanded','false');
 function close(){panel.hidden=true;i.setAttribute('aria-expanded','false')}
 function position(){
   if(!dialog||panel.hidden)return;
   const box=i.getBoundingClientRect(),bounds=dialog.getBoundingClientRect();
   const below=bounds.bottom-box.bottom-8,above=box.top-bounds.top-8;
   const up=below<Math.min(230,panel.scrollHeight+2)&&above>below;
   Object.assign(panel.style,{position:'fixed',zIndex:'100',left:box.left+'px',width:box.width+'px',
     maxHeight:Math.min(230,Math.max(44,up?above:below))+'px',
     top:up?'auto':box.bottom+3+'px',bottom:up?innerHeight-box.top+3+'px':'auto',
     boxShadow:'0 6px 22px #10233d30',overscrollBehavior:'contain'});
 }
 function toggle(){
   if(i.disabled)return;
   if(!panel.hidden)return close();
   if(dialog)panel.style.position='fixed';
   panel.hidden=false;
   i.setAttribute('aria-expanded','true');
   position();
 }
 i.onclick=toggle;
 i.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();toggle()}};
 panel.addEventListener('click',e=>{if(e.target.closest('button'))close()});
 if(dialog){
   const controller=new AbortController(),opts={signal:controller.signal};
   dialog.addEventListener('pointerdown',e=>{if(!panel.contains(e.target)&&e.target!==i)close()},opts);
   dialog.addEventListener('keydown',e=>{
     if(e.key==='Tab'&&!panel.hidden)queueMicrotask(()=>{
       if(!panel.contains(document.activeElement)&&document.activeElement!==i)close()
     })
   },opts);
   // A touch can finish before Safari dispatches a synthetic click.
   // Commit taps once, leaving scroll gestures and keyboard clicks alone.
   let tap;
   panel.addEventListener('touchstart',e=>{
     const t=e.touches[0],option=e.target.closest('button');
     tap=e.touches.length===1&&option?{option,x:t.clientX,y:t.clientY,scroll:panel.scrollTop}:null
   },{passive:true});
   panel.addEventListener('touchmove',e=>{
     const t=e.touches[0];
     if(tap&&(e.touches.length!==1||Math.hypot(t.clientX-tap.x,t.clientY-tap.y)>10))tap=null
   },{passive:true});
   panel.addEventListener('touchcancel',()=>{tap=null});
   panel.addEventListener('touchend',e=>{
     const start=tap,t=e.changedTouches[0];tap=null;
     if(!start||!e.cancelable||panel.hidden||panel.scrollTop!==start.scroll||
        Math.hypot(t.clientX-start.x,t.clientY-start.y)>10)return;
     e.preventDefault();
     start.option.click()
   },{passive:false});
   dialog.addEventListener('cancel',e=>{if(!panel.hidden){e.preventDefault();close()}},opts);
   dialog.addEventListener('scroll',position,opts);
   window.addEventListener('resize',position,opts);
   dialog.addEventListener('close',()=>controller.abort(),{once:true});
 }
 return i
}
function choice(p,label,options,value=options[0]){const i=field(p,label);i.readOnly=true;i.value=value;i.classList.add('select-control');const panel=el('div','',p);panel.className='choices';panel.hidden=true;for(const o of options)button(panel,o,()=>{i.value=o;panel.hidden=true;i.onchange?.()});return attachOptions(i,panel)}
async function createTravel(id,t={}){const request=++navigation;const profileData=id?{}:(await getDoc(doc(db,'travelmate_users',user.uid))).data()||{};if(request!==navigation)return;const p=screen(id?'Edit travel':'New travel'),name=field(p,'Travel name','text',t.name||''),dest=field(p,'Destination','text',t.destination||''),start=date(p,'Start date'),end=date(p,'End date'),currency=choice(p,'Currency',['PHP','USD','EUR','JPY','SGD','HKD','AUD','GBP','KRW','THB'],t.currency||profileData.currency||'PHP'),description=field(p,'Description (optional)','text',t.description||'');start.value=t.start||today();end.value=t.end||today();if(id){currency.onclick=null;currency.onkeydown=null;}button(p,'Save travel',async()=>{if(!name.value.trim()||!dest.value.trim()||!start.value||!end.value||start.value>end.value)throw Error('Complete all fields and check dates.');const data={name:name.value.trim(),destination:dest.value.trim(),start:start.value,end:end.value,currency:currency.value,description:description.value.trim()};if(id){await updateDoc(trip(id),data);await detail(id)}else{const r=await addDoc(trips,{...data,owner:user.uid,ownerName:currentName,ownerEmail:user.email,archived:false});await detail(r.id)}notify('Travel saved')});button(p,'Cancel',()=>id?detail(id):allTravels()).className='secondary'}
async function finances(){navPage('Finances');const p=screen('Finances'),totals={};const active=(await loadTrips()).filter(t=>!t.archived);if(!p.isConnected)return;const results=await Promise.all(active.map(t=>ledger(t.id,t)));for(const [i,t] of active.entries()){const f=results[i];if(!p.isConnected)return;const c=t.currency||'PHP',v=totals[c]??={planned:0,net:0,expenses:0,cash:0,mine:0,uncertain:false};for(const k of ['planned','net','expenses','cash'])v[k]+=f[k];v.mine+=f.people.find(x=>x.id==='user:'+user.uid)?.settlement||0;v.uncertain||=f.issues.length>0;const a=el('article','',p);el('h2',t.name,a);tile(a,'Remaining pool balance',moneyText(f.cash,c),f.cash);const me=f.people.find(x=>x.id==='user:'+user.uid);if(me&&!f.issues.length)tone(el('p',settlementText(me.settlement,c),a),me.settlement);else el('p','Settlement needs reconciliation.',a);clickCard(a,t.id)}for(const [c,v] of Object.entries(totals)){const a=el('article','',p);el('h2',c+' totals',a);for(const [k,l] of [['planned','Planned budget'],['net','Net contributions'],['expenses','Total expenses'],['cash','Remaining pool balance']])tile(a,l,moneyText(v[k],c),['cash','net'].includes(k)?v[k]:undefined);if(!v.uncertain)tile(a,'My net projected settlement',settlementText(v.mine,c),v.mine);else el('p','Some records need reconciliation before settlement.',a)}}
async function profile(){navPage('Profile');const p=screen('Profile');const ref=doc(db,'travelmate_users',user.uid),s=await getDoc(ref);if(!p.isConnected)return;const d=s.data()||{},name=field(p,'Display name','text',d.name||user.displayName||''),email=field(p,'Email','email',user.email);email.readOnly=true;const currency=choice(p,'Default currency',['PHP','USD','EUR','JPY','SGD','HKD','AUD','GBP','KRW','THB'],d.currency||'PHP');button(p,'Save profile',async()=>{await saveName(name.value,currency.value);notify('Profile saved')});button(p,'Send password reset email',async()=>{await sendPasswordResetEmail(auth,user.email);notify('Password reset email requested')}).className='secondary';button(p,'Sign out',()=>signOut(auth)).className='secondary'}
async function detail(id,tab='Overview'){
 const source=main.querySelector('.tabs .active');
 const wait=setTimeout(()=>{if(source?.isConnected)source.style.opacity='.55'},180);
 try{return await renderTrip(id,tab)}finally{clearTimeout(wait);if(source)source.style.opacity=''}
}
async function renderTrip(id,tab){
 const request=++navigation,key=id+'/'+tab;
 const s=await getDoc(trip(id));
 if(request!==navigation)return;if(!s.exists())throw Error('Travel unavailable');const t=s.data(),own=t.owner===user.uid,edit=own||(!t.archived&&(await getDoc(doc(sub(id,'members'),user.uid))).data()?.role==='edit');
 if(request!==navigation)return;
 const data=tab==='Companions'?await travelPeople(id,t):await ledger(id,t);
 if(request!==navigation)return;
 const keep=visibleTrip===key,scroll=keep?window.scrollY:0;
 const expanded=new Map(keep?[...main.querySelectorAll('details')].map(d=>[d.dataset.date,d.open]):[]);
 const offset=main.querySelector('.tabs')?.scrollLeft||0;
 navPage('Travels');
 const p=screen(t.name);
 visibleTrip=key;
 const version=navigation;
 requestAnimationFrame(()=>{
   if(version!==navigation)return;
   for(const d of p.querySelectorAll('details'))if(expanded.has(d.dataset.date))d.open=expanded.get(d.dataset.date);
   window.scrollTo({top:scroll,behavior:'instant'});
 });const title=main.querySelector('h1'),back=button(title,'←',allTravels);back.className='back-icon';back.setAttribute('aria-label','All travels');title.prepend(back);title.classList.add('travel-title');el('p',t.destination+' · '+fmt(t.start)+' – '+fmt(t.end),p);el('span',status(t),p).className='pill';const nav=el('nav','',p);nav.className='tabs';for(const k of ['Overview','Itinerary','Companions','Contributions','Expenses']){const b=button(nav,k,()=>detail(id,k));b.className=k===tab?'active':'secondary'}nav.scrollLeft=offset;const activeTab=nav.querySelector('.active');
 if(activeTab){const bounds=nav.getBoundingClientRect(),box=activeTab.getBoundingClientRect();nav.scrollLeft+=Math.min(0,box.left-bounds.left)+Math.max(0,box.right-bounds.right)}if(tab==='Overview'){if(t.description)el('p',t.description,p);await overview(p,id,t,edit&&!t.archived,data);if(own){const actions=el('div','',p);actions.className='action-row';button(actions,'Edit',()=>createTravel(id,t));button(actions,t.archived?'Restore':'Archive',()=>confirmAction('Change archive status?',async()=>{await updateDoc(trip(id),{archived:!t.archived});await allTravels()})).className='secondary'}return}
if(tab==='Companions'){const people=data;for(const r of people){const a=el('article','',p);a.className='compact-entry';const left=el('div','',a);el('strong',r.name,left);el('small',r.id==='user:'+t.owner?'Owner':r.role==='edit'?'Edit access':'View access',left);if(own&&!t.archived&&r.id!=='user:'+t.owner){const open=button(a,'›',()=>{const d=modal(r.name);button(d,r.role==='edit'?'Change to view access':'Grant edit access',async()=>{await updateDoc(doc(sub(id,'members'),r.id.slice(5)),{role:r.role==='edit'?'view':'edit'});d.close();await detail(id,tab)});button(d,'Remove access',()=>confirmAction('Remove access? Historical payments will require reconciliation.',async()=>{const batch=writeBatch(db);batch.set(doc(sub(id,'blocked'),r.id.slice(5)),{uid:r.id.slice(5)});batch.delete(doc(sub(id,'members'),r.id.slice(5)));await batch.commit();recent.clear();d.close();await detail(id,tab)})).className='secondary';button(d,'Cancel',()=>d.close()).className='secondary'});open.className='entry-open';open.setAttribute('aria-label','Manage '+r.name);left.classList.add('click-card');left.onclick=()=>open.click()}}if(own&&!t.archived){floatingAdd(p,async()=>{const c=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');await setDoc(doc(db,'travelmate_invitations',c),{travelId:id,name:t.name,active:true,expires:Timestamp.fromMillis(Date.now()+7*86400000)});const url=new URL('./',location.href);url.searchParams.set('i',c);const a=el('article','',p);const i=field(a,'Invitation link (7 days)','text',url.href);i.readOnly=true;const canvas=el('canvas','',a);drawQR(canvas,url.href);button(a,'Copy link',async()=>{await navigator.clipboard.writeText(url.href);notify('Copied')});button(a,'Save QR image',()=>{const l=document.createElement('a');l.href=canvas.toDataURL();l.download='travelmate-invite.png';l.click()});button(a,'Revoke invitation',async()=>{await updateDoc(doc(db,'travelmate_invitations',c),{active:false});a.remove();notify('Revoked')}).className='secondary'},'Invite companion');const old=await getDocs(query(collection(db,'travelmate_invitations'),where('travelId','==',id)));for(const x of old.docs){const r=x.data();if(!r.active||r.expires.toMillis()<Date.now())continue;const a=el('article','',p);el('small','Active invitation · expires '+r.expires.toDate().toLocaleDateString(),a);const url=new URL('./',location.href);url.searchParams.set('i',x.id);const canvas=el('canvas','',a);drawQR(canvas,url.href);button(a,'Copy link',async()=>{await navigator.clipboard.writeText(url.href);notify('Copied')});button(a,'Revoke',async()=>{await updateDoc(x.ref,{active:false});a.remove()}).className='secondary'}}return}
if(tab==='Contributions'||tab==='Expenses'){await financialEntries(p,id,t,tab,edit&&!t.archived,data);return}await itineraryEntries(p,id,t,edit&&!t.archived,data)}
async function itineraryEntries(p,id,t,edit,f){const rows=f.rows.itinerary;if(!p.isConnected)return;const records=rows.docs.filter(x=>!x.data().void).sort((a,b)=>a.data().date.localeCompare(b.data().date)||a.data().time.localeCompare(b.data().time));const summary=el('div','',p);summary.className='stats';tile(summary,'Itinerary allocated',moneyText(f.allocated,t.currency));tile(summary,'Unallocated budget',moneyText(f.planned-f.allocated,t.currency),f.planned-f.allocated);let last='';if(!records.length)el('small','No activities yet.',p);for(const x of records){const r=x.data();if(r.date!==last){last=r.date;el('h2',fmt(last),p).className='date-heading'}const a=el('article','',p);a.className='compact-entry itinerary-entry'+(r.completed?' completed':'');if(edit){const check=button(a,r.completed?'✓':'□',async()=>{await updateDoc(x.ref,{completed:!r.completed});if(!p.isConnected)return;await detail(id,'Itinerary')});check.className='completion-toggle';check.setAttribute('aria-label',r.completed?'Mark incomplete':'Mark complete');check.setAttribute('aria-pressed',String(!!r.completed))}const left=el('div','',a);el('strong',r.name,left);const categoryName=f.allPlans.find(y=>y.id===r.budgetCategoryId)?.name||r.category||'';el('small',displayTime(r.time)+(categoryName?' · '+categoryName:''),left);if(r.budget>0)el('small','Budget: '+moneyText(r.budget,t.currency),left);if(r.location)el('small',r.location,left);if(r.notes)el('small',r.notes,left);if(r.completed&&!edit)el('small','Completed',left);if(edit){const open=button(a,'›',()=>itineraryForm(id,t,x));open.className='entry-open';open.setAttribute('aria-label','Edit '+r.name);left.classList.add('click-card');left.onclick=run(()=>itineraryForm(id,t,x))}}if(edit)floatingAdd(p,()=>itineraryForm(id,t),'Add activity')}
async function itineraryForm(id,t,x){const f=await ledger(id,t);const r=x?.data()||{},d=modal(x?'Edit activity':'Add activity'),name=field(d,'Activity','text',r.name||''),day=date(d,'Date');day.value=r.date||today();const time=field(d,'Time (AM/PM)','text',r.time?displayTime(r.time):'');time.readOnly=true;time.placeholder='Select time';time.onclick=()=>timePicker(time);time.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();timePicker(time)}};const loc=field(d,'Location (optional)','text',r.location||''),notes=field(d,'Notes (optional)','text',r.notes||'');const budget=field(d,'Budget (optional)','text',r.budget?String(r.budget/100):'');budget.required=false;budget.inputMode='decimal';const options=[{id:'',label:'Select budget category'},...f.plans.map(y=>({id:y.id,label:y.name}))];if(r.budgetCategoryId&&!options.some(y=>y.id===r.budgetCategoryId))options.push({id:r.budgetCategoryId,label:(f.allPlans.find(y=>y.id===r.budgetCategoryId)?.name||r.category||'Historical category')+' (archived)'});const bc=keyChoice(d,'Budget category',options,r.budgetCategoryId||f.plans.find(y=>y.name.toLowerCase()===(r.category||'').toLowerCase())?.id||f.plans.find(y=>r.category==='Transport'&&y.name.toLowerCase()==='transportation')?.id||'');bc.required=false;const hint=el('small','',d);hint.setAttribute('aria-live','polite');function preview(){let n=0;try{n=budget.value.trim()?parseAmount(budget.value):0}catch{hint.textContent='Enter a positive budget or leave blank.';return}const plan=f.plans.find(y=>y.id===bc.key),old=r.budget||0,total=f.planned-f.allocated+old-n,remaining=plan?plan.amount-(f.allocations[plan.id]||0)+(r.budgetCategoryId===plan.id?old:0)-n:null;hint.textContent='Trip unallocated: '+moneyText(total,t.currency)+(remaining===null?'':' · Category unallocated: '+moneyText(remaining,t.currency));hint.classList.remove('positive','negative','neutral');tone(hint,Math.min(total,remaining??total));if(total<0||remaining<0)hint.textContent+=' · Over budget';}budget.oninput=preview;bc.onchange=preview;preview();const row=el('div','',d);row.className='action-row modal-footer';if(x){const del=button(row,'Delete',()=>confirmAction('Delete this activity?',async()=>{await updateDoc(x.ref,{void:true});d.close();await detail(id,'Itinerary')}));del.className='delete-plan secondary'}button(row,'Cancel',()=>d.close()).className='secondary';button(row,'Save',async()=>{const tm=readTime(time);if(!name.value.trim()||day.value<t.start||day.value>t.end||!/^([01]\d|2[0-3]):[0-5]\d$/.test(tm))throw Error('Enter an activity, a date within the travel dates, and a time.');const amount=budget.value.trim()?parseAmount(budget.value):0;if(amount&&!f.plans.some(y=>y.id===bc.key)&&!(x&&bc.key===r.budgetCategoryId&&amount===r.budget))throw Error('Select an active budget category.');const data={name:name.value.trim(),date:day.value,time:tm,category:f.allPlans.find(y=>y.id===bc.key)?.name||'',location:loc.value.trim(),notes:notes.value.trim(),void:false,completed:!!r.completed,budget:amount,budgetCategoryId:bc.key};if(x)await updateDoc(x.ref,data);else await addDoc(sub(id,'itinerary'),data);d.close();await detail(id,'Itinerary')})}
function parseAmount(v){if(!/^\d+(?:\.\d{1,2})?$/.test(v.trim()))throw Error('Enter a positive amount with up to two decimal places.');const [a,b='']=v.trim().split('.');const n=Number(a)*100+Number(b.padEnd(2,'0'));if(!Number.isSafeInteger(n)||n<=0||n>1000000000000)throw Error('Amount out of range');return n}
function expenseAmount(r){return r.isRefund && r.sourceId==='pool' ? -r.amount : r.amount}
function expenseTime(r){return r.createdAt?.toMillis?.() || 0}
function financeTotals(cs,es){let net=0,expenses=0,group=0,personal=0,reimburse=0;for(const r of cs){if(r.void||r.type==='target')continue;net+=(r.type==='refund'?-1:1)*(r.amount||0)}for(const r of es){if(r.void)continue;if(r.isRefund&&r.sourceId!=='pool'){net-=r.amount;continue}const n=expenseAmount(r)||0;if(r.funding==='Reimbursement')reimburse+=n;else{expenses+=n;if(r.sourceId==='pool'||r.funding==='Group funds')group+=n;else personal+=n}}return {net,expenses,cash:net-group-reimburse,advances:personal-reimburse}}
function modal(title){const d=el('dialog','',document.body);d.className='entry-dialog';el('h2',title,d);d.addEventListener('close',()=>d.remove());d.showModal();return d}
function confirmAction(title,fn){const d=modal(title);button(d,'Confirm',async()=>{await fn();d.close()});button(d,'Cancel',()=>d.close()).className='secondary';pairModal(d)}
function displayTime(v){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(v||''))return '';const [h,m]=v.split(':');return `${Number(h)%12||12}:${m} ${Number(h)<12?'AM':'PM'}`}
function readTime(i){const m=/^(\d{1,2}):([0-5]\d) (AM|PM)$/.exec(i.value);return m?String(Number(m[1])%12+(m[3]==='PM'?12:0)).padStart(2,'0')+':'+m[2]:i.value}
function timePicker(i){const old=readTime(i)||'08:00',parts=old.split(':'),hour=Number(parts[0]);const d=modal('Select time'),h=choice(d,'Hour',Array.from({length:12},(_,j)=>String(j+1)),String(hour%12||12)),m=choice(d,'Minute',Array.from({length:60},(_,j)=>String(j).padStart(2,'0')),parts[1]||'00'),period=choice(d,'AM / PM',['AM','PM'],hour>=12?'PM':'AM');button(d,'Apply',()=>{i.value=h.value+':'+m.value+' '+period.value;d.close()});button(d,'Cancel',()=>d.close()).className='secondary';pairModal(d)}
async function invitation(){const p=screen('Travel invitation');const s=await getDoc(doc(db,'travelmate_invitations',code));if(!s.exists())throw Error('Invitation unavailable');const t=s.data();el('h2',t.name,p);if(!user){button(p,'Sign in or register to join',authScreen);return}button(p,'Accept invitation',async()=>{const ref=doc(sub(t.travelId,'members'),user.uid);if(!(await getDoc(ref).catch(()=>({exists:()=>false}))).exists())await setDoc(ref,{uid:user.uid,travelId:t.travelId,code,name:currentName,email:user.email,role:'view'});history.replaceState(null,'',location.pathname);await detail(t.travelId)});button(p,'Skip',()=>{history.replaceState(null,'',location.pathname);return home()})}
logout.onclick=run(()=>signOut(auth));document.querySelectorAll('#bottom button').forEach(b=>b.onclick=run(({currentTarget})=>({Home:home,Travels:allTravels,Finances:finances,Profile:profile}[currentTarget.dataset.page])()));
onAuthStateChanged(auth,async u=>{navigation++;resetReads();calendarTrips=[];user=u;currentName='';logout.hidden=true;document.querySelector('#bottom').hidden=true;try{if(u){const d=(await getDoc(doc(db,'travelmate_users',u.uid))).data()||{};const n=cleanName(d.name||u.displayName||'');if(!validName(n)){setupName();return}if(d.name===n&&u.displayName===n)currentName=n;else await saveName(n,d.currency||'PHP');await enterApp()}else if(code&&new URLSearchParams(location.search).has('i'))await invitation();else authScreen()}catch(e){notify(e.message);const p=screen('Unable to load profile');button(p,'Retry',()=>location.reload());button(p,'Sign out',()=>signOut(auth))}finally{window.finishLaunch?.()}});
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(console.error);

async function travelPeople(id,t){const result=[{id:'user:'+t.owner,name:t.ownerName,role:'owner'}];const members=await getDocs(sub(id,'members'));for(const x of members.docs)if(x.id!==t.owner)result.push({id:'user:'+x.id,name:x.data().name,role:x.data().role});await Promise.all(result.map(async x=>{const uid=x.id.slice(5);let n=x.name;if(uid===user.uid)n=currentName;else {try{const d=await getDoc(doc(db,'travelmate_names',uid));if(d.exists())n=d.data().name}catch(e){console.warn('Name lookup failed',e)}}x.name=safeName(n)}));return result.sort((a,b)=>a.id.localeCompare(b.id)).map(x=>({...x,label:x.name}))}
async function travelCalendar(){navPage('Travels');const p=screen('Travel calendar');button(p,'← All travels',allTravels).className='secondary';const list=(await loadTrips()).filter(t=>!t.archived);if(!p.isConnected)return;let month=new Date();month.setDate(1);const area=el('div','',p);function draw(){area.replaceChildren();const bar=el('div','',area);bar.className='month-bar';button(bar,'‹',()=>{month.setMonth(month.getMonth()-1);draw()});el('strong',month.toLocaleDateString('en-US',{month:'long',year:'numeric'}),bar);button(bar,'›',()=>{month.setMonth(month.getMonth()+1);draw()});const grid=el('div','',area);grid.className='calendar month-grid';const results=el('div','',area);for(const w of ['Su','Mo','Tu','We','Th','Fr','Sa'])el('small',w,grid);for(let i=0;i<month.getDay();i++)el('span','',grid);for(let i=1;i<=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();i++){const key=month.getFullYear()+'-'+String(month.getMonth()+1).padStart(2,'0')+'-'+String(i).padStart(2,'0');const matches=list.filter(t=>t.start<=key&&t.end>=key);const b=button(grid,String(i),()=>{results.replaceChildren();el('h2',fmt(key),results);if(!matches.length)el('p','No travels scheduled.',results);matches.forEach(t=>tripCard(results,t))});markDate(b,key,'')}el('p','Select a day to view travels.',results)}draw()}

async function ledger(id,t){const [people,cs,es,bs,it]=await Promise.all([travelPeople(id,t),getDocs(sub(id,'contributions')),getDocs(sub(id,'expenses')),getDocs(sub(id,'budgets')),getDocs(sub(id,'itinerary'))]);return calculateLedger(people,cs,es,bs,it)}
function calculateLedger(people,cs,es,bs,it){const plans=bs.docs.filter(x=>!x.data().void).map(x=>({id:x.id,...x.data()}));const f={rows:{budgets:bs,expenses:es,contributions:cs,itinerary:it},people,plans,net:0,expenses:0,refunds:0,cash:0,planned:plans.reduce((a,x)=>a+x.amount,0),issues:[],actual:Object.create(null),allPlans:bs.docs.map(x=>({id:x.id,...x.data()}))};f.allocated=0;f.allocations=Object.create(null);for(const x of it.docs){const r=x.data();if(r.void||!Number.isSafeInteger(r.budget)||r.budget<=0)continue;f.allocated+=r.budget;f.allocations[r.budgetCategoryId]=(f.allocations[r.budgetCategoryId]||0)+r.budget}const map=new Map(people.map(x=>[x.id,Object.assign(x,{paid:0,personal:0,returned:0})]));function credit(key,n){const p=map.get(key);if(p)p.paid+=n;else f.issues.push('Unassigned or removed traveler: '+(key||'legacy record'))}for(const x of cs.docs){const r=x.data();if(r.void||r.type==='target')continue;const n=(r.type==='refund'?-1:1)*r.amount;f.net+=n;f.cash+=n;credit(r.personId,n)}for(const x of es.docs){const r=x.data();if(r.void)continue;if(r.isRefund&&r.sourceId!=='pool'){
 f.cash-=r.amount;f.refunds+=r.amount;
 const recipient=map.get(r.sourceId);
 if(recipient)recipient.returned+=r.amount;
 else f.issues.push('Missing refund recipient');
 continue
}
const n=expenseAmount(r);if(r.funding==='Reimbursement'){f.cash-=n;const who=map.get(r.sourceId||r.personId);if(who)who.personal-=n;else f.issues.push("Missing reimbursement recipient");continue}f.expenses+=n;f.actual[r.categoryId||r.category||'Other']=(f.actual[r.categoryId||r.category||'Other']||0)+n;if(r.sourceId==='pool'||r.funding==='Group funds')f.cash-=n;else if(map.has(r.sourceId))map.get(r.sourceId).personal+=n;else f.issues.push('Unassigned expense: '+r.name)}const share=(n,i)=>Math.sign(n)*(Math.floor(Math.abs(n)/people.length)+(i<Math.abs(n)%people.length?1:0));
// Reserve personal advances before dividing unused contributions.
// Use integer remainders so partial payouts never change the original weights.
f.surplus=Math.max(0,f.net-f.expenses);
const total=people.reduce((n,x)=>n+Math.max(0,x.paid),0);
const weights=people.map((x,i)=>{
 const product=BigInt(f.surplus)*BigInt(Math.max(0,x.paid));
 const divisor=BigInt(total||1);
 x.entitlement=Number(product/divisor);
 return {x,i,rem:product%divisor}
});
let extra=f.surplus-people.reduce((n,x)=>n+x.entitlement,0);
weights.sort((a,b)=>a.rem===b.rem?b.i-a.i:a.rem>b.rem?1:-1);
for(const item of weights)if(extra>0&&item.rem>0n){item.x.entitlement++;extra--}
if(extra)f.issues.push('Check contribution records');
people.forEach((x,i)=>{
 x.target=share(f.planned,i);
 x.fair=f.surplus?x.paid-x.entitlement:share(f.expenses,i);
 x.rounding=f.surplus?0:x.fair-Math.trunc(f.expenses/people.length);
 x.settlement=x.paid+x.personal-x.fair-x.returned;
});
f.net-=f.refunds;
return f}
function settlementText(n,c){return n===0?'Settled':(n>0?'Receive ':'Pay ')+moneyText(Math.abs(n),c)}
async function overview(p,id,t,edit,f){const c=t.currency;const g=el('div','',p);g.className='stats';for(const [l,n] of [['Net contributions',f.net],['Remaining balance (pool)',f.cash],['Total expenses',f.expenses],['Planned budget',f.planned]])tile(g,l,moneyText(n,c),l.includes('balance')||l==='Net contributions'?n:undefined);const heading=el('div','',p);heading.className='action-row';el('h2','Budget plan',heading);if(edit)button(heading,'+',()=>planForm(id)).className='icon-action';const wrap=el('div','',p);wrap.className='table-wrap';const table=el('table','',wrap);table.className='budget-table';const head=el('tr','',table);for(const label of ['Category','Planned','Actual','Balance','Allocated','Unallocated'])el('th',label,head);for(const r of f.plans){const row=el('tr','',table);el('td',r.name,row);el('td',moneyText(r.amount,c),row);el('td',moneyText(f.actual[r.id]||0,c),row);balanceTone(el('td',moneyText(r.amount-(f.actual[r.id]||0),c),row),r.amount-(f.actual[r.id]||0));el('td',moneyText(f.allocations[r.id]||0,c),row);tone(el('td',moneyText(r.amount-(f.allocations[r.id]||0),c),row),r.amount-(f.allocations[r.id]||0));if(edit){row.className='budget-editable';row.tabIndex=0;row.setAttribute('aria-label','Edit '+r.name);row.onclick=run(()=>planForm(id,r));row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();row.click()}}}}const other=f.expenses-f.plans.reduce((sum,r)=>sum+(f.actual[r.id]||0),0);
for(const [label,n] of [['Other / unplanned',other]]){
 if(!n)continue;
 const row=el('tr','',table);
 for(const v of [label,'—',moneyText(n,c),moneyText(-n,c),'—','—'])el('td',v,row);
 balanceTone(row.children[3],-n)
}
const total=el('tr','',table);for(const v of ['Total',moneyText(f.planned,c),moneyText(f.expenses,c),moneyText(f.planned-f.expenses,c)])el('th',v,total);balanceTone(total.lastElementChild,f.planned-f.expenses);el('th',moneyText(f.allocated,c),total);tone(el('th',moneyText(f.planned-f.allocated,c),total),f.planned-f.allocated);el('small','Allocated = itinerary estimates, separate from actual expenses. Unallocated = planned less itinerary allocations.',p);if(f.cash<0)tone(el('p','Pool shortfall: '+moneyText(-f.cash,c),p),f.cash);el('h2','Projected settlement',p);
if(f.surplus||f.refunds)el('p','Surplus: '+moneyText(f.surplus,c)+' · Returned: '+moneyText(f.refunds,c),p);
if(f.surplus)el('small','Unused funds are split by contribution before payouts. Leftover cents go to the largest fractional shares, with ties assigned from the bottom up.',p);if(f.people.some(r=>r.rounding))el('small','Net expenses don’t divide evenly. Leftover cents go to travelers in the order shown, starting at the top.',p);if(f.issues.length)el('p','Settlement unavailable until historical records are reconciled: '+[...new Set(f.issues)].join('; '),p);for(const r of f.people){const a=el('article','',p);el('strong',r.name,a);el('p','Required pool contribution: '+moneyText(r.target,c),a);if(f.surplus||f.refunds)el('p','Contributed: '+moneyText(r.paid,c)+' · Refund share: '+moneyText(r.entitlement,c)+' · Returned: '+moneyText(r.returned,c),a);el('p','Net contributed: '+moneyText(r.paid-r.returned,c)+' · Net personally paid: '+moneyText(r.personal,c),a);el('p','Actual fair share: '+moneyText(r.fair,c),a);if(r.rounding)el('small','Rounding adjustment: '+(r.rounding>0?'+':'−')+moneyText(Math.abs(r.rounding),c)+' included in fair share',a);el('small','Outstanding planned contribution: '+moneyText(Math.max(0,r.target-r.paid),c),a).classList.add(r.target-r.paid>0?'negative':'positive');if(!f.issues.length)tone(el('strong',settlementText(r.settlement,c),a),r.settlement)}info(p,'Recorded refunds reduce the amount still due. Personal advances are settled separately from unused funds.')}
function planForm(id,r={}){const d=modal(r.id?'Edit budget category':'Budget category'),n=field(d,'Category name','text',r.name||''),a=field(d,'Planned amount','text',r.amount?String(r.amount/100):'');button(d,'Save',async()=>{if(!n.value.trim())throw Error('Enter category');const data={name:n.value.trim(),amount:parseAmount(a.value),void:false};if(r.id)await updateDoc(doc(sub(id,'budgets'),r.id),data);else await addDoc(sub(id,'budgets'),data);d.close();await detail(id)});button(d,'Cancel',()=>d.close()).className='secondary';pairModal(d);if(r.id)button(d,'Delete',()=>confirmAction('Delete budget plan? Existing expenses will remain.',async()=>{await updateDoc(doc(sub(id,'budgets'),r.id),{void:true});d.close();await detail(id)})).className='secondary delete-plan'}
const creationTimes=new Map();
async function newestFirst(records){
 const counts=new Map();
 for(const x of records)counts.set(x.data().date,(counts.get(x.data().date)||0)+1);
 const missing=records.filter(x=>counts.get(x.data().date)>1&&!expenseTime(x.data())&&x.ref&&!creationTimes.has(x.ref.path));
 if(missing.length&&navigator.onLine){
   try{
     const root='projects/'+app.options.projectId+'/databases/(default)/documents';
     const token=await auth.currentUser.getIdToken();
     for(let i=0;i<missing.length;i+=100){
       const documents=missing.slice(i,i+100).map(x=>root+'/'+x.ref.path);
       const response=await fetch('https://firestore.googleapis.com/v1/'+root+':batchGet',{
         method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
         body:JSON.stringify({documents,mask:{fieldPaths:['createdAt']}}),signal:AbortSignal.timeout(6000)});
       if(!response.ok)throw Error('Metadata unavailable');
       for(const {found} of await response.json()){
         if(found?.createTime)creationTimes.set(found.name.slice(root.length+1),Date.parse(found.createTime)+Number('0.'+(found.createTime.split('.')[1]||'').replace('Z','').slice(3)));
       }
     }
   }catch{ /* Keep the saved date order when metadata is unavailable. */ }
 }
 const time=x=>expenseTime(x.data())||creationTimes.get(x.ref?.path)||0;
 records.sort((a,b)=>(b.data().date||'').localeCompare(a.data().date||'')||time(b)-time(a));
}
async function financialEntries(p,id,t,tab,edit,f){const k=tab.toLowerCase(),con=k==='contributions',rows=f.rows[k];if(!p.isConnected)return;tile(p,con?'Net contributions':'Total expenses',moneyText(con?f.net:f.expenses,t.currency),con?f.net:undefined);if(f.refunds)el('small','Returned to contributors: '+moneyText(f.refunds,t.currency)+' · Excluded from expenses',p);const records=rows.docs.filter(x=>!x.data().void);const nodes=new Map();
records.sort((a,b)=>(b.data().date||'').localeCompare(a.data().date||'')||expenseTime(b.data())-expenseTime(a.data()));
const initial=records.slice();
newestFirst(records).then(()=>{
 if(!p.isConnected||records.every((x,i)=>x===initial[i]))return;
 for(const x of records){const node=nodes.get(x);node.parentNode.append(node)}
});
let group=p,previous;
const current=today(),expanded=records.some(x=>x.data().date===current)?current:records[0]?.data().date;
if(!records.length)el('small','No entries yet.',p);for(const x of records){
 const r=x.data();
 if(!con && (group===p || previous!==r.date)){
   previous=r.date;
   group=el('details','',p);
   group.dataset.date=r.date||'';group.open=r.date===expanded;
   const header=el('summary',r.date?(r.date===current?'Today · ':'')+fmt(r.date):'Undated',group);
   header.style.cssText='cursor:pointer;padding:12px 4px;font-weight:600;font-size:14px';
 }
 const a=el('article','',group);nodes.set(x,a);a.className='compact-entry';const left=el('div','',a);el('strong',con?(f.people.find(y=>y.id===r.personId)?.name||safeName(r.name)):r.isRefund?(r.sourceId==='pool'?'Pool credit':'Refund'):(f.allPlans.find(y=>y.id===r.categoryId)?.name||r.category||r.name),left);el('small',(con?fmt(r.date):(r.isRefund?'Refund to ':'Paid by ')+(r.sourceId==='pool'?'Pool':f.people.find(y=>y.id===r.sourceId)?.name||safeName(r.payer||r.funding||'Unassigned'))),left);if(r.type&&r.type!=='payment')el('small','Historical '+r.type,left);if(r.notes)el('small',r.notes,left);const value=el('strong',moneyText(con?(r.type==='refund'?-r.amount:r.amount):r.isRefund?-r.amount:r.amount,t.currency),a);if(!con&&r.isRefund)value.classList.add('positive');if(con)tone(value,r.type==='refund'?-r.amount:r.type==='target'?0:r.amount);if(edit){a.classList.add('click-card');a.tabIndex=0;a.setAttribute('role','button');a.setAttribute('aria-label','Edit '+(r.isRefund?'Refund':r.name));el('span','›',a).className='entry-chevron';a.onclick=run(()=>financialForm(id,t,tab,f,x));a.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();a.click()}}}}if(edit)floatingAdd(p,()=>financialForm(id,t,tab,f),'Add '+(con?'contribution':'expense'))}
function withoutEntry(f,x){
 if(!x)return f;
 const {contributions,expenses,budgets,itinerary}=f.rows;
 return calculateLedger(f.people.map(p=>({...p})),contributions,{docs:expenses.docs.filter(d=>d.id!==x.id)},budgets,itinerary)
}
function availableRefund(p,book){return Math.max(0,Math.min(book.cash,p.entitlement-p.returned))}
function financialForm(id,t,tab,f,x){const con=tab==='Contributions',r=x?.data()||{},d=modal(x?'Edit '+(con?'contribution':'expense'):'Add '+(con?'contribution':'expense')),kind=con||r.funding==='Reimbursement'||(r.isRefund&&r.sourceId==='pool')?null:choice(d,'Transaction',['Expense','Refund'],r.isRefund?'Refund':'Expense'),opts=con?f.people:[{id:'pool',label:'Pool',name:'Pool'},...f.people],old=con?r.personId:r.sourceId||(r.funding==='Group funds'?'pool':null),person=keyChoice(d,con?'Traveler':'Payment Source',[{id:'',label:'Select…'},...opts],opts.some(y=>y.id===old)?old:(x?'':opts[0].id)),cats=[...f.plans.map(y=>({id:y.id,label:y.name})),{id:'Other',label:'Other'}];if(!con&&x&&!r.isRefund&&r.categoryId&&!cats.some(y=>y.id===r.categoryId))cats.push({id:r.categoryId,label:f.allPlans.find(y=>y.id===r.categoryId)?.name||r.category||'Historical category'});const cat=con?null:keyChoice(d,'Category',[{id:'',label:'Select category…'},...cats],r.isRefund?'':r.categoryId||cats.find(y=>y.label===r.category)?.id||(x?'Other':'')),day=date(d,'Date'),amount=field(d,'Amount','text',r.amount?String(r.amount/100):''),notes=field(d,'Notes (optional)','text',r.notes||'');amount.inputMode='decimal';day.value=r.date||today();
let hint;
if(kind){
 hint=el('small','',d);
 const preview=withoutEntry(f,x);
 let payment=person.key,expenseValue=r.isRefund?'':amount.value;
 function suggest(fill){
   const p=preview.people.find(y=>y.id===person.key);
   hint.textContent=preview.issues.length?'Resolve settlement issues first.':!preview.surplus?'No unused contributions to return.':p?'Available to return: '+moneyText(availableRefund(p,preview),t.currency):'Select a contributor to return unused funds.';
   if(fill)amount.value=p&&availableRefund(p,preview)?(availableRefund(p,preview)/100).toFixed(2):'';
 }
 person.onchange=()=>{if(kind.value==='Refund')suggest(true)};
 kind.onchange=()=>{
   const refund=kind.value==='Refund',changed=cat.disabled!==refund;
   if(changed&&refund&&!r.isRefund){payment=person.key;expenseValue=amount.value}
   cat.disabled=refund;
   cat.value=refund?'Refund':cats.find(y=>y.id===cat.key)?.label||'Select category…';
   cat.style.backgroundImage=refund?'none':'';
   person.parentNode.firstChild.textContent=refund?'Return to':'Payment Source';
   hint.hidden=!refund;
   const options=[{id:'',label:'Select…'},...opts];
   [...person.optionPanel.children].forEach((b,j)=>{
     const o=options[j];b.hidden=refund&&j>0&&!(o.paid>0||o.id===old&&r.isRefund)
   });
   if(changed){
     const selected=refund?(r.isRefund?old:''):payment;
     person.selectOption(options.find(o=>o.id===selected)||options[0]);
     amount.value=refund?(r.isRefund?String(r.amount/100):''):expenseValue;
   }
   if(refund)suggest(false);
 };
 kind.onchange();
}
const historical=x&&((con&&['refund','target'].includes(r.type))||(!con&&(r.funding==='Reimbursement'||(r.isRefund&&r.sourceId==='pool'))));if(historical)el('p','Historical record: retained unchanged. Delete only if incorrect.',d);const footer=el('div','',d);footer.className='action-row modal-footer';if(x){const del=button(footer,'Delete',()=>confirmAction('Delete this entry? Balances will be recalculated.',async()=>{await updateDoc(x.ref,{void:true});d.close();await detail(id,tab)}));del.className='secondary delete-plan'}button(footer,'Cancel',()=>d.close()).className='secondary';if(!historical)button(footer,'Save',async()=>{const who=opts.find(y=>y.id===person.key),category=con?null:kind.value==='Refund'?{id:'Refund',label:'Refund'}:cats.find(y=>y.id===cat.key);if(!con&&!category)throw Error('Select an expense category');if(kind?.value==='Refund'&&(!who||who.id==='pool')){hint.textContent='Choose a contributor.';return}if(!who||!day.value)throw Error('Complete required fields');const data={name:con?who.name:(kind.value==='Refund'||r.isRefund||(r.name===r.category&&r.categoryId!==category.id)?category.label:r.name||category.label),date:day.value,amount:parseAmount(amount.value),notes:notes.value.trim(),void:false};if(kind?.value==='Refund'){
 recent.clear();
 const fresh=await ledger(id,t);
 const book=withoutEntry(fresh,x);
 const recipient=book.people.find(y=>y.id===who.id);
 const previous=x&&fresh.rows.expenses.docs.find(y=>y.id===x.id)?.data();
 if(x&&(!previous||previous.void||previous.amount!==r.amount||previous.sourceId!==r.sourceId||previous.isRefund!==r.isRefund))throw Error('Entry changed. Reopen Expenses.');
 if(book.issues.length||!recipient||recipient.paid<=0||data.amount>availableRefund(recipient,book)){hint.textContent='Refund exceeds the available share. Check Overview.';return}
}
if(con)Object.assign(data,{personId:who.id,type:'payment',...(!x?{createdAt:serverTimestamp()}:{})});else Object.assign(data,{isRefund:kind.value==='Refund',...(!x?{createdAt:serverTimestamp()}:{}),sourceId:who.id,payer:who.name,funding:kind.value==='Refund'?'Pool payout':who.id==='pool'?'Group funds':'Personal funds',categoryId:category.id,category:category.label});if(x)await updateDoc(x.ref,data);else await addDoc(sub(id,tab.toLowerCase()),data);d.close();await detail(id,tab)})}

function clickCard(a,id){a.classList.add('click-card');a.tabIndex=0;a.setAttribute('role','button');a.onclick=run(()=>detail(id));a.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();a.click()}}}
function floatingAdd(p,fn=()=>createTravel(),label='Create travel'){const b=button(p,'+',fn);b.className='fab';b.setAttribute('aria-label',label)}
function decorateButton(b,t){const paths={'Edit plan':'M4 20l4-1L20 7l-4-4L4 15z','Edit entry':'M4 20l4-1L20 7l-4-4L4 15z','Archive plan':'M3 4h18v5H3z M5 9v11h14V9 M9 13h6','Void entry':'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M6 6l12 12','Cancel activity':'M6 6l12 12M18 6L6 18','+ Add budget category':'M12 5v14M5 12h14','+ Add entry':'M12 5v14M5 12h14','Remove access':'M5 12h14','Restore':'M4 12a8 8 0 1 1 3 6M4 5v7h7','Copy link':'M9 9h11v11H9z M4 15V4h11','Revoke':'M6 6l12 12M18 6L6 18','Revoke invitation':'M6 6l12 12M18 6L6 18','Save QR image':'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4'};if(!paths[t])return;b.innerHTML=`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[t]}"/></svg>`;b.classList.add('icon-action');b.title=t;b.setAttribute('aria-label',t)}
function pairModal(d){const bs=[...d.children].filter(x=>x.tagName==='BUTTON');if(bs.length<2)return;const row=el('div','',d);row.className='action-row modal-footer';row.append(...bs.slice(-2))}
function markDate(b,key,selected){b.classList.add('marked-date');if(key===today())b.classList.add('today');if(key===selected)b.classList.add('selected-date');const dots=el('span','',b);dots.className='date-dots';if(calendarTrips.some(t=>!t.archived&&t.start<=key&&t.end>=key))el('i','',dots).className='travel-dot';const h=holiday(key);if(h){el('i','',dots).className='holiday-dot';b.title=h;b.setAttribute('aria-label',key+' '+h)}}

function info(p,message){const wrap=el('span','',p);wrap.className='info-wrap';const b=el('button','i',wrap);b.type='button';b.className='info-button';b.setAttribute('aria-label','Information: '+message);const tip=el('span',message,wrap);tip.className='info-tip';tip.hidden=true;tip.setAttribute('role','status');let timeout;b.onclick=e=>{e.stopPropagation();document.querySelectorAll('.info-tip').forEach(x=>x.hidden=true);tip.hidden=false;clearTimeout(timeout);timeout=setTimeout(()=>tip.hidden=true,5000)}}

function balanceTone(node,n){node.classList.add(n<0?'negative':n>0?'positive':'balance-zero');return node}
function tone(node,n){node.classList.add(n<0?'negative':n>0?'positive':'neutral');return node}
function keyChoice(p,label,options,key){const i=field(p,label);i.readOnly=true;i.classList.add('select-control');const panel=el('div','',p);panel.className='choices';panel.hidden=true;function select(o){i.key=o.id;i.value=o.label;panel.hidden=true}i.selectOption=select;i.optionPanel=panel;select(options.find(o=>o.id===key)||options[0]);for(const o of options)button(panel,o.label,()=>{select(o);i.onchange?.()});return attachOptions(i,panel)}

function cleanName(n){return String(n||'').trim().replace(/\s+/g,' ')}
function validName(n){return n.length>0&&n.length<=100&&!n.includes('@')}
function safeName(n){n=cleanName(n);return validName(n)?n:'Unknown traveler'}
async function saveName(n,currency='PHP'){n=cleanName(n);if(!validName(n))throw Error('Enter a name, not an email address (maximum 100 characters).');const batch=writeBatch(db);batch.set(doc(db,'travelmate_users',user.uid),{name:n,currency},{merge:true});batch.set(doc(db,'travelmate_names',user.uid),{name:n});await batch.commit();recent.clear();currentName=n;if(user.displayName!==n)await updateProfile(user,{displayName:n})}
async function enterApp(){document.querySelector('#bottom').hidden=false;if(code&&new URLSearchParams(location.search).has('i'))await invitation();else await home()}
function setupName(){const p=screen('Set up your profile');el('p','Enter the name your travel companions will see.',p);const first=field(p,'First name'),last=field(p,'Last name');first.autocomplete='given-name';last.autocomplete='family-name';button(p,'Continue',async()=>{if(!first.value.trim()||!last.value.trim())throw Error('Enter your first and last name');await saveName(first.value+' '+last.value);await enterApp()});button(p,'Sign out',()=>signOut(auth)).className='secondary'}
async function refreshApp(){if(document.querySelector('dialog[open]'))return; if(!navigator.onLine){notify('Connect to the internet to check for updates.');return}const b=document.querySelector('.refresh-app');b?.classList.add('refreshing');try{if('serviceWorker' in navigator){const reg=await navigator.serviceWorker.getRegistration();if(reg){await reg.update();const w=reg.installing||reg.waiting;if(w&&w.state!=='activated'){await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Update is still downloading. Try again shortly.')),15000);const check=()=>{if(['activated','redundant'].includes(w.state)){clearTimeout(timer);w.removeEventListener('statechange',check);w.state==='activated'?resolve():reject(Error('Update could not install.'))}};w.addEventListener('statechange',check);check()})}}}const url=new URL(location.href);url.searchParams.set('_refresh',Date.now());location.replace(url.href)}finally{b?.classList.remove('refreshing')}}
