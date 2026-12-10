const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const corsHeaders = {'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PUT,DELETE,OPTIONS','access-control-allow-headers':'content-type,authorization'};
const enc = new TextEncoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
async function hmac(secret, value){const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return b64(await crypto.subtle.sign('HMAC',key,enc.encode(value)));}
async function hash(v){return b64(await crypto.subtle.digest('SHA-256',enc.encode(v)));}
function id(){return crypto.randomUUID();}
function clean(s,max=200){return String(s||'').trim().slice(0,max);}
function lkrToUsd(lkr,env){const rate=Number(env.USD_PER_LKR||0.00325);return (Number(lkr)*rate).toFixed(2);}
async function paypalToken(env){const credentials=btoa(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_CLIENT_SECRET}`);const base=env.PAYPAL_ENV==='live'?'https://api-m.paypal.com':'https://api-m.sandbox.paypal.com';const r=await fetch(`${base}/v1/oauth2/token`,{method:'POST',headers:{authorization:`Basic ${credentials}`,'content-type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'});const d=await r.json();if(!r.ok)throw new Error(d.error_description||'PayPal authentication failed');return {token:d.access_token,base};}
async function adminOK(req,env){const auth=req.headers.get('authorization')||'';const token=auth.replace(/^Bearer\s+/i,'');if(!token)return false;const row=await env.DB.prepare('SELECT expires_at FROM admin_sessions WHERE token_hash=?').bind(await hash(token)).first();return !!row&&row.expires_at>Date.now();}
async function requireAdmin(req,env){return await adminOK(req,env);}
function htmlEscape(value){return String(value??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]));}
function linkifyHtml(value){
 const escaped=htmlEscape(value);
 return escaped.replace(/https?:\/\/[^\s<]+/gi, raw=>{
  let url=raw, tail='';
  while(/[.,!?;:)\]}]$/.test(url)){tail=url.slice(-1)+tail;url=url.slice(0,-1);}
  return `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>${tail}`;
 });
}
async function sendOrderEmail(env,order,delivery,productName){
 const current=await env.DB.prepare('SELECT email_status FROM orders WHERE id=?').bind(order.id).first();
 if(current?.email_status==='sent')return {sent:true,already_sent:true};
 // Claim this send attempt so repeated success-page loads do not send duplicate emails.
 const claim=await env.DB.prepare("UPDATE orders SET email_status='sending',email_attempted_at=CURRENT_TIMESTAMP WHERE id=? AND (email_status IN ('pending','failed') OR (email_status='sending' AND email_attempted_at < datetime('now','-5 minutes')))").bind(order.id).run();
 if(!claim.meta?.changes){
  const latest=await env.DB.prepare('SELECT email_status FROM orders WHERE id=?').bind(order.id).first();
  return {sent:latest?.email_status==='sent',pending:latest?.email_status==='sending'};
 }
 try{
  if(!env.RESEND_API_KEY)throw new Error('RESEND_API_KEY is not configured');
  const from=clean(env.EMAIL_FROM||env.RESEND_FROM||'Freekey Muse <orders@muse.freekeymail.dev>',200);
  const customer=htmlEscape(order.customer_name), product=htmlEscape(productName||order.product_id);
  const amount=`LKR ${Number(order.amount_lkr||0).toLocaleString('en-LK')}`;
  const tutorial=String(delivery.tutorial_url||'');
  const tutorialHtml=tutorial?`<div style="margin-top:20px;padding:18px;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;text-align:center"><h2 style="margin:0 0 10px;color:#4c1d95;font-size:18px">Video activation tutorial</h2><p style="margin:0 0 14px;color:#4b5563;font-size:14px">Watch the step-by-step video to complete your activation.</p><a href="${htmlEscape(tutorial)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#6d28d9;color:#fff;text-decoration:none;font-weight:700">Watch Activation Tutorial</a></div>`:'';
  const guide=String(delivery.activation_guide||'');
  const rows=[];
  if(delivery.temp_email)rows.push(`<p><strong>Temporary email:</strong> ${htmlEscape(delivery.temp_email)}</p>`);
  if(delivery.inbox_url)rows.push(`<p><strong>Temporary inbox:</strong> <a href="${htmlEscape(delivery.inbox_url)}" target="_blank" rel="noopener noreferrer">Open your email inbox</a></p>`);
  if(delivery.activation_url)rows.push(`<p><strong>Activation website:</strong> <a href="${htmlEscape(delivery.activation_url)}" target="_blank" rel="noopener noreferrer">Open Muse AI activation website</a></p>`);
  if(delivery.activation_code)rows.push(`<p><strong>Activation code:</strong> <code>${htmlEscape(delivery.activation_code)}</code></p>`);
  rows.push(`<p><strong>Muse AI website:</strong> <a href="https://muse.ai/" target="_blank" rel="noopener noreferrer">https://muse.ai/</a></p>`);
  const guideHtml=guide?`<div style="margin-top:24px;padding:22px;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;color:#241b35"><h2 style="margin:0 0 14px;color:#4c1d95;font-size:18px">Activation guide</h2><div style="color:#302844;font-size:14px;line-height:1.75;white-space:pre-wrap">${linkifyHtml(guide)}</div></div>`:'';
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Freekey Muse order confirmation</title></head><body style="margin:0;padding:28px 12px;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#1f2937"><div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden"><div style="padding:26px 28px;background:#171025"><div style="font-size:25px;font-weight:800;letter-spacing:.5px;color:#ffffff">FREEKEY <span style="color:#c4a5fd">MUSE</span></div><div style="margin-top:22px;display:inline-block;padding:7px 12px;border-radius:20px;background:#123c2e;color:#6ee7b7;font-size:12px;font-weight:700;letter-spacing:1.5px">PAYMENT CONFIRMED</div><h1 style="margin:14px 0 8px;color:#ffffff;font-size:27px;line-height:1.25">Payment successful!</h1><p style="margin:0;color:#e5e7eb;font-size:15px;line-height:1.6">Your order has been confirmed, ${customer}.</p><p style="margin:12px 0 0;padding:12px 14px;border-left:3px solid #a78bfa;background:#241a35;color:#eee8fa;font-size:14px;line-height:1.6">We've also sent a copy of your order details to the email address you provided. Check your Gmail inbox (or Spam folder) anytime to view them again.</p></div><div style="padding:26px 28px"><h2 style="margin:0 0 14px;color:#241b35;font-size:19px">Order summary</h2><div style="padding:16px;background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;font-size:14px;line-height:1.9;color:#374151"><div><strong>Order reference:</strong> ${htmlEscape(order.id)}</div><div><strong>Product:</strong> ${product}</div><div><strong>Amount:</strong> ${htmlEscape(amount)}</div></div><h2 style="margin:26px 0 14px;color:#241b35;font-size:19px">Your activation details</h2><div style="padding:18px;background:#ffffff;border:1px solid #e5e7eb;border-radius:10px;color:#1f2937;font-size:14px;line-height:1.7">${rows.join('')||'<p style="margin:0;color:#6b7280">Your activation details will be provided shortly.</p>'}</div>${guideHtml}${tutorialHtml}<p style="margin:24px 0 0;color:#6b7280;font-size:12px;line-height:1.6;text-align:center">Keep these details private. Contact Freekey Store support if you need help.</p></div></div></body></html>`;
  const text=`FREEKEY MUSE - Payment successful!\n\nHello ${order.customer_name},\nYour order has been confirmed.\nWe've also sent a copy of your order details to the email address you provided. Check your Gmail inbox (or Spam folder) anytime to view them again.\n\nOrder reference: ${order.id}\nProduct: ${productName||order.product_id}\nAmount: ${amount}\n\nYour activation details:\n${delivery.temp_email?`Temporary email: ${delivery.temp_email}\\n`:''}${delivery.inbox_url?`Temporary inbox: ${delivery.inbox_url}\\n`:''}${delivery.activation_url?`Activation website: ${delivery.activation_url}\\n`:''}${delivery.activation_code?`Activation code: ${delivery.activation_code}\\n`:''}\nActivation guide:\n${guide}\n${tutorial?`\nVideo activation tutorial: ${tutorial}\n`:''}\nKeep these details private. Contact Freekey Store support if you need help.`;
  const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{authorization:`Bearer ${env.RESEND_API_KEY}`,'content-type':'application/json'},body:JSON.stringify({from,to:[order.customer_email],subject:`Freekey Muse order confirmed - ${order.id}`,html,text})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.message||`Resend API returned HTTP ${response.status}`);
  await env.DB.prepare("UPDATE orders SET email_status='sent',email_sent_at=CURRENT_TIMESTAMP WHERE id=?").bind(order.id).run();
  console.log('Customer order email accepted by Resend',order.id,result.id||'');
  return {sent:true,resend_id:result.id||null};
 }catch(error){
  console.error('Customer order email failed',order.id,String(error));
  await env.DB.prepare("UPDATE orders SET email_status='failed' WHERE id=?").bind(order.id).run();
  return {sent:false};
 }
}
async function api(req,env){
 const url=new URL(req.url), path=url.pathname, method=req.method;
 if(method==='OPTIONS')return new Response(null,{headers:corsHeaders});
 try{
  if(path==='/api/products'&&method==='GET'){
   const {results}=await env.DB.prepare(`SELECT p.id,p.name,p.description,p.activation_guide,p.price_lkr,p.display_price_lkr,p.paypal_price_usd,p.tutorial_url,p.active,
    CASE WHEN p.id IN ('temp-mail','own-gmail') THEN (SELECT COUNT(*) FROM inventory i WHERE i.product_id=p.id AND i.status='available') ELSE NULL END AS stock
    FROM products p ORDER BY p.sort_order`).all();return json({products:results});
  }
  if(path==='/api/orders'&&method==='POST'){
   const body=await req.json();const productId=clean(body.product_id,40),name=clean(body.name,100),email=clean(body.email,180).toLowerCase(),whatsapp=clean(body.whatsapp,30);
   if(!name||!/^\S+@\S+\.\S+$/.test(email)||whatsapp.replace(/\D/g,'').length<8)return json({error:'Enter your name, valid Gmail/email address and WhatsApp number.'},400);
   const p=await env.DB.prepare('SELECT * FROM products WHERE id=? AND active=1').bind(productId).first();if(!p||!['temp-mail','own-gmail'].includes(productId))return json({error:'This package is not available for online checkout.'},400);
   const chargeUsd=/^\d+(?:\.\d{1,2})?$/.test(String(p.paypal_price_usd||''))&&Number(p.paypal_price_usd)>0?Number(p.paypal_price_usd).toFixed(2):lkrToUsd(p.price_lkr,env);if(Number(chargeUsd)<=0)return json({error:'This package is not yet priced. Please contact the store.'},400);
   const stock=await env.DB.prepare("SELECT COUNT(*) AS n FROM inventory WHERE product_id=? AND status='available'").bind(productId).first();if(!stock?.n)return json({error:'Sorry, this package is currently out of stock.'},409);
   const orderId=id(),usd=chargeUsd,customerPrice=Number(p.display_price_lkr)>0?Number(p.display_price_lkr):Number(p.price_lkr);await env.DB.prepare('INSERT INTO orders(id,product_id,customer_name,customer_email,customer_whatsapp,amount_lkr,amount_usd) VALUES(?,?,?,?,?,?,?)').bind(orderId,productId,name,email,whatsapp,customerPrice,usd).run();
   const {token,base}=await paypalToken(env);const pr=await fetch(`${base}/v2/checkout/orders`,{method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json','prefer':'return=representation'},body:JSON.stringify({intent:'CAPTURE',purchase_units:[{reference_id:orderId,custom_id:orderId,description:p.name,amount:{currency_code:'USD',value:usd}}],payment_source:{paypal:{experience_context:{payment_method_preference:'IMMEDIATE_PAYMENT_REQUIRED',brand_name:'Freekey Muse Activation',landing_page:'BILLING',user_action:'PAY_NOW',return_url:`${url.origin}/success.html?order=${orderId}`,cancel_url:`${url.origin}/?cancelled=1`}}}})});const pd=await pr.json();if(!pr.ok){await env.DB.prepare("UPDATE orders SET status='failed' WHERE id=?").bind(orderId).run();return json({error:pd.message||'Could not start PayPal checkout.'},502);}await env.DB.prepare('UPDATE orders SET paypal_order_id=? WHERE id=?').bind(pd.id,orderId).run();const approve=pd.links?.find(x=>x.rel==='payer-action'||x.rel==='approve')?.href;if(!approve)return json({error:'PayPal approval link missing.'},502);return json({approve_url:approve,order_id:orderId});
  }
  if(path==='/api/orders/capture'&&method==='POST'){
   const {order_id}=await req.json();
   const order=await env.DB.prepare('SELECT * FROM orders WHERE id=?').bind(clean(order_id,80)).first();
   if(!order)return json({error:'Order not found.'},404);
   if(['paid','delivered'].includes(order.status)){
    let saved=order.delivery_value;try{saved=JSON.parse(saved);}catch{}
    let emailResult={sent:false};
    if(order.status==='delivered'&&saved){const product=await env.DB.prepare('SELECT name FROM products WHERE id=?').bind(order.product_id).first();emailResult=await sendOrderEmail(env,order,saved,product?.name);}
    return json({status:order.status,delivery:saved,product_id:order.product_id,order_id:order.id,email_sent:!!emailResult.sent,email_pending:!!emailResult.pending});
   }
   if(!order.paypal_order_id)return json({error:'Payment order is missing.'},400);
   const {token,base}=await paypalToken(env);
   const captureResponse=await fetch(`${base}/v2/checkout/orders/${order.paypal_order_id}/capture`,{method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'}});
   const captureResult=await captureResponse.json();
   if(!captureResponse.ok&&captureResult.details?.[0]?.issue!=='ORDER_ALREADY_CAPTURED'){
    console.error('PayPal capture failed',captureResponse.status,captureResult.name||'',captureResult.details?.[0]?.issue||'');
    return json({error:'PayPal payment could not be confirmed. Please contact support with your order reference.'},402);
   }
   // Read the canonical PayPal order after capture; some capture responses omit reference fields.
   const check=await fetch(`${base}/v2/checkout/orders/${order.paypal_order_id}`,{headers:{authorization:`Bearer ${token}`,'content-type':'application/json'}});
   const d=await check.json();
   if(!check.ok){console.error('PayPal order lookup failed',check.status,d.name||'');return json({error:'Payment was received but could not yet be verified. Please contact support with your order reference.'},502);}
   const pu=d.purchase_units?.[0];
   const cap=pu?.payments?.captures?.find(x=>x.status==='COMPLETED');
   const paidAmount=cap?.amount?.value;
   const amountMatches=paidAmount!==undefined&&Math.round(Number(paidAmount)*100)===Math.round(Number(order.amount_usd)*100);
   const reference=pu?.custom_id||pu?.reference_id;
   const referenceMatches=!reference||reference===order.id;
   if(d.id!==order.paypal_order_id||d.status!=='COMPLETED'||!cap||cap.status!=='COMPLETED'||cap.amount?.currency_code!=='USD'||!amountMatches||!referenceMatches){
    console.error('PayPal verification mismatch',JSON.stringify({orderId:order.id,paypalOrderId:d.id,status:d.status,captureStatus:cap?.status,currency:cap?.amount?.currency_code,amount:paidAmount,expected:order.amount_usd,reference}));
    return json({error:'Payment is received but verification is pending. Please contact support with your order reference.'},402);
   }
   const inv=await env.DB.prepare("SELECT * FROM inventory WHERE product_id=? AND status='available' ORDER BY created_at LIMIT 1").bind(order.product_id).first();
   if(!inv)return json({error:'Payment received, but stock is unavailable. Contact support with your order ID.'},409);
   const product=await env.DB.prepare('SELECT name,activation_guide,tutorial_url FROM products WHERE id=?').bind(order.product_id).first();
   const delivery=order.product_id==='temp-mail'?{temp_email:inv.temp_email||inv.secret_value||'',inbox_url:inv.inbox_url||'',activation_guide:product?.activation_guide||'',tutorial_url:product?.tutorial_url||''}:{activation_url:inv.activation_url||'https://muse.freekey.my.id/',activation_code:inv.activation_code||inv.secret_value||'',activation_guide:product?.activation_guide||'',tutorial_url:product?.tutorial_url||''};
   const upd=await env.DB.prepare("UPDATE inventory SET status='delivered',order_id=?,delivered_at=CURRENT_TIMESTAMP WHERE id=? AND status='available'").bind(order.id,inv.id).run();
   if(!upd.meta?.changes)return json({error:'Stock was just purchased by another customer. Contact support.'},409);
   await env.DB.prepare("UPDATE orders SET status='delivered',inventory_id=?,delivery_value=?,paypal_capture_id=?,paid_at=CURRENT_TIMESTAMP,delivered_at=CURRENT_TIMESTAMP WHERE id=?").bind(inv.id,JSON.stringify(delivery),cap.id,order.id).run();
   const emailResult=await sendOrderEmail(env,order,delivery,product?.name);
   return json({status:'delivered',delivery,product_id:order.product_id,order_id:order.id,email_sent:!!emailResult.sent,email_pending:!!emailResult.pending});
  }
  if(path.startsWith('/api/admin/')){
   if(path==='/api/admin/login'&&method==='POST'){const {password}=await req.json();if(!env.ADMIN_PASSWORD||!password||password!==env.ADMIN_PASSWORD)return json({error:'Invalid admin credentials.'},401);const token=b64(crypto.getRandomValues(new Uint8Array(32)));await env.DB.prepare('INSERT INTO admin_sessions(token_hash,expires_at) VALUES(?,?)').bind(await hash(token),Date.now()+8*60*60*1000).run();return json({token});}
   if(!await requireAdmin(req,env))return json({error:'Unauthorized. Please sign in again.'},401);
   if(path==='/api/admin/products'&&method==='GET'){const {results}=await env.DB.prepare('SELECT * FROM products ORDER BY sort_order').all();return json({products:results});}
   if(path==='/api/admin/products'&&method==='POST'){const b=await req.json();const price=Math.max(0,Math.floor(Number(b.price_lkr)||0));const display=Math.max(0,Math.floor(Number(b.display_price_lkr)||0));const usd=clean(b.paypal_price_usd,20);if(usd&&!/^\d+(?:\.\d{1,2})?$/.test(usd))return json({error:'Enter a valid PayPal USD amount, e.g. 2.40.'},400);const tutorial=clean(b.tutorial_url,1000);if(tutorial&&!/^https:\/\//i.test(tutorial))return json({error:'Tutorial link must start with https://'},400);await env.DB.prepare('UPDATE products SET price_lkr=?,display_price_lkr=?,paypal_price_usd=?,tutorial_url=?,active=?,description=? WHERE id=?').bind(price,display,usd,tutorial,b.active?1:0,clean(b.description,500),clean(b.id,40)).run();return json({ok:true});}
   if(path.startsWith('/api/admin/guides/')&&method==='PUT'){const pid=clean(decodeURIComponent(path.split('/').pop()),40);if(!['temp-mail','own-gmail'].includes(pid))return json({error:'Invalid package.'},400);const b=await req.json();await env.DB.prepare('UPDATE products SET activation_guide=? WHERE id=?').bind(clean(b.activation_guide,5000),pid).run();return json({ok:true});}
   if(path==='/api/admin/inventory'&&method==='GET'){const {results}=await env.DB.prepare('SELECT i.id,i.product_id,i.secret_value,i.temp_email,i.inbox_url,i.activation_url,i.activation_code,i.note,i.status,i.created_at,p.name FROM inventory i JOIN products p ON p.id=i.product_id ORDER BY i.created_at DESC LIMIT 300').all();return json({items:results});}
   if(path==='/api/admin/inventory'&&method==='POST'){const b=await req.json(),pid=clean(b.product_id,40);if(pid==='temp-mail'){const email=clean(b.temp_email,180),inbox=clean(b.inbox_url,1000);if(!/^\S+@\S+\.\S+$/.test(email)||!/^https?:\/\//i.test(inbox))return json({error:'Enter a valid temporary email and inbox URL.'},400);await env.DB.prepare("INSERT INTO inventory(id,product_id,secret_value,temp_email,inbox_url,note) VALUES(?,?, '',?,?,?)").bind(id(),pid,email,inbox,clean(b.note,200)).run();}else if(pid==='own-gmail'){const link=clean(b.activation_url,1000),code=clean(b.activation_code,500);if(!/^https?:\/\//i.test(link)||!code)return json({error:'Enter the activation website link and activation code.'},400);await env.DB.prepare("INSERT INTO inventory(id,product_id,secret_value,activation_url,activation_code,note) VALUES(?,?, '',?,?,?)").bind(id(),pid,link,code,clean(b.note,200)).run();}else return json({error:'Select a valid package.'},400);return json({ok:true});}
   if(path.startsWith('/api/admin/inventory/')&&method==='PUT'){
    const iid=decodeURIComponent(path.split('/').pop());const item=await env.DB.prepare('SELECT id,status FROM inventory WHERE id=?').bind(iid).first();if(!item)return json({error:'Item not found.'},404);
    const b=await req.json();
    if(b.status!==undefined){if(!['available','disabled'].includes(b.status))return json({error:'Only available or disabled status can be selected.'},400);if(!['available','disabled'].includes(item.status))return json({error:'Delivered or reserved stock cannot be re-enabled or changed.'},409);await env.DB.prepare('UPDATE inventory SET status=? WHERE id=?').bind(b.status,iid).run();return json({ok:true});}
    if(!['available','disabled'].includes(item.status))return json({error:'Only unused stock items can be edited.'},409);
    if(item.status!=='available'&&item.status!=='disabled')return json({error:'Only unused stock items can be edited.'},409);
    const full=await env.DB.prepare('SELECT product_id FROM inventory WHERE id=?').bind(iid).first();
    if(full.product_id==='temp-mail'){const email=clean(b.temp_email,180),inbox=clean(b.inbox_url,1000);if(!/^\S+@\S+\.\S+$/.test(email)||!/^https?:\/\//i.test(inbox))return json({error:'Enter a valid temporary email and inbox URL.'},400);await env.DB.prepare('UPDATE inventory SET temp_email=?,inbox_url=?,note=? WHERE id=?').bind(email,inbox,clean(b.note,200),iid).run();}
    else if(full.product_id==='own-gmail'){const link=clean(b.activation_url,1000),code=clean(b.activation_code,500);if(!/^https?:\/\//i.test(link)||!code)return json({error:'Enter the activation website link and activation code.'},400);await env.DB.prepare('UPDATE inventory SET activation_url=?,activation_code=?,note=? WHERE id=?').bind(link,code,clean(b.note,200),iid).run();}
    else return json({error:'Unsupported package.'},400);return json({ok:true});
   }
   if(path.startsWith('/api/admin/inventory/')&&method==='DELETE'){const iid=decodeURIComponent(path.split('/').pop());const item=await env.DB.prepare('SELECT status FROM inventory WHERE id=?').bind(iid).first();if(!item)return json({error:'Item not found.'},404);if(!['available','disabled'].includes(item.status))return json({error:'Delivered or reserved inventory cannot be deleted.'},409);await env.DB.prepare('DELETE FROM inventory WHERE id=?').bind(iid).run();return json({ok:true});}
   if(path==='/api/admin/orders'&&method==='GET'){const {results}=await env.DB.prepare('SELECT id,product_id,customer_name,customer_email,customer_whatsapp,amount_lkr,status,email_status,email_sent_at,created_at,paid_at,delivered_at FROM orders ORDER BY created_at DESC LIMIT 300').all();return json({orders:results});}
   if(path==='/api/admin/logout'&&method==='POST'){const t=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');if(t)await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash=?').bind(await hash(t)).run();return json({ok:true});}
   return json({error:'Not found'},404);
  }
  return json({error:'Not found'},404);
 }catch(e){return json({error:'Server error. Check Worker logs.',detail:env.ENVIRONMENT==='development'?String(e):undefined},500);}
}
export default {async fetch(req,env){const url=new URL(req.url);if(url.pathname.startsWith('/api/')){const r=await api(req,env);const h=new Headers(r.headers);Object.entries(corsHeaders).forEach(([k,v])=>h.set(k,v));return new Response(r.body,{status:r.status,headers:h});}return env.ASSETS.fetch(req);}};
