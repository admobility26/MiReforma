/* Pure, integer-cent calculations. No network or AI credentials. */
(function(root){
'use strict';
const fail=message=>{throw Error(message)};
const money=(n,label='Importe')=>{if(!Number.isSafeInteger(n)||n<0)fail(label+' no válido');return n};
const sum=values=>values.reduce((a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))fail('Importe demasiado grande');return n},0);
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
const month=s=>typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const settings=()=>({reserveCents:0,optimisticPercent:10,pessimisticPercent:20,inventoryComplete:false});
function validate(d){
 if(d?.app!=='mi-reforma-chrome'||d.schema!==2||!Array.isArray(d.expenses)||!Array.isArray(d.adjustments)||!Array.isArray(d.categories)||!Array.isArray(d.plans))fail('Registro incompatible. No se ha sobrescrito.');
 if(d.initialCents!==null)money(d.initialCents,'Presupuesto');
 const ids=new Set();for(const e of d.expenses){if(typeof e.id!=='string'||!e.id||ids.has(e.id))fail('Gasto duplicado o sin identificador');ids.add(e.id);money(e.amountCents);money(e.paidCents);if(e.paidCents>e.amountCents)fail('Pagos superiores al gasto');if(!date(e.date)||typeof e.category!=='string')fail('Fecha o categoría de gasto no válida');if(e.attachments&&!Array.isArray(e.attachments))fail('Adjuntos no válidos');if(e.dueMonth&&!month(e.dueMonth))fail('Mes de pago no válido');if(e.payments){if(!Array.isArray(e.payments)||sum(e.payments.map(p=>{money(p.amountCents);if(p.date!==null&&!date(p.date))fail('Fecha de pago no válida');return p.amountCents}))!==e.paidCents)fail('El historial de pagos no coincide con lo pagado');}}
 for(const e of d.expenses){validateSchedule(e);validateRevisions(e);}
 for(const a of d.adjustments)if(!Number.isSafeInteger(a.amountCents))fail('Modificación de presupuesto no válida');
 const planIds=new Set(),links=new Set();for(const p of d.plans){if(typeof p.id!=='string'||!p.id||planIds.has(p.id))fail('Partida duplicada');planIds.add(p.id);money(p.estimateCents);if(p.quoteCents!==null)money(p.quoteCents);if(!['alta','media','opcional'].includes(p.priority)||!['compra','trabajo'].includes(p.kind)||typeof p.title!=='string'||!p.title.trim()||typeof p.category!=='string')fail('Partida no válida');if(p.attachments&&!Array.isArray(p.attachments))fail('Adjuntos no válidos');if(p.dueMonth&&!month(p.dueMonth))fail('Mes previsto no válido');if(p.expenseId){if(!ids.has(p.expenseId)||links.has(p.expenseId))fail('Vínculo de partida con gasto no válido');links.add(p.expenseId);}}
 const s=d.planningSettings;if(!s)fail('Faltan los ajustes de planificación');money(s.reserveCents,'Reserva');for(const k of ['optimisticPercent','pessimisticPercent'])if(!Number.isFinite(s[k])||s[k]<0||s[k]>100)fail('Porcentaje de escenario no válido');
 return d;
}
function migrate(input){
 const d=structuredClone(input);
 if(d?.app!=='mi-reforma-chrome'||![1,2].includes(d.schema)||!Array.isArray(d.expenses)||!Array.isArray(d.adjustments))fail('El registro anterior no es compatible. No se ha sobrescrito.');
 if(d.schema===1){d.schema=2;d.plans=d.plans||[];d.planningSettings={...settings(),...d.planningSettings};}
 d.categories=Array.from(new Set([...(Array.isArray(d.categories)?d.categories:[]),...d.expenses.map(e=>e.category),...(d.plans||[]).map(p=>p.category)].filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim())));
 return validate(d);
}
function ledger(e){return e.payments?structuredClone(e.payments):e.paidCents?[{id:'legacy-'+e.id,date:null,amountCents:e.paidCents,note:'Pago anterior: fecha no registrada'}]:[]}
function scheduleInfo(e){
 const payments=ledger(e),items=(e.paymentSchedule||[]).map(s=>{const paidCents=sum(payments.filter(p=>p.installmentId===s.id).map(p=>p.amountCents));return {...s,paidCents,remainingCents:s.amountCents-paidCents}});
 const scheduledCents=sum(items.map(s=>s.remainingCents));
 return {items,scheduledCents,unallocatedCents:e.amountCents-e.paidCents-scheduledCents};
}
function validateSchedule(e){
 if(e.paymentSchedule!==undefined&&!Array.isArray(e.paymentSchedule))fail('Calendario de pagos no válido');
 const ids=new Set();for(const s of e.paymentSchedule||[]){
  if(typeof s.id!=='string'||!s.id||ids.has(s.id)||typeof s.label!=='string'||!s.label.trim())fail('Cuota sin nombre o duplicada');ids.add(s.id);money(s.amountCents,'Cuota');if(!s.amountCents)fail('La cuota debe ser mayor que cero');if(s.dueMonth&&!month(s.dueMonth))fail('Mes de cuota no válido');
 }
 const paymentIds=new Set();for(const p of ledger(e)){if(typeof p.id!=='string'||paymentIds.has(p.id))fail('Pago sin identificador o duplicado');paymentIds.add(p.id);if(p.installmentId&&!ids.has(p.installmentId))fail('El pago corresponde a una cuota inexistente');}
 const info=scheduleInfo(e);if(info.items.some(s=>s.remainingCents<0))fail('Hay pagos que superan una cuota');if(info.unallocatedCents<0)fail('Las cuotas pendientes superan lo que queda por pagar. Revisa sus importes.');
}
function commitExpense(d,e,next){validate({...d,expenses:d.expenses.map(x=>x.id===e.id?next:x)});Object.assign(e,next);return e;}
function saveInstallment(d,id,item){
 const e=d.expenses.find(e=>e.id===id);if(!e)fail('Gasto no encontrado');
 const items=e.paymentSchedule||[],exists=items.some(s=>s.id===item.id),entry={...item,label:String(item.label||'').trim()};
 return commitExpense(d,e,{...e,paymentSchedule:exists?items.map(s=>s.id===item.id?entry:s):[...items,entry]});
}
function removeInstallment(d,id,installmentId){
 const e=d.expenses.find(e=>e.id===id);if(!e)fail('Gasto no encontrado');
 const payments=ledger(e).map(p=>{if(p.installmentId!==installmentId)return p;const copy={...p};delete copy.installmentId;return copy});
 return commitExpense(d,e,{...e,payments,paymentSchedule:(e.paymentSchedule||[]).filter(s=>s.id!==installmentId)});
}
function addPayment(d,id,amountCents,paymentDate,paymentId,installmentId=''){
 const e=d.expenses.find(e=>e.id===id);if(!e)fail('Gasto no encontrado');money(amountCents);if(!amountCents||!date(paymentDate))fail('Completa importe y fecha del pago');
 if(sum([e.paidCents,amountCents])>e.amountCents)fail('El pago supera el saldo pendiente');
 const payments=ledger(e);if(payments.some(p=>p.id===paymentId))fail('Pago ya registrado');
 const info=scheduleInfo(e),quota=info.items.find(s=>s.id===installmentId);
 if(installmentId&&!quota)fail('Cuota no encontrada');
 if(amountCents>(quota?quota.remainingCents:info.unallocatedCents))fail(quota?'El pago supera el saldo de esta cuota':'Selecciona la cuota a la que corresponde este pago.');
 const entry={id:paymentId,date:paymentDate,amountCents};if(installmentId)entry.installmentId=installmentId;payments.push(entry);
 return commitExpense(d,e,{...e,payments,paidCents:sum(payments.map(p=>p.amountCents))});
}
function removePayment(d,id,paymentId){
 const e=d.expenses.find(e=>e.id===id);if(!e)fail('Gasto no encontrado');const payments=ledger(e).filter(p=>p.id!==paymentId);
 return commitExpense(d,e,{...e,payments,paidCents:sum(payments.map(p=>p.amountCents))});
}
function costInfo(e){
 const originalCents=e.originalAmountCents??e.amountCents,deltaCents=e.amountCents-originalCents;
 return {originalCents,currentCents:e.amountCents,deltaCents,percent:originalCents?deltaCents/originalCents*100:null,source:e.originalAmountSource||'tracking-start',history:e.costRevisions||[]};
}
function validateRevisions(e){
 if(e.originalAmountCents!==undefined)money(e.originalAmountCents,'Importe inicial');
 if(e.costRevisions!==undefined&&!Array.isArray(e.costRevisions))fail('Historial de importes no válido');
 const rows=e.costRevisions||[];if(rows.length&&e.originalAmountCents===undefined)fail('Falta el importe inicial del historial');
 let previous=e.originalAmountCents??e.amountCents;const ids=new Set();
 for(const row of rows){money(row.beforeCents);money(row.afterCents);if(typeof row.id!=='string'||!row.id||ids.has(row.id)||!date(row.date)||typeof row.reason!=='string'||!row.reason.trim()||row.beforeCents!==previous||row.beforeCents===row.afterCents)fail('Historial de revisiones incoherente');ids.add(row.id);previous=row.afterCents;}
 if(previous!==e.amountCents)fail('El importe actual no coincide con su historial de revisiones');
}
function reviseExpense(d,id,amountCents,reason,revisionDate,revisionId,installmentId=''){
 const e=d.expenses.find(e=>e.id===id);if(!e)fail('Gasto no encontrado');money(amountCents);
 if(!amountCents||amountCents<e.paidCents)fail('El nuevo total no puede ser menor que lo ya pagado ni cero');
 if(amountCents===e.amountCents)fail('El importe no ha cambiado');
 if(typeof reason!=='string'||!reason.trim()||!date(revisionDate))fail('Indica la fecha y el motivo de la revisión');
 const next=structuredClone(e),delta=amountCents-e.amountCents;
 next.originalAmountCents=e.originalAmountCents??e.amountCents;next.originalAmountSource=e.originalAmountSource||'tracking-start';
 next.costRevisions=[...(e.costRevisions||[]),{id:revisionId,date:revisionDate,beforeCents:e.amountCents,afterCents:amountCents,reason:reason.trim()}];next.amountCents=amountCents;
 if(installmentId){const quota=next.paymentSchedule?.find(s=>s.id===installmentId);if(!quota)fail('Cuota no encontrada');quota.amountCents=sum([quota.amountCents,delta]);}
 return commitExpense(d,e,next);
}
function deviations(d){
 const originalCents=sum(d.expenses.map(e=>costInfo(e).originalCents)),currentCents=sum(d.expenses.map(e=>e.amountCents)),deltaCents=currentCents-originalCents;
 return {originalCents,currentCents,deltaCents,percent:originalCents?deltaCents/originalCents*100:null,items:d.expenses.filter(e=>costInfo(e).history.length)};
}
// A single projection of needs and expenses, with linked items shown once.
function categoryOverview(d){
 validate(d);const groups=new Map(),linked=new Set();
 const group=category=>{if(!groups.has(category))groups.set(category,{category,items:[],forecastCents:0,paidCents:0,unpaidCents:0,neededCents:0});return groups.get(category)};
 for(const c of d.categories)group(c);
 for(const p of d.plans){const e=p.expenseId?d.expenses.find(e=>e.id===p.expenseId):null;if(e)linked.add(e.id);
  group(e?.category||p.category).items.push({planId:p.id,expenseId:e?.id||null,title:p.title,provider:e?.provider||p.provider||'',kind:p.kind,priority:p.priority,status:e?(e.paidCents>=e.amountCents?'paid':'accepted'):p.deferred?'deferred':p.quoteCents!==null?'quoted':'planned',estimateCents:p.estimateCents,quoteCents:p.quoteCents,costCents:e?e.amountCents:p.deferred?0:p.estimateCents,paidCents:e?.paidCents||0,unpaidCents:e?e.amountCents-e.paidCents:0,attachments:p.attachments||[],dueMonth:e?.dueMonth||p.dueMonth||''});
 }
 for(const e of d.expenses.filter(e=>!linked.has(e.id)))group(e.category).items.push({planId:null,expenseId:e.id,title:e.concept||e.category,provider:e.provider||'',kind:'expense',priority:'media',status:e.paidCents>=e.amountCents?'paid':'accepted',estimateCents:null,quoteCents:null,costCents:e.amountCents,paidCents:e.paidCents,unpaidCents:e.amountCents-e.paidCents,attachments:[],dueMonth:e.dueMonth||''});
 for(const g of groups.values()){
  g.items.sort((a,b)=>({planned:0,quoted:0,accepted:1,paid:2,deferred:3}[a.status]-{planned:0,quoted:0,accepted:1,paid:2,deferred:3}[b.status])||['alta','media','opcional'].indexOf(a.priority)-['alta','media','opcional'].indexOf(b.priority)||a.title.localeCompare(b.title));
  g.forecastCents=sum(g.items.map(x=>x.costCents));g.paidCents=sum(g.items.map(x=>x.paidCents));g.unpaidCents=sum(g.items.map(x=>x.unpaidCents));g.neededCents=sum(g.items.filter(x=>['planned','quoted'].includes(x.status)).map(x=>x.costCents));
 }
 return [...groups.values()];
}
function pending(d){return d.plans.filter(p=>!p.expenseId&&!p.deferred)}
function totals(d){
 validate(d);const change=sum(d.adjustments.map(a=>a.amountCents)),budget=d.initialCents===null?null:sum([d.initialCents,change]);
 const committed=sum(d.expenses.map(e=>e.amountCents)),paid=sum(d.expenses.map(e=>e.paidCents)),estimated=sum(pending(d).map(p=>p.estimateCents)),final=sum([committed,estimated]);
 const optimistic=sum([committed,...pending(d).map(p=>Math.round(p.estimateCents*(1-d.planningSettings.optimisticPercent/100)))]);
 const pessimistic=sum([committed,...pending(d).map(p=>Math.round(p.estimateCents*(1+d.planningSettings.pessimisticPercent/100)))]);
 const reserve=d.planningSettings.reserveCents,margin=budget===null?null:budget-final;
 return {change,budget,committed,paid,unpaid:committed-paid,estimated,final,reserve,margin,free:margin===null?null:margin-reserve,optimistic,pessimistic,stressFree:budget===null?null:budget-pessimistic-reserve};
}
function accept(d,id,expenseId,acceptedDate){
 const p=d.plans.find(p=>p.id===id);if(!p||p.expenseId||p.deferred)fail('La partida no está pendiente de aceptación');if(p.quoteCents===null||p.quoteCents<=0)fail('Introduce un presupuesto mayor que cero');if(d.expenses.some(e=>e.id===expenseId)||!date(acceptedDate))fail('Gasto o fecha no válido');
 d.expenses.push({id:expenseId,date:acceptedDate,category:p.category,amountCents:p.quoteCents,originalAmountCents:p.quoteCents,originalAmountSource:'accepted',costRevisions:[],paidCents:0,concept:p.title,provider:p.provider||'',room:'General',notes:p.notes||'',attachments:structuredClone(p.attachments||[]),dueMonth:p.dueMonth||'',payments:[]});p.expenseId=expenseId;p.acceptedDate=acceptedDate;validate(d);return d;
}
function simulate(d,id,quoteCents){
 money(quoteCents);const clone=structuredClone(d),p=clone.plans.find(p=>p.id===id);if(!p)fail('Partida no encontrada');p.quoteCents=quoteCents;const before=totals(d);accept(clone,id,'simulation-'+id,'2000-01-01');const after=totals(clone);return {before,after,delta:after.final-before.final,advice:advice(clone)};
}
function monthly(d){
 const rows=new Map();const get=m=>{if(!rows.has(m))rows.set(m,{month:m,paid:0,committed:0,estimated:0});return rows.get(m)};
 for(const e of d.expenses){for(const p of ledger(e))get(p.date?p.date.slice(0,7):'Sin fecha de pago').paid=sum([get(p.date?p.date.slice(0,7):'Sin fecha de pago').paid,p.amountCents]);const info=scheduleInfo(e);for(const s of info.items){const r=get(s.dueMonth||'Sin programar');r.committed=sum([r.committed,s.remainingCents]);}const r=get(e.dueMonth||'Sin programar');r.committed=sum([r.committed,info.unallocatedCents]);}
 for(const p of pending(d)){const r=get(p.dueMonth||'Sin programar');r.estimated=sum([r.estimated,p.estimateCents]);}
 return [...rows.values()].filter(r=>r.paid||r.committed||r.estimated).sort((a,b)=>a.month.localeCompare(b.month));
}
// Adapted from ContaPlusPro buildAdvice: transparent viability, stress and optional cuts.
// Household income/debt rules are deliberately replaced with the renovation budget.
function advice(d){const t=totals(d),missing=pending(d).filter(p=>!p.estimateCents),complete=d.planningSettings.inventoryComplete&&!missing.length&&!d.plans.some(p=>p.deferred&&!p.expenseId&&p.priority!=='opcional');
 const verdict=t.budget===null?'Falta presupuesto':t.free<0?'No encaja':!complete?'Previsión incompleta':t.stressFree<0?'Ajustado':'Encaja con reserva';
 return {verdict,complete,missing:missing.map(p=>p.title),optional:pending(d).filter(p=>p.priority==='opcional').sort((a,b)=>b.estimateCents-a.estimateCents),unscheduled:monthly(d).find(r=>r.month==='Sin programar'),...t};}
const api={validate,migrate,settings,totals,accept,simulate,monthly,advice,ledger,addPayment,removePayment,scheduleInfo,saveInstallment,removeInstallment,costInfo,reviseExpense,deviations,categoryOverview,money,date,month};
if(typeof module!=='undefined')module.exports=api;else root.Planning=api;
})(globalThis);
