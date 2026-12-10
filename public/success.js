const qs=new URLSearchParams(location.search),order=qs.get('order');
function appendLinkedText(parent,value){const re=/https?:\/\/[^\s]+/gi;let last=0,m;const source=String(value||'');while((m=re.exec(source))){let raw=m[0],url=raw,tail='';while(/[.,!?;:)\]}]$/.test(url)){tail=url.slice(-1)+tail;url=url.slice(0,-1);}parent.append(document.createTextNode(source.slice(last,m.index)));if(url){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=url;parent.appendChild(a);}if(tail)parent.append(document.createTextNode(tail));last=m.index+m[0].length;}parent.append(document.createTextNode(source.slice(last)));}
const title=document.querySelector('#statusTitle'),text=document.querySelector('#statusText'),delivery=document.querySelector('#delivery');
(async()=>{
 if(!order){title.textContent='Order reference missing';text.textContent='Please contact support if you completed a payment.';return;}
 try{
  const r=await fetch('/api/orders/capture',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({order_id:order})});
  const d=await r.json();if(!r.ok)throw Error(d.error||'Payment confirmation failed');
  title.textContent='Payment successful!';text.textContent='Your order has been confirmed. Keep your order reference for support: '+order;
  if(d.delivery){
   delivery.hidden=false;delivery.className='deliverybox';delivery.innerHTML='<h3>Your activation details</h3>';
   const details=typeof d.delivery==='string'?(d.product_id==='temp-mail'?{temp_email:d.delivery}:{activation_code:d.delivery,activation_url:'https://muse.freekey.my.id/'}):d.delivery;
   if(d.product_id==='temp-mail'){
    const a=document.createElement('p');a.innerHTML='<b>Tempmail:</b> ';a.append(document.createTextNode(details.temp_email||''));delivery.appendChild(a);
    const b=document.createElement('p');b.innerHTML='<b>Tempmail inbox link:</b> ';if(details.inbox_url){const link=document.createElement('a');link.href=details.inbox_url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=details.inbox_url;b.appendChild(link);}delivery.appendChild(b);
   }else{
    const a=document.createElement('p');a.innerHTML='<b>Activation website link:</b> ';const link=document.createElement('a');link.href=details.activation_url||'https://muse.freekey.my.id/';link.target='_blank';link.rel='noopener noreferrer';link.textContent=link.href;a.appendChild(link);delivery.appendChild(a);
    const b=document.createElement('p');b.innerHTML='<b>Activation code:</b> ';b.append(document.createTextNode(details.activation_code||''));delivery.appendChild(b);
   }
   if(details.activation_guide){const guide=document.createElement('section');guide.innerHTML='<h3>Activation guide</h3><pre></pre>';appendLinkedText(guide.querySelector('pre'),details.activation_guide);delivery.appendChild(guide);}
   if(details.tutorial_url){const tutorial=document.createElement('a');tutorial.className='btn primary full tutorial-button';tutorial.href=details.tutorial_url;tutorial.target='_blank';tutorial.rel='noopener noreferrer';tutorial.textContent='▶ Watch Activation Tutorial';delivery.appendChild(tutorial);}
   const emailNote=document.createElement('p');emailNote.className='tiny';
   emailNote.textContent=d.email_sent?'We have also sent your order details to the email address you provided. You can check your Gmail inbox (or Spam folder) anytime to view them again.':(d.email_pending?'Your order is confirmed. Your confirmation email is being processed. Please refresh this page shortly.':'Your order is confirmed, but the email could not be sent yet. Please refresh this page to retry, or contact support if it still does not arrive.');
   delivery.appendChild(emailNote);
   const note=document.createElement('p');note.className='tiny';note.textContent='Keep these details private. Contact support if you need help.';delivery.appendChild(note);
  }else{text.textContent+=' Please contact WhatsApp support with your order reference.';}
 }catch(e){title.textContent='Payment confirmation pending';text.textContent=e.message+' If PayPal charged you, contact support and share order reference '+order+'.';}
})();
