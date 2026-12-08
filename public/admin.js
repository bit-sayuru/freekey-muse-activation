const $ = (s) => document.querySelector(s);
let token = localStorage.getItem('fk_admin_token');
const headers = () => ({'content-type':'application/json', authorization:`Bearer ${token}`});
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(path, opts={}) {
  const r = await fetch(path, {...opts, headers:{...headers(), ...(opts.headers||{})}});
  const raw = await r.text(); let d={}; try { d=raw ? JSON.parse(raw) : {}; } catch { d={error:raw || `HTTP ${r.status}`}; }
  if (!r.ok) throw new Error(d.error || `Request failed (${r.status})`);
  return d;
}
function show() {
  $('#loginPanel').hidden = !!token;
  $('#dashboard').hidden = !token;
  if (token) refresh();
}
$('#loginForm').onsubmit = async e => {
  e.preventDefault();
  try {
    const r=await fetch('/api/admin/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password:new FormData(e.currentTarget).get('password')})});
    const d=await r.json(); if(!r.ok) throw new Error(d.error||'Login failed');
    token=d.token; localStorage.setItem('fk_admin_token',token); $('#loginError').textContent=''; show();
  } catch(x) { $('#loginError').textContent=x.message; }
};
$('#logout').onclick = async () => { try { await api('/api/admin/logout',{method:'POST'}); } catch {} localStorage.removeItem('fk_admin_token'); token=null; show(); };
async function refresh(){ try { await Promise.all([products(),inventory(),orders()]); } catch(e) { if(e.message.toLowerCase().includes('unauthorized')) { token=null;localStorage.removeItem('fk_admin_token');show(); } else alert(e.message); } }
async function products(){
  const d=await api('/api/admin/products');
  $('#productEditor').innerHTML=d.products.map(p=>`<form class="productedit" data-id="${esc(p.id)}"><div><b>${esc(p.name)}</b><small>${esc(p.description)}</small></div><label>Price (LKR)<input type="number" min="0" step="1" name="price" value="${Number(p.price_lkr)||0}" required></label><label class="checklabel"><input type="checkbox" name="active" ${p.active?'checked':''}> Active</label><button type="submit" class="btn secondary">Save</button></form>`).join('');
  document.querySelectorAll('.productedit').forEach(f=>f.onsubmit=async e=>{e.preventDefault();const fd=new FormData(f);try{await api('/api/admin/products',{method:'POST',body:JSON.stringify({id:f.dataset.id,price_lkr:fd.get('price'),active:fd.has('active'),description:f.querySelector('small').textContent})});alert('Package updated');}catch(x){alert(x.message);}});
}
async function inventory(){
  const d=await api('/api/admin/inventory');
  const available=d.items.filter(i=>i.status==='available').length;
  $('#inventoryList').innerHTML=`<p class="muted">Available stock: <b>${available}</b> · Total records: <b>${d.items.length}</b></p>`+(d.items.length?`<div class="tablewrap"><table><thead><tr><th>Package</th><th>Internal note</th><th>Status</th><th>Added</th><th>Actions</th></tr></thead><tbody>${d.items.map(i=>`<tr><td>${esc(i.name)}</td><td>${esc(i.note||'—')}</td><td><span class="pill ${i.status==='available'?'available':'out'}">${esc(i.status)}</span></td><td>${i.created_at?new Date(i.created_at.replace(' ','T')+'Z').toLocaleDateString():'—'}</td><td><button type="button" class="textbtn edit" data-id="${esc(i.id)}">Edit</button> ${i.status==='available'||i.status==='disabled'?`<button type="button" class="textbtn toggle" data-id="${esc(i.id)}" data-status="${esc(i.status)}">${i.status==='available'?'Disable':'Enable'}</button>`:''} ${i.status==='available'||i.status==='disabled'?`<button type="button" class="textbtn del" data-id="${esc(i.id)}">Delete</button>`:''}</td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">No inventory added yet.</p>');
  document.querySelectorAll('.edit').forEach(b=>b.onclick=async()=>{
    const item=d.items.find(x=>x.id===b.dataset.id); if(!item)return;
    const value=prompt('Edit account details / activation code:',item.secret_value||''); if(value===null)return;
    if(!value.trim()){alert('Details/code cannot be empty.');return;}
    const note=prompt('Edit internal note:',item.note||''); if(note===null)return;
    try{await api('/api/admin/inventory/'+encodeURIComponent(item.id),{method:'PUT',body:JSON.stringify({secret_value:value,note})});await inventory();alert('Inventory item updated.');}catch(e){alert(e.message);}
  });
  document.querySelectorAll('.toggle').forEach(b=>b.onclick=async()=>{const next=b.dataset.status==='available'?'disabled':'available';if(!confirm(`${next==='disabled'?'Disable':'Enable'} this stock item?`))return;try{await api('/api/admin/inventory/'+encodeURIComponent(b.dataset.id),{method:'PUT',body:JSON.stringify({status:next})});await inventory();}catch(e){alert(e.message);}});
  document.querySelectorAll('.del').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this stock item?'))return;try{await api('/api/admin/inventory/'+encodeURIComponent(b.dataset.id),{method:'DELETE'});await inventory();}catch(e){alert(e.message);}});
}
async function orders(){const d=await api('/api/admin/orders');$('#ordersList').innerHTML=d.orders.length?`<div class="tablewrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Package</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>${d.orders.map(o=>`<tr><td title="${esc(o.id)}">${esc(o.id.slice(0,8))}</td><td>${esc(o.customer_name)}<small>${esc(o.customer_email)}<br>${esc(o.customer_whatsapp)}</small></td><td>${esc(o.product_id)}</td><td>LKR ${Number(o.amount_lkr).toLocaleString()}</td><td>${esc(o.status)}</td><td>${new Date(o.created_at+'Z').toLocaleString()}</td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">No orders yet.</p>';}
$('#stockForm').onsubmit=async e=>{
  e.preventDefault(); const form=e.currentTarget, button=form.querySelector('button[type="submit"],button:not([type])');
  const fd=new FormData(form); const message=$('#stockMessage');
  if(button){button.disabled=true;button.textContent='Adding…';}
  message.textContent='Saving stock…';
  try{
    const result=await api('/api/admin/inventory',{method:'POST',body:JSON.stringify({product_id:fd.get('product_id'),secret_value:fd.get('secret_value'),note:fd.get('note')})});
    form.reset(); message.textContent='Stock added successfully.'; await inventory();
  }catch(x){message.textContent='Could not add stock: '+x.message;}
  finally{if(button){button.disabled=false;button.textContent='Add to inventory';}}
};
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('.tabpane').forEach(x=>x.hidden=x.id!==b.dataset.tab);if(b.dataset.tab==='inventoryTab')inventory().catch(e=>$('#stockMessage').textContent=e.message);});
show();
