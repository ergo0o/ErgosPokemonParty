import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{
 await page.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await page.goto('http://127.0.0.1:8765/');
});
test('Catch local: wrong energy disabled, cancel, catch and win via backup',async({page})=>{
 await page.evaluate(()=>startLesson(5));
 await page.locator('#hand .handcard').nth(1).click();
 await expect(page.locator('.handPlayButton')).toBeDisabled();
 await page.locator('#modal').evaluate(d=>d.close());
 await page.locator('#hand .handcard').first().click();
 await page.getByRole('button',{name:'Karte spielen',exact:true}).click();
 await expect(page.locator('.catchPickTarget')).toHaveCount(1);
 await page.locator('#catchCancelTarget').click();
 await expect(page.locator('.catchPickTarget')).toHaveCount(0);
 await page.locator('#hand .handcard').first().click();
 await page.getByRole('button',{name:'Karte spielen',exact:true}).click();
 await page.locator('.catchPickTarget').click();
 await expect(page.locator('#ownScore')).toContainText('4 / 4');
});
for(const [lesson,target] of [[1,'Energiezone'],[4,'Bankplatz 1'],[5,'Aktives Pokémon'],[6,'Aktives Pokémon'],[7,'Bankplatz 1']]){
 test('MES local backup lesson '+lesson,async({page})=>{
  await page.evaluate(i=>{window.openMESTutorial();document.querySelector('[data-training="'+i+'"]').click();},lesson);
  await page.locator('#goTraining').click();
  await page.locator('#mesHand .mesHandCard').first().click();
  await page.getByRole('button',{name:'Karte spielen',exact:true}).click();
  await page.getByRole('button',{name:target,exact:true}).click();
  await expect(page.getByRole('heading',{name:'Super gemacht!'})).toBeVisible({timeout:10000});
  await expect(page.locator('#mesHand .mesHandCard')).toHaveCount(0);
 });
}
test('Catch multiplayer UI sends exactly one selected target',async({page})=>{
 await page.evaluate(()=>{
  window.testPlayed=[];document.getElementById('home').hidden=true;document.getElementById('arena').hidden=false;
  render({state:{winner:null,turn:0,goal:{points:6},players:[{hand:[{id:17,type:'grass'}],caught:[]},{hand:[],caught:[]}],board:data.pokemon.slice(0,4).map(card=>({card,attached:[[],[]]})),discard:[]},canPlay:()=>true,play:(...a)=>window.testPlayed.push(a),logs:[]});
 });
 await page.locator('#hand .handcard').click();
 await page.getByRole('button',{name:'Karte spielen',exact:true}).click();
 await page.locator('[data-slot="2"].catchPickTarget').click();
 expect(await page.evaluate(()=>window.testPlayed)).toEqual([[17,2]]);
});
test('MES multiplayer UI sends legal play with revision',async({page})=>{
 await page.evaluate(()=>{
  window.testPlayed=[];
  const engine=MESEngine.create(['grass','lightning'],0);
  engine.state.players[0].hand=[{...MESEngine.cards.Myrapla,id:100}];
  const players=engine.state.players.map(p=>({...p,deckCount:p.deck.length,handCount:p.hand.length}));
  TCGMESOnline.render(document.body,{id:'mes-backup-fixture',you:0,names:['Test','Computer'],serverNow:Date.now(),revision:1,phase:'play',paused:false,turn:0,round:2,game:{players,pending:null},legal:engine.legal(),startAt:Date.now()-1000,actionAt:Date.now()+30000,endAt:Date.now()+900000},(...a)=>window.testPlayed.push(a));
 });
 await page.locator('#mesOnlineHand .mesHandCard').click();
 await page.getByRole('button',{name:'Karte spielen',exact:true}).click();
 await page.getByRole('button',{name:'Bankplatz 1',exact:true}).click();
 expect(await page.evaluate(()=>window.testPlayed)).toEqual([['play',{revision:1,action:{kind:'play',id:100,i:0}}]]);
});
