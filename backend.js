/* Noor Go - طبقة الربط بـ Firebase. تعمل فقط لو firebase-config.js فيه مفاتيح */
(function(){var C=window.NOOR_FB||{},NG=window.NG={on:!!(C.apiKey&&C.projectId)},A,D,ST,conf;
if(!NG.on)return;
var V='10.12.2',B='https://www.gstatic.com/firebasejs/'+V+'/firebase-';
var CFG=Object.assign({loadTimeout:12000,loadRetries:2,opTimeout:8000,opRetries:2,backoff:[600,1500],authWait:8000},window.NOOR_FB_TUNING||{});
NG.cfg=CFG;
function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}
function withTimeout(p,ms,code){var t;return Promise.race([p,new Promise(function(_,j){t=setTimeout(function(){var e=new Error(code||'op-timeout');e.code=code||'op-timeout';j(e)},ms)})]).then(function(v){clearTimeout(t);return v},function(e){clearTimeout(t);throw e})}
/* تحميل سكربت واحد: لو فشل نشيل الـ tag وننضف عشان إعادة المحاولة تشتغل فعلًا */
function ld(u){return new Promise(function(r,j){var s=document.createElement('script'),done=0,t=setTimeout(function(){fin(new Error('script-timeout'),'firebase-script-timeout')},CFG.loadTimeout);function fin(err,code){if(done)return;done=1;clearTimeout(t);if(err){try{s.remove&&s.remove()}catch(x){}err.code=code||'firebase-script-failed';j(err)}else r()}s.src=u;s.onload=function(){fin()};s.onerror=function(){fin(new Error('script-error'),'firebase-script-failed')};document.head.appendChild(s)})}
async function ldRetry(u){var n=0;for(;;){try{return await ld(u)}catch(e){if(n>=CFG.loadRetries)throw e;await sleep(CFG.backoff[n]||1500);n++}}}
var loadP=null;
function loadSdk(){if(window.firebase&&firebase.firestore&&firebase.auth)return Promise.resolve();if(loadP)return loadP;loadP=ldRetry(B+'app-compat.js').then(function(){return Promise.all(['auth','firestore'].map(function(m){return ldRetry(B+m+'-compat.js')}))}).catch(function(e){loadP=null;throw e});return loadP}
/* storage بيتحمّل عند الحاجة فقط (رفع مستندات الكابتن) مش وقت التسجيل */
var stP=null;
NG.storage=function(){if(ST)return Promise.resolve(ST);if(stP)return stP;stP=ldRetry(B+'storage-compat.js').then(function(){ST=firebase.storage();return ST}).catch(function(e){stP=null;throw e});return stP};
var initP=null;
/* init قابل لإعادة المحاولة: لو فشل مرة مش بيفضل فاشل للأبد */
NG.init=function(){if(initP)return initP;initP=loadSdk().then(function(){if(!firebase.apps.length)firebase.initializeApp(C);A=firebase.auth();D=firebase.firestore();if(!D.__ngSet){try{D.settings({experimentalAutoDetectLongPolling:true,merge:true})}catch(e){}D.__ngSet=1}try{A.useDeviceLanguage()}catch(e){}}).catch(function(e){initP=null;NG.error=e;throw e});return initP};
NG.ready=NG.init();NG.ready.catch(function(){});
var TS=function(){return firebase.firestore.FieldValue.serverTimestamp()};
/* انتظار أول حالة للمصادقة: currentUser ممكن يبقى null لحد ما Firebase يرجّع الجلسة المحفوظة */
var authP=null;
function authReady(){if(authP)return authP;authP=withTimeout(new Promise(function(res,rej){var un=A.onAuthStateChanged(function(u){un();res(u)},function(e){un();rej(e)})}),CFG.authWait,'auth-state-timeout').catch(function(e){authP=null;throw e});return authP}
/* تصنيف الأخطاء: retryable لمشاكل الشبكة المؤقتة فقط */
var NET_AUTH={'auth/network-request-failed':1,'auth/timeout':1,'auth/internal-error':0};
var NET_FS={'unavailable':1,'deadline-exceeded':1,'aborted':1};
NG.classify=function(e){var c=String((e&&e.code)||'').replace(/^firestore\//,''),m=String((e&&e.message)||'');
 if(c==='firebase-script-failed'||c==='firebase-script-timeout'||c==='op-timeout'||c==='auth-state-timeout'||c==='offline'||NET_AUTH[c]||NET_FS[c])return{kind:'network',retryable:c!=='offline',code:c};
 if(c==='auth/operation-not-allowed'||c==='auth/admin-restricted-operation')return{kind:'config',retryable:false,code:c,hint:'anon-disabled'};
 if(c==='auth/invalid-api-key'||c==='auth/api-key-not-valid.-please-pass-a-valid-api-key.'||/api[-_ ]key/i.test(c+m)||/referer|referrer/i.test(m))return{kind:'config',retryable:false,code:c,hint:'api-key'};
 if(c==='auth/too-many-requests')return{kind:'auth',retryable:false,code:c,hint:'too-many'};
 if(c==='auth/user-disabled')return{kind:'auth',retryable:false,code:c,hint:'disabled'};
 if(c==='permission-denied')return{kind:'permission',retryable:false,code:c};
 if(c==='resource-exhausted')return{kind:'quota',retryable:false,code:c};
 return{kind:'unknown',retryable:false,code:c||'unknown'}};
/* رسالة مفهومة + السبب الحقيقي (الكود) ظاهر دايمًا */
NG.explain=function(e){var k=NG.classify(e),code=k.code,ar,en;
 if(k.kind==='network'&&code==='offline'){ar='مفيش اتصال بالإنترنت. اتصل بالشبكة وحاول تاني.';en='No internet connection. Connect and try again.'}
 else if(k.kind==='network'){ar='الاتصال بالسيرفر ضعيف أو اتقطع. حاول تاني.';en='The connection is weak or dropped. Try again.'}
 else if(k.hint==='anon-disabled'){ar='تسجيل الدخول المجهول (Anonymous) غير مفعّل في Firebase. فعّله من Authentication > Sign-in method.';en='Anonymous sign-in is not enabled in Firebase (Authentication > Sign-in method).'}
 else if(k.hint==='api-key'){ar='مفتاح Firebase غير صالح أو مقيّد. راجع قيود الـ API key في Google Cloud.';en='The Firebase API key is invalid or restricted. Check API key restrictions.'}
 else if(k.hint==='too-many'){ar='محاولات كتير من الجهاز ده. استنى شوية وحاول تاني.';en='Too many attempts from this device. Wait a bit and retry.'}
 else if(k.hint==='disabled'){ar='الحساب موقوف.';en='This account is disabled.'}
 else if(k.kind==='permission'){ar='قواعد Firestore رفضت الحفظ (permission-denied). راجع نشر firestore.rules.';en='Firestore rules rejected the write (permission-denied). Check the deployed rules.'}
 else if(k.kind==='quota'){ar='تجاوز حد الاستخدام في Firebase.';en='Firebase quota exceeded.'}
 else{ar='حصل خطأ غير متوقع.';en='Unexpected error.'}
 return{ar:ar+' ['+code+']',en:en+' ['+code+']',kind:k.kind,code:code,retryable:k.retryable}};
function wrapErr(e,attempts){if(e&&e.__ng)return e;var k=NG.classify(e),w=new Error((e&&e.message)||k.code);w.__ng=1;w.code=k.code;w.kind=k.kind;w.retryable=k.retryable;w.attempts=attempts||1;w.cause=e;return w}
/* retry محدود: بس لو الخطأ network مؤقت. onTry بيبلّغ الواجهة برقم المحاولة */
async function retrying(fn,onTry){var n=0,last;for(;;){n++;if(onTry)try{onTry(n,CFG.opRetries+1)}catch(x){}try{return await fn()}catch(e){last=e;var k=NG.classify(e);if(!k.retryable||n>CFG.opRetries)throw wrapErr(e,n);await sleep(CFG.backoff[n-1]||1500)}}}
function offlineErr(){var e=new Error('offline');e.code='offline';return e}
async function ensureUserDoc(u,p,force){var ref=D.collection('users').doc(u.uid),s=await withTimeout(ref.get(),CFG.opTimeout);
 if(!s.exists){await withTimeout(ref.set({name:p.name||'',email:p.email||null,phone:p.phone||null,localOnly:true,createdAt:TS(),updatedAt:TS()}),CFG.opTimeout);return 'created'}
 var d=s.data()||{};if(force||d.name!==p.name||d.phone!==p.phone||d.email!==p.email){await withTimeout(ref.update({name:p.name||'',email:p.email||null,phone:p.phone||null,localOnly:true,updatedAt:TS()}),CFG.opTimeout);return 'updated'}
 return 'same'}
/* قفل واحد (single-flight): التسجيل اليدوي واستعادة الجلسة ما يشتغلوش مع بعض */
var lock=null,lockKind=null;
NG.busy=function(){return lockKind};
function exclusive(kind,fn){if(lock){var e=new Error('busy:'+lockKind);e.code='busy';e.__ng=1;e.kind='busy';e.retryable=false;return Promise.reject(e)}lockKind=kind;lock=Promise.resolve().then(fn).then(function(v){lock=null;lockKind=null;return v},function(e){lock=null;lockKind=null;throw e});return lock}
async function signInOnce(){await withTimeout(NG.init(),CFG.loadTimeout*(CFG.loadRetries+1)+4000,'firebase-script-timeout');var u=await authReady();if(!u){u=(await withTimeout(A.signInAnonymously(),CFG.opTimeout)).user}if(!u)throw new Error('anonymous-user-missing');return u}
/* تسجيل يدوي: بيرجع user بعد نجاح Firebase + Firestore بس */
NG.register=function(p,opt){opt=opt||{};return exclusive('register',function(){if(typeof navigator!=='undefined'&&navigator.onLine===false)throw wrapErr(offlineErr());
 return retrying(async function(){var u=await signInOnce();await ensureUserDoc(u,p,true);return u},opt.onTry)})};
/* استعادة: لو فيه جلسة Firebase محفوظة بنفس الـ uid نفتح فورًا من غير ما نكتب في Firestore */
NG.restore=function(p,opt){opt=opt||{};return exclusive('restore',function(){
 return retrying(async function(){await withTimeout(NG.init(),CFG.loadTimeout*(CFG.loadRetries+1)+4000,'firebase-script-timeout');var u=await authReady();
  if(u&&p.synced===true&&p.uid===u.uid)return{user:u,fast:true};
  if(typeof navigator!=='undefined'&&navigator.onLine===false)throw offlineErr();
  if(!u)u=await signInOnce();await ensureUserDoc(u,p,false);return{user:u,fast:false}},opt.onTry)})};
/* توافق قديم: نفس الاسم لكن عن طريق register */
NG.localSignIn=function(p){return NG.register(p)};
NG.saveToken=function(t){return D.collection('users').doc(A.currentUser.uid).update({fcmToken:t}).catch(function(){})};
	NG.sendMessage=function(rideId,text){var u=A&&A.currentUser;if(!u||!rideId||!String(text||'').trim())return Promise.reject(new Error('message-invalid'));return D.collection('rides').doc(rideId).collection('messages').add({senderId:u.uid,text:String(text).trim().slice(0,1000),createdAt:TS()})};
	NG.watchMessages=function(rideId,cb){if(!rideId)return function(){};return D.collection('rides').doc(rideId).collection('messages').orderBy('createdAt','asc').onSnapshot(function(q){cb(q.docs.map(function(x){return Object.assign({id:x.id},x.data())}))},function(e){cb([])})};
	NG.uploadAvatar=async function(file){var u=A&&A.currentUser;if(!u||!file)throw new Error('avatar-invalid');if(!/^image\//.test(file.type||''))throw new Error('avatar-type');if(file.size>5*1024*1024)throw new Error('avatar-size');var st=await NG.storage(),r=st.ref('avatars/'+u.uid+'/profile');await r.put(file,{contentType:file.type});var url=await r.getDownloadURL();await D.collection('users').doc(u.uid).set({avatarUrl:url,updatedAt:TS()},{merge:true});return url};
NG.watchAnnouncements=function(cb){var uid=A&&A.currentUser&&A.currentUser.uid;if(!uid)return function(){};var all=[],one=[],errors=[];function emit(){var seen={};var out=all.concat(one).filter(function(d){if(seen[d.id])return false;seen[d.id]=1;return true}).sort(function(a,b){var at=a.createdAt&&a.createdAt.toMillis?a.createdAt.toMillis():0,bt=b.createdAt&&b.createdAt.toMillis?b.createdAt.toMillis():0;return bt-at});cb(out,errors[0]||null)}function sub(target,put){return D.collection('announcements').where('target','==',target).limit(100).onSnapshot(function(q){put(q.docs.map(function(d){return Object.assign({id:d.id},d.data())}));emit()},function(e){errors.push(e);cb([],e)})}var u1=sub('all',function(v){all=v}),u2=sub(uid,function(v){one=v});return function(){u1();u2()}};
NG.adminEmail='sikamax2017@gmail.com';
NG.adminSignIn=function(email,password){email=String(email||NG.adminEmail).trim().toLowerCase();if(email!==NG.adminEmail)return Promise.reject(Object.assign(new Error('admin-email-not-allowed'),{code:'admin-email-not-allowed'}));if(!password)return Promise.reject(Object.assign(new Error('auth/missing-password'),{code:'auth/missing-password'}));return NG.init().then(function(){return A.signInWithEmailAndPassword(email,password)}).then(function(r){return r.user})};
NG.adminSignOut=function(){return A.signOut()};
NG.adminCreate=function(email,password){email=String(email||NG.adminEmail).trim().toLowerCase();if(email!==NG.adminEmail)return Promise.reject(Object.assign(new Error('admin-email-not-allowed'),{code:'admin-email-not-allowed'}));if(!password||String(password).length<6)return Promise.reject(Object.assign(new Error('auth/weak-password'),{code:'auth/weak-password'}));return NG.init().then(function(){return A.createUserWithEmailAndPassword(email,password)}).then(function(r){return r.user})};
NG.adminReset=function(){return NG.init().then(function(){return A.sendPasswordResetEmail(NG.adminEmail)})};

NG.adminList=function(kind){var c={captains:'captains',topups:'walletRequests',tickets:'tickets',users:'users'}[kind];if(!c)return Promise.reject(new Error('admin-kind-invalid'));var q=D.collection(c);if(kind==='captains')q=q.where('status','==','pending');if(kind==='topups')q=q.where('status','==','pending');if(kind==='tickets')q=q.where('status','==','open');return q.limit(100).get().then(function(x){return x.docs.map(function(d){return Object.assign({id:d.id},d.data())})})};
NG.adminAction=function(kind,id,value){
 if(kind==='captain'){return D.collection('captains').doc(id).update({status:value,reviewedBy:A.currentUser.uid,reviewedAt:TS()})}
 if(kind==='ticket'){return D.collection('tickets').doc(id).update({status:'closed',closedBy:A.currentUser.uid,closedAt:TS()})}
 if(kind==='topup'){var ref=D.collection('walletRequests').doc(id);return D.runTransaction(function(tx){return tx.get(ref).then(function(s){if(!s.exists)throw new Error('topup-not-found');var x=s.data()||{};if(x.status!=='pending')throw new Error('topup-already-reviewed');tx.update(ref,{status:value,reviewedBy:A.currentUser.uid,reviewedAt:TS()});if(value==='approved')tx.set(D.collection('wallets').doc(x.uid),{balance:firebase.firestore.FieldValue.increment(Number(x.amount)||0),updatedAt:TS()},{merge:true});return x})})}
 return Promise.reject(new Error('admin-action-invalid'))};
NG.adminSendAnnouncement=function(target,title,body){target=String(target||'all').trim();title=String(title||'').trim();body=String(body||'').trim();if(target==='user')return Promise.reject(Object.assign(new Error('announcement-target-missing'),{code:'announcement-target-missing'}));if(target!=='all'&&!/^[A-Za-z0-9_-]{20,}$/.test(target))return Promise.reject(Object.assign(new Error('announcement-target-invalid'),{code:'announcement-target-invalid'}));if(!title||!body)return Promise.reject(Object.assign(new Error('announcement-invalid'),{code:'announcement-invalid'}));return D.collection('announcements').add({target:target,title:title.slice(0,120),body:body.slice(0,2000),createdBy:A.currentUser.uid,createdByEmail:A.currentUser.email,createdAt:TS()})};
NG.wallet=function(cb){return D.collection('wallets').doc(A.currentUser.uid).onSnapshot(function(s){cb((s.data()||{}).balance||0)},function(){})};
 NG.captainProfile=function(cb){return D.collection('captains').doc(A.currentUser.uid).onSnapshot(function(s){cb(s.data()||{})},function(){cb({})})};
NG.topup=function(amt,ph){return D.collection('walletRequests').add({uid:A.currentUser.uid,amount:amt,phone:ph,status:'pending',at:TS()})};
NG.myTopups=function(cb){return D.collection('walletRequests').where('uid','==',A.currentUser.uid).onSnapshot(function(q){cb(q.docs.map(function(d){return d.data()}))},function(){})};
NG.promo=async function(code){var s=await D.collection('promos').doc(code).get();if(!s.exists||!s.data().active)return null;var u=await D.collection('redemptions').doc(A.currentUser.uid+'_'+code).get();return u.exists?{used:true}:{code:code,pct:s.data().pct}};
NG.redeem=function(code){return D.collection('redemptions').doc(A.currentUser.uid+'_'+code).set({uid:A.currentUser.uid,code:code,at:TS()})};
NG.ticket=function(m){return D.collection('tickets').add({uid:A.currentUser.uid,phone:A.currentUser.phoneNumber||'',message:m,status:'open',at:TS()})};
NG.deleteAccount=async function(){var u=A.currentUser;try{await D.collection('captains').doc(u.uid).delete()}catch(e){}try{await D.collection('users').doc(u.uid).delete()}catch(e){}await u.delete()};
NG.myRides=function(cb){return D.collection('rides').where('riderId','==',A.currentUser.uid).onSnapshot(function(q){cb(q.docs.map(function(d){return Object.assign({id:d.id},d.data())}))},function(){})};
NG.driverRides=function(cb){return D.collection('rides').where('driverId','==',A.currentUser.uid).onSnapshot(function(q){cb(q.docs.map(function(d){return Object.assign({id:d.id},d.data())}))},function(){})};
NG.profile=function(cb){return D.collection('users').doc(A.currentUser.uid).onSnapshot(function(s){cb(s.data()||{})},function(){})};
NG.setName=function(n){return D.collection('users').doc(A.currentUser.uid).update({name:n})};
NG.user=function(){return A&&A.currentUser};
NG.signOut=function(){return A.signOut()};
NG.requestRide=async function(r){var ref=await D.collection('rides').add(Object.assign({riderId:A.currentUser.uid,status:'requested',createdAt:TS()},r));return ref.id};
NG.watchRide=function(id,cb){return D.collection('rides').doc(id).onSnapshot(function(s){if(s.exists)cb(Object.assign({id:s.id},s.data()));},function(e){cb(null,e)})};
NG.cancelRide=function(id,fee){return D.collection('rides').doc(id).update({status:'cancelled',cancelledBy:A.currentUser.uid,cancelFee:fee||0})};
NG.watchOpen=function(type,cb,onError){return D.collection('rides').where('status','==','requested').limit(100).onSnapshot(function(q){cb(q.docs.map(function(d){return Object.assign({id:d.id},d.data())}).filter(function(r){return !type||r.type===type}))},onError||function(){})};
NG.accept=function(id){var u=A.currentUser,ref=D.collection('rides').doc(id);return D.runTransaction(async function(t){var s=await t.get(ref);if(s.data().status!=='requested')throw new Error('taken');t.update(ref,{status:'accepted',driverId:u.uid})})};
NG.setStatus=function(id,st){return D.collection('rides').doc(id).update({status:st})};
NG.pushLoc=function(lat,lon,rideId,side){var l={lat:lat,lon:lon,t:Date.now()},b=D.batch();if(side==='rider'){if(!rideId)return Promise.resolve();b.update(D.collection('rides').doc(rideId),{riderLoc:l});}else{b.update(D.collection('captains').doc(A.currentUser.uid),{loc:l});if(rideId)b.update(D.collection('rides').doc(rideId),{driverLoc:l});}return b.commit()};
NG.online=function(on){return D.collection('captains').doc(A.currentUser.uid).update({online:!!on})};
	NG.adminWatchActiveRides=function(cb,onError){if(!A||!A.currentUser)return function(){};return D.collection('rides').where('status','in',['requested','accepted','arrived','started']).limit(200).onSnapshot(function(q){cb(q.docs.map(function(d){return Object.assign({id:d.id},d.data())}))},onError||function(){})};
NG.applyCaptain=function(f){return D.collection('captains').doc(A.currentUser.uid).set(Object.assign({status:'pending',online:false,createdAt:TS()},f))};
NG.uploadDoc=async function(kind,file){var st=await NG.storage(),r=st.ref('captainDocs/'+A.currentUser.uid+'/'+kind);await r.put(file);return r.fullPath};
})();
