(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const TILE = 32, COLS = 20, ROWS = 15;
  const keys = new Set();
  const player = { x: 9*TILE+16, y: 9*TILE+16, speed: 2.25, facing: "down", onRaft: false };
  const raft = { x: 13*TILE+16, y: 10*TILE+16, parked: true, unlocked: false };
  let berries = 0, health = 3, messageTimer = 0;
  const food={apple:0,bread:0,meat:0,goldenApple:0};
  let inBuilding=false, currentShop=null, villageLiberated=false, toolsQuest="locked", toolsFound=0;
  // Piglet Hollow expansion progress (persisted in the browser save).
  let inPigletHollow=false, pigletCamp=false, pigletCave=false, pigletLiberated=false;
  let puddleMet=false, bramSuppliesQuest="locked", boarSupplies=0, boarStickFound=false;
  let campEntered=false, groveUnlocked=false, boarChieftainDefeated=false, gronkHammerClaimed=false;
  let forestArtifactFound=false, pigletCrystals=0, pigletFoodFound=0;
  let questState="available", inCave=false, inBossArena=false, attackTimer=0, caveLevel=1, raftRecovered=false;
  let bossEncounterStarted=false, bossDefeated=false, bossPhase=1, bossHp=16, bossAttackTimer=0, bossWindup=0, bossVulnerable=0, bossCharge=0;
  let heavyAxeAvailable=false, hasHeavyAxe=false, bossRewardClaimed=false;
  const chieftain={x:10*TILE+16,y:4*TILE+16};
  const bossSummons=[];
  const bossReturn={x:17*TILE+16,y:7*TILE+16};
  const caveReturn={x:17*TILE+16,y:6*TILE+16};
  // Eight guards across three levels. The two deepest guards are elite hobgoblins.
  const hobgoblins=[
    {level:1,x:7*TILE+16,y:5*TILE+16,hp:2,maxHp:2,alive:true,cool:0,elite:false},
    {level:1,x:11*TILE+16,y:7*TILE+16,hp:2,maxHp:2,alive:true,cool:0,elite:false},
    {level:1,x:14*TILE+16,y:10*TILE+16,hp:2,maxHp:2,alive:true,cool:0,elite:false},
    {level:2,x:6*TILE+16,y:4*TILE+16,hp:2,maxHp:2,alive:true,cool:0,elite:false},
    {level:2,x:12*TILE+16,y:6*TILE+16,hp:2,maxHp:2,alive:true,cool:0,elite:false},
    {level:2,x:14*TILE+16,y:10*TILE+16,hp:2,maxHp:2,alive:true,cool:0,elite:false},
    {level:3,x:9*TILE+16,y:5*TILE+16,hp:4,maxHp:4,alive:true,cool:0,elite:true},
    {level:3,x:13*TILE+16,y:9*TILE+16,hp:4,maxHp:4,alive:true,cool:0,elite:true}
  ];
  let ancientCrystals=0;
  const crystalSpots=[
    {x:4,y:4,taken:false},{x:8,y:9,taken:false},{x:12,y:3,taken:false},
    {x:15,y:11,taken:false},{x:5,y:11,taken:false}
  ];
  const messageEl = document.getElementById("message");
  function refreshStats(){
    document.getElementById("health").textContent=health;
    document.getElementById("berries").textContent=berries;
    document.getElementById("crystals").textContent=ancientCrystals;
    const weapon=document.getElementById("weapon");if(weapon)weapon.textContent=gronkHammerClaimed?"Two-Handed War Hammer":hasHeavyAxe?"Heavy Axe":hasSword?"Ancient Sword":"None";
    const foodEl=document.getElementById("food");if(foodEl)foodEl.textContent=`${food.apple}A ${food.bread}B ${food.meat}M ${food.goldenApple}G`;
  }
  function aliveDeepHallGuards(){return hobgoblins.filter(h=>h.level===3&&h.alive).length;}

  // 0 grass, 1 water, 2 path. Trees and rocks are separate solid objects.
  const map = Array.from({length: ROWS}, (_, y) =>
    Array.from({length: COLS}, (_, x) => {
      if (x < 1 || y < 1 || x > COLS-2 || y > ROWS-2) return 1;
      if ((x > 13 && x < 18 && y > 8 && y < 12) || (x > 2 && x < 6 && y > 2 && y < 5)) return 1;
      if ((y === 7 && x > 2 && x < 17) || (x === 10 && y > 7 && y < 14)) return 2;
      return 0;
    })
  );

  // A little village sits beside the old meadow path.
  const trees = [
    [3,3],[5,2],[7,3],[16,4],[5,12],
    [16,13],[2,6],[8,5],[12,4]
  ];
  const rocks = [[6,6]];
  const swordStone = {x:14*TILE+16,y:6*TILE+16};
  let hasSword = false;
  const houses = [
    {x:6,y:8,wall:"#d98d55",roof:"#a94338",door:"#68412f",sign:"TOBY'S TRADING POST",shop:"Toby the Trader"},
    {x:12,y:8,wall:"#e2c17b",roof:"#477caa",door:"#68412f",sign:"MARA'S GARDEN SHOP",shop:"Mara the Gardener"},
    {x:9,y:11,wall:"#c9a0d4",roof:"#76518e",door:"#68412f",sign:"VILLAGE HALL",shop:null},
    {x:2,y:10,wall:"#c8a0d4",roof:"#76518e",door:"#68412f",sign:"PIP'S POTTERY",shop:"Pip the Potter"},
    {x:13,y:3,wall:"#b9a1a0",roof:"#59616d",door:"#68412f",sign:"BRAM'S FORGE",shop:"Bram the Blacksmith"}
  ];
  const villagers = [
    {name:"Mara the Gardener",x:13*TILE+16,y:10*TILE+16,shirt:"#d65c65",hat:"#e7b45c",lines:["Welcome to Sunpetal! Mind the flower beds.","The golden berries grow where the grass is brightest.","I keep seeds for anyone who helps the village."]},
    {name:"Toby the Trader",x:7*TILE+16,y:10*TILE+16,shirt:"#477eae",hat:"#d9bd79",lines:["Fresh maps, warm bread, and rumors! All out of maps today.","They say a little bridge once crossed the eastern stream.","If you find a shiny berry, don't eat it all at once!"]},
    {name:"Pip the Potter",x:4*TILE+16,y:12*TILE+16,shirt:"#8c65a9",hat:"#d6d0bf",lines:["I'm making a pot strong enough to hold moonlight.","The old kingdom's crest is hidden somewhere in the ruins.","A friendly hello can make any day brighter."]},
    {name:"Bram the Blacksmith",x:14*TILE+16,y:5*TILE+16,shirt:"#6b5550",hat:"#b5a39a",lines:["Welcome to my forge. A good weapon is worth caring for.","The hobgoblins stole my finest tools when they took the village.","Bring my tools home and I'll make it worth your while."]}
  ];
  const berrySpots = [{x:4,y:8,taken:false},{x:12,y:5,taken:false},{x:17,y:10,taken:false},{x:7,y:13,taken:false}];
  const traveler = {name:"Traveler",x: 10*TILE+16, y: 6*TILE+16, lines:["The old ruins lie beyond the eastern river. Gather berries and explore!"], talkIndex:0};
  const caveFood=[{x:4,y:10,type:"apple",taken:false},{x:10,y:3,type:"bread",taken:false},{x:16,y:12,type:"meat",taken:false}];
  // One-use supply chests ensure each cave level offers a dependable healing reserve.
  const caveSupplyChests=[
    {level:1,x:4,y:4,opened:false,loot:{apple:2},label:"Upper Tunnels Supply Chest"},
    {level:2,x:8,y:12,opened:false,loot:{bread:1,meat:1},label:"Crystal Grotto Supply Chest"},
    {level:3,x:4,y:4,opened:false,loot:{meat:1,bread:1},label:"Deep Hall Supply Chest"}
  ];
  const blacksmithTools=[{x:4,y:12,taken:false},{x:10,y:10,taken:false},{x:15,y:3,taken:false}];

  // Browser-local save slot. This records the complete mutable adventure state.
  const SAVE_KEY="theLostKingdomSave_v1";
  let autosaveEnabled=false;
  const saveStatus=document.getElementById("save-status");
  let storageReady=false;
  try {
    const probe=SAVE_KEY+"_probe";
    localStorage.setItem(probe,"ok");
    storageReady=localStorage.getItem(probe)==="ok";
    localStorage.removeItem(probe);
  } catch(err) { storageReady=false; }
  if(saveStatus) saveStatus.textContent=storageReady?"Storage ready · autosave every 10 seconds":"Browser storage blocked · saves may not persist";
  function gameSnapshot(){
    return {
      version:1, savedAt:new Date().toISOString(),
      player:{...player}, raft:{...raft}, berries, health, food:{...food},
      inBuilding,currentShop,villageLiberated,toolsQuest,toolsFound,questState,
      inPigletHollow,pigletCamp,pigletCave,pigletLiberated,puddleMet,bramSuppliesQuest,boarSupplies,boarStickFound,campEntered,groveUnlocked,boarChieftainDefeated,gronkHammerClaimed,forestArtifactFound,pigletCrystals,pigletFoodFound,
      inCave,inBossArena,attackTimer,caveLevel,raftRecovered,
      bossEncounterStarted,bossDefeated,bossPhase,bossHp,bossAttackTimer,bossWindup,bossVulnerable,bossCharge,
      heavyAxeAvailable,hasHeavyAxe,bossRewardClaimed,chieftain:{...chieftain},bossReturn:{...bossReturn},caveReturn:{...caveReturn},
      bossSummons:bossSummons.map(x=>({...x})), hobgoblins:hobgoblins.map(x=>({...x})),
      ancientCrystals,crystalSpots:crystalSpots.map(x=>({...x})), berrySpots:berrySpots.map(x=>({...x})),
      caveFood:caveFood.map(x=>({...x})), caveSupplyChests:caveSupplyChests.map(x=>({...x,loot:{...x.loot}})),
      blacksmithTools:blacksmithTools.map(x=>({...x})), hasSword,
      villagers:villagers.map(x=>({talkIndex:x.talkIndex||0})), traveler:{x:traveler.x,y:traveler.y,talkIndex:traveler.talkIndex||0},
      pigletPickups:pigletPickups.map(x=>({...x})), boars:boars.map(x=>({...x})), groveCaches:groveCaches.map(x=>({...x})), boarBoss:{...boarBoss}
    };
  }
  function saveGame(quiet=false){
    autosaveEnabled=true;
    try{
      const payload=JSON.stringify(gameSnapshot());
      localStorage.setItem(SAVE_KEY,payload);
      const verified=localStorage.getItem(SAVE_KEY);
      if(verified!==payload) throw new Error("Save verification failed");
      if(saveStatus)saveStatus.textContent="Saved on this browser · verified";
      if(!quiet)say("Game saved! Your adventure is safe on this device.",180);
      return true;
    }catch(err){
      if(saveStatus)saveStatus.textContent="SAVE FAILED · browser storage unavailable";
      if(!quiet)say("Unable to save in this browser. Check its storage settings.",200);
      return false;
    }
  }
  function loadGame(){
    let d;
    try{d=JSON.parse(localStorage.getItem(SAVE_KEY)||"null");}catch(err){d=null;}
    if(!d||d.version!==1){say("No saved adventure found on this device yet.",170);return false;}
    try{
      autosaveEnabled=true;
      Object.assign(player,d.player||{});Object.assign(raft,d.raft||{});
      const fields={inPigletHollow:"inPigletHollow",pigletCamp:"pigletCamp",pigletCave:"pigletCave",pigletLiberated:"pigletLiberated",puddleMet:"puddleMet",bramSuppliesQuest:"bramSuppliesQuest",boarSupplies:"boarSupplies",boarStickFound:"boarStickFound",campEntered:"campEntered",groveUnlocked:"groveUnlocked",boarChieftainDefeated:"boarChieftainDefeated",gronkHammerClaimed:"gronkHammerClaimed",forestArtifactFound:"forestArtifactFound",pigletCrystals:"pigletCrystals",pigletFoodFound:"pigletFoodFound",berries:"berries",health:"health",inBuilding:"inBuilding",currentShop:"currentShop",villageLiberated:"villageLiberated",toolsQuest:"toolsQuest",toolsFound:"toolsFound",questState:"questState",inCave:"inCave",inBossArena:"inBossArena",attackTimer:"attackTimer",caveLevel:"caveLevel",raftRecovered:"raftRecovered",bossEncounterStarted:"bossEncounterStarted",bossDefeated:"bossDefeated",bossPhase:"bossPhase",bossHp:"bossHp",bossAttackTimer:"bossAttackTimer",bossWindup:"bossWindup",bossVulnerable:"bossVulnerable",bossCharge:"bossCharge",heavyAxeAvailable:"heavyAxeAvailable",hasHeavyAxe:"hasHeavyAxe",bossRewardClaimed:"bossRewardClaimed",ancientCrystals:"ancientCrystals",hasSword:"hasSword"};
      for(const [key,target] of Object.entries(fields))if(d[key]!==undefined){
        if(target==="hasSword")hasSword=d[key];else if(target==="inPigletHollow")inPigletHollow=d[key];else if(target==="pigletCamp")pigletCamp=d[key];else if(target==="pigletCave")pigletCave=d[key];else if(target==="pigletLiberated")pigletLiberated=d[key];else if(target==="puddleMet")puddleMet=d[key];else if(target==="bramSuppliesQuest")bramSuppliesQuest=d[key];else if(target==="boarSupplies")boarSupplies=d[key];else if(target==="boarStickFound")boarStickFound=d[key];else if(target==="campEntered")campEntered=d[key];else if(target==="groveUnlocked")groveUnlocked=d[key];else if(target==="boarChieftainDefeated")boarChieftainDefeated=d[key];else if(target==="gronkHammerClaimed")gronkHammerClaimed=d[key];else if(target==="forestArtifactFound")forestArtifactFound=d[key];else if(target==="pigletCrystals")pigletCrystals=d[key];else if(target==="pigletFoodFound")pigletFoodFound=d[key];else if(target==="berries")berries=d[key];else if(target==="health")health=d[key];else if(target==="inBuilding")inBuilding=d[key];else if(target==="currentShop")currentShop=d[key];else if(target==="villageLiberated")villageLiberated=d[key];else if(target==="toolsQuest")toolsQuest=d[key];else if(target==="toolsFound")toolsFound=d[key];else if(target==="questState")questState=d[key];else if(target==="inCave")inCave=d[key];else if(target==="inBossArena")inBossArena=d[key];else if(target==="attackTimer")attackTimer=d[key];else if(target==="caveLevel")caveLevel=d[key];else if(target==="raftRecovered")raftRecovered=d[key];else if(target==="bossEncounterStarted")bossEncounterStarted=d[key];else if(target==="bossDefeated")bossDefeated=d[key];else if(target==="bossPhase")bossPhase=d[key];else if(target==="bossHp")bossHp=d[key];else if(target==="bossAttackTimer")bossAttackTimer=d[key];else if(target==="bossWindup")bossWindup=d[key];else if(target==="bossVulnerable")bossVulnerable=d[key];else if(target==="bossCharge")bossCharge=d[key];else if(target==="heavyAxeAvailable")heavyAxeAvailable=d[key];else if(target==="hasHeavyAxe")hasHeavyAxe=d[key];else if(target==="bossRewardClaimed")bossRewardClaimed=d[key];else if(target==="ancientCrystals")ancientCrystals=d[key];
      }
      Object.assign(food,d.food||{});Object.assign(boarBoss,d.boarBoss||{});Object.assign(chieftain,d.chieftain||{});Object.assign(bossReturn,d.bossReturn||{});Object.assign(caveReturn,d.caveReturn||{});
      const replace=(target,source)=>{if(Array.isArray(source))target.splice(0,target.length,...source.map(x=>({...x,loot:x.loot?{...x.loot}:undefined})));};
      replace(hobgoblins,d.hobgoblins);replace(bossSummons,d.bossSummons);replace(pigletPickups,d.pigletPickups);replace(boars,d.boars);replace(groveCaches,d.groveCaches);replace(crystalSpots,d.crystalSpots);replace(berrySpots,d.berrySpots);replace(caveFood,d.caveFood);replace(caveSupplyChests,d.caveSupplyChests);replace(blacksmithTools,d.blacksmithTools);
      (d.villagers||[]).forEach((v,i)=>{if(villagers[i])villagers[i].talkIndex=v.talkIndex||0;});
      if(d.traveler){traveler.x=d.traveler.x;traveler.y=d.traveler.y;traveler.talkIndex=d.traveler.talkIndex||0;}
      refreshStats();if(saveStatus)saveStatus.textContent="Save loaded";
      say("Welcome back! Your saved adventure has been restored.",220);return true;
    }catch(err){say("That save could not be loaded. It may be damaged.",200);return false;}
  }
  document.getElementById("save-game")?.addEventListener("click",()=>saveGame(false));
  document.getElementById("load-game")?.addEventListener("click",()=>loadGame());
  document.getElementById("new-game")?.addEventListener("click",()=>{if(window.confirm("Start a new adventure? This will replace the saved game on this device.")){try{localStorage.removeItem(SAVE_KEY);}catch(err){}window.location.reload();}});
  document.getElementById("delete-save")?.addEventListener("click",()=>{try{localStorage.removeItem(SAVE_KEY);if(saveStatus)saveStatus.textContent="No saved game";say("Saved game deleted from this device.",170);}catch(err){say("Could not delete the saved game.",170);}});
  try{
    if(localStorage.getItem(SAVE_KEY)){
      if(saveStatus)saveStatus.textContent="Existing save found · choose Load Game";
      autosaveEnabled=true;
    } else {
      autosaveEnabled=true;
      if(saveStatus)saveStatus.textContent=storageReady?"No save yet · autosave starts after you play":"Storage unavailable · use a browser that allows local storage";
    }
  }catch(err){autosaveEnabled=false;if(saveStatus)saveStatus.textContent="Storage unavailable · saves disabled";}
  window.addEventListener("pagehide",()=>{if(autosaveEnabled)saveGame(true);});
  setInterval(()=>{if(autosaveEnabled)saveGame(true);},10000);

  function say(text, duration=180) {
    messageEl.textContent = text;
    messageTimer = duration;
  }
  function rect(x,y,w,h,color) { ctx.fillStyle=color; ctx.fillRect(Math.round(x),Math.round(y),w,h); }
  // Richer original pixel-art scenery. Each tile is drawn from crisp color blocks.
  function drawTile(x,y,type) {
    const px=x*TILE, py=y*TILE;
    if(type===1) {
      rect(px,py,TILE,TILE,"#267ba0");
      rect(px,py+2,TILE,5,"#3197b8");
      rect(px+4,py+9,10,3,"#72d5d4");
      rect(px+19,py+18,8,3,"#54b9d0");
      rect(px+8,py+25,7,2,"#1d668e");
      if((x+y)%3===0) rect(px+22,py+5,4,2,"#9be7df");
      // Pebbled shoreline on the edge of water tiles.
      if(map[y-1]?.[x]===0 || map[y+1]?.[x]===0 || map[y]?.[x-1]===0 || map[y]?.[x+1]===0) {
        if(map[y-1]?.[x]===0) { rect(px,py,32,2,"#9bc66b"); rect(px+5,py+2,4,2,"#d2c18b"); }
      }
    } else if(type===2) {
      rect(px,py,TILE,TILE,"#bd9657");
      rect(px+2,py+3,28,25,"#d8b978");
      rect(px+4,py+7,7,3,"#e8cd91"); rect(px+19,py+20,8,3,"#a77c46");
      rect(px+13,py+13,3,2,"#c49e62");
      if((x+y)%2===0) {rect(px+1,py+1,4,2,"#e4c98d");rect(px+26,py+28,4,2,"#a77c46");}
      // Grass tufts along the path edges.
      if(map[y]?.[x-1]===0) {rect(px,py+24,3,5,"#4b9a48");rect(px+2,py+21,2,4,"#70b950");}
    } else {
      const shade=(x*7+y*11)%5;
      rect(px,py,TILE,TILE,shade===0?"#65ad54":"#58a34f");
      rect(px+2,py+3,28,26,"#62ad52");
      if((x*7+y*11)%4===0) {rect(px+8,py+9,3,3,"#a4d96b");rect(px+10,py+7,2,2,"#d7e98b");}
      if((x*3+y*5)%5===0) {rect(px+24,py+24,3,3,"#347e43");rect(px+22,py+22,2,2,"#418f48");}
      if((x+y)%7===0) {rect(px+4,py+22,2,4,"#438c48");rect(px+6,py+20,2,3,"#80c45a");}
    }
  }
  function drawTree(tx,ty) {
    const x=tx*TILE,y=ty*TILE;
    // Ground shadow and trunk.
    rect(x+4,y+25,25,5,"#397843"); rect(x+11,y+20,11,12,"#80502f");
    rect(x+13,y+19,7,12,"#a96b3c"); rect(x+15,y+23,3,7,"#68432e");
    // Layered canopy with highlights and dark pixel outline.
    rect(x+4,y+9,24,17,"#174f39"); rect(x+1,y+8,30,15,"#1f6942");
    rect(x+5,y+3,22,18,"#287d49"); rect(x+9,y,15,15,"#348f4d");
    rect(x+7,y+6,7,5,"#68b957"); rect(x+17,y+4,7,5,"#78c85b");
    rect(x+4,y+14,6,4,"#3d9a4b"); rect(x+21,y+13,6,4,"#4da44d");
    rect(x+12,y+3,4,3,"#a2d66a"); rect(x+23,y+8,3,3,"#9bd365");
    rect(x+7,y+20,5,3,"#23683f"); rect(x+20,y+20,5,3,"#1d5b3b");
  }
  function drawRock(tx,ty) {
    const x=tx*TILE,y=ty*TILE;
    rect(x+5,y+24,23,5,"#3e8046");
    rect(x+7,y+14,19,13,"#65716b"); rect(x+10,y+9,14,8,"#89958a");
    rect(x+14,y+7,8,5,"#aab2a1"); rect(x+10,y+16,5,3,"#c4c8ad");
    rect(x+21,y+17,4,6,"#59665f"); rect(x+8,y+23,6,2,"#4c5b55");
  }
  function drawFlower(x,y,color="#f7e7a0") {
    rect(x-1,y-1,3,3,"#f5d85d");
    rect(x-3,y-1,2,2,color); rect(x+2,y-1,2,2,color);
    rect(x-1,y-3,2,2,color); rect(x-1,y+2,2,2,color);
    rect(x,y+3,2,4,"#327d43");
  }
  function drawPerson(x,y,shirt,hat="#493e37",hero=false) {
    x=Math.round(x); y=Math.round(y);
    // Pixel shadow, boots, tunic, face, hair/hat and highlights.
    rect(x-8,y+10,16,4,"#326d42");
    rect(x-6,y+7,5,8,"#68432d"); rect(x+2,y+7,5,8,"#68432d");
    rect(x-6,y+9,4,3,"#a66a3b"); rect(x+3,y+9,4,3,"#a66a3b");
    rect(x-8,y-1,16,11,shirt); rect(x-6,y+1,12,7,hero?"#277c57":"#9b6339");
    if(hero) { rect(x-7,y-2,14,4,"#f0d04f"); rect(x-2,y+1,4,4,"#e5bb47"); }
    rect(x-6,y-10,12,10,"#e8b77d");
    rect(x-7,y-13,14,6,hat); rect(x-5,y-16,10,5,hat);
    rect(x-4,y-8,2,2,"#262c2a"); rect(x+3,y-8,2,2,"#262c2a");
    rect(x-2,y-4,4,1,"#b76f55");
    if(hero) {
      // Green cap, red scarf, small shield and steel sword.
      rect(x-7,y-17,14,3,"#367d42"); rect(x-5,y-19,10,3,"#54a64c");
      rect(x-7,y-1,14,3,"#c7463f"); rect(x+5,y+1,4,5,"#c7463f");
      rect(x-11,y+1,4,7,"#d9a63e"); rect(x-10,y+2,2,5,"#f5d56a");
      if(player.facing==="right") {rect(x+9,y-4,3,12,"#dce5df");rect(x+10,y-7,2,4,"#f8f3d6");}
      if(player.facing==="left") {rect(x-12,y-4,3,12,"#dce5df");rect(x-11,y-7,2,4,"#f8f3d6");}
      if(player.facing==="up") {rect(x+7,y-14,3,9,"#dce5df");rect(x+7,y-17,3,3,"#f8f3d6");}
      if(player.facing==="down") {rect(x+7,y+5,3,9,"#dce5df");rect(x+7,y+13,3,2,"#f8f3d6");}
    } else {
      rect(x-7,y-2,14,3,"#c98a43"); rect(x-2,y+1,4,5,"#79512f");
      rect(x+8,y-8,3,19,"#754b2f"); rect(x+7,y-11,5,3,"#b78a53");
      rect(x-4,y-17,8,3,"#ddd0b3");
    }
  }
  function blocked(nx,ny) {
    const r=7;
    if(nx-r<TILE || ny-r<TILE || nx+r>(COLS-1)*TILE || ny+r>(ROWS-1)*TILE) return true;
    const points=[[nx-r,ny-r],[nx+r,ny-r],[nx-r,ny+r],[nx+r,ny+r]];
    for(const [px,py] of points) if(!player.onRaft && map[Math.floor(py/TILE)]?.[Math.floor(px/TILE)]===1) return true;
    for(const [tx,ty] of [...trees,...rocks]) {
      const cx=tx*TILE+16, cy=ty*TILE+16;
      if(Math.abs(nx-cx)<19 && Math.abs(ny-cy)<19) return true;
    }
    // The eastern cliff face forms the map boundary beside the cave mouth.
    if(nx > 18*TILE-7) return true;
    for(const h of houses) {
      const left=h.x*TILE+3, top=h.y*TILE+9, right=left+58, bottom=top+53;
      if(nx+7>left && nx-7<right && ny+7>top && ny-7<bottom) return true;
    }
    return false;
  }
  function update() {
    let dx=0,dy=0;
    if(keys.has("ArrowLeft")||keys.has("a")) {dx--;player.facing="left";}
    if(keys.has("ArrowRight")||keys.has("d")) {dx++;player.facing="right";}
    if(keys.has("ArrowUp")||keys.has("w")) {dy--;player.facing="up";}
    if(keys.has("ArrowDown")||keys.has("s")) {dy++;player.facing="down";}
    if(dx&&dy){dx*=.707;dy*=.707;}
    const speed=player.onRaft?1.65:player.speed,nx=player.x+dx*speed,ny=player.y+dy*speed;
    if(inPigletHollow){const wall=(x,y)=>x<TILE+8||y<TILE+8||x>(COLS-1)*TILE-8||y>(ROWS-1)*TILE-8;if(!wall(nx,player.y))player.x=nx;if(!wall(player.x,ny))player.y=ny;pigletUpdate();if(attackTimer>0)attackTimer--;}
    else if(inBossArena){
      const wall=(x,y)=>x<TILE+8||y<TILE+8||x>(COLS-1)*TILE-8||y>(ROWS-1)*TILE-8;
      if(!wall(nx,player.y))player.x=nx;if(!wall(player.x,ny))player.y=ny;
      updateBossFight();
      for(const h of bossSummons){
        if(!h.alive)continue;
        const d=Math.hypot(player.x-h.x,player.y-h.y);
        if(d>25){const ex=player.x-h.x,ey=player.y-h.y,l=Math.max(1,Math.hypot(ex,ey));h.x+=ex/l*.62;h.y+=ey/l*.62;}
        else if(h.cool<=0){health=Math.max(0,health-1);h.cool=88;refreshStats();say("A summoned hobgoblin strikes! Keep moving!",115);if(health===0)recoverPlayer("The chieftain's guards drive you back. You recover at the arena entrance.");}
        if(h.cool>0)h.cool--;
      }
      if(attackTimer>0)attackTimer--;
    } else if(inCave){
      const wall=(x,y)=>x<TILE+8||y<TILE+8||x>(COLS-1)*TILE-8||y>(ROWS-1)*TILE-8;
      if(!wall(nx,player.y))player.x=nx;if(!wall(player.x,ny))player.y=ny;
      for(const h of hobgoblins){
        if(h.level!==caveLevel||!h.alive)continue;
        const d=Math.hypot(player.x-h.x,player.y-h.y);
        if(d>27){const ex=player.x-h.x,ey=player.y-h.y,l=Math.max(1,Math.hypot(ex,ey));h.x+=ex/l*(h.elite?.68:.52);h.y+=ey/l*(h.elite?.68:.52);}
        else if(h.cool<=0){health=Math.max(0,health-1);h.cool=h.elite?62:86;document.getElementById("health").textContent=health;say(h.elite?"An elite hobgoblin strikes hard! Keep moving!":"A hobgoblin hits you! Keep moving and fight back.",130);
          if(health===0){health=3;document.getElementById("health").textContent=health;player.x=3*TILE+16;player.y=7*TILE+16;say("You retreat to this level's entrance to recover. The cave guards are still here!",210);}}
        if(h.cool>0)h.cool--;
      }
      if(attackTimer>0)attackTimer--;
      for(const c of crystalSpots)if(!c.taken&&Math.hypot(player.x-(c.x*TILE+16),player.y-(c.y*TILE+16))<19){c.taken=true;ancientCrystals++;document.getElementById("crystals").textContent=ancientCrystals;say("Ancient Crystal collected! ("+ancientCrystals+") Save these for artifacts to come.",180);}
      if(caveLevel===2)for(const f of caveFood)if(!f.taken&&Math.hypot(player.x-(f.x*TILE+16),player.y-(f.y*TILE+16))<20){f.taken=true;food[f.type]++;refreshStats();say(`${foodLabel(f.type)} collected! Press H to eat healing food.`,170);}
      if(caveLevel===2&&villageLiberated&&toolsQuest==="accepted")for(const t of blacksmithTools)if(!t.taken&&Math.hypot(player.x-(t.x*TILE+16),player.y-(t.y*TILE+16))<22){t.taken=true;toolsFound++;say(`Bram's stolen tools found (${toolsFound}/3)!`,170);if(toolsFound===3)say("You found all three of Bram's tools! Return to Sunpetal Village.",240);}
    } else {
      if(!inBuilding){if(!blocked(nx,player.y))player.x=nx;if(!blocked(player.x,ny))player.y=ny;}
      for(const berry of berrySpots)if(!berry.taken&&Math.hypot(player.x-(berry.x*TILE+16),player.y-(berry.y*TILE+16))<18){
        berry.taken=true;berries++;document.getElementById("berries").textContent=berries;say("You found a golden berry! ("+berries+"/4)");
      }
    }
    if(messageTimer>0)messageTimer--;
    else {
      const nearby=[...villagers,{name:"Traveler",x:traveler.x,y:traveler.y}].some(n=>Math.hypot(player.x-n.x,player.y-n.y)<58);
      if(inPigletHollow){messageEl.textContent=pigletCave?"Ancient Grove cavern · "+pigletCrystals+" / 1,000 Ancient Crystals · J/Enter to attack":"Piglet Hollow · "+(bramSuppliesQuest==="accepted"?boarSupplies+"/3 supplies · walking stick "+(boarStickFound?"found":"missing"):"Meet Elder Puddle and explore the forest");}
      else if(inBossArena){
        if(!bossDefeated)messageEl.textContent=bossPhase===1?"Hobgoblin Chieftain — exploit the opening after his missed attacks!":"The Chieftain has retreated! Defeat the four summoned hobgoblins!";
        else if(heavyAxeAvailable)messageEl.textContent="The Chieftain has fallen! Press SPACE beside the Heavy Axe to claim it.";
        else messageEl.textContent="The arena exit is open. Press SPACE at the southern doorway to return.";
      }
      else if(inCave){
        const remaining=hobgoblins.filter(h=>h.level===caveLevel&&h.alive).length;
        if(remaining)messageEl.textContent="Level "+caveLevel+" — "+remaining+" hobgoblin(s) remain. Press J or Enter to fight.";
        else if(caveLevel<3)messageEl.textContent="Level clear! Find the glowing DOWN stairs and press SPACE.";
        else if(!raftRecovered)messageEl.textContent="The guards are defeated! Find Toby's raft and press SPACE beside it.";
        else messageEl.textContent=bossDefeated?"The hidden chamber is open. Find the passage on the eastern wall.":"Raft recovered! Find the hidden chamber in the eastern wall.";
      }
      else if(player.onRaft)messageEl.textContent="Sailing! Find a grassy shoreline and press SPACE to land.";
      else if(raft.unlocked&&raft.parked&&Math.hypot(player.x-raft.x,player.y-raft.y)<54)messageEl.textContent="Press SPACE to board the raft";
      else if(!hasSword&&Math.hypot(player.x-swordStone.x,player.y-swordStone.y)<58)messageEl.textContent="A sword is embedded in the stone. Press SPACE to pull it free.";
      else if(questState==="accepted"&&Math.hypot(player.x-(17*TILE+16),player.y-(6*TILE+16))<65)messageEl.textContent=hasSword?"Press SPACE to enter the cave":"Find the sword in the stone before entering.";
      else messageEl.textContent=nearby?"Press SPACE to talk":"Welcome to Sunpetal Village! Explore and say hello.";
    }
  }
  function recoverPlayer(message){health=3;refreshStats();player.x=10*TILE+16;player.y=12*TILE+16;say(message,220);}
  function updateBossFight(){
    if(bossDefeated)return;
    const dx=player.x-chieftain.x,dy=player.y-chieftain.y,d=Math.max(1,Math.hypot(dx,dy));
    if(bossVulnerable>0)bossVulnerable--;
    if(bossAttackTimer>0)bossAttackTimer--;
    if(bossWindup>0){
      bossWindup--;
      if(bossWindup===0){
        if(Math.hypot(player.x-chieftain.x,player.y-chieftain.y)<62){health=Math.max(0,health-1);refreshStats();say("The Chieftain's heavy axe crashes down!",125);if(health===0)recoverPlayer("The Chieftain knocks you back. You recover at the arena entrance.");}
        else {bossVulnerable=95;say("The Chieftain's axe slams into the floor! He's exposed — strike now!",150);}
        bossAttackTimer=90;
      }
      return;
    }
    if(bossPhase===1){
      if(bossCharge>0){chieftain.x+=dx/d*2.8;chieftain.y+=dy/d*2.8;bossCharge--;if(bossCharge===0){bossVulnerable=95;say("The Chieftain's charge misses! He's vulnerable!",150);}return;}
      if(bossAttackTimer<=0){if(d<112){bossWindup=28;say("The Chieftain raises his giant axe! Dodge the coming swing!",110);}else{bossCharge=24;say("The Chieftain lowers his shoulder and charges!",100);}}
      else if(d>48){chieftain.x+=dx/d*.38;chieftain.y+=dy/d*.38;}
    }else{
      // At half health the Chieftain withdraws to the rear of the chamber while his four guards engage.
      const retreatX=10*TILE+16,retreatY=3*TILE+16,rd=Math.hypot(retreatX-chieftain.x,retreatY-chieftain.y);
      if(rd>3){chieftain.x+=(retreatX-chieftain.x)/rd*.9;chieftain.y+=(retreatY-chieftain.y)/rd*.9;}
    }
  }
  function damageChieftain(){
    if(bossDefeated)return;
    if(bossPhase===1&&bossVulnerable<=0){say("The Chieftain's armor turns your strike aside. Wait for him to miss!",125);return;}
    const damage=hasHeavyAxe?4:1;
    bossHp=Math.max(0,bossHp-damage);
    say(hasHeavyAxe?"The Heavy Axe bites deep into the Chieftain's armor!":"You land a strike on the Chieftain!",110);
    if(bossPhase===1&&bossHp<=8){
      bossPhase=2;bossWindup=0;bossCharge=0;bossVulnerable=0;bossAttackTimer=0;
      for(let i=0;i<4;i++)bossSummons.push({x:(6+i*2.5)*TILE+16,y:(7+(i%2)*2)*TILE+16,hp:2,alive:true,cool:0});
      say("The Chieftain roars and summons four hobgoblins! He retreats to the far end of the chamber!",260);
    }
    if(bossHp===0){
      bossDefeated=true;bossSummons.forEach(h=>h.alive=false);heavyAxeAvailable=true;
      villageLiberated=true;toolsQuest="available";
      if(!bossRewardClaimed){ancientCrystals+=25;berries+=50;bossRewardClaimed=true;refreshStats();}
      say("The Hobgoblin Chieftain is defeated! Sunpetal Village is liberated! You earn 25 Ancient Crystals and 50 Golden Berries. A mighty axe remains!",340);
    }
  }
  function drawRaft(x,y) {
    // A small original wooden raft with rope lashings and a blue paddle.
    x=Math.round(x); y=Math.round(y);
    rect(x-17,y-8,34,20,"#68452d");
    rect(x-15,y-10,30,18,"#9b6538");
    rect(x-13,y-8,26,4,"#c58a4b");
    rect(x-13,y-1,26,3,"#7b4b2d");
    rect(x-10,y+5,20,3,"#c58a4b");
    rect(x-18,y-9,3,19,"#e0b76d");
    rect(x+15,y-9,3,19,"#e0b76d");
    rect(x+19,y-17,3,24,"#b9d9e4");
    rect(x+17,y-19,7,3,"#6e9fb0");
    rect(x-4,y-5,8,3,"#d8b16d");
  }
  function drawQuestMarker(x,y,mark="!") {
    const bob=Math.sin(Date.now()/180)*2;rect(x-7,y-34+bob,14,16,"#fff1bd");rect(x-6,y-33+bob,12,14,"#f3b52f");
    ctx.fillStyle="#63351e";ctx.font="bold 13px monospace";ctx.textAlign="center";ctx.fillText(mark,Math.round(x),Math.round(y-22+bob));
  }
  function drawHobgoblin(h) {
    const x=Math.round(h.x),y=Math.round(h.y);
    if(h.elite){rect(x-15,y+11,30,5,"#29232b");rect(x-14,y-8,28,22,"#574d61");rect(x-12,y-16,24,13,"#a17b4b");rect(x-15,y-19,9,7,"#d4b46b");rect(x+6,y-19,9,7,"#d4b46b");rect(x-10,y-7,20,16,"#6e8b46");rect(x-5,y-12,3,3,"#ffcf63");rect(x+3,y-12,3,3,"#ffcf63");rect(x-7,y-2,14,4,"#6b292d");rect(x-17,y+1,6,12,"#6d593f");rect(x+11,y+1,6,12,"#6d593f");rect(x-11,y+13,8,5,"#392c2a");rect(x+3,y+13,8,5,"#392c2a");
      for(let i=0;i<h.maxHp;i++)rect(x-12+i*7,y-27,5,3,i<h.hp?"#ffb34e":"#514b52");
    }else{rect(x-10,y+10,20,4,"#292b2d");rect(x-9,y-4,18,16,"#557d3c");rect(x-7,y-12,14,10,"#7c9b4d");rect(x-8,y-15,5,5,"#d9d2a1");rect(x+3,y-15,5,5,"#d9d2a1");rect(x-4,y-8,3,3,"#302b25");rect(x+3,y-8,3,3,"#302b25");rect(x-6,y-1,12,3,"#a84e3b");rect(x-12,y+1,4,10,"#557d3c");rect(x+8,y+1,4,10,"#557d3c");rect(x-8,y+11,6,5,"#49342b");rect(x+2,y+11,6,5,"#49342b");for(let i=0;i<h.maxHp;i++)rect(x-7+i*9,y-23,6,3,i<h.hp?"#e65d4f":"#514b52");}
  }
  function drawChieftain(){
    const x=Math.round(chieftain.x),y=Math.round(chieftain.y);
    rect(x-21,y+15,42,6,"#211f29");rect(x-18,y-12,36,29,"#514454");
    rect(x-15,y-25,30,18,"#9b7047");rect(x-20,y-29,12,9,"#d8b96e");rect(x+8,y-29,12,9,"#d8b96e");
    rect(x-13,y-10,26,18,"#718a45");rect(x-8,y-18,5,4,"#ffcf62");rect(x+3,y-18,5,4,"#ffcf62");
    rect(x-10,y-1,20,5,"#592c31");rect(x+17,y-22,7,37,"#77502e");rect(x+14,y-29,13,13,"#a7aeb0");rect(x+17,y-34,7,8,"#e0e6dc");
    for(let i=0;i<16;i++)rect(x-23+i*3,y-42,2,4,i<bossHp?"#e75b4e":"#493b43");
  }
  function drawBossArena(){
    for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){rect(x*TILE,y*TILE,TILE,TILE,(x+y)%2?"#343044":"#40394e");rect(x*TILE+5,y*TILE+6,5,4,"#75648a");if((x*5+y*3)%8===0)rect(x*TILE+22,y*TILE+22,5,3,"#252638");}
    for(let x=0;x<COLS;x++){rect(x*TILE,0,TILE,TILE,"#1e1c2b");rect(x*TILE,(ROWS-1)*TILE,TILE,TILE,"#1e1c2b");}
    for(let y=0;y<ROWS;y++){rect(0,y*TILE,TILE,TILE,"#1e1c2b");rect((COLS-1)*TILE,y*TILE,TILE,TILE,"#1e1c2b");}
    // Ancient crystal clusters frame the hidden boss chamber.
    for(const [x,y] of [[3,3],[16,3],[3,11],[16,11]]){rect(x*TILE+8,y*TILE+13,16,5,"#202432");rect(x*TILE+10,y*TILE+2,12,14,"#3ab8d0");rect(x*TILE+13,y*TILE-3,6,9,"#b5ffff");rect(x*TILE+15,y*TILE+4,3,9,"#247d9f");}
    rect(8*TILE,2*TILE,4*TILE,2,"#a68a58");rect(8*TILE,2*TILE+5,4*TILE,3,"#5b4a45");
    // The sealed entrance is visibly barred until the Chieftain falls.
    rect(9*TILE+2,14*TILE-8,2*TILE-4,8,bossDefeated?"#5b4a45":"#171923");
    if(!bossDefeated){for(let i=0;i<5;i++)rect(9*TILE+7+i*11,14*TILE-21,4,14,"#a98a55");}
    else {rect(9*TILE+10,14*TILE-18,44,10,"#c8a56b");rect(9*TILE+17,14*TILE-24,30,6,"#f0d59a");}
    ctx.fillStyle="#f3dfb2";ctx.font="bold 12px monospace";ctx.textAlign="center";ctx.fillText("HOBGOBLIN CHIEFTAIN",10*TILE,24);
    if(!bossDefeated){drawChieftain();bossSummons.forEach(h=>{if(h.alive)drawHobgoblin({...h,elite:false,maxHp:2,hp:2});});}
    else if(heavyAxeAvailable){const x=10*TILE+16,y=7*TILE+16;rect(x-3,y-18,6,33,"#8b633c");rect(x-15,y-23,30,9,"#aeb7b6");rect(x-17,y-26,7,15,"#d3d8d0");rect(x+10,y-26,7,15,"#d3d8d0");rect(x-4,y-19,8,4,"#e8d58c");}
    if(bossPhase===1&&!bossDefeated){ctx.fillStyle="#f3dfb2";ctx.font="10px monospace";ctx.fillText("PHASE 1",10*TILE,55);}
    if(bossPhase===2&&!bossDefeated){ctx.fillStyle="#ffbd80";ctx.font="10px monospace";ctx.fillText("PHASE 2 — THE GUARDS",10*TILE,55);}
    if(attackTimer>0){ctx.strokeStyle="#fff0a6";ctx.lineWidth=4;ctx.beginPath();ctx.arc(player.x,player.y,hasHeavyAxe?35:27,-.8,.8);ctx.stroke();}
    drawPerson(player.x,player.y,"#277c57","#367d42",true);
    if(!bossDefeated){rect(170,448,300,9,"#201d2b");rect(172,450,296*(bossHp/16),5,"#c94f4b");}
    else if(heavyAxeAvailable){ctx.fillStyle="#fff0a6";ctx.font="10px monospace";ctx.fillText("HEAVY AXE",10*TILE,8*TILE+4);}
  }
  function drawCave() {
    const palettes=[["#514b52","#5b5358","#292b35","#8b755d"],["#394b50","#40585a","#202e37","#78a39b"],["#34364c","#45415e","#1d2037","#9a86b7"]];
    const pal=palettes[caveLevel-1];
    for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){rect(x*TILE,y*TILE,TILE,TILE,(x+y)%2?pal[0]:pal[1]);rect(x*TILE+4,y*TILE+5,5,4,pal[3]);if((x*3+y*5+caveLevel)%7===0)rect(x*TILE+21,y*TILE+20,4,3,"#252a32");}
    for(let x=0;x<COLS;x++){rect(x*TILE,0,TILE,TILE,pal[2]);rect(x*TILE,(ROWS-1)*TILE,TILE,TILE,pal[2]);}
    for(let y=0;y<ROWS;y++){rect(0,y*TILE,TILE,TILE,pal[2]);rect((COLS-1)*TILE,y*TILE,TILE,TILE,pal[2]);}
    const stair=(tx,ty,down)=>{const x=tx*TILE,y=ty*TILE;rect(x+3,y+5,26,23,"#252630");for(let i=0;i<4;i++)rect(x+5+i*5,y+7+i*4,20-i*3,3,down?"#c39a63":"#9db4a4");rect(x+5,y+25,22,3,"#d7bd8a");};
    stair(2,7,false);if(caveLevel<3)stair(16,7,true);
    ctx.fillStyle="#f3dfb2";ctx.font="bold 12px monospace";ctx.textAlign="center";ctx.fillText("CAVE LEVEL "+caveLevel,10*TILE,24);ctx.font="10px monospace";ctx.fillText(caveLevel===1?"THE UPPER TUNNELS":caveLevel===2?"THE CRYSTAL GROTTO":"THE DEEP HALL",10*TILE,39);
    ctx.fillStyle="#d9e6c7";ctx.fillText("UP",2*TILE+16,7*TILE-4);if(caveLevel<3)ctx.fillText("DOWN",16*TILE+16,7*TILE-4);
    for(const chest of caveSupplyChests)if(chest.level===caveLevel)drawSupplyChest(chest.x*TILE+16,chest.y*TILE+16,chest.opened);
    if(caveLevel===2){
      for(const f of caveFood)if(!f.taken){const x=f.x*TILE+16,y=f.y*TILE+16;drawFood(f.type,x,y);}
      if(villageLiberated&&toolsQuest==="accepted")for(const t of blacksmithTools)if(!t.taken)drawToolPickup(t.x*TILE+16,t.y*TILE+16);
      for(const c of crystalSpots)if(!c.taken){const x=c.x*TILE+16,y=c.y*TILE+16;rect(x-7,y+5,14,4,"#252a32");rect(x-5,y-7,10,13,"#4bd6e8");rect(x-3,y-12,6,7,"#a4f5f4");rect(x-2,y-5,3,8,"#247eae");rect(x+4,y-4,2,4,"#e0ffff");}}
    hobgoblins.forEach(h=>{if(h.level===caveLevel&&h.alive)drawHobgoblin(h);});
    if(caveLevel===3){drawRaft(15*TILE+16,7*TILE+16);if(raftRecovered){rect(14*TILE+3,6*TILE+2,62,12,"#253c36");ctx.fillStyle="#e7e7b8";ctx.font="9px monospace";ctx.fillText("RAFT FOUND!",15*TILE+16,6*TILE+11);}if(aliveDeepHallGuards()===0){rect(17*TILE+3,6*TILE+3,26,26,"#171923");rect(17*TILE+8,6*TILE+7,16,20,"#3a2b49");ctx.fillStyle="#d9c0ff";ctx.font="9px monospace";ctx.fillText("SECRET",17*TILE+16,6*TILE-2);}}
    drawPerson(player.x,player.y,"#277c57","#367d42",true);
    if(attackTimer>0){ctx.strokeStyle="#fff0a6";ctx.lineWidth=4;ctx.beginPath();ctx.arc(player.x,player.y,27,-.8,.8);ctx.stroke();}
  }
    function drawEasternCaveCliff() {
    const wallX=18*TILE;
    // Tall, layered cliff face at the far eastern border.
    for(let ty=2;ty<=11;ty++) {
      const y=ty*TILE;
      rect(wallX,y,TILE,TILE,"#514d50");
      rect(wallX+4,y+3,24,27,"#77736c");
      rect(wallX+7,y+6,17,18,"#898579");
      rect(wallX+2,y+23,12,5,"#625e5a");
      if(ty%2===0) rect(wallX+19,y+4,9,5,"#a19a87");
      else rect(wallX+16,y+21,12,5,"#4a484b");
    }
    // Broken rock shoulders frame a broad, shadow-filled opening.
    const cx=17*TILE+16, cy=6*TILE+16;
    rect(cx-27,cy-66,54,132,"#3f3c42");
    rect(cx-23,cy-60,46,120,"#746c67");
    rect(cx-19,cy-55,38,110,"#302d36");
    rect(cx-15,cy-48,30,96,"#171923");
    rect(cx-11,cy-39,22,78,"#090d18");
    // Inner depth gradients and distant glimmering rock shelves.
    rect(cx-7,cy-31,14,62,"#111b2b");
    rect(cx-4,cy-22,8,44,"#17263a");
    rect(cx-2,cy-13,4,26,"#203247");
    rect(cx-24,cy-57,8,13,"#a39a85");
    rect(cx+16,cy-49,7,12,"#b0a58d");
    rect(cx-25,cy+39,9,10,"#5a5654");
    rect(cx+16,cy+35,9,13,"#625d59");
    // Jagged stone lip and scattered boulders at the base.
    rect(cx-30,cy-68,14,7,"#938b7b");
    rect(cx+16,cy-64,15,8,"#8a8275");
    rect(cx-29,cy+62,18,8,"#6e6a63");
    rect(cx+12,cy+59,20,10,"#777166");
    rect(cx-23,cy+67,10,4,"#a49a86");
    // A few tiny highlights suggest the passage continues much farther inward.
    rect(cx-5,cy-18,2,2,"#7f9aa0");
    rect(cx+5,cy+11,2,2,"#617e8b");
  }
  function drawSwordStone() {
    const x=swordStone.x,y=swordStone.y;
    // A broad stone plinth with a sword embedded upright in its crown.
    rect(x-19,y+12,38,8,"#4c4d50");
    rect(x-16,y+3,32,12,"#777b7c");
    rect(x-13,y-7,26,14,"#929697");
    rect(x-9,y-14,18,10,"#a9ada9");
    rect(x-5,y-17,10,5,"#c0c2b9");
    // Blade, crossguard, grip and pommel.
    rect(x-2,y-38,4,23,"#d9e5e5");
    rect(x-1,y-35,2,17,"#ffffff");
    rect(x-7,y-17,14,3,"#d7a94e");
    rect(x-2,y-14,4,9,"#70452f");
    rect(x-3,y-7,6,3,"#e6c46a");
    // A small glint makes the sword easy to spot.
    rect(x+8,y-32,3,3,"#fff3a6");
  }
  function draw() {
    if(inPigletHollow){drawPiglet();return;}
    if(inBossArena){drawBossArena();return;}
    if(inCave){drawCave();return;}
    if(inBuilding){drawBuildingInterior();return;}
    for(let y=0;y<ROWS;y++) for(let x=0;x<COLS;x++) drawTile(x,y,map[y][x]);
    // Decorative flowers and grass tufts add texture without obscuring paths.
    for(let i=0;i<54;i++) {
      const x=(i*83+27)%620+10, y=(i*47+19)%450+10;
      if(map[Math.floor(y/TILE)]?.[Math.floor(x/TILE)]===0) {
        if(i%3===0) drawFlower(x,y,i%2?"#fff0b1":"#f3b2a5");
        else {rect(x,y,2,5,"#347f43");rect(x+2,y-2,2,4,"#82c65b");}
      }
    }
    if(villageLiberated)drawLiberatedVillage();
    trees.forEach(([x,y])=>drawTree(x,y));
    rocks.forEach(([x,y])=>drawRock(x,y));
    drawSwordStone();
    // The old square tree only appears once Sunpetal has been liberated.
    if(villageLiberated)drawDyingVillageTree();
    houses.forEach(h=>{if(!villageLiberated || h.shop || h.sign==="VILLAGE HALL")drawHouse(h);});
    // Massive eastern cliff and deep cave mouth. The rock wall runs to the map edge,
    // making the entrance feel like a passage into a much larger underground world.
    drawEasternCaveCliff();
    // Highly visible Piglet Hollow gateway: the entrance is deliberately obvious
    // and its interaction zone is broad enough to be easy to reach.
    const gateX=10*TILE+16, gateY=3*TILE+16;
    rect(gateX-43,gateY+24,86,9,"#397843");
    rect(gateX-35,gateY-39,10,68,"#70513b");
    rect(gateX+25,gateY-39,10,68,"#70513b");
    rect(gateX-39,gateY-45,78,12,"#b78b50");
    rect(gateX-28,gateY-33,56,55,"#263d35");
    rect(gateX-22,gateY-28,44,49,"#142b2b");
    rect(gateX-16,gateY-22,32,43,"#214a3c");
    rect(gateX-10,gateY-15,20,36,"#34765a");
    rect(gateX-4,gateY-8,8,29,"#79bd70");
    rect(gateX-45,gateY+30,90,4,"#d7c18a");
    ctx.fillStyle="#fff0b4";ctx.font="bold 10px monospace";ctx.textAlign="center";
    ctx.fillText("PIGLET HOLLOW",gateX,gateY-55);
    ctx.fillStyle="#f2dfb4";ctx.font="9px monospace";
    ctx.fillText("FOREST GATE",gateX,gateY+45);
    if(Math.hypot(player.x-gateX,player.y-gateY)<130){
      ctx.fillStyle="#fff6c9";ctx.font="bold 11px monospace";
      ctx.fillText("PRESS SPACE TO ENTER",gateX,gateY+68);
    }
    if(questState!=="available"){
      const cx=17*TILE+16,cy=6*TILE+16;
      ctx.fillStyle="#f2dfb4";ctx.font="bold 10px monospace";ctx.textAlign="center";
      ctx.fillText("CAVE",cx,cy-43);
    }
    if(raft.unlocked&&raft.parked)drawRaft(raft.x,raft.y);else if(player.onRaft)drawRaft(player.x,player.y);
    berrySpots.forEach(b=>{
      if(!b.taken) {
        const x=b.x*TILE+16,y=b.y*TILE+16;
        rect(x-5,y-3,10,9,"#c77b25"); rect(x-4,y-5,8,8,"#f6b52e");
        rect(x-2,y-6,4,4,"#ffe878"); rect(x+3,y-10,3,4,"#388c45");
        rect(x-1,y-2,2,3,"#fff0a0");
      }
    });
    // Draw villagers and the traveler in depth order around the player.
    const people=[...villagers.map(n=>({...n,traveler:false})),{x:traveler.x,y:traveler.y,name:"Traveler",shirt:"#b77b43",hat:"#ddd0b3",traveler:true}]
      .sort((a,b)=>a.y-b.y);
    const actors=[...people.map(n=>({y:n.y,draw:()=>drawPerson(n.x,n.y,n.shirt,n.hat,false)})),{y:player.y,draw:()=>drawPerson(player.x,player.y,"#277c57","#367d42",true)}].sort((a,b)=>a.y-b.y);
    actors.forEach(a=>a.draw());
    const toby=villagers.find(n=>n.name==="Toby the Trader");
    if(questState==="available"||questState==="raft_found")drawQuestMarker(toby.x,toby.y,"!");
    else if(questState==="accepted")drawQuestMarker(toby.x,toby.y,"?");
    if(villageLiberated&&toolsQuest==="available"){const bram=villagers.find(n=>n.name==="Bram the Blacksmith");drawQuestMarker(bram.x,bram.y,"!");}
    if(villageLiberated&&toolsQuest==="accepted"){const bram=villagers.find(n=>n.name==="Bram the Blacksmith");drawQuestMarker(bram.x,bram.y,"?");}
  }

  // PIGLET HOLLOW: Forest Entrance, Bramblepath, Little Snout Village,
  // Boarhide Camp and the Ancient Grove.
  const pigletStart={x:2*TILE+16,y:7*TILE+16};
  const pigletNpcs=[{name:"Elder Puddle",x:4*TILE+16,y:8*TILE+16,color:"#729b75"},{name:"Bram the Scout",x:8*TILE+16,y:7*TILE+16,color:"#a9784b"},{name:"Penny the Smith",x:5*TILE+16,y:12*TILE+16,color:"#d28b55"},{name:"Gronk",x:14*TILE+16,y:12*TILE+16,color:"#748c9b"}];
  const pigletPickups=[{x:5*TILE+16,y:5*TILE+16,kind:"supply",taken:false},{x:8*TILE+16,y:10*TILE+16,kind:"supply",taken:false},{x:13*TILE+16,y:5*TILE+16,kind:"supply",taken:false},{x:6*TILE+16,y:12*TILE+16,kind:"stick",taken:false}];
  const boars=[{x:7*TILE+16,y:4*TILE+16,hp:2,max:2,cool:0,kind:"grunt",alive:true},{x:11*TILE+16,y:8*TILE+16,hp:3,max:3,cool:0,kind:"guard",alive:true},{x:15*TILE+16,y:10*TILE+16,hp:4,max:4,cool:0,kind:"brute",alive:true},{x:16*TILE+16,y:5*TILE+16,hp:3,max:3,cool:0,kind:"archer",alive:true}];
  const groveCaches=Array.from({length:10},(_,i)=>({x:[3,6,9,12,15,4,7,10,13,16][i],y:i<5?3:10,taken:false}));
  const boarBoss={x:10*TILE+16,y:4*TILE+16,hp:20,max:20,cool:0,windup:0};
  function drawBoar(e){const x=e.x,y=e.y;const c=e.kind==="brute"?"#854936":e.kind==="guard"?"#9b5a3c":"#b8754d";rect(x-11,y-7,22,15,c);rect(x-8,y-13,16,8,c);rect(x-11,y-15,5,7,"#6f392f");rect(x+6,y-15,5,7,"#6f392f");rect(x-7,y-5,3,3,"#fff0bd");rect(x+4,y-5,3,3,"#fff0bd");rect(x-4,y+1,8,4,"#dca27a");rect(x-8,y+7,5,5,"#4a3029");rect(x+3,y+7,5,5,"#4a3029");rect(x-11,y-23,22,3,"#30242a");rect(x-10,y-22,20*(e.hp/e.max),1,"#d74b45");}
  function drawPiglet(){
    const cave=pigletCave, camp=pigletCamp, base=cave?"#3e4b4a":camp?"#806c50":"#4b8049";
    for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){rect(x*TILE,y*TILE,TILE,TILE,(x+y)%2?base:(cave?"#485653":camp?"#927b5b":"#54884d"));}
    for(let x=0;x<COLS;x++){rect(x*TILE,0,TILE,TILE,"#283b32");rect(x*TILE,14*TILE,TILE,TILE,"#283b32");}for(let y=0;y<ROWS;y++){rect(0,y*TILE,TILE,TILE,"#283b32");rect(19*TILE,y*TILE,TILE,TILE,"#283b32");}
    ctx.textAlign="center";ctx.fillStyle="#fff0c9";ctx.font="bold 13px monospace";
    if(cave){ctx.fillText("THE ANCIENT GROVE — CRYSTAL CAVERN",320,25);for(const c of groveCaches)if(!c.taken){let x=c.x*TILE+16,y=c.y*TILE+16;rect(x-7,y+5,14,4,"#202b31");rect(x-5,y-8,10,14,"#45cde0");rect(x-2,y-15,5,9,"#c5ffff");}if(!boarChieftainDefeated){drawBoar({...boarBoss,kind:"brute",max:boarBoss.max});rect(180,445,280,9,"#201d2b");rect(182,447,276*(boarBoss.hp/boarBoss.max),5,"#d44d42");}ctx.font="10px monospace";ctx.fillText("Crystal caches: "+pigletCrystals+" / 1,000",320,44);}
    else if(camp){ctx.fillText(pigletLiberated?"BRISTLEBROOK VILLAGE":"BOARHIDE CAMP",320,24);if(pigletLiberated){for(const [x,y,col,roof] of [[3,3,"#d4b17a","#a65c46"],[8,3,"#c8a0d4","#76518e"],[13,3,"#e2c17b","#477caa"],[3,10,"#d98d55","#a94338"],[13,10,"#b9c88b","#537a4b"]])drawHouse({x,y,wall:col,roof,door:"#68412f"});for(let i=0;i<9;i++){let x=65+i*65;rect(x,8*TILE,2,20,"#75492e");rect(x+2,8*TILE,15,7,["#d94f55","#f1c64e","#4f9cc0","#7cb95a"][i%4]);}}else{for(let i=0;i<4;i++){let x=(3+i*4)*TILE;rect(x,4*TILE,78,58,"#554638");rect(x+5,4*TILE+5,68,48,"#786044");rect(x+12,4*TILE-4,55,12,"#3e3430");}ctx.font="10px monospace";ctx.fillText("OCCUPIED BY BOAR WARRIORS",320,330);}drawPerson(pigletNpcs[2].x,pigletNpcs[2].y,pigletNpcs[2].color,"#5c4636",false);drawPerson(pigletNpcs[3].x,pigletNpcs[3].y,pigletNpcs[3].color,"#5c4636",false);}
    else{rect(2*TILE,6*TILE,16*TILE,2*TILE,"#987447");rect(2*TILE,6*TILE+5,16*TILE,5,"#b78b50");for(const [x,y] of [[2,2],[4,4],[6,2],[11,3],[15,3],[3,12],[9,12],[17,11],[17,4]])drawTree(x,y);ctx.fillText("LITTLE SNOUT VILLAGE",5*TILE,55);ctx.fillText("BRAMBLEPATH",10*TILE,4*TILE);ctx.fillText("BOARHIDE CAMP",16*TILE,8*TILE);ctx.fillText("ANCIENT GROVE",10*TILE,2*TILE+5);drawHouse({x:3,y:3,wall:"#d4b17a",roof:"#a65c46",door:"#68412f"});drawHouse({x:8,y:3,wall:"#c8a0d4",roof:"#76518e",door:"#68412f"});pigletNpcs.slice(0,2).forEach(n=>drawPerson(n.x,n.y,n.color,"#5c4636",false));boars.forEach(e=>{if(e.alive)drawBoar(e);});if(bramSuppliesQuest==="accepted")for(const it of pigletPickups)if(!it.taken)drawFood(it.kind==="stick"?"bread":"apple",it.x,it.y);}
    drawPerson(player.x,player.y,"#277c57","#367d42",true);
  }
  function pigletUpdate(){
    if(pigletCave){if(!boarChieftainDefeated){const dx=player.x-boarBoss.x,dy=player.y-boarBoss.y,d=Math.max(1,Math.hypot(dx,dy));if(boarBoss.cool>0)boarBoss.cool--;if(boarBoss.windup>0){boarBoss.windup--;if(!boarBoss.windup){if(d<65){health=Math.max(0,health-1);refreshStats();say("The Boar Chieftain's tusk charge catches you!",130);if(!health){health=3;player.x=10*TILE+16;player.y=12*TILE+16;}}else say("The Chieftain crashes into the cavern wall — strike now!",150);boarBoss.cool=85;}}else if(!boarBoss.cool)boarBoss.windup=24;else if(d>45){boarBoss.x+=dx/d*.45;boarBoss.y+=dy/d*.45;}}for(const c of groveCaches)if(!c.taken&&Math.hypot(player.x-(c.x*TILE+16),player.y-(c.y*TILE+16))<20){c.taken=true;ancientCrystals+=100;pigletCrystals+=100;refreshStats();say("Ancient Crystal cache collected! +100 ("+pigletCrystals+" / 1,000)",160);}return;}
    if(pigletCamp)return;
    for(const e of boars){if(!e.alive)continue;const d=Math.hypot(player.x-e.x,player.y-e.y);if(d>28){e.x+=(player.x-e.x)/d*.42;e.y+=(player.y-e.y)/d*.42;}else if(!e.cool){health=Math.max(0,health-1);e.cool=90;refreshStats();say("A boar warrior rams you! Keep moving!",120);if(!health){health=3;player.x=pigletStart.x;player.y=pigletStart.y;}}if(e.cool)e.cool--;}
    if(bramSuppliesQuest==="accepted")for(const it of pigletPickups)if(!it.taken&&Math.hypot(player.x-it.x,player.y-it.y)<22){it.taken=true;if(it.kind==="stick"){boarStickFound=true;say("Bram's walking stick recovered!",150);}else{boarSupplies++;say("Stolen supplies recovered ("+boarSupplies+" / 3).",150);}}if(boarSupplies===3&&boarStickFound&&bramSuppliesQuest==="accepted")bramSuppliesQuest="return";
  }
  function pigletInteract(){
    if(pigletCave){if(player.y>12*TILE){pigletCave=false;player.x=10*TILE+16;player.y=3*TILE+16;say("You leave the Ancient Grove cavern.",160);}else say("Explore the cavern, gather all ten crystal caches and watch the Chieftain's tusk charge.",180);return;}
    if(pigletCamp){if(Math.hypot(player.x-pigletNpcs[3].x,player.y-pigletNpcs[3].y)<65){if(pigletLiberated&&!gronkHammerClaimed){gronkHammerClaimed=true;refreshStats();say("Gronk: Take my powerful two-handed war hammer. You've earned it!",240);}else say("Gronk: A two-handed war hammer is the strongest weapon I can forge.",180);return;}if(Math.hypot(player.x-pigletNpcs[2].x,player.y-pigletNpcs[2].y)<65){say(pigletLiberated?"Penny: My forge is open! I can help with future weapon upgrades.":"Penny: Free us from the Chieftain and I'll reopen my forge.",180);return;}if(player.y<3*TILE){pigletCamp=false;player.x=16*TILE+16;player.y=9*TILE+16;return;}say(pigletLiberated?"Bristlebrook Village is rebuilding with homes and shops.":"Find the Ancient Grove and defeat the Boar Chieftain.",180);return;}
    if(Math.hypot(player.x-pigletNpcs[0].x,player.y-pigletNpcs[0].y)<65){puddleMet=true;say("Elder Puddle: Welcome to Little Snout Village. Hostile boar warriors have divided Piglet Hollow. Help reunite the forest and free our neighbors!",260);return;}
    if(Math.hypot(player.x-pigletNpcs[1].x,player.y-pigletNpcs[1].y)<65){if(!puddleMet){say("Bram: Please speak with Elder Puddle first.");return;}if(bramSuppliesQuest==="locked"){bramSuppliesQuest="accepted";say("Bram: The boar warriors stole our food supplies and my walking stick. Recover the three supply bundles and my stick from Bramblepath!",260);}else if(bramSuppliesQuest==="accepted")say("Bram: Three supply bundles and my walking stick are missing. Keep searching Bramblepath.",180);else if(bramSuppliesQuest==="return"){bramSuppliesQuest="complete";groveUnlocked=true;berries+=15;food.bread+=2;refreshStats();say("Bram: You brought everything back! The route to Boarhide Camp is open. Take 15 Golden Berries and two Bread.",240);}else say("Bram: Thank you for helping Little Snout Village.",160);return;}
    if(Math.hypot(player.x-(16*TILE+16),player.y-(9*TILE+16))<75){if(bramSuppliesQuest!=="complete"){say("The Boarhide Camp gate is barred. Complete Bram's supplies and walking-stick errand first.",200);return;}pigletCamp=true;campEntered=true;player.x=10*TILE+16;player.y=12*TILE+16;say("You infiltrate Boarhide Camp. The Ancient Grove lies beyond the camp.",220);return;}
    if(Math.hypot(player.x-(10*TILE+16),player.y-(2*TILE+16))<75){if(!groveUnlocked){say("The Ancient Grove is sealed. Help Bram recover the stolen supplies and walking stick.",190);return;}pigletCave=true;player.x=10*TILE+16;player.y=12*TILE+16;say("You enter the Ancient Grove cavern. Ten crystal caches contain 1,000 Ancient Crystals in total!",240);return;}
    if(Math.hypot(player.x-pigletStart.x,player.y-pigletStart.y)<75){inPigletHollow=false;player.x=10*TILE+48;player.y=2*TILE+16;say("You return to the Sunpetal region.",170);return;}
    say("Explore Little Snout Village, Bramblepath, Boarhide Camp and the Ancient Grove.",180);
  }
  function pigletAttack(){if(attackTimer>0)return;attackTimer=18;if(pigletCave){if(boarChieftainDefeated)return;if(Math.hypot(player.x-boarBoss.x,player.y-boarBoss.y)<70){if(boarBoss.windup>0){boarBoss.hp=Math.max(0,boarBoss.hp-(gronkHammerClaimed?4:hasHeavyAxe?3:1));boarBoss.windup=0;say("You strike the Boar Chieftain while he is exposed!",120);}else say("Dodge the tusk charge, then strike while he is exposed!",150);if(!boarBoss.hp){boarChieftainDefeated=true;pigletLiberated=true;forestArtifactFound=true;ancientCrystals+=25;berries+=50;food.goldenApple++;refreshStats();say("The Boar Chieftain is defeated! Boarhide Camp becomes Bristlebrook Village. You receive 25 Ancient Crystals, 50 Golden Berries and a Golden Apple!",300);}}else say("Move closer to the Boar Chieftain.",100);return;}const e=boars.filter(b=>b.alive&&Math.hypot(player.x-b.x,player.y-b.y)<60).sort((a,b)=>Math.hypot(player.x-a.x,player.y-a.y)-Math.hypot(player.x-b.x,player.y-b.y))[0];if(e){e.hp-=gronkHammerClaimed?4:hasHeavyAxe?2:1;if(e.hp<=0){e.alive=false;say("Boar "+e.kind+" defeated!",130);}else say("You hit the boar warrior!",100);}else say("Move closer to a boar warrior to strike.",100);}

  function foodLabel(type){return ({apple:"Apple",bread:"Bread",meat:"Cooked Meat",goldenApple:"Golden Apple"})[type]||type;}
  function drawSupplyChest(x,y,opened){
    // Chunky wooden chest with bright brass bands, readable against every cave palette.
    rect(x-12,y-7,24,16,"#684329");
    rect(x-10,y-10,20,7,opened?"#76502f":"#a66a37");
    rect(x-12,y-7,24,3,"#c28a49");
    rect(x-10,y+2,20,3,"#9a5d30");
    rect(x-3,y-5,6,9,"#e9c66b");
    rect(x-1,y-2,2,4,"#76502f");
    if(opened){rect(x-9,y-16,18,5,"#6b482d");rect(x-7,y-18,14,3,"#c28a49");}
    else {rect(x-9,y-13,18,4,"#bd8042");rect(x-7,y-14,14,2,"#e0b565");}
  }
  function drawFood(type,x,y){
    if(type==="apple"){rect(x-7,y-5,14,13,"#bd3d35");rect(x-5,y-8,10,4,"#e85b43");rect(x+1,y-11,3,5,"#6c4b2e");rect(x+3,y-10,6,3,"#6eb34c");}
    else if(type==="bread"){rect(x-9,y-5,18,12,"#a96b35");rect(x-7,y-8,14,7,"#d69b50");rect(x-4,y-5,2,3,"#f0cf8b");rect(x+3,y-4,2,3,"#f0cf8b");}
    else if(type==="meat"){rect(x-8,y-5,14,11,"#a9433f");rect(x-5,y-8,9,6,"#d46a55");rect(x+5,y-2,7,5,"#ead9b9");rect(x+8,y-3,3,7,"#fff0d2");}
    else {drawFood("apple",x,y);rect(x-8,y-7,16,15,"#f3c94c");rect(x-5,y-5,10,11,"#ffdf65");rect(x+1,y-11,3,5,"#6c4b2e");}
  }
  function drawToolPickup(x,y){rect(x-8,y-3,16,6,"#a9b5b7");rect(x-2,y-7,4,14,"#805331");rect(x-9,y-7,5,5,"#d6dfe0");rect(x+4,y+2,5,5,"#d6dfe0");}
  function drawDyingVillageTree(){const x=10*TILE+16,y=4*TILE+16;rect(x-25,y+18,50,9,"#786044");rect(x-6,y-4,12,31,"#785033");rect(x-4,y-19,8,20,"#94613b");rect(x-4,y-13,4,4,"#a77a4c");rect(x-23,y-29,9,5,"#735039");rect(x+12,y-35,11,5,"#735039");rect(x-2,y-35,5,6,"#735039");rect(x-24,y-32,5,4,"#9b7b4c");rect(x+18,y-38,5,4,"#9b7b4c");rect(x+1,y-42,4,3,"#8ba65a");}
  function drawLiberatedVillage(){
    // A full celebratory makeover: restored paving, planted beds, bunting, lanterns,
    // repaired fences, market awnings and welcoming square decorations.
    // Flower beds
    [[4,9,3,1],[11,9,3,1],[3,13,3,1],[15,11,2,2],[8,5,2,1]].forEach(([tx,ty,w,h])=>{
      rect(tx*TILE-2,ty*TILE-2,w*TILE+4,h*TILE+4,"#795333");
      rect(tx*TILE,ty*TILE,w*TILE,h*TILE,"#4a8d45");
      for(let i=0;i<w*h*2;i++){const fx=tx*TILE+5+(i*17)%(w*TILE-8),fy=ty*TILE+5+(i*11)%(h*TILE-8);drawFlower(fx,fy,["#fff0a6","#f6a6c8","#b9d9ff","#fff7e4"][i%4]);}
    });
    // New paving and restored plaza around the still-dying ancient tree.
    rect(8*TILE,3*TILE,4*TILE,3*TILE,"#b78e56");rect(8*TILE+3,3*TILE+3,4*TILE-6,3*TILE-6,"#d9bd7d");
    for(let i=0;i<12;i++){rect(8*TILE+8+(i%4)*28,3*TILE+8+Math.floor(i/4)*25,2,2,"#f1dba2");}
    // Colorful village bunting across the square.
    rect(5*TILE,7*TILE,10*TILE,2,"#704b38");
    for(let i=0;i<10;i++){const x=5*TILE+8+i*30;rect(x,7*TILE+2,8,8,["#d94f55","#f1c64e","#4f9cc0","#7cb95a"][i%4]);rect(x+2,7*TILE+4,4,3,"#fff0c5");}
    // Lantern posts with warm glowing panes.
    [[5,7],[15,7],[7,12],[14,12],[10,6]].forEach(([tx,ty])=>{const x=tx*TILE+16,y=ty*TILE+16;rect(x-2,y-1,4,18,"#70482e");rect(x-6,y-10,12,10,"#6b452d");rect(x-4,y-8,8,6,"#ffe08a");rect(x-2,y-6,4,3,"#fff4bf");rect(x-7,y-12,14,2,"#c28a42");});
    // Repaired low fences, flowering trellises and welcome board.
    [[3,10,4],[15,9,3],[2,13,3]].forEach(([tx,ty,n])=>{for(let i=0;i<n;i++){const x=(tx+i)*TILE;rect(x+4,ty*TILE+15,3,13,"#815332");rect(x+4,ty*TILE+18,24,3,"#d0a36a");}});
    // Shopfront awnings make the reopened businesses visibly active.
    houses.filter(h=>h.shop).forEach((h,i)=>{const x=h.x*TILE+9,y=h.y*TILE+25;rect(x,y,54,7,"#f3dfb5");for(let j=0;j<6;j++)rect(x+j*9,y,5,7,["#d84e4e","#f1c65a","#4d91b4","#f3dfb5"][j%4]);});
    // Celebration pennants at the entrance and a welcoming sign.
    rect(16*TILE,8*TILE,2,28,"#75492e");rect(16*TILE+2,8*TILE,18,9,"#e8c85d");rect(16*TILE+5,8*TILE+2,11,5,"#fff0b2");
    ctx.fillStyle="#fff1c4";ctx.textAlign="center";ctx.font="bold 9px monospace";ctx.fillText("SUNPETAL IS FREE!",10*TILE+16,7*TILE-5);
  }
  function drawBuildingInterior(){
    rect(0,0,640,480,"#45352e");rect(18,18,604,444,"#9a7651");rect(25,25,590,430,"#c99b68");
    for(let y=38;y<450;y+=32){rect(30,y,580,2,"#a77c53");for(let x=42+(y%64);x<610;x+=96)rect(x,y+3,2,25,"#b78658");}
    rect(210,70,220,16,"#65452f");rect(220,86,200,12,"#8a5c39");
    rect(85,120,120,70,"#805337");rect(435,120,120,70,"#805337");
    rect(90,126,110,58,"#b98a5a");rect(440,126,110,58,"#b98a5a");
    if(currentShop==="Bram the Blacksmith"){rect(250,120,140,110,"#37343b");rect(265,138,110,75,"#d45b35");rect(278,151,84,55,"#ff9c43");rect(300,168,40,34,"#ffe07b");rect(270,260,100,26,"#555b62");rect(300,242,40,18,"#b6c0c1");}
    else if(currentShop==="Pip the Potter"){for(let i=0;i<5;i++){rect(105+i*90,245,28,35,"#9b6e9e");rect(110+i*90,238,18,9,"#c39ac2");}}
    else if(currentShop==="Mara the Gardener"){for(let i=0;i<5;i++){drawFood(["apple","bread","meat","goldenApple","apple"][i],130+i*90,255);}}
    else {rect(265,220,110,35,"#70472e");rect(280,205,80,15,"#bd915e");}
    ctx.fillStyle="#fff0c9";ctx.textAlign="center";ctx.font="bold 17px monospace";ctx.fillText(currentShop||"SUNPETAL VILLAGE HALL",320,55);
    if(currentShop){const list={"Toby the Trader":[["Torch",3],["Apple ration",2],["Rope",4],["Bread ration",4]],"Mara the Gardener":[["Apple",2],["Bread",4],["Cooked Meat",6],["Golden Apple",15]],"Pip the Potter":[["Clay Pot",3],["Blue Vase",5],["Sunpetal Urn",8],["Decorative Tile",4]],"Bram the Blacksmith":[["Iron Shard",5],["Sharpening",8],["Iron Blade",15],["Heavy Axe Tempering",25]]}[currentShop];
      ctx.font="13px monospace";ctx.textAlign="left";ctx.fillStyle="#fff2d0";ctx.fillText("GOLDEN BERRIES: "+berries,70,325);list.forEach((it,i)=>{ctx.fillText(`${i+1}. ${it[0]}  —  ${it[1]} berries`,90,355+i*24);});ctx.fillText("Press 1–4 to purchase · SPACE to leave",90,445);
    }else{ctx.fillStyle="#fff2d0";ctx.font="14px monospace";ctx.fillText("Village noticeboard",320,345);ctx.fillText("SPACE to return outside",320,415);}
  }
  function drawHouse(h) {
    const x=h.x*TILE, y=h.y*TILE;
    // Shadow, timber walls, bright roof, chimney, windows and a welcoming door.
    rect(x+3,y+53,62,8,"#397843");
    rect(x+8,y+20,52,39,"#70452f"); rect(x+11,y+22,46,34,h.wall);
    rect(x+7,y+11,56,17,"#4d302b");
    rect(x+5,y+7,60,18,h.roof); rect(x+10,y+3,50,8,h.roof);
    rect(x+15,y+9,12,5,"#f4c46b"); rect(x+43,y+9,12,5,"#f4c46b");
    rect(x+29,y+1,8,12,"#7b5141"); rect(x+30,y-2,6,4,"#c8d2c2");
    rect(x+15,y+31,11,11,"#8bd0dc"); rect(x+16,y+32,9,9,"#b9edf0");
    rect(x+43,y+31,11,11,"#8bd0dc"); rect(x+44,y+32,9,9,"#b9edf0");
    rect(x+29,y+37,14,21,h.door); rect(x+32,y+40,8,16,"#9a6842");
    rect(x+39,y+47,2,2,"#f6d56c");
    rect(x+25,y+57,22,3,"#d4b17a");
    rect(x+31,y+59,10,2,"#8c6844");
  }
  function loop() { update(); draw(); requestAnimationFrame(loop); }
  window.addEventListener("keydown",e=>{
    const k=e.key.length===1?e.key.toLowerCase():e.key;
    if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key))e.preventDefault();
    keys.add(k);
    if((k==="j"||e.code==="Enter")&&(inPigletHollow||inCave||inBossArena)&&attackTimer<=0&&(hasSword||hasHeavyAxe||gronkHammerClaimed)){
      attackTimer=18;
      if(inPigletHollow){pigletAttack();return;}
      if(inBossArena){
        const minion=bossSummons.filter(h=>h.alive&&Math.hypot(player.x-h.x,player.y-h.y)<(hasHeavyAxe?68:52)).sort((a,b)=>Math.hypot(player.x-a.x,player.y-a.y)-Math.hypot(player.x-b.x,player.y-b.y))[0];
        if(minion){minion.hp-=hasHeavyAxe?2:1;if(minion.hp<=0){minion.alive=false;say("Summoned hobgoblin defeated!",120);}else say("You hit the summoned hobgoblin!",100);}
        else if(!bossDefeated&&Math.hypot(player.x-chieftain.x,player.y-chieftain.y)<(hasHeavyAxe?78:58))damageChieftain();
        else say("Move closer to strike!",90);
      }else{
        const target=hobgoblins.filter(h=>h.level===caveLevel&&h.alive&&Math.hypot(player.x-h.x,player.y-h.y)<(hasHeavyAxe?68:52))
          .sort((a,b)=>Math.hypot(player.x-a.x,player.y-a.y)-Math.hypot(player.x-b.x,player.y-b.y))[0];
        if(target){target.hp-=hasHeavyAxe?2:1;if(target.hp<=0){target.alive=false;say((target.elite?"Elite hobgoblin defeated! ":"Hobgoblin defeated! ")+hobgoblins.filter(h=>h.alive).length+" cave guards remain.",140);}else say(target.elite?"You strike the elite hobgoblin's armor!":"You hit the hobgoblin!",100);}
        else say("Your weapon swings through the air. Get closer!",90);
      }
    }
    if(!e.repeat&&!inBossArena&&!inBuilding&&k==="h"){
      const type=food.meat>0?"meat":food.bread>0?"bread":food.apple>0?"apple":food.goldenApple>0?"goldenApple":null;
      if(!type){say("You have no healing food. Search the caves for supplies.",150);return;}
      if(health>=3){say("Your hearts are already full. Save that food for later.",150);return;}
      food[type]--;health=Math.min(3,health+({apple:1,bread:2,meat:3,goldenApple:4}[type]));refreshStats();say(`${foodLabel(type)} eaten. You restored your health!`,170);return;
    }
    if(inBuilding&&!e.repeat&&["1","2","3","4"].includes(k)){
      const catalogs={
        "Toby the Trader":[["Torch",3],["Travel Rations (Apple)",2],["Rope",4],["Small Potion (Bread)",4]],
        "Mara the Gardener":[["Apple",2],["Bread",4],["Cooked Meat",6],["Golden Apple",15]],
        "Pip the Potter":[["Clay Pot",3],["Blue Vase",5],["Sunpetal Urn",8],["Decorative Tile",4]],
        "Bram the Blacksmith":[["Iron Shard",5],["Weapon Sharpening",8],["Iron Blade",15],["Heavy Axe Tempering",25]]
      };
      const item=catalogs[currentShop]?.[Number(k)-1];
      if(!item){say("There is no item in that slot.",120);return;}
      if(berries<item[1]){say(`That costs ${item[1]} Golden Berries. You need more currency.`,160);return;}
      berries-=item[1];
      if(currentShop==="Mara the Gardener"){const types=["apple","bread","meat","goldenApple"];food[types[Number(k)-1]]++;}
      refreshStats();say(`Purchased ${item[0]} for ${item[1]} Golden Berries.`,170);return;
    }
    if(e.code==="Space"){
      if(!inPigletHollow&&!inCave&&!inBossArena&&!inBuilding&&Math.hypot(player.x-(10*TILE+16),player.y-(3*TILE+16))<130){inPigletHollow=true;pigletCamp=false;pigletCave=false;player.x=pigletStart.x;player.y=pigletStart.y;say("You pass through the forest gate into Piglet Hollow. Hostile boar warriors have divided the forest.",230);return;}
      if(inPigletHollow){pigletInteract();return;}
      if(inBuilding){inBuilding=false;currentShop=null;player.x=player.x;player.y=player.y;say("You step back outside into Sunpetal Village.",150);return;}
      if(inBossArena){
        if(bossDefeated&&heavyAxeAvailable&&Math.hypot(player.x-(10*TILE+16),player.y-(7*TILE+16))<62){heavyAxeAvailable=false;hasHeavyAxe=true;refreshStats();say("You claim the Chieftain's Heavy Axe! Your attacks now deal double damage and reach farther.",280);return;}
        if(bossDefeated&&player.y>12*TILE&&Math.abs(player.x-(10*TILE+16))<58){inBossArena=false;inCave=true;player.x=bossReturn.x;player.y=bossReturn.y;say("You leave the hidden chamber. The Deep Hall is quiet once more.",220);return;}
        if(!bossDefeated&&player.y>12*TILE&&Math.abs(player.x-(10*TILE+16))<58){say("The hidden chamber seals behind you! Defeat the Chieftain to open the exit.",180);return;}
        say(bossDefeated?"Claim the Heavy Axe or use the southern doorway to leave.":"There is no escape until the Chieftain is defeated!",150);return;
      }
      if(inCave){
        const nearbyChest=caveSupplyChests.find(c=>c.level===caveLevel&&!c.opened&&Math.hypot(player.x-(c.x*TILE+16),player.y-(c.y*TILE+16))<54);
        if(nearbyChest){
          nearbyChest.opened=true;
          const found=[];
          for(const [type,count] of Object.entries(nearbyChest.loot)){food[type]+=count;found.push(`${count} ${foodLabel(type)}${count>1?"s":""}`);}
          refreshStats();say(`Supply chest opened! You found ${found.join(" and ")}. Press H to heal when needed.`,260);return;
        }
        const nearUp=player.x<4*TILE&&player.y>6*TILE&&player.y<9*TILE;
        const nearDown=player.x>15*TILE&&player.y>6*TILE&&player.y<9*TILE;
        const remaining=hobgoblins.filter(h=>h.level===caveLevel&&h.alive).length;
        if(caveLevel===3&&!raftRecovered&&remaining===0&&Math.hypot(player.x-(15*TILE+16),player.y-(7*TILE+16))<62){raftRecovered=true;questState="raft_found";say("You recovered Toby's raft from the deepest chamber! Climb back up and return it to Toby.",280);return;}
        if(caveLevel===3&&remaining===0&&Math.hypot(player.x-(17*TILE+16),player.y-(7*TILE+16))<62&&!bossEncounterStarted){
          bossEncounterStarted=true;inCave=false;inBossArena=true;player.x=10*TILE+16;player.y=12*TILE+16;chieftain.x=10*TILE+16;chieftain.y=4*TILE+16;bossHp=16;bossPhase=1;bossDefeated=false;bossSummons.length=0;bossAttackTimer=0;bossWindup=0;bossVulnerable=0;bossCharge=0;say("A hidden doorway opens into an ancient chamber. The Hobgoblin Chieftain turns to face you!",280);return;
        }
        if(nearUp){if(caveLevel===1){inCave=false;player.x=17*TILE+16;player.y=6*TILE+16;say(raftRecovered?"You emerge with Toby's raft recovered! Return to Toby.":"You climb out of the cave and return to Sunpetal Village.",220);}else{caveLevel--;player.x=3*TILE+16;player.y=7*TILE+16;say("You climb up to cave level "+caveLevel+".",180);}return;}
        if(nearDown){if(remaining>0){say("Defeat every hobgoblin on this level before going deeper!",190);return;}if(caveLevel<3){caveLevel++;player.x=3*TILE+16;player.y=7*TILE+16;say("You descend into cave level "+caveLevel+"...",200);}else say("The deepest chamber is here. Search for Toby's raft!",180);return;}
        say("Find the UP or DOWN stairs. Clear the hobgoblins before descending.",180);return;
      }
      if(player.onRaft){
        const tx=Math.floor(player.x/TILE),ty=Math.floor(player.y/TILE);
        const shore=[[tx+1,ty],[tx-1,ty],[tx,ty+1],[tx,ty-1]].some(([x,y])=>map[y]?.[x]!==1);
        if(shore){player.onRaft=false;raft.x=player.x;raft.y=player.y;raft.parked=true;say("You step ashore. Your raft is ready whenever you need it!",220);}
        else say("Keep sailing until you reach a grassy shoreline.",160);return;
      }
      if(!hasSword&&Math.hypot(player.x-swordStone.x,player.y-swordStone.y)<58) {
        hasSword=true;refreshStats();
        say("With a mighty tug, you free the ancient sword from the stone! You are ready to face the hobgoblins.",280);
        return;
      }
      if(villageLiberated){
        const door=houses.find(h=>Math.hypot(player.x-(h.x*TILE+36),player.y-(h.y*TILE+70))<45);
        if(door){inBuilding=true;currentShop=door.shop;say(door.shop?`You enter ${door.shop}'s shop. Browse the counter and press 1–4 to buy.`:"You enter the village hall. The noticeboard is ready for new tasks.",220);return;}
      }
      const bram=villagers.find(n=>n.name==="Bram the Blacksmith");
      if(villageLiberated&&Math.hypot(player.x-bram.x,player.y-bram.y)<62){
        if(toolsQuest==="available"){toolsQuest="accepted";say("Bram: The hobgoblins stole my three finest tools. I believe they left them in the Crystal Grotto. Please bring them back!",300);}
        else if(toolsQuest==="accepted"&&toolsFound<3)say(`Bram: Please search the Crystal Grotto for my tools. You've found ${toolsFound} of 3.`,230);
        else if(toolsQuest==="accepted"&&toolsFound===3){toolsQuest="complete";berries+=10;refreshStats();say("Bram: My tools! You have my thanks. Take 10 Golden Berries, and I'll offer weapon upgrades here at my forge.",300);}
        else say("Bram: My forge is yours to use. Keep your weapons sharp!",220);return;
      }
      const toby=villagers.find(n=>n.name==="Toby the Trader");
      if(Math.hypot(player.x-toby.x,player.y-toby.y)<62){
        if(questState==="available"){questState="accepted";say("Toby: My little raft was dragged into the cave east of here by hobgoblins! Please find it. Be careful in there!",300);}
        else if(questState==="accepted")say("Toby: The cave is east of the village. Defeat the hobgoblins and bring my raft back!",260);
        else if(questState==="raft_found"){questState="complete";raft.unlocked=true;raft.parked=true;raft.x=13*TILE+16;raft.y=10*TILE+16;say("Toby: You got it back! Keep the raft as a thank-you. The waterways are yours to explore!",300);}
        else say("Toby: Enjoy that raft! I hear there are golden berries across the water.",220);return;
      }
      if((questState==="accepted"||(villageLiberated&&questState==="complete"))&&Math.hypot(player.x-(17*TILE+16),player.y-(6*TILE+16))<65){
        if(!hasSword){say("The cave is dangerous. Pull the sword from the stone nearby before going in!",240);return;}
        inCave=true;caveLevel=1;player.x=3*TILE+16;player.y=7*TILE+16;say("The cave is cold and quiet... then you hear hobgoblins nearby!",220);return;}
      if(raft.unlocked&&raft.parked&&Math.hypot(player.x-raft.x,player.y-raft.y)<54){player.onRaft=true;raft.parked=false;player.x=raft.x;player.y=raft.y;say("You climb aboard the wooden raft! Use the arrows or WASD to sail.",220);return;}
      const nearby=[...villagers,traveler].map(n=>({...n,distance:Math.hypot(player.x-n.x,player.y-n.y)})).filter(n=>n.distance<62).sort((a,b)=>a.distance-b.distance)[0];
      if(nearby){const original=[...villagers,traveler].find(n=>n.name===nearby.name);original.talkIndex=(original.talkIndex||0)+1;say(nearby.name+": "+original.lines[(original.talkIndex-1)%original.lines.length],240);}
      else say("Find Toby, explore the cave, or talk to a villager.");
    }
  });
  window.addEventListener("keyup",e=>{
    const k=e.key.length===1?e.key.toLowerCase():e.key; keys.delete(k);
  });
  refreshStats();
  loop();
})();