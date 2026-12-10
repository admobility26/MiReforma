/* Browser integration with an in-memory native bridge; never reads user records. */
const { chromium, webkit }=require('playwright');
const assert=require('node:assert/strict');const path=require('node:path');const fs=require('node:fs');
(async()=>{
 for(const [engine,browserType] of [['chromium',chromium],['webkit',webkit]]){
 const browser=await browserType.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:1280,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 let saved=JSON.stringify({app:'mi-reforma-chrome',schema:1,initialCents:2500000,adjustments:[],categories:['Electricidad','Pintura','Decoración'],expenses:[{id:'legacy',date:'2026-10-01',category:'Electricidad',concept:'Instalación existente',amountCents:500000,paidCents:200000,dueMonth:'2010-03',attachments:[{name:'legacy.pdf',original:'Original.pdf'}]}]});
 let rejectSave=false,uploads=[],opened=[];
 await page.exposeFunction('nativeBridge',async msg=>{
 if(msg.op==='lastFolder'||msg.op==='chooseFolder')return {name:'Prueba aislada'};
 if(msg.op==='loadData')return saved;
 if(msg.op==='saveData'){if(rejectSave){rejectSave=false;throw Error('Fallo de disco simulado')}saved=msg.content;return true}
 if(msg.op==='beginTicket')uploads.push(msg.name);
 if(msg.op==='openTicket')opened.push(msg.name);
 if(msg.op==='removeTicket')uploads=uploads.filter(n=>n!==msg.name);
 return true;
 });
 await page.addInitScript(()=>{window.webkit={messageHandlers:{reforma:{postMessage:msg=>window.nativeBridge(msg)}}}});
 await page.goto('file://'+path.resolve('web/mi_reforma.html'));
 await page.waitForFunction(()=>document.querySelector('#folderLabel').textContent.includes('Prueba aislada'));
 assert.equal(JSON.parse(saved).schema,1,'merely opening does not rewrite legacy file');assert.equal(await page.locator('#panel-planning').evaluate(e=>e.classList.contains('active')),true);assert.equal(await page.locator('[data-need-expense=legacy]').count(),1);assert.match(await page.textContent('#categoryChart'),/5000,00/);
 // Regression: WKWebView accepted free-text "Enero" but storage requires YYYY-MM.
 // Exercise the same month/year control users see, not a programmatic ISO text fill.
 await page.click('[data-tab="planning"]');await page.click('#addPlan');
 assert.equal(await page.locator('#planMonth').evaluate(e=>e.tagName),'SELECT');
 assert.equal(await page.inputValue('#planMonth'),'');
 await page.fill('#planName','electricidad');await page.selectOption('#planCat','Electricidad');
 await page.fill('#planEstimate','5500');await page.fill('#planQuote','4000');await page.locator('#planMore summary').click();await page.fill('#planProvider','Juanjo');
 await page.selectOption('#planMonth',{label:'Enero de 2027'});await page.click('#savePlan');
 await page.waitForFunction(()=>!document.querySelector('#planDialog').open);
 let regressionPlan=JSON.parse(saved).plans[0];assert.equal(regressionPlan.dueMonth,'2027-01');assert.equal(regressionPlan.estimateCents,550000);assert.equal(regressionPlan.quoteCents,400000);
 await page.click('[data-plan-edit]');assert.equal(await page.locator('#planMonth option:checked').textContent(),'Enero de 2027');
 await page.selectOption('#planMonth','');await page.click('#savePlan');await page.waitForFunction(()=>!document.querySelector('#planDialog').open);
 assert.equal(JSON.parse(saved).plans[0].dueMonth,'');
 await page.click('[data-plan-delete]');await page.waitForFunction(()=>document.querySelectorAll('[data-need-plan]').length===0);
 // The expense form must preserve older scheduled dates outside the default list.
 await page.click('[data-tab="expenses"]');await page.click('[data-edit="legacy"]');
 assert.equal(await page.locator('#expenseDueMonth option:checked').textContent(),'Marzo de 2010');
 await page.selectOption('#expenseDueMonth',{label:'Enero de 2027'});await page.click('#submitExpense');
 await page.waitForFunction(()=>!document.querySelector('#expenseDialog').open);
 assert.equal(JSON.parse(saved).expenses[0].dueMonth,'2027-01');
 await page.click('[data-tab="planning"]');await page.click('#addPlan');
 await page.fill('#planName','Pintar vivienda');await page.selectOption('#planCat','Pintura');await page.fill('#planEstimate','1000');await page.fill('#planQuote','1200');await page.selectOption('#planMonth',{label:'Enero de 2027'});
 await page.setInputFiles('#planFiles',{name:'oferta.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 test fixture')});
 await page.click('#savePlan');await page.waitForFunction(()=>!document.querySelector('#planDialog').open);
 let d=JSON.parse(saved);assert.equal(d.schema,2);assert.equal(d.expenses[0].paidCents,200000);assert.equal(d.expenses[0].attachments[0].name,'legacy.pdf');assert.equal(d.plans.length,1);assert.equal(uploads.length,1);
 await page.click('[data-plan-ticket]');assert.equal(opened[0],uploads[0]);
 await page.click('[data-simulate]');assert.match(await page.textContent('#simulationResult'),/6200|6\.200/);await page.click('#acceptQuote');await page.waitForFunction(()=>!document.querySelector('#simulationDialog').open);
 d=JSON.parse(saved);assert.equal(d.expenses.length,2);const id=d.plans[0].expenseId;assert.ok(id);assert.equal(d.expenses[1].amountCents,120000);
 await page.click('[data-tab="expenses"]');await page.click(`[data-pay="${id}"]`);await page.fill('#paymentDate','2026-12-10');await page.fill('#paymentAmount','400');await page.click('#paymentForm button.primary');await page.waitForFunction(()=>document.querySelector('#paymentSummary').textContent.includes('400'));
 d=JSON.parse(saved);assert.equal(d.expenses[1].paidCents,40000);assert.equal(d.expenses[1].amountCents,120000);
 // Rejected save must roll back both UI and the stored balance, then permit retry.
 rejectSave=true;await page.fill('#paymentAmount','100');await page.click('#paymentForm button.primary');await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Fallo de disco'));
 assert.equal(JSON.parse(saved).expenses[1].paidCents,40000);
 await page.click('#paymentForm button.primary');await page.waitForFunction(()=>document.querySelector('#paymentSummary').textContent.includes('500'));assert.equal(JSON.parse(saved).expenses[1].paidCents,50000);
 await page.click('[data-close="paymentsDialog"]');await page.click('[data-tab="advisor"]');await page.fill('#reserveAmount','1500');await page.selectOption('#inventoryComplete','true');await page.click('#planningSettingsForm button.primary');await page.waitForFunction(()=>document.querySelector('#verdict').textContent==='Encaja con reserva');
 assert.equal(JSON.parse(saved).planningSettings.reserveCents,150000);assert.match(await page.textContent('#monthlyRows'),/2027-01/);
 // Rename must update both legacy expenses and planned categories.
 await page.click('[data-tab="categories"]');await page.click('[data-rename="Pintura"]');await page.fill('#categoryName','Pintura y acabados');await page.click('#categoryForm button.primary');await page.waitForFunction(()=>!document.querySelector('#categoryDialog').open);d=JSON.parse(saved);assert.equal(d.plans[0].category,'Pintura y acabados');assert.equal(d.expenses[1].category,'Pintura y acabados');
 // Link a new plan to an existing expense instead of creating another charge.
 await page.click('[data-tab="planning"]');await page.click('#addPlan');await page.fill('#planName','Electricidad ya registrada');await page.fill('#planEstimate','5000');await page.locator('#planMore summary').click();await page.selectOption('#planExistingExpense','legacy');await page.click('#savePlan');await page.waitForFunction(()=>!document.querySelector('#planDialog').open);assert.equal(JSON.parse(saved).expenses.length,2);
 // Failed attachment save removes only the newly uploaded file and preserves the dialog.
 await page.click('#addPlan');await page.fill('#planName','Oferta que no se pudo guardar');await page.fill('#planEstimate','100');
 await page.setInputFiles('#planFiles',{name:'fallo.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 test fixture')});
 const countBefore=JSON.parse(saved).plans.length;rejectSave=true;await page.click('#savePlan');await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Fallo de disco'));
 assert.equal(JSON.parse(saved).plans.length,countBefore);assert.equal(uploads.length,1);await page.click('[data-close="planDialog"]');
 // Correction can be retried after rollback, without closing the payment dialog.
 await page.click('[data-tab="expenses"]');await page.click(`[data-pay="${id}"]`);rejectSave=true;await page.click('[data-remove-payment="1"]');await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Fallo de disco'));
 await page.click('[data-remove-payment="1"]');await page.waitForFunction(()=>document.querySelector('#paymentSummary').textContent.includes('400'));assert.equal(JSON.parse(saved).expenses[1].paidCents,40000);await page.click('[data-close="paymentsDialog"]');
 // Schedule the remaining 800: deposit 200 and completion 600; no payment yet.
 await page.click(`[data-pay="${id}"]`);
 await page.fill('#installmentLabel','Entrega inicial');await page.fill('#installmentAmount','200');await page.selectOption('#installmentMonth',{label:'Diciembre de 2026'});await page.click('#saveInstallment');await page.waitForFunction(()=>document.querySelectorAll('[data-pay-installment]').length===1);
 await page.fill('#installmentLabel','Fin de obra');await page.fill('#installmentAmount','600');await page.selectOption('#installmentMonth',{label:'Febrero de 2027'});await page.click('#saveInstallment');await page.waitForFunction(()=>document.querySelectorAll('[data-pay-installment]').length===2);
 assert.equal(JSON.parse(saved).expenses[1].paidCents,40000);assert.equal(JSON.parse(saved).expenses[1].amountCents,120000);
 assert.match(await page.textContent('#spentView'),/2400,00\s€/);
 const depositId=JSON.parse(saved).expenses[1].paymentSchedule[0].id;
 await page.click(`[data-pay-installment="${depositId}"]`);await page.fill('#paymentDate','2026-12-20');await page.fill('#paymentAmount','100');
 rejectSave=true;await page.click('#recordPayment');await page.waitForFunction(()=>document.querySelector('#paymentFeedback').textContent.includes('Fallo de disco'));assert.equal(JSON.parse(saved).expenses[1].paidCents,40000);
 await page.click('#recordPayment');await page.waitForFunction(()=>document.querySelector('#paymentSummary').textContent.includes('500'));
 assert.equal(JSON.parse(saved).expenses[1].paidCents,50000);assert.match(await page.textContent('#spentView'),/2500,00\s€/);
 await page.click('[data-close="paymentsDialog"]');await page.reload();await page.waitForFunction(()=>document.querySelector('#folderLabel').textContent.includes('Prueba aislada'));
 await page.click('[data-tab="expenses"]');await page.click(`[data-pay="${id}"]`);assert.match(await page.textContent('#installmentRows'),/Fin de obra/);assert.match(await page.textContent('#installmentRows'),/Queda 100,00/);
 // Undo a scheduled payment restores that quota's pending balance.
 await page.click('[data-remove-payment="1"]');await page.waitForFunction(()=>document.querySelector('#paymentSummary').textContent.includes('400'));assert.equal(JSON.parse(saved).expenses[1].paidCents,40000);
 await page.click('[data-close="paymentsDialog"]');await page.click('[data-tab="advisor"]');assert.match(await page.textContent('#monthlyRows'),/2027-02/);
 // Reload from saved v2 must preserve balances, links and attachment references.
 await page.reload();await page.waitForFunction(()=>document.querySelector('#folderLabel').textContent.includes('Prueba aislada'));await page.click('[data-tab="advisor"]');assert.match(await page.textContent('#forecastCards'),/6200|6\.200/);
 if(process.env.SCREENSHOT_DIR){fs.mkdirSync(process.env.SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,engine+'-asesor.png'),fullPage:true});}
 // Revise the same accepted work from 1200 to 1380 (+15%) and keep its 400 paid.
 await page.click('[data-tab="expenses"]');await page.click(`[data-revise="${id}"]`);
 await page.fill('#revisionAmount','1380');await page.fill('#revisionReason','Más superficie y materiales');await page.fill('#revisionDate','2026-12-22');
 const finishId=JSON.parse(saved).expenses[1].paymentSchedule[1].id;await page.selectOption('#revisionInstallment',finishId);
 assert.match(await page.textContent('#revisionPreview'),/15 %/);assert.match(await page.textContent('#revisionPreview'),/980,00/);
 rejectSave=true;await page.click('#saveRevision');await page.waitForFunction(()=>document.querySelector('#revisionFeedback').textContent.includes('Fallo de disco'));assert.equal(JSON.parse(saved).expenses[1].amountCents,120000);
 await page.click('#saveRevision');await page.waitForFunction(()=>!document.querySelector('#revisionDialog').open);
 let revised=JSON.parse(saved).expenses[1];assert.equal(revised.amountCents,138000);assert.equal(revised.originalAmountCents,120000);assert.equal(revised.paidCents,40000);assert.equal(revised.paymentSchedule[1].amountCents,78000);assert.equal(revised.costRevisions.length,1);assert.equal(JSON.parse(saved).expenses.length,2);
 await page.click(`[data-edit="${id}"]`);assert.equal(await page.locator('#amount').evaluate(e=>e.readOnly),true);await page.click('#submitExpense');await page.waitForFunction(()=>!document.querySelector('#expenseDialog').open);assert.equal(JSON.parse(saved).expenses[1].paidCents,40000);
 await page.reload();await page.waitForFunction(()=>document.querySelector('#folderLabel').textContent.includes('Prueba aislada'));
 await page.click('[data-tab="advisor"]');assert.match(await page.textContent('#deviationRows'),/15 %/);
 await page.click('[data-history]');assert.match(await page.textContent('#revisionHistory'),/Más superficie y materiales/);await page.click('[data-close="revisionDialog"]');
 // Suggested 15% reserve only fills the field until the user saves settings.
 await page.click('[data-reserve-percent="15"]');assert.equal(await page.inputValue('#reserveAmount'),'3750.00');assert.equal(JSON.parse(saved).planningSettings.reserveCents,150000);
 if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,engine+'-revisiones.png'),fullPage:true});
 // Category-first planning, priorities, filters, atomic paid acceptance and chart reconciliation.
 await page.click('[data-tab="planning"]');assert.equal(await page.locator('[data-need-expense="legacy"]').count(),1,'linked expense appears only once');
 await page.locator('[data-category-group="Decoración"] > summary').click();await page.click('[data-add-category="Decoración"]');assert.equal(await page.inputValue('#planCat'),'Decoración');
 await page.fill('#planName','Sofá');await page.selectOption('#planKind','compra');await page.fill('#planEstimate','1000');await page.fill('#planQuote','800');await page.click('#savePlan');await page.waitForFunction(()=>!document.querySelector('#planDialog').open);
 const sofaId=JSON.parse(saved).plans.at(-1).id;
 // A previously empty category remains accessible after adding its first need.
 assert.equal(await page.locator(`[data-need-plan="${sofaId}"]`).isVisible(),true);
 const beforePriority=await page.textContent('#remainingView');await page.selectOption(`[data-need-priority="${sofaId}"]`,'opcional');await page.waitForFunction(()=>document.querySelector('[data-need-priority]').value==='opcional');assert.equal(await page.textContent('#remainingView'),beforePriority);
 await page.locator('.category-chart>summary').click();await page.selectOption('#chartMode','forecast');assert.match(await page.textContent('#chartSummary'),/7380,00/);await page.selectOption('#chartMode','committed');assert.match(await page.textContent('#chartSummary'),/6380,00/);
 await page.click('[data-board-state="accepted"]');assert.equal(await page.locator('[data-need-plan="'+sofaId+'"]').count(),0);assert.equal(await page.locator('[data-need-expense]').count(),2);assert.equal(await page.textContent('#remainingView'),beforePriority);
 await page.selectOption('#planStatus','');await page.click(`[data-simulate="${sofaId}"]`);await page.check('#acceptPaid');await page.fill('#acceptPaymentDate','2026-12-24');
 rejectSave=true;await page.click('#acceptQuote');await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Fallo de disco'));assert.equal(JSON.parse(saved).expenses.length,2);assert.match(await page.textContent('#acceptFeedback'),/Fallo de disco/);assert.equal(await page.locator('#simulationDialog').evaluate(e=>e.open),true);
 await page.click('#acceptQuote');await page.waitForFunction(()=>!document.querySelector('#simulationDialog').open);const sofa=JSON.parse(saved).expenses.at(-1);assert.equal(sofa.amountCents,80000);assert.equal(sofa.paidCents,80000);assert.equal(sofa.payments.length,1);
 assert.match(await page.textContent('#categoryChart'),/800,00/);assert.match(await page.textContent('#chartSummary'),/7180,00/);assert.match(await page.textContent('#remainingView'),/16.320,00/);
 await page.selectOption('#chartMode','paid');assert.match(await page.textContent('#chartSummary'),/3200,00/);await page.selectOption('#chartMode','committed');
 assert.match(await page.textContent('#commitmentNote'),/980,00|3980,00/);assert.match(await page.textContent('#commitmentNote'),/cuotas/);
 await page.reload();await page.waitForFunction(()=>document.querySelector('#folderLabel').textContent.includes('Prueba aislada'));assert.equal(await page.locator('[data-need-expense]').count(),3);
 if(process.env.SCREENSHOT_DIR){await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,engine+'-categorias.png'),fullPage:true});await page.locator('.category-chart>summary').click();await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,engine+'-grafica.png'),fullPage:true});await page.locator('.category-chart>summary').click();}
 // The native minimum width must not cause horizontal page overflow.
 await page.setViewportSize({width:760,height:700});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,engine+'-categorias-estrecho.png'),fullPage:true});assert.deepEqual(errors,[]);console.log(engine+': migration, PDF, quote acceptance, partial payments, failed save/retry, settings, category rename, existing expense link, reload, layout OK');
 }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
