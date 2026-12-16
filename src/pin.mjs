// Pin Cup uses fixed equipment, normalized inputs and a flat landing target.
// The Worker and browser both use this exact trajectory integrator.
export function pinFlight(round, input) {
  const [power, aim] = input;
  const speed = 62 * power / 1000, yaw = aim * Math.PI / 1800;
  let vx = speed * Math.sin(yaw) * .9063, vy = speed * Math.cos(yaw) * .9063, vz = speed * .4226;
  let x=0,y=0,z=0;
  const trace=[[0,0,0]], dt=1/120;
  for(let i=0;i<1800;i++){
    const wx=vx-round.wind*(.5+.5*Math.min(1,z/20));
    const drag=(round.rain?.0049:.00437)*Math.hypot(wx,vy,vz);
    vx-=wx*drag*dt;
    vy-=vy*drag*dt;
    vz+=(.0011*vy*vy-10.72-vz*drag)*dt;
    const step=z+vz*dt<0 ? -z/vz : dt;
    x+=vx*step; y+=vy*step; z+=vz*step;
    if(step<dt)break;
    if(i%6===0)trace.push([x,y,z]);
  }
  trace.push([x,y,0]);
  return {trace,miss:Math.round(Math.hypot(x-round.x,y-round.y)*100)};
}
