export function affineFromTriangles(source,target){
  const [[x0,y0],[x1,y1],[x2,y2]]=source,[[u0,v0],[u1,v1],[u2,v2]]=target;
  const det=x0*(y1-y2)+x1*(y2-y0)+x2*(y0-y1);if(Math.abs(det)<.00001)return null;
  const coefficient=values=>[(values[0]*(y1-y2)+values[1]*(y2-y0)+values[2]*(y0-y1))/det,(values[0]*(x2-x1)+values[1]*(x0-x2)+values[2]*(x1-x0))/det,(values[0]*(x1*y2-x2*y1)+values[1]*(x2*y0-x0*y2)+values[2]*(x0*y1-x1*y0))/det];
  const a=coefficient([u0,u1,u2]),b=coefficient([v0,v1,v2]);return [a[0],b[0],a[1],b[1],a[2],b[2]];
}
