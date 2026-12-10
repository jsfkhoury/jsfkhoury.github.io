// Original paint masks in aircraft coordinates. Generated once in the offline art studio.
import * as T from 'three';

export const skinX = [-2.68, 2.12], wingX = [-3.02, 1.56], wingZ = [0, 2.16];
export const finX = [-2.74, -.72], finY = [.20, 1.55];
const W = 1024, H = 512;
function seeded(seed) {
    return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
function sheet(xRange, yRange, base, seed, draw) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), rand = seeded(seed);
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const sx = x => W * (x - xRange[0]) / (xRange[1] - xRange[0]);
    const sy = y => H * (y - yRange[0]) / (yRange[1] - yRange[0]);
    function path(points) {
        g.beginPath();
        points.forEach(([x,y],i) => i ? g.lineTo(sx(x),sy(y)) : g.moveTo(sx(x),sy(y)));
    }
    function line(points, color, weight=2) {
        path(points); g.strokeStyle=color; g.lineWidth=weight; g.stroke();
    }
    function fill(points,color) { path(points); g.closePath(); g.fillStyle=color; g.fill(); }
    draw({g,sx,sy,line,fill,rand});
    // Broad, nearly transparent touch-ups and fine isotropic paint grain. Fixed to
    // the skin, never re-randomized between roll frames.
    for(let i=0;i<140;i++){
        const x=rand()*W,y=rand()*H,r=12+rand()*68;
        const grad=g.createRadialGradient(x,y,0,x,y,r);
        grad.addColorStop(0,rand()<.5?'rgba(26,35,44,.075)':'rgba(215,218,211,.07)');
        grad.addColorStop(1,'transparent');g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r);
    }
    const data=g.getImageData(0,0,W,H);
    for(let i=0;i<data.data.length;i+=4){
        const n=(rand()+rand()-1)*6;
        for(let j=0;j<3;j++)data.data[i+j]+=n;
    }
    g.putImageData(data,0,0);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
    return tex;
}

export function bodyFinish(){
    return sheet(skinX,[0,1],'#a0a6a8',112,({g,sx,sy,line})=>{
        const side=g.createLinearGradient(0,0,0,H);
        for(const [p,c] of [[0,'#aeb2b1'],[.19,'#9bA1a3'],[.36,'#858f96'],
            [.5,'#818b94'],[.64,'#858f96'],[.81,'#9ba1a3'],[1,'#aeb2b1']])side.addColorStop(p,c);
        g.fillStyle=side;g.fillRect(0,0,W,H);
        // The darker dorsal paint wraps around the spine and feathers into the
        // lighter forward fuselage instead of changing at a geometric joint.
        g.save();g.filter='blur(3px)';g.beginPath();g.moveTo(-15,sy(.27));
        g.bezierCurveTo(sx(-1.85),sy(.28),sx(-.42),sy(.21),sx(.26),sy(.35));
        g.bezierCurveTo(sx(.90),sy(.43),sx(.90),sy(.57),sx(.26),sy(.65));
        g.bezierCurveTo(sx(-.42),sy(.79),sx(-1.85),sy(.72),-15,sy(.73));
        g.closePath();g.fillStyle='#596570';g.fill();g.restore();
        // Selective access seams and quarter-turn fasteners, not a regular grid.
        for(const t of [.22,.78]){
            const s=t<.5?1:-1;
            for(const [x,w] of [[-2.27,.33],[-1.54,.48],[-.65,.42],[.73,.45],[1.40,.31]]){
                const pts=[[x,t],[x+w,t],[x+w+.035,t+s*.065],[x+w-.03,t+s*.092],
                    [x+.03,t+s*.092],[x-.025,t+s*.055],[x,t]];
                line(pts,'rgba(39,46,48,.58)',2.4);
                for(const xx of [x+.04,x+w-.04]){
                    g.fillStyle='#5e676a';g.fillRect(sx(xx),sy(t+s*.014),2.1,2.1);
                }
            }
            for(let i=0;i<5;i++)line([[-2.16+i*.063,t+s*.105],[-2.19+i*.063,t+s*.15]],'#404951',3);
            line([[1.74,t],[1.82,t+s*.055],[2.12,t+s*.055]],'#737c80',2);
            // Amber rescue arrow beside the cockpit; subdued at the site's scale.
            line([[1.0,t+s*.11],[1.18,t+s*.11]],'#beac71',4);
        }
        for(const x of [-2.55,-2.36,1.98])line([[x,0],[x,1]],'rgba(36,44,47,.48)',2.5);
        // Dorsal refueling door and worn guide lines.
        const door=[[-.78,.483],[-.60,.469],[-.34,.476],[-.29,.50],[-.34,.524],
            [-.60,.531],[-.78,.517],[-.78,.483]];
        line(door,'#343f49',3);
        for(const d of [-1,1])line([[-.85,.5+d*.045],[-.70,.5+d*.045]],'#afa896',3);
    });
}

export function intakeFinish(){
    return sheet(skinX,[0,1],'#a2a8aa',47,({g,sx,sy,line})=>{
        // The UV seam is along the bottom: wrap the gear-door outline across it.
        for(const t of [0,1]){
            const s=t===0?1:-1;
            line([[-.95,t],[-.91,t+s*.094],[-.68,t+s*.14],[-.11,t+s*.14],[.04,t+s*.102],
                [.04,t+s*.058],[-.04,t+s*.037],[-.06,t]],'#6b757b',3);
            line([[.20,t],[.20,t+s*.046],[.29,t+s*.07],[.79,t+s*.07],[.85,t+s*.043],[.85,t]],'#788186',2.4);
            for(let j=0;j<3;j++){
                const x=-.77+j*.28;
                line([[x,t+s*.119],[x+.09,t+s*.119]],'#c0c3bf',3);
            }
            // Streaking behind a few fasteners, not all over the pale belly.
            for(let j=0;j<5;j++){
                const x=-.9+j*.24,y=t+s*(.155+.012*(j%3)),a=sx(x-.23),b=sx(x);
                const grad=g.createLinearGradient(a,0,b,0);
                grad.addColorStop(0,'rgba(61,62,54,0)');grad.addColorStop(1,'rgba(61,62,54,.25)');
                g.fillStyle=grad;g.fillRect(a,sy(y),b-a,2.4);
            }
        }
    });
}

export function wingFinish(side,top){
    return sheet(wingX,wingZ,top?'#626d78':'#a2a8ab',top?31:65,({g,sx,sy,line,fill,rand})=>{
        const hinge=top?'#404c58':'#78848a', edge=top?'#899198':'#b4b8b8';
        fill([[-1.39,.46],[-1.49,1.90],[-1.68,2.10],[-1.66,.47]],top?'#68747e':'#9ba2a6');
        line([[-1.38,.50],[-1.42,1.35],[-1.49,1.95]],hinge,4);
        line([[-1.66,1.42],[-1.43,1.43]],hinge,3);
        line([[.18,.68],[-1.14,2.03]],edge,3.8);
        line([[.12,.68],[-.58,1.36],[-1.28,2.04]],hinge,2.7);
        for(const z of [.85,1.18,1.63]){
            const x=.8-z;
            line([[x,z],[x-.21,z-.11],[x-.66,z-.12],[x-.79,z-.04]],hinge,1.9);
            line([[x-.39,z+.10],[x-.62,z+.10]],edge,1.1);
        }
        // Slight trailing grime around hinges, brushed in the direction of airflow.
        for(let i=0;i<36;i++){
            const z=.56+rand()*1.36, x=-1.42-rand()*.05;
            line([[x,z],[x-.04-rand()*.19,z+.009]],'rgba(34,40,44,.15)',1+rand()*3);
        }
        line([[-2.14,.42],[-2.40,.90],[-2.66,1.05]],hinge,2.5);
        if((top&&side<0)||(!top&&side>0)){
            // Low-visibility star-and-bars on opposite upper and lower surfaces.
            const x=-1.0,z=1.27,ink=top?'#aab0b1':'#646f78';
            fill([[x-.039,z-.24],[x+.039,z-.24],[x+.039,z+.24],[x-.039,z+.24]],ink);
            g.beginPath();g.ellipse(sx(x),sy(z),W*.113/(wingX[1]-wingX[0]),H*.113/wingZ[1],0,0,Math.PI*2);
            g.fillStyle=ink;g.fill();
            fill(Array.from({length:10},(_,i)=>{const a=i*Math.PI/5,r=i%2?.040:.097;
                return [x+r*Math.cos(a),z+r*Math.sin(a)];}),top?'#586370':'#a2a8ab');
        }
    });
}

export function finFinish(side){
    return sheet(finX,finY,'#78838c',91,({g,sx,sy,line,fill})=>{
        fill([[-2.60,.36],[-2.26,1.46],[-2.08,1.45],[-2.12,.53]],'#737e87');
        line([[-2.21,1.37],[-2.12,.62],[-2.28,.44]],'#495661',3);
        line([[-2.34,1.34],[-1.82,1.34]],'#414f5d',10);
        line([[-2.34,1.30],[-1.82,1.30]],'#a59b78',4);
        // Unmirrored stencil on both sides; canvas Y grows opposite to model Y.
        g.save();g.translate(sx(-2.01),sy(.85));g.scale(side,-1);
        g.textAlign='center';g.fillStyle='#38454f';g.font='bold 54px sans-serif';g.fillText('ED',0,0);
        g.font='bold 23px monospace';g.fillText('AF 016',0,30);g.restore();
    });
}

export function sky(){
    const c=document.createElement('canvas');c.width=512;c.height=256;
    const g=c.getContext('2d'),v=g.createLinearGradient(0,0,0,c.height);
    for(const [p,col] of [[0,'#557aaa'],[.35,'#9fbad0'],[.49,'#eff0e5'],[.53,'#797b76'],[1,'#424a50']])
        v.addColorStop(p,col);
    g.fillStyle=v;g.fillRect(0,0,c.width,c.height);
    // HDR cloud banks give the glass and exhaust a moving daylight reflection
    // instead of the uniform highlight of a studio softbox.
    const bytes=g.getImageData(0,0,c.width,c.height).data, data=new Uint16Array(bytes.length);
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
        const i=(y*c.width+x)*4,u=x/c.width,v=y/c.height;
        const glow=3.0*Math.exp(-(((u-.68)/.115)**2+((v-.32)/.038)**2))
                 +1.8*Math.exp(-(((u-.22)/.17)**2+((v-.40)/.024)**2));
        for(let j=0;j<3;j++){
            const channel=bytes[i+j]/255;
            data[i+j]=T.DataUtils.toHalfFloat(((channel+.055)/1.055)**2.4+glow*(1-.05*j));
        }
        data[i+3]=T.DataUtils.toHalfFloat(1);
    }
    const t=new T.DataTexture(data,c.width,c.height,T.RGBAFormat,T.HalfFloatType);
    t.flipY=true;t.needsUpdate=true;t.mapping=T.EquirectangularReflectionMapping;
    return t;
}
