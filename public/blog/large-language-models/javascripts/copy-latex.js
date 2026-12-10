(() => {
  'use strict';
  function clipboardFallback(value) {
    const field=document.createElement('textarea');
    field.value=value;
    field.setAttribute('readonly','');
    field.className='llm-clipboard';
    document.body.append(field);
    field.select();
    const copied=document.execCommand('copy');
    field.remove();
    return copied;
  }
  document.addEventListener('click',async event=>{
    const button=event.target.closest('[data-copy]');
    if(!button) return;
    const target=document.getElementById(button.dataset.copy);
    const value=target.value ?? target.textContent;
    let copied=false;
    try {
      if(navigator.clipboard) { await navigator.clipboard.writeText(value); copied=true; }
    } catch { /* clipboard permission unavailable */ }
    if(!copied) try {copied=clipboardFallback(value);} catch { /* use manual control below */ }
    const status=button.parentElement.querySelector('[role="status"]');
    status.textContent=copied?'Copied.':'Select and copy the text below.';
    if(!copied) {
      let manual=button.parentElement.querySelector('textarea');
      if(!manual) {
        manual=document.createElement('textarea');
        manual.readOnly=true;
        manual.setAttribute('aria-label','Copy source manually');
        button.parentElement.append(manual);
      }
      manual.value=value;
      manual.focus(); manual.select();
    } else button.focus();
  });
})();
