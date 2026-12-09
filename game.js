(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const TILE = 32, COLS = 20, ROWS = 15;
  const keys = new Set();
  const player = { x: 9*TILE+16, y: 9*TILE+16, speed: 2.25, facing: "down" };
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

  const trees = [
    [3,3],[5,2],[7,3],[14,3],[16,4],[18,6],[3,10],[5,12],[7,11],
    [13,12],[16,13],[18,2],[2,6],[8,5],[12,4]
  ];
  const rocks = [[8,9],[12,9],[6,6],[15,6]];
  const berrySpots = [{x:4,y:8,taken:false},{x:12,y:5,taken:false},{x:17,y:10,taken:false},{x:7,y:13,taken:false}];
  const traveler = {x: 10*TILE+16, y: 6*TILE+16};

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
    for(const [px,py] of points) if(map[Math.floor(py/TILE)]?.[Math.floor(px/TILE)]===1) return true;
    for(const [tx,ty] of [...trees,...rocks]) {
      const cx=tx*TILE+16, cy=ty*TILE+16;
      if(Math.abs(nx-cx)<19 && Math.abs(ny-cy)<19) return true;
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
    const nx=player.x+dx*player.speed, ny=player.y+dy*player.speed;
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
    else messageEl.textContent="Explore the meadow. Find the glowing berries!";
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
    berrySpots.forEach(b=>{
      if(!b.taken) {
        const x=b.x*TILE+16,y=b.y*TILE+16;
        rect(x-5,y-3,10,9,"#c77b25"); rect(x-4,y-5,8,8,"#f6b52e");
        rect(x-2,y-6,4,4,"#ffe878"); rect(x+3,y-10,3,4,"#388c45");
        rect(x-1,y-2,2,3,"#fff0a0");
      }
    });
    // Draw people in depth order so they feel planted in the world.
    if(traveler.y<player.y) {drawPerson(traveler.x,traveler.y,"#b77b43","#ddd0b3",false);drawPerson(player.x,player.y,"#277c57","#367d42",true);}
    else {drawPerson(player.x,player.y,"#277c57","#367d42",true);drawPerson(traveler.x,traveler.y,"#b77b43","#ddd0b3",false);}
  }
  function loop() { update(); draw(); requestAnimationFrame(loop); }
  window.addEventListener("keydown",e=>{
    const k=e.key.length===1?e.key.toLowerCase():e.key;
    if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key)) e.preventDefault();
    keys.add(k);
    if(e.code==="Space") {
      if(Math.hypot(player.x-traveler.x,player.y-traveler.y)<55) {
        say("Traveler: The old ruins lie beyond the eastern river. Gather berries and explore!");
      } else say("There is no one close enough to talk to.");
    }
  });
  window.addEventListener("keyup",e=>{
    const k=e.key.length===1?e.key.toLowerCase():e.key; keys.delete(k);
  });
  document.getElementById("health").textContent=health;
  loop();
})();