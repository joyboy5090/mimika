const subtract=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const normalize=v=>{const length=Math.hypot(...v);return length>1e-6?v.map(x=>x/length):null;};

export function headRotationBasis(landmarks,{matrix,mirror=true,aspect=4/3}={}){
  let x,y;
  if(matrix?.length===16&&Array.from(matrix).every(Number.isFinite)){
    let m=Array.from(matrix);
    if(Math.abs(m[3])+Math.abs(m[7])+Math.abs(m[11])>.1&&Math.abs(m[12])+Math.abs(m[13])+Math.abs(m[14])<.1)m=m.map((_,i)=>matrix[(i%4)*4+Math.floor(i/4)]);
    x=normalize([m[0],m[1],m[2]]);y=normalize([m[4],m[5],m[6]]);
  }
  if(!x||!y){
    if(!landmarks?.[263]||!landmarks?.[33]||!landmarks?.[10]||!landmarks?.[152])return null;
    const position=p=>[p.x*aspect,-p.y,-(p.z||0)*aspect];
    x=normalize(subtract(position(landmarks[263]),position(landmarks[33])));
    y=normalize(subtract(position(landmarks[10]),position(landmarks[152])));
  }
  if(!x||!y)return null;
  const z=normalize(cross(x,y));if(!z)return null;y=normalize(cross(z,x));
  const basis=[...x,...y,...z];
  // Reflection of both world and local X preserves a proper 3D rotation.
  if(mirror)for(let column=0;column<3;column++)for(let row=0;row<3;row++)basis[column*3+row]*=(row===0?-1:1)*(column===0?-1:1);
  return basis;
}

export function trackedHelmetFit(landmarks,point,id){
  if(!landmarks?.[152]||!landmarks?.[10]||!landmarks?.[362])return null;
  const f=point(landmarks[10]),c=point(landmarks[152]);
  const screenWidth=Math.abs(point({x:1,y:0}).x-point({x:0,y:0}).x);
  const height=Math.hypot(c.x-f.x,c.y-f.y,((landmarks[152].z||0)-(landmarks[10].z||0))*screenWidth);
  if(height<4)return null;
  const eyes=[33,133,263,362].map(i=>point(landmarks[i]));
  let scale=height/1.90;
  if(id==='captain'){
    // Match the helmet's eye sockets to the user's eyes, including yaw depth.
    const left={x:(eyes[0].x+eyes[1].x)/2,y:(eyes[0].y+eyes[1].y)/2,z:((landmarks[33].z||0)+(landmarks[133].z||0))/2};
    const right={x:(eyes[2].x+eyes[3].x)/2,y:(eyes[2].y+eyes[3].y)/2,z:((landmarks[263].z||0)+(landmarks[362].z||0))/2};
    const eyeSpan=Math.hypot(right.x-left.x,right.y-left.y,(right.z-left.z)*screenWidth);
    scale=Math.max(height*.42,Math.min(height*.64,eyeSpan/.88));
  }
  return {x:eyes.reduce((sum,p)=>sum+p.x,0)/4,y:eyes.reduce((sum,p)=>sum+p.y,0)/4,scale};
}
