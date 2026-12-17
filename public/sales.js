'use strict';
function decode(d){if(d.raw){d.geo=d.raw.map(rings);d.raw=null}}
function esc(s){return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')}
function evidence(m){return m?num(m)+' m away · nearby only':'Point inside parcel · operator unverified'}
function listings(d){
 const term=$('search').value.trim().toLowerCase();
 const rank=([m,i])=>(term&&directory[i][0].toLowerCase().includes(term)?-4:0)+(m?2:0)+(directory[i].slice(2,5).some(Boolean)?0:1);
 return [...(links[d[0]]||[])].sort((a,b)=>rank(a)-rank(b)||a[0]-b[0])
}
function contactFields(d){
 const first=listings(d)[0];if(!first)return Array(6).fill("");
 const [m,i]=first,[name,,site,tel,email,url]=directory[i];
 return [name,evidence(m),site,tel,email,url]
}
function businessLabel(d){
 const [name,ev]=contactFields(d);
 return name?'<small class="business">'+esc(name)+' · '+ev+'</small>':''
}
function businessCard(d){
 const items=listings(d).map(([m,i])=>{
  const [name,category,site,tel,email,url,address,y,x]=directory[i];
  const web=/^https?:\/\//i.test(site)?site:site?'https://'+site:'';
  const link=(url,label)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(label)+'</a>';
  return '<article><b>'+esc(name)+'</b><small>'+esc(category.replaceAll('_',' '))+' · '+evidence(m)+'</small>'+esc(address)+'<br>'+[web&&link(web,'Website'),tel&&link('tel:'+tel.replace(/[^+0-9]/g,''),tel),email&&link('mailto:'+encodeURIComponent(email),email),link(url,'Source ↗'),link('https://www.google.com/maps/search/?api=1&query='+y+','+x,'Pin')].filter(Boolean).join(' · ')+'</article>'
 });
 return '<button id="make">Create proposal & field sheet →</button><h3>Public business listings ('+items.length+')</h3>'+(items[0]||'No indexed business within 500 m.')+(items.length>1?'<details><summary>See '+(items.length-1)+' more listings</summary>'+items.slice(1).join('')+'</details>':'')+'<small>Confirm the operator independently. Nearby listings may be unrelated. © OpenStreetMap contributors · Niagara Region</small>'
}
function aerial(d){
 let z=19,p,q;
 do{p=map.project(d.box.getNorthWest(),z);q=map.project(d.box.getSouthEast(),z);if(q.x-p.x<700&&q.y-p.y<300)break;z--}while(z>=8);
 const l=Math.round((p.x+q.x)/2-390),t=Math.round((p.y+q.y)/2-180);
 let art='<rect width="780" height="360" fill="#dce9db"/>';
 for(let x=Math.floor(l/256);x<=(l+779)/256;x++)for(let y=Math.floor(t/256);y<=(t+359)/256;y++)
 art+='<image width="256" height="256" x="'+(256*x-l)+'" y="'+(256*y-t)+'" href="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'+z+'/'+y+'/'+x+'"/>';
 d.geo.forEach((rings,i)=>{
 const path=rings.map(r=>r.map((ll,j)=>{const a=map.project(ll,z);return (j?'L':'M')+(a.x-l).toFixed(1)+' '+(a.y-t).toFixed(1)}).join('')+'Z').join('');
 art+='<path d="'+path+'" fill-rule="evenodd" stroke-width="3" stroke="'+['#fc3267','#34bcff','#ffbf00'][i]+'" fill="'+['none','#007ed9','#ffbf00'][i]+'" fill-opacity=".55"/>'
 });
 return '<svg role="img" aria-label="Property boundary, wetland and woodland" viewBox="0 0 780 360">'+art+'</svg><small>Rose boundary · Blue wetland · Gold screened woodland · North ↑<br>Imagery © Esri, Maxar, Earthstar Geographics, GIS Community. Boundaries remain visible offline. NPCA parcels 2020 · Ontario wetlands · ESA WorldCover 2021</small>'
}
function proposal(d){
 const kit=$('kit'),size=Math.min(1,d[5]),pin=d[20]?d[20].slice(4):[d[17],d[16]];
 kit.innerHTML=`<div class="pair controls"><button id="dismiss">← Parcel</button><button id="pdf">Print / Save PDF</button></div>
 <h2>Woodland shiitake • ${d[1]} · M${d[0]}</h2>
 <div class="controls"><label>Confirmed business or recipient (optional)<input id="client" placeholder="Enter after verification"></label>
 <div class="pair"><label>Pilot acres<input type="number" id="area" value="${size}" min="0" max="${d[5]}" step=".001"></label><label>CAD per acre<input id="rate" type="number" min="0" value="1500"></label></div>
 <div class="pair"><label>Annual dried kg per acre<input id="yield" type="number" min="0"></label><label>Sale CAD/kg<input id="price" type="number" min="0"></label><label>Annual costs CAD<input id="cost" type="number" min="0"></label></div></div>
 <strong id="recipient"></strong>${aerial(d)}
 <p>${num(d[18])} parcel acres · ${ac(d[21])} wetland acres · ${num(d[5])} screened woodland acres · ${d[7]}% tree cover · ${dr[d[11]]||'Unknown'} drainage · ${d[13]}% median slope. ${d[15]?'Provincial wetland flag. ':''}Reference pin ${pin.join(', ')}.</p>
 <h3>Proposed pilot</h3><p id="estimate"></p>
 <p>Subject to permission and site review, we survey the site, prepare and inoculate hardwood logs, monitor, harvest, dry and package shiitake. The farm handles distribution. Confirm responsibilities, recurring costs and terms in writing.</p>
 <h3>Field visit checklist</h3>
 ${['Verify operator, landowner consent, permitted activities and NPCA constraints before entry.','Walk the gold area outside wetland setbacks. Check shade, drainage, flood marks and water supply.','Confirm vehicle access, log supply, handling space and distance to drying facilities.','Measure usable area and agree on sales channel, labour, food handling and pilot budget.'].map(v=>'<label><input type="checkbox"> '+v+'</label>').join('')}
 <div class="controls"><h3>Outreach draft</h3><small>Editing assumptions resets the draft. Verify the recipient and permission before contacting anyone.</small><textarea rows="9" id="draft"></textarea><button id="copy">Copy draft</button></div>`;
 const update=()=>{
  const client=$('client').value.trim(),a=+$('area').value,r=+$('rate').value,fee=a*r;
  $('recipient').textContent=client?'Prepared for '+client:'';
  const valid=a>0&&a<=d[5]&&r>=0&&$('rate').value!==''&&Number.isFinite(fee);
  let text=!d[5]?'No screened patch. Field review only.':!valid?'Enter a positive pilot area within the screened patch and a nonnegative rate.':a.toLocaleString("en-CA",{maximumFractionDigits:3})+' ac × CAD $'+num(r)+'/ac = CAD $'+num(fee)+' installation fee before tax.';
  if(valid&&['price','yield','cost'].every(k=>$(k).value!==''&&+$(k).value>=0)){
   const sales=a*$('yield').value*$('price').value;
   text+=' Illustrative annual sales CAD $'+num(sales)+', less CAD $'+num(+$('cost').value)+' operating costs leaves CAD $'+num(sales-$('cost').value)+' before installation and taxes. Yield and sale price are user assumptions.'
  }
  $('estimate').textContent=text+' Preliminary only. No yield or income is guaranteed.';
  $('draft').value='Subject: Woodland review in '+d[1]+'\n\nHello'+(client?' '+client:'')+',\n\nAre you the right person to discuss woodland use near '+pin.join(', ')+' in '+d[1]+'? '+(valid?'Our preliminary map suggests '+num(d[5])+' acres worth checking for a log-grown shiitake pilot. '+text.split(' Illustrative')[0]:'We would need to assess whether any ground is suitable before proposing a pilot.')+' We handle log preparation through packaging, and the farm distributes the mushrooms. Would you be open to a brief call before any site visit?\n\n[Name and contact details]';
 };
 kit.oninput=e=>{if(e.target.matches('.controls input'))update()};update();
 $('dismiss').onclick=()=>kit.close();$('pdf').onclick=()=>window.print();
 $('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('draft').value);$('copy').textContent='Copied'}catch{$('draft').select();$('copy').textContent='Select Copy on your device'}};
 kit.showModal();kit.scrollTop=0
}