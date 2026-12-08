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
function addPayment(d,id,amountCents,paymentDate,paymentId){const e=d.expenses.find(e=>e.id===id);if(!e)fail('Gasto no encontrado');money(amountCents);if(!amountCents||!date(paymentDate))fail('Completa importe y fecha del pago');if(sum([e.paidCents,amountCents])>e.amountCents)fail('El pago supera el saldo pendiente');e.payments=ledger(e);if(e.payments.some(p=>p.id===paymentId))fail('Pago ya registrado');e.payments.push({id:paymentId,date:paymentDate,amountCents});e.paidCents=sum(e.payments.map(p=>p.amountCents));return e;}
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
 d.expenses.push({id:expenseId,date:acceptedDate,category:p.category,amountCents:p.quoteCents,paidCents:0,concept:p.title,provider:p.provider||'',room:'General',notes:p.notes||'',attachments:structuredClone(p.attachments||[]),dueMonth:p.dueMonth||'',payments:[]});p.expenseId=expenseId;p.acceptedDate=acceptedDate;validate(d);return d;
}
function simulate(d,id,quoteCents){
 money(quoteCents);const clone=structuredClone(d),p=clone.plans.find(p=>p.id===id);if(!p)fail('Partida no encontrada');p.quoteCents=quoteCents;const before=totals(d);accept(clone,id,'simulation-'+id,'2000-01-01');const after=totals(clone);return {before,after,delta:after.final-before.final,advice:advice(clone)};
}
function monthly(d){
 const rows=new Map();const get=m=>{if(!rows.has(m))rows.set(m,{month:m,paid:0,committed:0,estimated:0});return rows.get(m)};
 for(const e of d.expenses){for(const p of ledger(e))get(p.date?p.date.slice(0,7):'Sin fecha de pago').paid=sum([get(p.date?p.date.slice(0,7):'Sin fecha de pago').paid,p.amountCents]);const r=get(e.dueMonth||'Sin programar');r.committed=sum([r.committed,e.amountCents-e.paidCents]);}
 for(const p of pending(d)){const r=get(p.dueMonth||'Sin programar');r.estimated=sum([r.estimated,p.estimateCents]);}
 return [...rows.values()].filter(r=>r.paid||r.committed||r.estimated).sort((a,b)=>a.month.localeCompare(b.month));
}
// Adapted from ContaPlusPro buildAdvice: transparent viability, stress and optional cuts.
// Household income/debt rules are deliberately replaced with the renovation budget.
function advice(d){const t=totals(d),missing=pending(d).filter(p=>!p.estimateCents),complete=d.planningSettings.inventoryComplete&&!missing.length&&!d.plans.some(p=>p.deferred&&!p.expenseId&&p.priority!=='opcional');
 const verdict=t.budget===null?'Falta presupuesto':t.free<0?'No encaja':!complete?'Previsión incompleta':t.stressFree<0?'Ajustado':'Encaja con reserva';
 return {verdict,complete,missing:missing.map(p=>p.title),optional:pending(d).filter(p=>p.priority==='opcional').sort((a,b)=>b.estimateCents-a.estimateCents),unscheduled:monthly(d).find(r=>r.month==='Sin programar'),...t};}
const api={validate,migrate,settings,totals,accept,simulate,monthly,advice,ledger,addPayment,money,date,month};
if(typeof module!=='undefined')module.exports=api;else root.Planning=api;
})(globalThis);
