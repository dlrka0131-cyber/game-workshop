// 에뮬레이터에 시험용 선생님 계정을 만든다
const P = 'demo-game-workshop';
const r = await (await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo', { method:'POST', headers:{ 'content-type':'application/json' }, body:JSON.stringify({ email:'teacher@example.com', password:'teacher-emu', returnSecureToken:true }) })).json();
const f = await fetch(`http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents/teachers?documentId=${r.localId}`, { method:'POST', headers:{ authorization:'Bearer owner', 'content-type':'application/json' }, body:JSON.stringify({ fields:{ ok:{ booleanValue:true } } }) });
console.log('선생님 계정', f.status);
