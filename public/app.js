'use strict';
const $=id=>document.getElementById(id),num=n=>n.toLocaleString('en-CA',{maximumFractionDigits:2}),ac=n=>n>0&&n<.01?'<0.01':num(n);
const map=L.map('map',{preferCanvas:true,zoomControl:false,maxZoom:19,minZoom:8}).setView([43.06,-79.35],10);
L.control.zoom({position:'topright'}).addTo(map);
const streets=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',maxZoom:19}).addTo(map);
const sat=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{attribution:'Imagery © Esri, Maxar, Earthstar Geographics, GIS Community',maxZoom:19});
function basemap(s){map.removeLayer(s?streets:sat);(s?sat:streets).addTo(map);$('street').classList.toggle('active',!s);$('sat').classList.toggle('active',s)}
$('street').onclick=()=>basemap(false);$('sat').onclick=()=>basemap(true);
const owners=['Unresolved','Likely private','Likely public'],dr={I:'Imperfect',W:'Well',MW:'Moderately well',VP:'Very poor',P:'Poor',NA:'Unclassified',WA:'Water',R:'Rapid',VA:'Variable'};
const group=L.layerGroup().addTo(map),focus=L.layerGroup().addTo(map),on={bounds:true,wet:true,patch:true};
let all=[],matches=[],current=null,onlySaved=false,limit=40,prev,leads={};
try{leads=JSON.parse(localStorage.getItem('niagara-leads-v1')||'{}')}catch{}
function persist(){try{localStorage.setItem('niagara-leads-v1',JSON.stringify(leads))}catch{$('help').textContent='Storage unavailable. Export your leads before closing.'}savedLabel()}
function savedLabel(){$('saved').textContent='★ Saved ('+Object.keys(leads).length+')';$('saved').classList.toggle('active',onlySaved)}
async function unpack(str){let bytes=Uint8Array.from(atob(str),x=>x.charCodeAt(0));return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()}
function rings(data){return data.map(r=>{let pts=[],a=0,b=0;for(let i=0;i<r.length;i+=2)pts.push([43+(a+=r[i])/1e5,-79+(b+=r[i+1])/1e5]);return pts})}
function fit(rows){if(!rows.length)return;let b=L.latLngBounds([]);for(let d of rows)b.extend(d.box);map.fitBounds(b,{padding:[28,28],maxZoom:17,animate:false})}
function paint(d,target,selected){
 const styles=[['bounds','#10684f',selected?.16:.13],['wet','#0075cb',.67],['patch','#ffad00',.86]];
 styles.forEach(([k,color,opacity],i)=>{
 if(!d.geo[i].length||!on[k])return;
 let layer=L.polygon(d.geo[i],{color:selected&&i===0?'#d22b51':color,fillColor:color,weight:selected&&i===0?3:i===0?1.4:.7,fillOpacity:opacity,bubblingMouseEvents:false}).addTo(target);
 layer.on('click',()=>select(d)).bindTooltip('<b>'+d[1]+' · M'+d[0]+'</b><br>'+ac(d[21])+' wetland ac · '+num(d[5])+' woodland ac');
 })}
function redraw(){
 group.clearLayers();focus.clearLayers();let b=map.getBounds().pad(.08);
 for(let d of matches)if(d!==current&&d.box.intersects(b))paint(d,group,false);
 if(current)paint(current,focus,true)
}
for(let k in on)$(k).onclick=()=>{on[k]=!on[k];$(k).classList.toggle('disabled',!on[k]);redraw()}
const row=(a,b)=>'<div class="metric"><span>'+a+'</span><b>'+b+'</b></div>';
function select(d){
 if(!current)prev=[map.getCenter(),map.getZoom(),$('list').scrollTop];
 current=d;$('finder').hidden=true;$('detail').hidden=false;$('panel').scrollTop=0;
 let a=d[20],lat=a?a[4]:d[17],lon=a?a[5]:d[16],lead=leads[d[0]];
 $('detail').innerHTML='<div class="pair"><button id="back">← Results</button><button id="save">'+(lead?'★ Remove lead':'☆ Save lead')+'</button></div><h2>'+d[1]+'</h2>M'+d[0]+' · '+owners[d[2]]+' · 2020 estimate'+
 '<div class="box"><b>'+ac(d[21])+' wetland acres</b> of '+num(d[18])+' ac<br>'+d[3]+' · '+(d[15]?'Provincial significance flagged':'Provincial status unconfirmed')+'</div>'+
 '<div class="box"><b>'+num(d[5])+' woodland acres</b><br>'+(d[5]?'Largest screened patch · '+d[6]+'/100<br>CAD $'+num(Math.round(1500*d[5]))+' at $1,500/ac before costs':'No adjacent patch passed the screening criteria.')+'</div>'+
 '<h3>Ownership & location</h3>'+(d[19]?'<a target="_blank" rel="noopener" href="https://services1.arcgis.com/d0ZCwU7eGKVeNiEE/ArcGIS/rest/services/Parcels_Cityview/FeatureServer/0/query?objectIds='+d[19]+'&outFields=OBJECTID_1%2COwner%2CFull_Stree%2CMunicipali%2CPropCode&returnGeometry=false&f=html">Open NPCA record #'+d[19]+' ↗</a><br>':'Source ID ambiguous. Verify spatially.<br>')+
 '<a target="_blank" rel="noopener" href="https://www.onland.ca/ui/">Verify title via OnLand ↗</a><br><a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+lat+','+lon+'">'+(a?'Woodland':'Wetland')+' pin · '+lat+', '+lon+' ↗</a><small>Reference point only. Verify access and permission.</small>'+
 '<div id="notes"></div><h3>Parcel ecology</h3>'+row('Tree cover',d[7]+'%')+row('Deciduous cover',d[8]+'%')+row('Cropland',d[9]+'%')+row('Drainage',dr[d[11]])+row('Elevation',d[12]+' m')+row('Median slope',d[13]+'%')+row('Seasonal water · 2021',d[14]+'%')+row('Parcel edge to road',d[10]+' m')+
 (a?'<h3>Inside the woodland patch</h3>'+row('Nearest road',a[0]+' m')+row('Deciduous',a[1]+'%')+row('Average slope',a[2]+'%')+row('Imperfect drainage',a[3]+'%'):'')+'<p><a href="https://npca.ca/services/permits" target="_blank" rel="noopener">Check NPCA restrictions ↗</a></p>';
 $('save').onclick=()=>{if(leads[d[0]]){if(leads[d[0]].note&&!confirm('Remove this lead and its notes?'))return;delete leads[d[0]]}else leads[d[0]]={stage:'Research',note:''};persist();notes(d)};
 $('back').onclick=back;notes(d);fit([d]);redraw();$('help').textContent='M'+d[0]+' · Selected parcel outlined in red';
}
function notes(d){let l=leads[d[0]];$('save').textContent=l?'★ Remove lead':'☆ Save lead';$('notes').innerHTML=l?'<h3>Lead notes · saved locally</h3><select id="stage"><option>Research</option><option>Verify title</option><option>Contacted</option><option>Visit planned</option><option>Passed</option></select><textarea id="note" placeholder="Access, contact, next steps…" rows="3"></textarea>':'';if(l){$('stage').value=l.stage;$('note').value=l.note;$('stage').onchange=$('note').oninput=()=>{l.stage=$('stage').value;l.note=$('note').value;persist()}}}
function back(){current=null;$('finder').hidden=false;$('detail').hidden=true;$('help').textContent='Click a parcel or select a result to inspect it.';if(prev)map.setView(prev[0],prev[1],{animate:false});apply(false);$('list').scrollTop=prev?.[2]||0}
function results(){
 $('list').innerHTML=matches.slice(0,limit).map((d,i)=>'<button class="result" data-i="'+i+'"><strong>'+ac(d[21])+' ac</strong><b>'+(leads[d[0]]?'★ ':'')+d[1]+'</b> · M'+d[0]+'<small>'+d[3]+' · '+owners[d[2]]+' · '+num(d[5])+' ac woodland'+(leads[d[0]]?' · '+leads[d[0]].stage:'')+'</small></button>').join('')+(matches.length>limit?'<button id="next">Load 40 more</button>':'')||'<div class="empty">'+(onlySaved?'No saved leads match. Click Saved again to browse.':'No parcels match. Reset filters or expand the map.')+'</div>';
 if($('next'))$('next').onclick=()=>{limit+=40;results()}
}
$('list').onclick=e=>{let b=e.target.closest('[data-i]');if(b)select(matches[+b.dataset.i])};
function apply(recenter){
 let val=k=>$(k).value,t=val('town'),o=val('owner'),type=val('type'),s=+val('sort'),b=map.getBounds(),q=val('ref').replace(/[^0-9]/g,'');
 matches=all.filter(d=>(!onlySaved||leads[d[0]])&&(!t||d[1]===t)&&(!o||d[2]===+o)&&(!type||d[3]===type)&&d[21]>=+val('min')&&(val('max')===''||d[21]<=+val('max'))&&d[5]>=+val('woods')&&d[7]>=+val('tree')&&(!$('farm').checked||d[9]>=5)&&(!$('near').checked||d[10]<=100)&&(!$('flag').checked||!d[15])&&(!$('water').checked||!d[14])&&(!$('visible').checked||d.box.intersects(b))&&(!q||String(d[0]).includes(q)));
 matches.sort((a,b)=>(b[s]-a[s])*(s===10?-1:1));limit=40;
 $('count').innerHTML='<b>'+num(matches.length)+'</b> parcels · <b>'+num(Math.round(matches.reduce((v,d)=>v+d[21],0)))+'</b> wetland ac';
 document.querySelectorAll('[data-min]').forEach(el=>el.classList.toggle('active',+el.dataset.min===+val('min')&&!val('max')));
 results();$('list').scrollTop=0;if(recenter&&!$('visible').checked)fit(matches);redraw()
}
function reset(saved=false){
 if(current)back();onlySaved=saved;savedLabel();for(let id of ['town','min','max','type','ref','woods','tree'])$(id).value='';for(let id of ['farm','near','flag','water','visible'])$(id).checked=false;$('owner').value=saved?'':'1';$('sort').value='21';apply(true)
}
$('saved').onclick=()=>reset(!onlySaved);$('reset').onclick=()=>reset();$('fit').onclick=()=>fit(matches);
$('region').onclick=()=>fit(all);$('more').onclick=()=>{$('extra').hidden=!$('extra').hidden;$('more').textContent=$('extra').hidden?'Filters +':'Done'};
$('chips').onclick=e=>{if(e.target.dataset.min!=null){$('min').value=e.target.dataset.min;$('max').value='';apply(true)}};
$('finder').oninput=e=>{if(e.target.matches('input,select'))apply(e.target.id!=='sort'&&e.target.id!=='visible')};
$('info').onclick=()=>$('about').showModal();$('close').onclick=()=>$('about').close();
document.onkeydown=e=>{if(e.key==='Escape'&&current&&!$('about').open)back()};
$('export').onclick=()=>{let rows=[['Map ID','Municipality','Ownership estimate 2020','NPCA ID','Wetland type','Wetland acres','Parcel acres','Woodland acres','Score','Trees %','Deciduous %','Crop %','Road gap m','Drainage','Slope %','Provincial flag','Reference latitude','Reference longitude','Stage','Notes'],...matches.map(d=>['M'+d[0],d[1],owners[d[2]],d[19],d[3],d[21],d[18],d[5],d[6],d[7],d[8],d[9],d[10],dr[d[11]],d[13],d[15],d[20]?.[4]??d[17],d[20]?.[5]??d[16],leads[d[0]]?.stage,leads[d[0]]?.note])];let a=document.createElement('a');a.download='mushroommap-leads.csv';a.href=URL.createObjectURL(new Blob([rows.map(r=>r.map(v=>'"'+(typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'":"")+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
async function init(){
 let [data,municipal,...parts]=await Promise.all([window.records,window.towns,...Array.from({length:7},(_,i)=>window['geo'+i])].map(unpack)),shapes=parts.flat();
 for(let [n,r] of municipal)L.polygon(rings(r),{color:'#456157',weight:1,dashArray:'5 5',fill:false,interactive:false}).addTo(map);
 all=data.map((d,i)=>{d.geo=shapes[i].map(rings);d.box=L.latLngBounds(d.geo[0].flat());return d}).filter(d=>d.box.isValid());
 for(let [k,i] of [['town',1],['type',3]])for(let v of [...new Set(all.map(d=>d[i]))].sort())$(k).add(new Option(v,v));
 reset();map.on('moveend',()=>!current&&$('visible').checked?apply(false):redraw())
}
init().catch(e=>{$('count').textContent='Could not load parcel data. Open in a current browser and reload.';console.error(e)})
