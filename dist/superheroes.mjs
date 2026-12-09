export const heroes=[
  {id:'spiderman',name:'Spider-Man',color:'#dc5462',suit:'#c84455',cape:null,description:'O‘rgimchak to‘ri tushirilgan niqob. Tabassum, ko‘z qisish va bosh harakatingizga mos jonlanadi.'},
  {id:'batman',name:'Batman',color:'#74788f',suit:'#424655',cape:'#252536',description:'Uchli quloqli qora niqob va sariq belgi. Bosh burilishiga mos tungi qahramon.'},
  {id:'ironman',name:'Iron Man',color:'#d7aa60',suit:'#b54b50',cape:null,description:'Oltin dubulg‘a va yorqin reaktor. Temir qahramon ham mimikangizni takrorlaydi.'},
  {id:'superman',name:'Superman',color:'#719bcc',suit:'#3768a3',cape:'#b84152',description:'Qizil plash, ko‘k kostyum va mashhur S belgisi. Tabassum bilan sahnaga chiqing.'},
  {id:'captain',name:'Captain America',color:'#7397bf',suit:'#395e94',cape:null,description:'A harfli ko‘k niqob va yulduzli kostyum. Jonli avatar yoki AR filtrda tanlang.'},
  {id:'hulk',name:'Hulk',color:'#79a64b',suit:'#4f7c36',cape:null,description:'Komiks uslubidagi yashil gigant. Bosh va yuz harakatlaringizga mos jonlanadi.'},
  {id:'ironman_neon',name:'Iron Man · Neon',color:'#d6bd7c',suit:'#355d70',cape:null,description:'Komiksdagi ikkinchi oltin-ko‘k zirh varianti. Yorqin detallar va metall soyalar.'}
];
const comicOrder=['ironman','captain','spiderman','ironman_neon','hulk','batman','superman'];
heroes.sort((a,b)=>comicOrder.indexOf(a.id)-comicOrder.indexOf(b.id));
export const heroById=Object.fromEntries(heroes.map(hero=>[hero.id,hero]));
const polygon=(g,points,color)=>{g.fillStyle=color;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};
function oval(g,x,y,rx,ry,color){g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,Math.max(.8,ry),0,0,Math.PI*2);g.fill();}
function star(g,x,y,r,color){const points=[];for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,rr=i%2?r*.43:r;points.push([x+Math.cos(a)*rr,y+Math.sin(a)*rr]);}polygon(g,points,color);}
export function drawHeroBadge(g,id){
  if(id==='spiderman'){oval(g,0,139,5,9,'#282b43');oval(g,0,126,4,4,'#282b43');g.strokeStyle='#282b43';g.lineWidth=2.5;for(const sign of [-1,1])for(let i=0;i<4;i++){g.beginPath();g.moveTo(sign*3,131+i*4);g.lineTo(sign*16,124+i*9);g.lineTo(sign*23,118+i*13);g.stroke();}}
  if(id==='batman'){oval(g,0,138,43,23,'#e6c66b');polygon(g,[[-36,132],[-22,134],[-16,125],[-7,134],[-4,123],[0,128],[4,123],[7,134],[16,125],[22,134],[36,132],[28,145],[18,142],[9,151],[0,147],[-9,151],[-18,142],[-28,145]],'#292c3d');}
  if(id==='ironman'){g.shadowColor='#a7efff';g.shadowBlur=18;oval(g,0,138,20,20,'#c6f5fa');g.shadowBlur=0;oval(g,0,138,13,13,'#6baabd');oval(g,0,138,8,8,'#eaffff');}
  if(id==='superman'){polygon(g,[[-42,121],[42,121],[47,133],[0,166],[-47,133]],'#e8bd5d');polygon(g,[[-33,126],[33,126],[37,132],[0,158],[-37,132]],'#bd4352');g.fillStyle='#f1d475';g.font='bold 37px sans-serif';g.textAlign='center';g.fillText('S',0,151);}
  if(id==='captain'){g.fillStyle='#e7e8e1';g.fillRect(-63,154,21,38);g.fillRect(-21,154,21,38);g.fillRect(21,154,21,38);g.fillStyle='#be5868';g.fillRect(-42,154,21,38);g.fillRect(0,154,21,38);g.fillRect(42,154,21,38);star(g,0,129,27,'#e9eff2');}
}
export function drawHeroMask(g,id,e,{live=false}={}){
  g.save();
  const full=id==='spiderman'||id==='ironman';
  if(id==='spiderman'){
    oval(g,0,-9,124,117,'#ca4255');
    g.save();g.beginPath();g.ellipse(0,-9,124,117,0,0,Math.PI*2);g.clip();g.strokeStyle='#722b40';g.lineWidth=2;
    for(let i=0;i<12;i++){const a=i*Math.PI/6;g.beginPath();g.moveTo(0,11);g.lineTo(Math.cos(a)*200,11+Math.sin(a)*200);g.stroke();}
    for(const r of [31,62,94,127]){g.beginPath();g.ellipse(0,11,r,r*.9,0,0,Math.PI*2);g.stroke();}g.restore();
  }
  if(id==='batman'){
    polygon(g,[[-113,-36],[-108,-179],[-57,-107],[57,-107],[108,-179],[113,-36],[86,16],[46,31],[0,4],[-46,31],[-86,16]],'#303342');
    g.fillStyle='#303342';g.beginPath();g.ellipse(0,-38,121,85,0,Math.PI,Math.PI*2);g.fill();
    polygon(g,[[-22,-15],[0,18],[22,-15],[0,-39]],'#222838');
  }
  if(id==='ironman'){
    oval(g,0,-9,124,117,'#a83e49');
    polygon(g,[[-80,-102],[-25,-112],[0,-92],[25,-112],[80,-102],[94,-42],[77,8],[85,59],[50,94],[-50,94],[-85,59],[-77,8],[-94,-42]],'#e3bd73');
    polygon(g,[[-25,-112],[0,-92],[25,-112],[21,-57],[-21,-57]],'#bc8a4e');
    g.strokeStyle='#ab7a4e';g.lineWidth=3;g.beginPath();g.moveTo(-79,9);g.lineTo(-47,36);g.lineTo(-51,68);g.lineTo(51,68);g.lineTo(47,36);g.lineTo(79,9);g.stroke();
  }
  if(id==='superman'){
    g.fillStyle='#292837';g.beginPath();g.moveTo(-122,-18);g.bezierCurveTo(-139,-147,-50,-150,0,-133);g.bezierCurveTo(83,-159,141,-103,121,-21);g.lineTo(103,-64);g.quadraticCurveTo(42,-113,-21,-78);g.quadraticCurveTo(-77,-103,-103,-55);g.closePath();g.fill();
    g.strokeStyle='#292837';g.lineWidth=13;g.lineCap='round';g.beginPath();g.moveTo(4,-99);g.bezierCurveTo(38,-83,38,-55,13,-48);g.stroke();
  }
  if(id==='captain'){
    g.fillStyle='#365b8c';g.beginPath();g.moveTo(-116,22);g.lineTo(-123,-37);g.bezierCurveTo(-130,-151,130,-151,123,-37);g.lineTo(116,22);g.lineTo(71,38);g.lineTo(60,10);g.lineTo(0,-4);g.lineTo(-60,10);g.lineTo(-71,38);g.closePath();g.fill();
    g.fillStyle='#edf0e8';g.font='bold 48px sans-serif';g.textAlign='center';g.fillText('A',0,-67);
    for(const sign of [-1,1])polygon(g,[[sign*111,-62],[sign*146,-78],[sign*139,-52],[sign*113,-37]],'#d6e2e6');
  }
  if(id!=='superman'){
    for(const [sign,blink] of [[-1,e.blinkLeft],[1,e.blinkRight]]){
      g.save();g.translate(sign*47,-29);g.rotate(-sign*.14);
      const open=Math.max(.07,1-blink),wide=live?22:26;
      oval(g,0,0,wide+5,(13+e.wide*5)*open+4,id==='spiderman'?'#492538':'#252f43');
      if(id==='ironman'){g.shadowColor='#adf6ff';g.shadowBlur=12;}oval(g,0,0,wide,(13+e.wide*5)*open,id==='ironman'?'#c7f5ff':'#f5f0df');g.restore();
    }
  }
  if(live&&full){g.strokeStyle=id==='ironman'?'#8e6545':'#7c3044';g.lineWidth=4;g.lineCap='round';g.beginPath();g.moveTo(-24,47);g.quadraticCurveTo(0,50+e.smile*19-e.frown*12+e.jaw*25,24,47);g.stroke();}
  g.restore();
}
