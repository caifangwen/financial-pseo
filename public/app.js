const mortgage=document.querySelector('#mortgage-form');
if(mortgage){
  function calculate(event){
    event?.preventDefault();
    if(!mortgage.reportValidity()) return;
    const principal=Number(document.querySelector('#principal').value);
    const monthly=Number(document.querySelector('#interest').value)/1200;
    const months=Number(document.querySelector('#years').value)*12;
    const payment=monthly===0?principal/months:principal*monthly/(-Math.expm1(-months*Math.log1p(monthly)));
    const format=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
    document.querySelector('#mortgage-result').textContent=format.format(payment)+' / month · Total interest '+format.format(payment*months-principal);
  }
  mortgage.addEventListener('submit',calculate);
  calculate();
}
const fx=document.querySelector('#fx-form');
if(fx){
  function convert(event){
    event?.preventDefault();
    if(!fx.reportValidity()) return;
    const amount=Number(document.querySelector('#fx-amount').value);
    document.querySelector('#fx-result').textContent=new Intl.NumberFormat('en-US',{style:'currency',currency:fx.dataset.target}).format(amount*Number(fx.dataset.rate));
  }
  fx.addEventListener('submit',convert);
  convert();
}
