'use strict';
const $=id=>document.getElementById(id),num=n=>n.toLocaleString('en-CA',{maximumFractionDigits:2}),ac=n=>n>0&&n<.01?'<0.01':num(n);
const map=L.map('map',{preferCanvas:true,zoomControl:false,zoomSnap:0.5,zoomDelta:0.5,wheelDebounceTime:50,wheelPxPerZoomLevel:125,zoomAnimation:true,zoomAnimationThreshold:3,maxZoom:19,minZoom:8}).setView([43.06,-79.35],10);
L.control.zoom({position:'topright'}).addTo(map);
const streets=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',maxZoom:19}).addTo(map);
const sat=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{attribution:'Imagery © Esri, Maxar, Earthstar Geographics, GIS Community',maxZoom:19});
function basemap(s){map.removeLayer(s?streets:sat);(s?sat:streets).addTo(map);$('street').classList.toggle('active',!s);$('sat').classList.toggle('active',s)}
$('street').onclick=()=>basemap(false);$('sat').onclick=()=>basemap(true);
const owners=['Unresolved','Likely private','Likely public'],dr={I:'Imperfect',W:'Well',MW:'Moderately well',VP:'Very poor',P:'Poor',NA:'Unclassified',WA:'Water',R:'Rapid',VA:'Variable'};
const on={bounds:true,wet:true,patch:true};
let all=[],matches=[],current=null,onlySaved=false,limit=40,prev,leads={};
try{leads=JSON.parse(localStorage.getItem('niagara-leads-v1')||'{}')}catch{}
function persist(){try{localStorage.setItem('niagara-leads-v1',JSON.stringify(leads))}catch{$('help').textContent='Storage unavailable. Export your leads before closing.'}savedLabel()}
function savedLabel(){$('saved').textContent='★ Saved ('+Object.keys(leads).length+')';$('saved').classList.toggle('active',onlySaved)}
async function unpack(str){let bytes=Uint8Array.from(atob(str),x=>x.charCodeAt(0));return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()}
function rings(data){return data.map(r=>{let pts=[],a=0,b=0;for(let i=0;i<r.length;i+=2)pts.push([43+(a+=r[i])/1e5,-79+(b+=r[i+1])/1e5]);return pts})}
function fit(rows){if(!rows.length)return;let b=L.latLngBounds([]);for(let d of rows)b.extend(d.box);map.fitBounds(b,{padding:[28,28],maxZoom:17,animate:false})}
// Cache world-space paths at a fixed zoom. Leaflet moves the overlay during gestures.
const baseZoom=16,project=pt=>map.project(pt,baseZoom);
function geometry(d,i){
 const cache=d.paths||(d.paths=[]);
 if(cache[i])return cache[i];
 const path=new Path2D();
 for(const ring of d.geo[i]){
  ring.forEach((pt,j)=>{const p=project(pt);if(j)path.lineTo(p.x,p.y);else path.moveTo(p.x,p.y)});
  path.closePath()
 }
 return cache[i]=path
}
const canvas=L.DomUtil.create('canvas','leaflet-zoom-animated',map.getPanes().overlayPane);
canvas.style.pointerEvents='none';
const ctx=canvas.getContext('2d'),hover=L.tooltip({direction:'top',offset:[0,-8]});
let origin,drawZoom,frame=0,moving=false,inView=[],hovered;
function redraw(){if(!frame)frame=requestAnimationFrame(render)}
function render(){
 frame=0;if(moving)return;
 const size=map.getSize(),pad=size.multiplyBy(.16).round(),pos=pad.multiplyBy(-1);
 const ratio=Math.min(devicePixelRatio||1,2),dim=size.add(pad.multiplyBy(2));
 drawZoom=map.getZoom();origin=map.containerPointToLatLng(pos);
 const offset=map.containerPointToLayerPoint(pos);
 L.DomUtil.setPosition(canvas,offset);
 canvas.width=Math.ceil(dim.x*ratio);canvas.height=Math.ceil(dim.y*ratio);
 canvas.style.width=dim.x+'px';canvas.style.height=dim.y+'px';
 const scale=map.getZoomScale(drawZoom,baseZoom),o=project(origin);
 ctx.setTransform(scale*ratio,0,0,scale*ratio,-o.x*scale*ratio,-o.y*scale*ratio);
 const bounds=map.getBounds().pad(.17);
 const sparse=drawZoom<14&&matches.length>15000;
 inView=matches.filter(d=>d!==current&&(!sparse||d[5]||d[21]||d[18]>=2||links[d[0]]?.[0][0]===0)&&d.box.intersects(bounds));
 if(!current)$('help').textContent=sparse?'Zoom to level 14 for small parcels · All matches are in the list':'Click a parcel or select a result to inspect it.';
 for(const d of inView)decode(d);
 if(current)inView.push(current);
 const styles=[['bounds','#10684f',.13],['wet','#0075cb',.68],['patch','#ffad00',.9]];
 for(let i=0;i<3;i++){
  const [k,color,opacity]=styles[i];if(!on[k])continue;
  ctx.fillStyle=ctx.strokeStyle=color;ctx.lineWidth=(i===0?1.25:.65)/scale;
  for(const d of inView){
   if(!d.geo[i].length)continue;
   const p=geometry(d,i);ctx.globalAlpha=opacity;ctx.fill(p,'evenodd');
   ctx.globalAlpha=.9;ctx.stroke(p)
  }
 }
 if(current){ctx.globalAlpha=1;ctx.strokeStyle='#cb174c';ctx.lineWidth=3/scale;ctx.stroke(geometry(current,0))}
 ctx.resetTransform()
}
map.on('zoomanim',e=>{
 if(!origin)return;
 const scale=map.getZoomScale(e.zoom,drawZoom);
 const dest=map.project(origin,e.zoom).subtract(map.project(e.center,e.zoom)).add(map.getSize().divideBy(2)).add(map.containerPointToLayerPoint([0,0]));
 L.DomUtil.setTransform(canvas,dest,scale)
});
function hit(ll){
 const p=project(ll);
 for(let j=inView.length-1;j>=0;j--){
  const d=inView[j];if(!d.box.contains(ll))continue;
  for(const [i,key] of ['bounds','wet','patch'].entries())if(on[key]&&d.geo[i].length&&ctx.isPointInPath(geometry(d,i),p.x,p.y,'evenodd'))return d
 }
}
function hideTip(){hover.remove();hovered=null;map.getContainer().style.cursor=''}
map.on('movestart zoomstart',()=>{moving=true;hideTip()});
map.on('moveend',()=>{moving=false;if(!current&&$('visible').checked)apply(false);else redraw()});
map.on('resize',redraw);map.on('mouseout',hideTip);
map.on('click',e=>{const d=hit(e.latlng);if(d&&d!==current)select(d)});
let pending=false;
map.on('mousemove',e=>{
 if(moving||pending)return;
 pending=true;requestAnimationFrame(()=>{
  pending=false;if(moving)return;const d=hit(e.latlng);
  if(!d){if(hovered)hideTip();return}
  if(hovered!==d){hovered=d;map.getContainer().style.cursor='pointer';hover.setLatLng(e.latlng).setContent('<b>'+d[1]+' · M'+d[0]+'</b><br>'+ac(d[21])+' wetland ac · '+num(d[5])+' ac woodland').addTo(map)}
  else hover.setLatLng(e.latlng)
 })
});
let lookup;
async function ownership(d){
 lookup?.abort();if(!d[19])return;
 const request=lookup=new AbortController(),timer=setTimeout(()=>request.abort(),10000);
 const box=$('historical');
 try{
  const params=new URLSearchParams({objectIds:d[19],outFields:'OBJECTID_1,Owner,Full_Stree,Municipali,PropCode',returnGeometry:'false',f:'json'});
  const response=await fetch('https://services1.arcgis.com/d0ZCwU7eGKVeNiEE/ArcGIS/rest/services/Parcels_Cityview/FeatureServer/0/query?'+params,{signal:request.signal,cache:'no-store',referrerPolicy:'no-referrer'});
  const a=(await response.json()).features?.[0]?.attributes;
  if(!a||Number(a.OBJECTID_1)!==d[19])throw Error();
  if(current!==d||lookup!==request)return;
  box.replaceChildren();
  for(const [key,v] of [['Recorded owner',a.Owner],['Property address',a.Full_Stree],['Municipality',a.Municipali],['Property code',a.PropCode]]){
   const label=document.createElement('small'),val=document.createElement('strong');label.textContent=key;val.textContent=String(v??'').trim()||'Not listed';box.append(label,val)
  }
 }catch{if(current===d&&lookup===request)box.textContent='Assessment unavailable. Use the source link below.'}
 finally{clearTimeout(timer)}
}
for(let k in on)$(k).onclick=()=>{on[k]=!on[k];$(k).classList.toggle('disabled',!on[k]);redraw()}
const row=(a,b)=>'<div class="metric"><span>'+a+'</span><b>'+b+'</b></div>';
function select(d){
 if(!current)prev=[map.getCenter(),map.getZoom(),$('list').scrollTop];
 decode(d);current=d;$('finder').hidden=true;$('detail').hidden=false;$('panel').scrollTop=0;
 let a=d[20],lat=a?a[4]:d[17],lon=a?a[5]:d[16],lead=leads[d[0]];
 $('detail').innerHTML='<div class="pair"><button id="back">← Results</button><button id="save">'+(lead?'★ Remove lead':'☆ Save lead')+'</button></div><h2>'+d[1]+'</h2>M'+d[0]+' · '+owners[d[2]]+' · 2020 estimate'+
 '<div class="box"><b>'+ac(d[21])+' wetland acres</b> of '+num(d[18])+' ac<br>'+d[3]+' · '+(d[15]?'Provincial significance flagged':'Provincial status unconfirmed')+'</div>'+
 '<div class="box"><b>'+num(d[5])+' woodland acres</b><br>'+(d[5]?'Largest screened patch · '+d[6]+'/100<br>CAD $'+num(Math.round(1500*d[5]))+' at $1,500/ac before costs':'No woodland patch passed the screening criteria.')+'</div>'+
 businessCard(d)+'<h3>Ownership & location</h3><div class=box><strong>NPCA assessment · February 2020</strong><div id=historical>'+(d[19]?'Loading assessment…':'No unique assessment match.')+'</div><small>Historical record, not verified current title. Names may be abbreviated.</small></div>'+(d[19]?'<a target="_blank" rel="noopener" href="https://services1.arcgis.com/d0ZCwU7eGKVeNiEE/ArcGIS/rest/services/Parcels_Cityview/FeatureServer/0/query?objectIds='+d[19]+'&outFields=OBJECTID_1%2COwner%2CFull_Stree%2CMunicipali%2CPropCode&returnGeometry=false&f=html">Open NPCA record #'+d[19]+' ↗</a><br>':'Source ID ambiguous. Verify spatially.<br>')+
 '<a target="_blank" rel="noopener" href="https://www.onland.ca/ui/">Verify title via OnLand ↗</a><br><a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+lat+','+lon+'">'+(a?'Woodland':'Parcel')+' pin · '+lat+', '+lon+' ↗</a><small>Reference point only. Verify access and permission.</small>'+
 '<div id="notes"></div><h3>Parcel ecology</h3>'+(d[22]===false?'<small>Single point estimate only. Parcel smaller or narrower than the sampling grid.</small>':'')+row('Tree cover',d[7]+'%')+row('Deciduous cover',d[8]+'%')+row('Cropland',d[9]+'%')+row('Drainage',dr[d[11]])+row('Elevation',d[12]+' m')+row('Median slope',d[13]+'%')+row('Seasonal water · 2021',d[14]+'%')+row('Parcel edge to road',d[10]+' m')+
 (a?'<h3>Inside the woodland patch</h3>'+row('Nearest road',a[0]+' m')+row('Deciduous',a[1]+'%')+row('Average slope',a[2]+'%')+row('Imperfect drainage',a[3]+'%'):'')+'<p><a href="https://npca.ca/services/permits" target="_blank" rel="noopener">Check NPCA restrictions ↗</a></p>';
 $('make').onclick=()=>proposal(d);
 $('save').onclick=()=>{if(leads[d[0]]){if(leads[d[0]].note&&!confirm('Remove this lead and its notes?'))return;delete leads[d[0]]}else leads[d[0]]={stage:'Research',note:''};persist();notes(d)};
 $('back').onclick=back;notes(d);ownership(d);if(map.getZoom()<14||!map.getBounds().contains(d.box))fit([d]);redraw();$('help').textContent='M'+d[0]+' · Selected parcel outlined in red';
}
function notes(d){let l=leads[d[0]];$('save').textContent=l?'★ Remove lead':'☆ Save lead';$('notes').innerHTML=l?'<h3>Lead notes · saved locally</h3><select id="stage"><option>Research</option><option>Verify title</option><option>Contacted</option><option>Visit planned</option><option>Passed</option></select><textarea id="note" placeholder="Access, contact, next steps…" rows="3"></textarea>':'';if(l){$('stage').value=l.stage;$('note').value=l.note;$('stage').onchange=$('note').oninput=()=>{l.stage=$('stage').value;l.note=$('note').value;persist()}}}
function back(){lookup?.abort();current=null;$('finder').hidden=false;$('detail').hidden=true;$('help').textContent='Click a parcel or select a result to inspect it.';if(prev)map.setView(prev[0],prev[1],{animate:false});apply(false);$('list').scrollTop=prev?.[2]||0}
function results(){
 $('list').innerHTML=matches.slice(0,limit).map((d,i)=>'<button class="result" data-i="'+i+'"><strong>'+($('scope').value==='wet'?ac(d[21])+' wet':num(d[5])+' wood')+' ac</strong><b>'+(leads[d[0]]?'★ ':'')+d[1]+'</b> · M'+d[0]+'<small>'+(d[21]?ac(d[21])+' ac '+d[3]:'No mapped wetland')+' · '+owners[d[2]]+' · '+d[6]+'/100'+(leads[d[0]]?' · '+leads[d[0]].stage:'')+'</small>'+businessLabel(d)+'</button>').join('')+(matches.length>limit?'<button id="next">Load 40 more</button>':'')||'<div class="empty">'+(onlySaved?'No saved leads match. Click Saved again to browse.':'No parcels match. Reset filters or expand the map.')+'</div>';
 if($('next'))$('next').onclick=()=>{limit+=40;results()}
}
$('list').onclick=e=>{let b=e.target.closest('[data-i]');if(b)select(matches[+b.dataset.i])};
function apply(recenter){
 const val=k=>$(k).value,t=val('town'),o=val('owner'),type=val('type'),s=+val('sort'),b=map.getBounds(),q=val('ref').replace(/[^0-9]/g,'');
 const scope=val('scope'),kind=val('biz'),term=val('search').trim().toLowerCase(),id=/^m?\d+$/.test(term)?Number(term.replace('m','')):0;
 const min=+val('min'),max=val('max')===''?Infinity:+val('max'),woods=+val('woods'),trees=+val('tree'),[farm,near,flag,water,visible]=['farm','near','flag','water','visible'].map(k=>$(k).checked);
 const wanted=new Set(directory.flatMap((v,i)=>v[0].toLowerCase().includes(term)?[i]:[]));
 matches=all.filter(d=>(!onlySaved||leads[d[0]])&&(!t||d[1]===t)&&(!o||d[2]===+o)&&(!type||d[3]===type)&&d[21]>=min&&d[21]<=max&&d[5]>=woods&&d[7]>=trees&&(!farm||d[9]>=5)&&(!near||d[10]<=100)&&(!flag||!d[15])&&(!water||!d[14])&&(!visible||d.box.intersects(b))&&(!q||String(d[0]).includes(q))&&
 (!scope||(scope==='wood'?d[5]>0:scope==='wet'?d[3]!=='None mapped':d[3]==='None mapped'))&&
 (!id||d[0]===id)&&(!(kind||term&&!id)||links[d[0]]?.some(([m,i])=>(!term||id||wanted.has(i))&&(!kind||kind==='close'||(kind==='off'?links[d[0]][0][0]>0:m===0&&(kind!=='contact'||directory[i].slice(2,5).some(Boolean)))))));
 matches.sort((a,b)=>(b[s]-a[s])*(s===10?-1:1));limit=40;
 $('count').innerHTML='<b>'+num(matches.length)+'</b> parcels · <b>'+num(Math.round(matches.reduce((v,d)=>v+d[5],0)))+'</b> wood ac<br>'+num(Math.round(matches.reduce((v,d)=>v+d[21],0)))+' wetland ac · '+num(matches.filter(d=>links[d[0]]?.[0][0]===0).length)+' on-site matches';
 document.querySelectorAll('[data-min]').forEach(el=>el.classList.toggle('active',+el.dataset.min===+val('min')&&!val('max')));
 results();$('list').scrollTop=0;if(recenter&&!$('visible').checked)fit(matches);redraw()
}
function reset(saved=false){
 if(current)back();onlySaved=saved;savedLabel();for(let id of ['town','min','max','type','ref','woods','tree'])$(id).value='';for(let id of ['farm','near','flag','water','visible'])$(id).checked=false;$('owner').value=saved?'':'1';$('scope').value=saved?'':'wood';$('search').value=$('biz').value='';$('sort').value='5';apply(true)
}
$('saved').onclick=()=>reset(!onlySaved);$('reset').onclick=()=>reset();$('fit').onclick=()=>fit(matches);
$('region').onclick=()=>fit(all);$('more').onclick=()=>{$('extra').hidden=!$('extra').hidden;$('more').textContent=$('extra').hidden?'Filters +':'Done'};
$('chips').onclick=e=>{if(e.target.dataset.min!=null){$('min').value=e.target.dataset.min;$('max').value='';apply(false)}};
$('finder').oninput=e=>{if(e.target.id==='search'&&/^m?\d+$/i.test(e.target.value.trim())){for(const k of ['scope','town','owner','type','biz','min','max','woods','tree','ref'])$(k).value='';for(const k of ['farm','water','near','visible','flag'])$(k).checked=false}if(e.target.id==='scope')$('sort').value=e.target.value==='wet'?'21':'5';if(e.target.matches('input,select'))apply(['town','scope','biz','search'].includes(e.target.id))};
$('info').onclick=()=>$('about').showModal();$('close').onclick=()=>$('about').close();
document.onkeydown=e=>{if(e.key==='Escape'&&current&&!$('about').open&&!$('kit').open)back()};
$('export').onclick=()=>{let rows=[['Map ID','Municipality','Ownership estimate 2020','NPCA ID','Wetland type','Wetland acres','Parcel acres','Woodland acres','Score','Trees %','Deciduous %','Crop %','Road gap m','Drainage','Slope %','Provincial flag','Reference latitude','Reference longitude','Stage','Notes','Business','Location evidence','Website','Phone','Business email','Listing source'],...matches.map(d=>['M'+d[0],d[1],owners[d[2]],d[19],d[3],d[21],d[18],d[5],d[6],d[7],d[8],d[9],d[10],dr[d[11]],d[13],d[15],d[20]?.[4]??d[17],d[20]?.[5]??d[16],leads[d[0]]?.stage,leads[d[0]]?.note,...contactFields(d)])];let a=document.createElement('a');a.download='mushroommap-leads.csv';a.href=URL.createObjectURL(new Blob([rows.map(r=>r.map(v=>'"'+(typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'":"")+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
async function init(){
 let [data,municipal,...parts]=await Promise.all([window.records,window.towns,...Array.from({length:7},(_,i)=>window['geo'+i])].map(unpack)),shapes=parts.flat();
 for(let [n,r] of municipal)L.polygon(rings(r),{color:'#456157',weight:1,dashArray:'5 5',fill:false,interactive:false}).addTo(map);
 all=data.map((d,i)=>{d.geo=shapes[i].map(rings);d.box=L.latLngBounds(d.geo[0].flat());return d}).filter(d=>d.box.isValid());
 const extra=await unpack(window.inventory);window.inventory=null;
 for(const [d,r,p] of extra){
  let l=Infinity,b=Infinity,t=-Infinity,h=-Infinity;
  for(const ring of r){let x=0,y=0;for(let i=0;i<ring.length;i+=2){y+=ring[i];x+=ring[i+1];l=Math.min(l,x);h=Math.max(h,x);t=Math.max(t,y);b=Math.min(b,y)}}
  d.box=L.latLngBounds([43+b/1e5,-79+l/1e5],[43+t/1e5,-79+h/1e5]);d.raw=[r,[],p];all.push(d)
 }
 for(const [name] of directory)$('names').append(new Option(name,name));
 for(let [k,i] of [['town',1],['type',3]])for(let v of [...new Set(all.map(d=>d[i]))].sort())$(k).add(new Option(v,v));
 reset()
}
init().catch(e=>{$('count').textContent='Could not load parcel data. Open in a current browser and reload.';console.error(e)})
