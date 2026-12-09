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
  function drawTile(x,y,type) {
    const px=x*TILE, py=y*TILE;
    if(type===1) {
      rect(px,py,TILE,TILE,"#397e9a");
      rect(px+5,py+8,12,3,"#6db8c2"); rect(px+18,py+22,9,2,"#6db8c2");
    } else if(type===2) {
      rect(px,py,TILE,TILE,"#b99a62");
      rect(px+4,py+6,3,2,"#d8bc82"); rect(px+21,py+23,4,2,"#947449");
    } else {
      rect(px,py,TILE,TILE,"#65a957");
      if((x*7+y*11)%4===0) rect(px+8,py+9,2,2,"#8bc66a");
      if((x*3+y*5)%5===0) rect(px+24,py+24,2,2,"#4d9149");
    }
  }
  function drawTree(tx,ty) {
    const x=tx*TILE,y=ty*TILE;
    rect(x+12,y+19,9,12,"#805333");
    rect(x+4,y+5,24,20,"#286b43");
    rect(x+8,y+1,16,18,"#347e4b");
    rect(x+9,y+5,5,4,"#68a95c");
  }
  function drawRock(tx,ty) {
    const x=tx*TILE,y=ty*TILE;
    rect(x+7,y+13,19,13,"#727b79");
    rect(x+11,y+8,12,7,"#929a91");
    rect(x+10,y+15,5,3,"#c0c2a8");
  }
  function drawPerson(x,y,shirt,hat="#493e37") {
    x=Math.round(x); y=Math.round(y);
    rect(x-6,y-2,12,10,"#d69a65");
    rect(x-7,y-8,14,8,hat);
    rect(x-7,y+8,5,8,"#394a68"); rect(x+2,y+8,5,8,"#394a68");
    rect(x-8,y+1,16,8,shirt);
    rect(x-4,y+1,2,2,"#272c2b"); rect(x+3,y+1,2,2,"#272c2b");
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
    // Small flowers in the grass
    for(let i=0;i<34;i++) {
      const x=(i*83+27)%620+10, y=(i*47+19)%450+10;
      if(map[Math.floor(y/TILE)]?.[Math.floor(x/TILE)]===0) {
        rect(x,y,3,3,i%2?"#f3df8b":"#e9a6a0");
      }
    }
    trees.forEach(([x,y])=>drawTree(x,y));
    rocks.forEach(([x,y])=>drawRock(x,y));
    berrySpots.forEach(b=>{
      if(!b.taken) {
        const x=b.x*TILE+16,y=b.y*TILE+16;
        rect(x-4,y-4,8,8,"#f5cf4f"); rect(x-2,y-7,4,3,"#fff0a0");
        rect(x+3,y-7,3,3,"#5b9b50");
      }
    });
    drawPerson(traveler.x,traveler.y,"#b77b43","#6a4937");
    drawPerson(player.x,player.y,"#3c79b9","#4a6e43");
    // Tiny sword on the player's side
    if(player.facing==="right") rect(player.x+8,player.y+1,7,2,"#e5e6d4");
    if(player.facing==="left") rect(player.x-15,player.y+1,7,2,"#e5e6d4");
    if(player.facing==="up") rect(player.x-1,player.y-15,2,7,"#e5e6d4");
    if(player.facing==="down") rect(player.x-1,player.y+8,2,7,"#e5e6d4");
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