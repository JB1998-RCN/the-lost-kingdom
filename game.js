(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const TILE = 32, COLS = 20, ROWS = 15;
  const keys = new Set();
  const player = { x: 9*TILE+16, y: 9*TILE+16, speed: 2.25, facing: "down", onRaft: false };
  const raft = { x: 13*TILE+16, y: 10*TILE+16, parked: true };
  let berries = 0, health = 3, messageTimer = 0;
  const messageEl = document.getElementById("message");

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
    [3,3],[5,2],[7,3],[16,4],[18,6],[5,12],
    [16,13],[18,2],[2,6],[8,5],[12,4]
  ];
  const rocks = [[6,6],[15,6]];
  const houses = [
    {x:6,y:8,wall:"#d98d55",roof:"#a94338",door:"#68412f",sign:"MILLIE'S HOME"},
    {x:12,y:8,wall:"#e2c17b",roof:"#477caa",door:"#68412f",sign:"THE BLUE ROOF"},
    {x:9,y:11,wall:"#c9a0d4",roof:"#76518e",door:"#68412f",sign:"VILLAGE HALL"}
  ];
  const villagers = [
    {name:"Mara the Gardener",x:5*TILE+16,y:10*TILE+16,shirt:"#d65c65",hat:"#e7b45c",lines:["Welcome to Sunpetal! Mind the flower beds.","The golden berries grow where the grass is brightest.","I keep seeds for anyone who helps the village."]},
    {name:"Toby the Trader",x:14*TILE+16,y:8*TILE+16,shirt:"#477eae",hat:"#d9bd79",lines:["Fresh maps, warm bread, and rumors! All out of maps today.","They say a little bridge once crossed the eastern stream.","If you find a shiny berry, don't eat it all at once!"]},
    {name:"Pip the Potter",x:10*TILE+16,y:10*TILE+16,shirt:"#8c65a9",hat:"#d6d0bf",lines:["I'm making a pot strong enough to hold moonlight.","The old kingdom's crest is hidden somewhere in the ruins.","A friendly hello can make any day brighter."]}
  ];
  const berrySpots = [{x:4,y:8,taken:false},{x:12,y:5,taken:false},{x:17,y:10,taken:false},{x:7,y:13,taken:false}];
  const traveler = {name:"Traveler",x: 10*TILE+16, y: 6*TILE+16, lines:["The old ruins lie beyond the eastern river. Gather berries and explore!"], talkIndex:0};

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
    if(dx&&dy) {dx*=.707;dy*=.707;}
    const moveSpeed=player.onRaft?1.65:player.speed;
    const nx=player.x+dx*moveSpeed, ny=player.y+dy*moveSpeed;
    if(!blocked(nx,player.y)) player.x=nx;
    if(!blocked(player.x,ny)) player.y=ny;

    for(const berry of berrySpots) {
      if(!berry.taken && Math.hypot(player.x-(berry.x*TILE+16),player.y-(berry.y*TILE+16))<18) {
        berry.taken=true; berries++;
        document.getElementById("berries").textContent=berries;
        say("You found a golden berry! ("+berries+"/4)");
      }
    }
    if(messageTimer>0) messageTimer--;
    else {
      const nearby=[...villagers, {name:"Traveler",x:traveler.x,y:traveler.y}].some(n=>Math.hypot(player.x-n.x,player.y-n.y)<58);
      if(player.onRaft) messageEl.textContent=nearby?"Press SPACE to talk":"Sailing! Find a grassy shoreline and press SPACE to land.";
      else if(raft.parked && Math.hypot(player.x-raft.x,player.y-raft.y)<54) messageEl.textContent="Press SPACE to board the raft";
      else messageEl.textContent=nearby?"Press SPACE to talk": "Welcome to Sunpetal Village! Explore and say hello.";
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
  function draw() {
    for(let y=0;y<ROWS;y++) for(let x=0;x<COLS;x++) drawTile(x,y,map[y][x]);
    // Decorative flowers and grass tufts add texture without obscuring paths.
    for(let i=0;i<54;i++) {
      const x=(i*83+27)%620+10, y=(i*47+19)%450+10;
      if(map[Math.floor(y/TILE)]?.[Math.floor(x/TILE)]===0) {
        if(i%3===0) drawFlower(x,y,i%2?"#fff0b1":"#f3b2a5");
        else {rect(x,y,2,5,"#347f43");rect(x+2,y-2,2,4,"#82c65b");}
      }
    }
    trees.forEach(([x,y])=>drawTree(x,y));
    rocks.forEach(([x,y])=>drawRock(x,y));
    houses.forEach(drawHouse);
    if(raft.parked) drawRaft(raft.x,raft.y);
    else if(player.onRaft) drawRaft(player.x,player.y);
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
    if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key)) e.preventDefault();
    keys.add(k);
    if(e.code==="Space") {
      if(player.onRaft) {
        const tx=Math.floor(player.x/TILE), ty=Math.floor(player.y/TILE);
        const neighbors=[[tx+1,ty],[tx-1,ty],[tx,ty+1],[tx,ty-1]];
        const safeShore=neighbors.some(([x,y])=>map[y]?.[x]!==1);
        if(safeShore) {
          player.onRaft=false;
          say("You step ashore. Your raft is ready whenever you need it again!",240);
        } else {
          say("Keep sailing until you reach a grassy shoreline.",180);
        }
        return;
      }
      if(raft.parked && Math.hypot(player.x-raft.x,player.y-raft.y)<54) {
        player.onRaft=true;
        raft.parked=false;
        player.x=raft.x; player.y=raft.y;
        say("You climb aboard the wooden raft! Use the arrows or WASD to sail.",240);
        return;
      }
      const nearby=[...villagers, traveler]
        .map(n=>{n.distance=Math.hypot(player.x-n.x,player.y-n.y);return n;})
        .filter(n=>n.distance<62).sort((a,b)=>a.distance-b.distance)[0];
      if(nearby) {
        nearby.talkIndex=(nearby.talkIndex||0)+1;
        const line=nearby.lines[(nearby.talkIndex-1)%nearby.lines.length];
        say(nearby.name+": "+line,260);
      } else say("Walk up to the raft to board, or find a villager to talk to.");
    }
  });
  window.addEventListener("keyup",e=>{
    const k=e.key.length===1?e.key.toLowerCase():e.key; keys.delete(k);
  });
  document.getElementById("health").textContent=health;
  loop();
})();