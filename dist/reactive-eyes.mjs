const unit=value=>Math.max(0,Math.min(1,Number.isFinite(value)?value:0));
const ramp=(value,low,high)=>{const t=unit((value-low)/(high-low));return t*t*(3-2*t);};

// A visual response to brow/squint movement, not a judgement of emotional state.
export function eyeRedness(expression={}){
  const brow=ramp(unit(expression.browDown),.18,.62);
  const squint=unit(expression.squint);
  return unit(brow*(.7+.3*ramp(squint,.12,.6))*(1-.8*ramp(unit(expression.smile),.25,.7)));
}
export function smoothEyeRedness(current,target,deltaMs){
  return current+(unit(target)-current)*(1-Math.exp(-Math.max(0,Math.min(200,deltaMs))/(target>current?110:240)));
}
