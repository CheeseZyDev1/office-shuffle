const DEFAULT_NAMES = ["สมาชิก 10","เอย","เปตอง","เค","โซเฟีย","ปาม","พอช","แพรว","สมาชิก 11","เบียร์","น้ำ"];

// รูปแบบจากตารางต้นฉบับ: จันทร์–ศุกร์ (true = เข้าออฟฟิศ)
const PATTERNS = [[1,1,1,0,0],[1,1,1,0,0],[1,1,1,0,0],[0,1,1,1,0],[0,0,1,1,1],[1,1,1,1,1],[1,1,0,0,1],[1,0,0,1,1],[1,0,0,1,1],[0,0,1,1,1],[1,0,0,1,1]];

const COLORS = ["#298b99","#1762df","#58a343","#91aa35","#d7ae24","#e88855","#d45b65","#bf72c7","#7665d8","#35acd5","#96889e"];
const STORAGE_KEY = "office-shuffle-v2";
let week = 0;
const state = loadState();
state.holidays ||= [[],[]];
function isHoliday(d,w=week){return state.holidays[w].includes(d);}
function visibleRows(w=week){return state.weeks[w].map(row=>row.map((v,d)=>isHoliday(d,w)?0:v));}

const drawDate = document.querySelector("#drawDate");
const rosterBody = document.querySelector("#rosterBody");
const periodText = document.querySelector("#periodText");
const dialog = document.querySelector("#nameDialog");
const nameInputs = document.querySelector("#nameInputs");
const toast = document.querySelector("#toast");

function localISO(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function generate(names) {
  if(names.length===11 && names.includes("ปาม")) { const slots=PATTERNS.filter((_,i)=>i!==5); return names.map(n=>n==="ปาม"?[1,1,1,1,1]:slots.shift().slice()); }
  const counts = Array(5).fill(names.includes("ปาม") ? 1 : 0);
  const rows = names.map(name => {
    if(name === "ปาม") return [1,1,1,1,1];
    const days = secureShuffle([0,1,2,3,4]).sort((a,b)=>counts[a]-counts[b]).slice(0,3);
    days.forEach(d=>counts[d]++);
    return counts.map((_,d)=>Number(days.includes(d)));
  });
  return rows;
}
function initialWeeks(names) {const p=generate(names);return [p,p.map(r=>r.slice())];}
function loadState() {
  const seedKey="office-shuffle-dec7-seed";
  const patternKey="office-shuffle-fixed-pattern-v1";
  if(!localStorage.getItem(patternKey)) {
    let saved; try {saved=JSON.parse(localStorage.getItem(STORAGE_KEY));} catch(_) {}
    const names=saved?.names?.length===11 && saved.names.includes("ปาม")?saved.names.slice():DEFAULT_NAMES.slice();
    const order=DEFAULT_NAMES.every(n=>names.includes(n))?DEFAULT_NAMES.slice():names.filter(n=>n!=="ปาม");
    if(!order.includes("ปาม")) order.splice(5,0,"ปาม");
    const rows=generate(order);
    const seed={names,order,weeks:[rows,rows.map(r=>r.slice())],holidays:[[],[]],drawDate:"2026-12-01",historyId:"2026-12-07-fixed-pattern"};
    localStorage.setItem(STORAGE_KEY,JSON.stringify(seed));localStorage.setItem(seedKey,"1");localStorage.setItem(patternKey,"1");return seed;
  }
  if(!localStorage.getItem(seedKey)) {
    const names=DEFAULT_NAMES.slice();
    const rows=names.map((n,i)=>n==="ปาม"?[1,1,1,1,1]:[0,2,3,4,6].includes(i)?[1,0,0,1,1]:[1,1,1,0,0]);
    const seed={names,order:names.slice(),weeks:[rows,rows.map(r=>r.slice())],holidays:[[0],[]],drawDate:"2026-12-01",historyId:"2026-12-07-initial"};
    localStorage.setItem(STORAGE_KEY,JSON.stringify(seed));localStorage.setItem(seedKey,"1");return seed;
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.weeks?.length === 2 && saved.names.length <= 12) { if(saved.order.includes("ปาม") && saved.weeks.some(w=>w[saved.order.indexOf("ปาม")].some(v=>!v))) saved.weeks=initialWeeks(saved.order); return saved; }
    if (saved?.names?.length === 9) {
      const names = [...saved.names, "สมาชิกใหม่ 1", "สมาชิกใหม่ 2"];
      return {names, order:names.slice(), weeks:initialWeeks(names), drawDate:saved.drawDate};
    }
  } catch (_) {}
  const names = [...DEFAULT_NAMES];
  return {names, order:names.slice(), weeks:initialWeeks(names), drawDate:localISO()};
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  recordHistory();
}
const HISTORY_KEY = "office-shuffle-history-v1";
function readHistory() {
  try {return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];} catch (_) {return [];}
}
function recordHistory(newDraw=false) {
  if(!state.weeks || !state.drawDate) return;
  const history=readHistory();
  const snapshot={id:state.historyId || (state.historyId=Date.now().toString()), savedAt:new Date().toISOString(), drawDate:state.drawDate, order:state.order.slice(), holidays:state.holidays.map(w=>w.slice()), weeks:state.weeks.map(w=>w.map(r=>r.slice()))};
  const i=history.findIndex(h=>h.id===snapshot.id);
  if(i<0) history.unshift(snapshot); else history[i]=snapshot;
  try {localStorage.setItem(HISTORY_KEY,JSON.stringify(history));localStorage.setItem(STORAGE_KEY,JSON.stringify(state));} catch (_) {showToast("พื้นที่บันทึกประวัติไม่เพียงพอ");}
}
function openHistory() {
  const panel=document.createElement("dialog");
  panel.style.cssText="width:min(850px,94vw);max-height:85vh;overflow:auto;padding:20px";
  const title=document.createElement("h2");title.textContent="ประวัติการจัดตาราง";
  const close=document.createElement("button");close.type="button";close.textContent="ปิด";close.className="secondary-button";close.onclick=()=>panel.close();
  panel.append(title,close);
  const history=readHistory();
  if(!history.length) panel.append("ยังไม่มีประวัติ");
  history.forEach(h=>{
    const details=document.createElement("details");details.style.margin="16px 0";
    const summary=document.createElement("summary");const start=nextMonday(parseLocalDate(h.drawDate));
    summary.textContent=formatLong(start)+" — "+formatLong(addDays(start,13))+" | "+h.order.length+" คน | "+new Date(h.savedAt).toLocaleString("th-TH");
    details.append(summary);
    h.weeks.forEach((rows,w)=>{
      const heading=document.createElement("h3");heading.textContent="สัปดาห์ที่ "+(w+1);details.append(heading);
      const table=document.createElement("table");table.style.width="100%";
      const header=table.insertRow();["ชื่อ","จ.","อ.","พ.","พฤ.","ศ."].forEach(t=>{const c=document.createElement("th");c.textContent=t;header.append(c);});
      h.order.forEach((name,i)=>{const row=table.insertRow();row.insertCell().textContent=name;rows[i].forEach(a=>{const c=row.insertCell();c.textContent=h.holidays?.[w]?.includes(c.cellIndex-1)?"หยุด":a?"Office":"—";if(a&&!h.holidays?.[w]?.includes(c.cellIndex-1))c.style.background="#dceee6";});});
      details.append(table);
    });panel.append(details);
  });
  document.body.append(panel);panel.addEventListener("close",()=>panel.remove());panel.showModal();
}

function parseLocalDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function addDays(date, days) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function nextMonday(date) {
  const day = date.getDay();
  return addDays(date, day === 0 ? 1 : 8 - day);
}

function formatShort(date) {
  return new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short" }).format(date).replace(".", "");
}

function formatLong(date) {
  return new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

function updateDates() {
  const start = nextMonday(parseLocalDate(drawDate.value));
  const end = addDays(start, 13);
  periodText.textContent = `${formatLong(start)} — ${formatLong(end)}`;
  document.querySelectorAll("[data-day]").forEach((el, index) => {
    el.textContent = formatShort(addDays(start, index + week * 7));
  });
}

function renderRoster(animate = false) {
  document.querySelectorAll(".holiday-star").forEach((b,d)=>{b.textContent=isHoliday(d)?"★ หยุด":"☆";b.setAttribute("aria-pressed",String(isHoliday(d)));});
  rosterBody.innerHTML = "";
  state.order.forEach((name, index) => {
    const row = document.createElement("tr");
    row.style.setProperty("--row-color", COLORS[index % COLORS.length]);
    row.style.setProperty("--i", index);
    if (animate) row.classList.add("shuffle-in");
    row.innerHTML = `
      <td class="person-cell"><span class="person-index">${String(index + 1).padStart(2, "0")}</span><span>${escapeHTML(name)}</span><span class="drag-handle" role="button" tabindex="0" aria-label="ลากเพื่อสลับตำแหน่ง ${escapeHTML(name)}" title="ลากเพื่อสลับตำแหน่ง">⠿</span></td>
      ${visibleRows()[index].map((active, day) => `<td tabindex="0" role="button" aria-label="เปลี่ยนวันทำงาน" aria-pressed="${!!active}" data-shift="${day}" class="shift-cell ${isHoliday(day)?"holiday":""} ${active ? "active" : ""} ${active && visibleRows()[index][day-1] ? "join-left" : ""} ${active && visibleRows()[index][day+1] ? "join-right" : ""}" style="cursor:pointer"><span class="sr-only">${active ? "เข้าออฟฟิศ" : ""}</span></td>`).join("")}
    `;
    rosterBody.appendChild(row);
  });
  bindDragHandles();
  bindShifts();
  updateTotals();
  document.querySelectorAll("#rosterTable tr").forEach(row=>{
    [...row.cells].forEach((cell,i)=>cell.classList.toggle("holiday-column",i>0 && isHoliday(i-1)));
  });
}

function bindDragHandles() {
  rosterBody.querySelectorAll(".drag-handle").forEach((handle, index) => {
    handle.addEventListener("pointerdown", event => startNameDrag(event, index));
  });
}

function startNameDrag(event, sourceIndex) {
  if (event.button !== undefined && event.button !== 0) return;
  const handle = event.currentTarget;
  const sourceRow = handle.closest("tr");
  let targetIndex = sourceIndex;
  let dragging = false;
  const origin = { x: event.clientX, y: event.clientY };
  handle.setPointerCapture(event.pointerId);

  const clearTarget = () => rosterBody.querySelector(".drag-target")?.classList.remove("drag-target");

  const move = moveEvent => {
    const distance = Math.hypot(moveEvent.clientX - origin.x, moveEvent.clientY - origin.y);
    if (!dragging && distance < 6) return;
    dragging = true;
    sourceRow.classList.add("drag-source");
    clearTarget();
    const row = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY)?.closest("#rosterBody tr");
    if (!row || row === sourceRow) {
      targetIndex = sourceIndex;
      return;
    }
    targetIndex = [...rosterBody.children].indexOf(row);
    row.classList.add("drag-target");
  };

  const finish = () => {
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", finish);
    handle.removeEventListener("pointercancel", cancel);
    sourceRow.classList.remove("drag-source");
    clearTarget();
    if (!dragging || targetIndex === sourceIndex || targetIndex < 0) return;
    if([state.order[sourceIndex],state.order[targetIndex]].includes("ปาม")) {showToast("ปามถูกล็อกไว้ทุกวัน");return;}
    [state.order[sourceIndex], state.order[targetIndex]] = [state.order[targetIndex], state.order[sourceIndex]];
    saveState();
    renderRoster(true);
    showToast("สลับตำแหน่งและบันทึกแล้ว");
  };

  const cancel = () => {
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", finish);
    handle.removeEventListener("pointercancel", cancel);
    sourceRow.classList.remove("drag-source");
    clearTarget();
  };

  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", finish);
  handle.addEventListener("pointercancel", cancel);
}

function escapeHTML(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

function secureShuffle(items) {
  const result = [...items];
  const random = new Uint32Array(result.length);
  crypto.getRandomValues(random);
  for (let i = result.length - 1; i > 0; i--) {
    const j = random[i] % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Exact minimum-cost assignment of people to the fixed attendance slots.
function smartOrder(names, history) {
  const people=secureShuffle(names.filter(n=>n!=="ปาม"));
  const slots=PATTERNS.filter((_,i)=>i!==5);
  const recent=history.slice(0,4);
  const costs=people.map(name=>slots.map(slot=>{
    let cost=0;
    for(let k=0;k<recent.length;k++){
      const h=recent[k], i=h.order.indexOf(name);
      if(i<0) continue;
      const w=h.weeks.length-1, prev=h.weeks[w][i];
      if(!prev) continue;
      const overlap=slot.reduce((s,v,d)=>s+Number(v&&prev[d]&&!h.holidays?.[w]?.includes(d)),0);
      cost+=overlap*[100,20,10,5][k];
      if(k===0 && slot.every((v,d)=>v===prev[d])) cost+=150;
    }
    return cost;
  }));
  const memo=new Map();
  function solve(mask){
    if(mask===(1<<people.length)-1)return {cost:0,order:[]};
    if(memo.has(mask))return memo.get(mask);
    const p=mask.toString(2).replace(/0/g,"").length;
    let best={cost:Infinity,order:[]};
    for(const s of secureShuffle(slots.map((_,i)=>i))){
      if(mask&(1<<s))continue;
      const tail=solve(mask|(1<<s)), cost=costs[p][s]+tail.cost;
      if(cost<best.cost)best={cost,order:[s,...tail.order]};
    }
    memo.set(mask,best);return best;
  }
  const assigned=solve(0).order, order=Array(10);
  people.forEach((name,i)=>order[assigned[i]]=name);
  order.splice(5,0,"ปาม");return order;
}
function shuffle() {
  recordHistory();
  const history=readHistory();
  state.historyId = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString();
  if(state.names.length===11 && state.names.includes("ปาม")){
    state.order=smartOrder(state.names,history);
  } else {
    state.order=secureShuffle(state.names.filter(n=>n!=="ปาม"));
    if(state.names.includes("ปาม"))state.order.splice(Math.min(5,state.order.length),0,"ปาม");
  }
  const pattern = generate(state.order);
  state.weeks = [pattern, pattern.map(r=>r.slice())];
  state.drawDate = drawDate.value;
  saveState(); renderRoster(true); showToast("สุ่มตารางใหม่แล้ว");
}
let selected = null;
function updateTotals() {
  const rows = visibleRows();
  document.querySelectorAll("#rosterTable tfoot td").forEach((el,i)=>{
    if(i) el.textContent = isHoliday(i-1)?"หยุด · 0":rows.reduce((n,r)=>n+r[i-1],0);
  });
  document.querySelector(".date-hint").textContent = "กดช่องเพื่อเปิด/ปิดวันเข้าออฟฟิศ · สูงสุด 8 คน/วัน";
  const invalid=state.weeks[week].map((r,i)=>({name:state.order[i],n:r.reduce((a,b)=>a+b,0)})).filter(x=>x.n!==(x.name==="ปาม"?5:3));
  if(invalid.length) document.querySelector(".date-hint").textContent += " | ตรวจสอบ: "+invalid.map(x=>x.name+" "+x.n+"/3 วัน").join(", ");
  document.querySelector("footer span:last-child").textContent = state.names.length + " MEMBERS";
}
function bindShifts() {
  [...rosterBody.rows].forEach((row,i)=>row.querySelectorAll("[data-shift]").forEach(cell=>{
    const act=()=>{
      const d=Number(cell.dataset.shift), rows=state.weeks[week];
      if(isHoliday(d)){showToast("วันหยุดทั้งออฟฟิศ");return;}
      if(state.order[i]==="ปาม"){showToast("ปาม เข้าออฟฟิศทุกวัน");return;}
      if(!rows[i][d] && rows.reduce((n,r)=>n+r[d],0)>=8){showToast("วันนั้นเต็ม 8 คนแล้ว");return;}
      rows[i][d]=Number(!rows[i][d]);
      saveState();renderRoster();
      const total=rows[i].reduce((n,v)=>n+v,0);
      showToast(total===3?"บันทึกแล้ว":state.order[i]+" เข้าออฟฟิศ "+total+"/3 วัน");
    };
    cell.onclick=act;cell.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();act();}};
  }));
}

function buildNameInputs() {
  nameInputs.replaceChildren();
  const add = (name="")=>{
    const label=document.createElement("label"); label.className="name-field";
    const input=document.createElement("input");input.value=name;input.maxLength=30;input.required=true;
    const del=document.createElement("button");del.type="button";del.textContent="ลบ";del.onclick=()=>label.remove();
    label.append(input,del);nameInputs.append(label);
  };
  state.names.forEach(add);
  document.querySelector("#addMember").onclick=()=>{if(nameInputs.children.length<12)add();else showToast("สูงสุด 12 คน");};
}

function saveNames() {
  const names = [...nameInputs.querySelectorAll("input")].map(input => input.value.trim());
  if (!names.length || names.length > 12 || names.some(name => !name)) {showToast("กรุณาระบุ 1–12 คน");return false;}
  if (new Set(names).size !== names.length) {
    showToast("รายชื่อต้องไม่ซ้ำกัน");
    return false;
  }
  const oldNames = state.names.slice();
  if(names.length === oldNames.length) {state.order=state.order.map(n=>names[oldNames.indexOf(n)]);}
  else {state.order=names.slice(); const p=generate(names);state.weeks=[p,p.map(r=>r.slice())];}
  state.names = names;
  if(state.order.includes("ปาม") && state.weeks.some(w=>w[state.order.indexOf("ปาม")].some(v=>!v))) state.weeks=initialWeeks(state.order);
  saveState();
  renderRoster(true);
  showToast("บันทึกรายชื่อแล้ว");
  return true;
}

async function copySchedule() {
  const start = nextMonday(parseLocalDate(drawDate.value));
  const weekdays = ["จ.", "อ.", "พ.", "พฤ.", "ศ."];
  const lines = [`ตารางเข้าออฟฟิศ ${formatLong(start)} — ${formatLong(addDays(start, 13))}`, ""];
  state.weeks.forEach((rows,w)=>{lines.push("สัปดาห์ที่ "+(w+1)+" | วันหยุด: "+(state.holidays[w].map(d=>weekdays[d]).join(" ")||"ไม่มี"));state.order.forEach((name,i)=>lines.push(name+": "+rows[i].map((a,d)=>a&&!isHoliday(d,w)?weekdays[d]:null).filter(Boolean).join(" ")));lines.push("");});
  try {
    await navigator.clipboard.writeText(lines.join("\n"));
    showToast("คัดลอกตารางแล้ว");
  } catch (_) {
    showToast("เบราว์เซอร์ไม่อนุญาตให้คัดลอก");
  }
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

async function saveScheduleImage() {
  const button = document.querySelector("#saveImageButton");
  button.disabled = true;
  try {
    await document.fonts?.ready;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const width = 1600;
    const margin = 100;
    const nameWidth = 390;
    const dayWidth = (width - margin * 2 - nameWidth) / 5;
    const headerY = 310;
    const headHeight = 125;
    const rowHeight = 82;
    const footerHeight = 70;
    const tableHeight = headHeight + rowHeight * state.order.length + footerHeight;
    canvas.width = width;
    canvas.height = headerY + tableHeight + 100;

    ctx.fillStyle = "#f4f0e7";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#18251f";
    ctx.font = '800 28px Manrope, "IBM Plex Sans Thai", sans-serif';
    ctx.fillText("OFFICE SHUFFLE", margin, 82);
    ctx.fillStyle = "#0e7769";
    ctx.font = '700 22px Manrope, "IBM Plex Sans Thai", sans-serif';
    ctx.fillText("TEAM ROTATION · WEEK "+(week+1), margin, 135);
    ctx.fillStyle = "#18251f";
    ctx.font = '700 68px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText("ตารางเข้าออฟฟิศ", margin, 220);

    const start = nextMonday(parseLocalDate(drawDate.value));
    const end = addDays(start, 13);
    ctx.fillStyle = "#69716c";
    ctx.font = '500 26px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(`${formatLong(start)} — ${formatLong(end)}`, margin, 268);

    roundedRect(ctx, margin, headerY, width - margin * 2, tableHeight, 24);
    ctx.fillStyle = "#fffdf8";
    ctx.fill();
    ctx.save();
    roundedRect(ctx, margin, headerY, width - margin * 2, tableHeight, 24);
    ctx.clip();

    ctx.fillStyle = "#18251f";
    ctx.fillRect(margin, headerY, width - margin * 2, headHeight);
    const dayNames = ["จ.", "อ.", "พ.", "พฤ.", "ศ."];
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = '700 26px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText("สมาชิก", margin + 34, headerY + 70);
    dayNames.forEach((day, index) => {
      const center = margin + nameWidth + dayWidth * index + dayWidth / 2;
      ctx.textAlign = "center";
      ctx.font = '700 27px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(day, center, headerY + 42);
      ctx.fillStyle = "#b9c3bd";
      ctx.font = '500 17px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(formatShort(addDays(start, index + week*7))+(isHoliday(index)?" · หยุด":""), center, headerY + 78);
      ctx.fillStyle = "#ffffff";
    });

    state.order.forEach((name, rowIndex) => {
      const y = headerY + headHeight + rowHeight * rowIndex;
      if (rowIndex % 2 === 1) {
        ctx.fillStyle = "#faf9f4";
        ctx.fillRect(margin, y, width - margin * 2, rowHeight);
      }
      ctx.strokeStyle = "#deded4";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(margin, y);
      ctx.lineTo(width - margin, y);
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "#8b938e";
      ctx.font = '700 17px Manrope, sans-serif';
      ctx.fillText(String(rowIndex + 1).padStart(2, "0"), margin + 30, y + 51);
      ctx.fillStyle = "#18251f";
      ctx.font = '600 27px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(name, margin + 92, y + 52);

      visibleRows()[rowIndex].forEach((active, dayIndex) => {
        if (!active) return;
        const barWidth = dayWidth * .58;
        const x = margin + nameWidth + dayWidth * dayIndex + (dayWidth - barWidth) / 2;
        roundedRect(ctx, x, y + 35, barWidth, 13, 7);
        ctx.fillStyle = COLORS[rowIndex % COLORS.length];
        ctx.fill();
      });
    });

    const totalY = headerY + headHeight + rowHeight * state.order.length;
    ctx.fillStyle = "#eeeee7";
    ctx.fillRect(margin, totalY, width - margin * 2, footerHeight);
    ctx.textAlign = "left";
    ctx.fillStyle = "#69716c";
    ctx.font = '600 21px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText("รวมคน", margin + 34, totalY + 44);
    [0,1,2,3,4].map(d=>visibleRows().reduce((n,r)=>n+r[d],0)).forEach((total, index) => {
      ctx.textAlign = "center";
      ctx.fillStyle = "#18251f";
      ctx.font = '700 22px Manrope, sans-serif';
      ctx.fillText(total, margin + nameWidth + dayWidth * index + dayWidth / 2, totalY + 44);
    });
    ctx.restore();

    ctx.fillStyle = "#69716c";
    ctx.textAlign = "right";
    ctx.font = '500 18px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText("สร้างโดย Office Shuffle", width - margin, canvas.height - 40);

    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("สร้างไฟล์รูปไม่สำเร็จ");
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `office-schedule-${localISO(start)}-week-${week+1}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("บันทึกรูปตารางแล้ว");
  } catch (_) {
    showToast("ไม่สามารถบันทึกรูปได้ กรุณาลองใหม่");
  } finally {
    button.disabled = false;
  }
}

let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}

const tabs=document.createElement("div");tabs.style.cssText="display:flex;gap:10px;padding:12px";
[0,1].forEach(w=>{const b=document.createElement("button");b.type="button";b.className="secondary-button";b.textContent="สัปดาห์ที่ "+(w+1);b.onclick=()=>{week=w;updateDates();renderRoster();};tabs.append(b);});
document.querySelector(".table-scroll").before(tabs);
const addMember=document.createElement("button");addMember.id="addMember";addMember.type="button";addMember.className="secondary-button";addMember.textContent="+ เพิ่มสมาชิก";nameInputs.after(addMember);
dialog.querySelector(".dialog-heading p:last-child").textContent="เพิ่มหรือลบสมาชิกได้ 1–12 คน (เปลี่ยนจำนวนจะจัดตารางใหม่)";
dialog.querySelectorAll('button[value="cancel"]').forEach(b=>b.formNoValidate=true);
document.querySelector(".drag-hint").textContent="ลากชื่อเพื่อสลับตำแหน่ง · กดช่องเพื่อย้ายวัน";
document.querySelectorAll("[data-day]").forEach((el,d)=>{const b=document.createElement("button");b.type="button";b.className="holiday-star";b.title="เปิด/ปิดวันหยุดทั้งออฟฟิศ";b.onclick=()=>{const days=state.holidays[week];state.holidays[week]=days.includes(d)?days.filter(x=>x!==d):[...days,d];saveState();renderRoster();};el.after(b);});
drawDate.value = state.drawDate || localISO();
updateDates();
renderRoster();

drawDate.addEventListener("change", () => {
  recordHistory();
  state.historyId = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString();
  state.drawDate = drawDate.value;
  state.holidays=[[],[]];
  saveState();
  updateDates();renderRoster();
});
const historyButton=document.createElement("button");historyButton.type="button";historyButton.className="secondary-button";historyButton.textContent="ประวัติตาราง";historyButton.onclick=openHistory;document.querySelector(".action-row").after(historyButton);
recordHistory();
document.querySelector("#shuffleButton").addEventListener("click", shuffle);
document.querySelector("#copyButton").addEventListener("click", copySchedule);
document.querySelector("#saveImageButton").addEventListener("click", saveScheduleImage);
document.querySelector("#editButton").addEventListener("click", () => {
  buildNameInputs();
  dialog.showModal();
});
document.querySelector("#nameForm").addEventListener("submit", event => {
  if (event.submitter?.value === "save" && !saveNames()) event.preventDefault();
});
