const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const pages = ["home","rules","games","discord","auth"];
let authMode = "login";
const supabaseReady = !!(window.supabase && window.NEXORA_CONFIG?.supabaseUrl && window.NEXORA_CONFIG?.supabasePublishableKey && !window.NEXORA_CONFIG.supabaseUrl.startsWith("HIER_") && !window.NEXORA_CONFIG.supabasePublishableKey.startsWith("HIER_"));
const supabaseClient = supabaseReady ? window.supabase.createClient(window.NEXORA_CONFIG.supabaseUrl, window.NEXORA_CONFIG.supabasePublishableKey) : null;
let activeRule = "discord";
let toastTimer;
$("#year").textContent = new Date().getFullYear();

function toast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2800)}
function showPage(name){
  if(!pages.includes(name)) name="home";
  pages.forEach(p=>$("#page-"+p).classList.toggle("active",p===name));
  $$(".nav-link").forEach(a=>a.classList.toggle("active",a.dataset.page===name));
  $("#mainNav").classList.remove("open");
  if(name==="rules") renderRules();
  if(name==="games") closeGame();
  window.scrollTo({top:0,behavior:"smooth"});
}
function navigate(name){showPage(name);history.replaceState(null,"","#"+name)}
document.addEventListener("click",e=>{
  const page=e.target.closest("[data-page]");
  if(page){e.preventDefault();navigate(page.dataset.page)}
  const auth=e.target.closest("[data-open-auth]");
  if(auth){e.preventDefault();openAuth(auth.dataset.openAuth)}
});
$("#menuToggle").addEventListener("click",()=>$("#mainNav").classList.toggle("open"));

function openAuth(mode){
  authMode=mode;
  $("#authTitle").textContent=mode==="login"?"Willkommen zurück.":"Erstelle deinen Account.";
  $("#authSubtitle").textContent=mode==="login"?"Melde dich mit deiner E-Mail-Adresse und deinem Passwort an.":"Wähle deinen Community-Namen und ein sicheres Passwort.";
  $("#usernameField").classList.toggle("hidden",mode==="login");
  $("#authUsername").required=mode==="register";
  $("#authEmail").autocomplete=mode==="login"?"username":"email";
  $("#authSubmit").innerHTML=mode==="login"?'Einloggen <span>↗</span>':'Account erstellen <span>↗</span>';
  $("#authPassword").autocomplete=mode==="login"?"current-password":"new-password";
  $("#authSwitch").innerHTML=mode==="login"?'Noch kein Konto? <button type="button" data-open-auth="register">Jetzt registrieren</button>':'Du hast schon ein Konto? <button type="button" data-open-auth="login">Jetzt einloggen</button>';
  $("#authMessage").textContent="";
  $("#authForm").reset();
  navigate("auth");
}
$("#authForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const email=$("#authEmail").value.trim().toLowerCase();
  const password=$("#authPassword").value;
  const username=$("#authUsername").value.trim();
  const submit=$("#authSubmit");submit.disabled=true;submit.textContent="Bitte warten …";
  $("#authMessage").textContent="";
  try{
    if(!supabaseClient) throw new Error("Supabase ist noch nicht eingerichtet. Trage zuerst Project URL und Publishable Key in public/config.js ein.");
    if(authMode==="register") {
      if(!/^[A-Za-z0-9_ ]{3,20}$/.test(username)) throw new Error("Dein Name muss 3–20 Zeichen haben. Erlaubt sind Buchstaben, Zahlen und _. ");
      const {data,error}=await supabaseClient.auth.signUp({email,password,options:{data:{username},emailRedirectTo:window.location.origin}});
      if(error) throw error;
      if(data.session){updateUser(data.user);toast("Dein Account wurde erstellt.");navigate("home");}
      else {$("#authMessage").textContent="Fast geschafft! Bitte bestätige deine E-Mail-Adresse über den Link in deinem Postfach. Danach kannst du dich anmelden.";}
    } else {
      const {data,error}=await supabaseClient.auth.signInWithPassword({email,password});
      if(error) throw error;
      updateUser(data.user);toast("Du bist angemeldet.");navigate("home");
    }
  }catch(err){$("#authMessage").textContent=err.message||"Anmeldung gerade nicht möglich."}
  finally{submit.disabled=false;submit.innerHTML=authMode==="login"?'Einloggen <span>↗</span>':'Account erstellen <span>↗</span>'}
});
function updateUser(user){
  const logged=!!user;
  $("#navActions").classList.toggle("hidden",logged);
  $("#userMenu").classList.toggle("hidden",!logged);
  if(user) $("#userName").textContent=user.user_metadata?.username || user.email || "Spieler";
}
async function loadUser(){if(!supabaseClient)return;try{const {data}=await supabaseClient.auth.getSession();updateUser(data.session?.user||null);supabaseClient.auth.onAuthStateChange((_event,session)=>updateUser(session?.user||null));}catch{}}
$("#logoutBtn").addEventListener("click",async()=>{try{if(supabaseClient)await supabaseClient.auth.signOut();updateUser(null);toast("Du wurdest abgemeldet.")}catch{toast("Abmelden gerade nicht möglich.")}});

function mdToSafeHtml(text){
  const esc=s=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let lines=text.replace(/\r/g,"").split("\n"),out=[],inQuote=false;
  for(let line of lines){
    const t=line.trim();
    if(!t){continue}
    if(t.startsWith(">")){
      if(!inQuote){out.push("<div class='rule-intro'>");inQuote=true}
      out.push("<p>"+esc(t.replace(/^>\s?/,""))+"</p>");continue;
    } else if(inQuote){out.push("</div>");inQuote=false}
    if(t.startsWith("━━━━━━━━")){out.push("<hr style='border:0;border-top:1px solid #a855f733;margin:18px 0'>");continue}
    if(t.startsWith("# ")){out.push("<h1>"+esc(t.replace(/^#\s*/,""))+"</h1>");continue}
    if(t.startsWith("## ")){out.push("<h2>"+esc(t.replace(/^##\s*/,""))+"</h2>");continue}
    if(t.startsWith("### ")){out.push("<h3>"+esc(t.replace(/^###\s*/,""))+"</h3>");continue}
    if(t.startsWith("**")&&t.endsWith("**")){out.push("<h3>"+esc(t.slice(2,-2))+"</h3>");continue}
    if(t.startsWith("・")){out.push("<p>"+esc(t)+"</p>");continue}
    if(t.startsWith("**➤")||t.startsWith("**§")){
      out.push("<div class='rule-item'><h3>"+esc(t.replace(/\*\*/g,""))+"</h3>");continue;
    }
    if(t.startsWith("**")&&out[out.length-1]?.startsWith("<div class='rule-item'>")){
      out.push("<p>"+esc(t.replace(/\*\*/g,""))+"</p></div>");continue;
    }
    if(t.startsWith("**")&&t.includes("|")){
      out.push("<div class='rule-item'><h3>"+esc(t.replace(/\*\*/g,""))+"</h3>");continue;
    }
    if(out[out.length-1]?.startsWith("<div class='rule-item'>")){
      out.push("<p>"+esc(t.replace(/\*\*/g,""))+"</p></div>");continue;
    }
    out.push("<p>"+esc(t.replace(/\*\*/g,""))+"</p>");
  }
  if(inQuote)out.push("</div>");
  return out.join("");
}
function renderRules(){
  const raw=window.NEXORA_RULES[activeRule]||"";
  const content=$("#ruleContent");
  content.innerHTML="<div class='rule-raw'>"+mdToSafeHtml(raw)+"</div>";
  const headings=$$("h2",content);
  const toc=$("#ruleToc");toc.innerHTML="";
  headings.forEach((h,i)=>{
    const id="rule-section-"+i;h.id=id;
    const a=document.createElement("a");a.href="#"+id;a.className="toc-link";a.textContent=h.textContent;
    a.addEventListener("click",e=>{e.preventDefault();h.scrollIntoView({behavior:"smooth",block:"start"});$$(".toc-link",toc).forEach(x=>x.classList.remove("active"));a.classList.add("active")});
    toc.append(a);
  });
  $("#ruleCount").textContent=activeRule==="discord"?"Discord-Regelwerk · 10 Kategorien":"Ingame-Regelwerk · 13 Kategorien";
  $("#ruleSearch").value="";
}
$$("[data-rule]").forEach(btn=>btn.addEventListener("click",()=>{
  activeRule=btn.dataset.rule;$$("[data-rule]").forEach(x=>x.classList.toggle("active",x===btn));renderRules();
}));
$("#ruleSearch").addEventListener("input",e=>{
  const q=e.target.value.toLocaleLowerCase("de");
  const content=$("#ruleContent");
  $$(".rule-raw p, .rule-raw h1, .rule-raw h2, .rule-raw h3, .rule-raw .rule-item",content).forEach(el=>{
    const match=el.textContent.toLocaleLowerCase("de").includes(q);
    el.style.display=(!q||match)?"":"none";
  });
  if(q){$("#ruleToc").querySelectorAll("a").forEach(a=>{const target=$("#"+CSS.escape(a.hash.slice(1)));a.style.display=target&&target.textContent.toLocaleLowerCase("de").includes(q)?"":"none"})}
  else $("#ruleToc").querySelectorAll("a").forEach(a=>a.style.display="");
});

const gameMount=$("#gameMount"),gameStage=$("#gameStage");
function closeGame(){gameStage.classList.add("hidden");$(".games-grid").classList.remove("hidden");gameMount.innerHTML=""}
$("#closeGame").addEventListener("click",closeGame);
function launchGame(name){
  $(".games-grid").classList.add("hidden");gameStage.classList.remove("hidden");
  const titles={tictactoe:"Tic Tac Toe",rps:"Schere, Stein, Papier",connect:"Vier Gewinnt",snake:"Snake",chess:"Schach"};
  $("#gameTitle").textContent=titles[name];gameMount.innerHTML="";
  ({tictactoe:gameTicTacToe,rps:gameRps,connect:gameConnect,snake:gameSnake,chess:gameChess}[name]||(()=>{}))();
  gameStage.scrollIntoView({behavior:"smooth",block:"start"});
}
$$("[data-game]").forEach(b=>b.addEventListener("click",()=>launchGame(b.dataset.game)));
function addStatus(text){const d=document.createElement("div");d.className="game-status";d.textContent=text;gameMount.append(d);return d}
function addReset(fn){const d=document.createElement("div");d.className="game-controls";d.innerHTML='<button class="btn btn-outline">Neu starten</button>';d.querySelector("button").onclick=fn;gameMount.append(d)}
function gameTicTacToe(){
 let board=Array(9).fill(""),over=false;const status=addStatus("Du bist X. Der Computer ist O.");
 const grid=document.createElement("div");grid.className="game-board ttt-board";gameMount.append(grid);
 function win(b,p){return [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]].some(line=>line.every(i=>b[i]===p))}
 function draw(){grid.innerHTML="";board.forEach((v,i)=>{const b=document.createElement("button");b.className="game-cell";b.textContent=v;b.onclick=()=>move(i);grid.append(b)})}
 function move(i){if(over||board[i])return;board[i]="X";if(win(board,"X")){over=true;status.textContent="Du hast gewonnen!";draw();return}if(board.every(Boolean)){over=true;status.textContent="Unentschieden!";draw();return}
 const empty=board.map((v,i)=>v?null:i).filter(v=>v!==null);let choice=empty.find(i=>{let b=[...board];b[i]="O";return win(b,"O")});if(choice===undefined)choice=empty.find(i=>{let b=[...board];b[i]="X";return win(b,"X")});if(choice===undefined)choice=empty[Math.floor(Math.random()*empty.length)];board[choice]="O";
 if(win(board,"O")){over=true;status.textContent="Der Computer hat gewonnen."}else if(board.every(Boolean)){over=true;status.textContent="Unentschieden!"}draw()}
 function reset(){board=Array(9).fill("");over=false;status.textContent="Du bist X. Der Computer ist O.";draw()}draw();addReset(reset);
}
function gameRps(){
 const status=addStatus("Wähle deinen Zug.");const choices=[["✊","Stein"],["✋","Papier"],["✌","Schere"]];const row=document.createElement("div");row.className="rps-choices";gameMount.append(row);
 choices.forEach(([icon,name])=>{const b=document.createElement("button");b.className="rps-choice";b.innerHTML=icon+"<small style='display:block;font-size:10px'>"+name+"</small>";b.onclick=()=>{const cpu=choices[Math.floor(Math.random()*3)];let result=name===cpu[1]?"Unentschieden":({Stein:"Schere",Papier:"Stein",Schere:"Papier"}[name]===cpu[1]?"Du gewinnst!":"Computer gewinnt.");status.textContent=`Du: ${name} · Computer: ${cpu[1]} · ${result}`};row.append(b)});
}
function gameConnect(){
 let b=Array.from({length:6},()=>Array(7).fill(0)),turn=1,over=false;const status=addStatus("Du bist Lila. Computer ist Pink.");
 const grid=document.createElement("div");grid.className="connect-board";gameMount.append(grid);
 function winner(r,c,p){const dirs=[[1,0],[0,1],[1,1],[1,-1]];return dirs.some(([dr,dc])=>{let n=1;for(let s of [-1,1]){let rr=r+dr*s,cc=c+dc*s;while(rr>=0&&rr<6&&cc>=0&&cc<7&&b[rr][cc]===p){n++;rr+=dr*s;cc+=dc*s}}return n>=4})}
 function draw(){grid.innerHTML="";for(let r=0;r<6;r++)for(let c=0;c<7;c++){const x=document.createElement("button");x.className="connect-cell "+(b[r][c]===1?"p1":b[r][c]===2?"p2":"");x.onclick=()=>drop(c);grid.append(x)}}
 function drop(c){if(over)return;let r=5;while(r>=0&&b[r][c])r--;if(r<0)return;b[r][c]=turn;if(winner(r,c,turn)){over=true;status.textContent=turn===1?"Du hast gewonnen!":"Der Computer hat gewonnen."}else if(b.every(row=>row.every(Boolean))){over=true;status.textContent="Unentschieden!"}else turn=turn===1?2:1;draw();if(!over&&turn===2){setTimeout(()=>{let cols=[0,1,2,3,4,5,6].filter(c=>b[0][c]===0);if(cols.length)drop(cols[Math.floor(Math.random()*cols.length)])},350)}}
 function reset(){b=Array.from({length:6},()=>Array(7).fill(0));turn=1;over=false;status.textContent="Du bist Lila. Computer ist Pink.";draw()}draw();addReset(reset);
}
function gameSnake(){
 const wrap=document.createElement("div");wrap.className="snake-wrap";wrap.innerHTML='<canvas class="snake-canvas" width="420" height="420"></canvas><div class="game-status">Punkte: <b id="snakeScore">0</b> · Steuerung: Pfeiltasten oder WASD</div><button class="btn btn-primary" id="snakeStart">Start / Neustart</button>';gameMount.append(wrap);
 const canvas=$(".snake-canvas",wrap),ctx=canvas.getContext("2d"),scoreEl=$("#snakeScore",wrap);let timer=null,snake,dir,food,score,alive=false;
 function reset(){clearInterval(timer);snake=[{x:10,y:10},{x:9,y:10},{x:8,y:10}];dir={x:1,y:0};food={x:15,y:10};score=0;alive=true;scoreEl.textContent=0;draw();timer=setInterval(tick,105)}
 function draw(){ctx.fillStyle="#0a0911";ctx.fillRect(0,0,420,420);ctx.fillStyle="#d946ef";ctx.fillRect(food.x*20,food.y*20,17,17);snake.forEach((p,i)=>{ctx.fillStyle=i?"#8b5cf6":"#e9d5ff";ctx.fillRect(p.x*20+1,p.y*20+1,18,18)})}
 function tick(){const head={x:snake[0].x+dir.x,y:snake[0].y+dir.y};if(head.x<0||head.y<0||head.x>=21||head.y>=21||snake.some(p=>p.x===head.x&&p.y===head.y)){clearInterval(timer);alive=false;status.textContent="Spiel vorbei! Punkte: "+score;return}snake.unshift(head);if(head.x===food.x&&head.y===food.y){score++;scoreEl.textContent=score;food={x:Math.floor(Math.random()*21),y:Math.floor(Math.random()*21)}}else snake.pop();draw()}
 const status=$(".game-status",wrap);document.onkeydown=e=>{if(!alive)return;const k=e.key.toLowerCase(),map={arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1],arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]};if(map[k]){e.preventDefault();const [x,y]=map[k];if(x!==-dir.x||y!==-dir.y)dir={x,y}}};
 $("#snakeStart",wrap).onclick=reset;draw();
}
function gameChess(){
 const board=["♜","♞","♝","♛","♚","♝","♞","♜","♟","♟","♟","♟","♟","♟","♟","♟","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","♙","♙","♙","♙","♙","♙","♙","♙","♖","♘","♗","♕","♔","♗","♘","♖"];
 let selected=null,turn="white";const status=addStatus("Weiß ist am Zug. Lokales Schachbrett – Zugauswahl zum Verschieben.");
 const grid=document.createElement("div");grid.className="chess-board";gameMount.append(grid);
 function draw(){grid.innerHTML="";board.forEach((piece,i)=>{const b=document.createElement("button");const row=Math.floor(i/8),col=i%8;b.className="chess-square "+((row+col)%2?"dark":"light")+(selected===i?" selected":"");b.textContent=piece;b.onclick=()=>select(i);grid.append(b)})}
 function select(i){if(selected===null){if(!board[i])return;selected=i;draw();return}if(selected===i){selected=null;draw();return}const piece=board[selected];const isWhite=/[♙♖♘♗♕♔]/.test(piece);if((turn==="white")!==isWhite){selected=null;draw();return}board[i]=piece;board[selected]="";selected=null;turn=turn==="white"?"black":"white";status.textContent=(turn==="white"?"Weiß":"Schwarz")+" ist am Zug. Hinweis: Dieses Brett ist eine einfache lokale Zug-Demo, keine vollständige Schach-Engine.";draw()}
 draw();addStatus("Hinweis: Die Demo prüft keine vollständigen Schachregeln oder Schachzüge.");
}
$("#discordLink").addEventListener("click",e=>{const url=window.NEXORA_CONFIG?.discordInvite;if(!url){e.preventDefault();toast("Trage zuerst deinen Discord-Einladungslink in public/config.js ein.")}else e.currentTarget.href=url});
const initial=location.hash.replace("#","");if(initial&&pages.includes(initial))showPage(initial);else showPage("home");loadUser();
loadUser();
