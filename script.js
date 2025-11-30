// ------------------ Utilities ------------------
function toINR(x){
  const n = Number(x);
  if(isNaN(n)) return '₹0';
  // Use en-IN locale for grouping
  return '₹' + n.toLocaleString('en-IN',{maximumFractionDigits:2});
}
function round(x){ return Math.round(x); }

// ------------------ TAX (New Regime with deductions) ------------------
function calcNewTax(income, totalDeduction, cessPercent){
  const taxable = Math.max(0, income - totalDeduction);
  let tax = 0;
  // simplified new regime bands used in original widget
  if (taxable <= 1200000) {
    tax = 0;
  } else if (taxable <= 1500000) {
    tax = (taxable - 1200000) * 0.20;
  } else {
    tax = (300000 * 0.20) + ((taxable - 1500000) * 0.30);
  }
  if (cessPercent && cessPercent > 0) {
    tax += tax * (cessPercent / 100);
  }
  return {taxable: round(taxable), tax: round(tax)};
}

// ------------------ Charts (single init, only canvases that exist) ------------------
let taxBarChart, gstBarChart, economyImpactChart, participationChart;
function initCharts(){
  // Only init charts if canvas exists
  const taxBarEl = document.getElementById('taxBar');
  if(taxBarEl){
    const tctx = taxBarEl.getContext('2d');
    taxBarChart = new Chart(tctx, {
      type:'bar',
      data:{
        labels:['Tax Payable'],
        datasets:[{ label:'₹', data:[0], backgroundColor:['rgba(2,99,172,0.85)'] }]
      },
      options:{responsive:true, plugins:{legend:{display:false}}}
    });
  }

  const gstBarEl = document.getElementById('gstBarChart');
  if(gstBarEl){
    const gctx = gstBarEl.getContext('2d');
    gstBarChart = new Chart(gctx, {
      type:'bar',
      data:{ labels:['Base Price','GST Amount','Final MRP'], datasets:[{ label:'₹', data:[0,0,0] }] },
      options:{responsive:true, plugins:{legend:{display:false}}}
    });
  }

  const econEl = document.getElementById('economyImpact');
  if(econEl){
    const ectx = econEl.getContext('2d');
    economyImpactChart = new Chart(ectx, {
      type:'line',
      data:{
        labels:['2016','2017','2018','2019','2020','2021','2022','2023'],
        datasets:[{ label:'Tax Revenue (₹ lakh crore)', data:[10,11.5,12.4,13.2,12.0,13.8,15.1,16.2], fill:true, tension:0.25 }]
      },
      options:{responsive:true, plugins:{legend:{display:false}}}
    });
  }

  const partEl = document.getElementById('participationBar');
  if(partEl){
    const pctx = partEl.getContext('2d');
    participationChart = new Chart(pctx, {
      type:'bar',
      data:{
        labels:['2018','2019','2020','2021','2022','2023'],
        datasets:[
          { label:'GST Filers (crore)', data:[1.2,1.4,1.5,1.7,1.9,2.2] },
          { label:'Income Tax Filers (crore)', data:[6.5,7.2,7.8,8.3,8.9,9.7] }
        ]
      },
      options:{responsive:true, plugins:{legend:{position:'bottom'}}}
    });
  }
}
initCharts();

// ------------------ Deduction live update ------------------
function updateDeductionTotal(){
  const d1 = Number(document.getElementById('ded80C')?.value) || 0;
  const d2 = Number(document.getElementById('ded80D')?.value) || 0;
  const d3 = Number(document.getElementById('dedOther')?.value) || 0;
  const total = d1 + d2 + d3;
  const el = document.getElementById('deductionTotal');
  if(el) el.innerText = toINR(total);
  return total;
}
['ded80C','ded80D','dedOther'].forEach(id=>{
  const el = document.getElementById(id);
  if(el) el.addEventListener('input', updateDeductionTotal);
});

// ------------------ TAX: buttons ------------------
const calcTaxBtn = document.getElementById('calcTaxBtn');
if(calcTaxBtn){
  calcTaxBtn.addEventListener('click', ()=>{
    const income = Number(document.getElementById('income')?.value || 0);
    const cess = Number(document.getElementById('cessInput')?.value || 0);
    const totalDed = updateDeductionTotal();
    if(isNaN(income) || income <= 0){ alert('Please enter a valid income'); return; }
    const result = calcNewTax(income, totalDed, cess);
    const taxCell = document.getElementById('taxCell');
    const taxableCell = document.getElementById('taxableIncomeCell');
    if(taxCell) taxCell.innerText = toINR(result.tax);
    if(taxableCell) taxableCell.innerText = toINR(result.taxable);
    const eff = ((result.tax) / Math.max(1, income)) * 100;
    const effBadge = document.getElementById('effectiveBadge');
    if(effBadge) effBadge.innerText = 'Effective Rate: ' + eff.toFixed(2) + '%';

    if(taxBarChart){
      taxBarChart.data.datasets[0].data = [result.tax];
      taxBarChart.update();
    }
  });
}

// Reset
const resetTaxBtn = document.getElementById('resetTaxBtn');
if(resetTaxBtn){
  resetTaxBtn.addEventListener('click', ()=>{
    ['income','ded80C','ded80D','dedOther','cessInput'].forEach(id=>{
      const el = document.getElementById(id);
      if(el) el.value = 0;
    });
    const dedEl = document.getElementById('deductionTotal');
    if(dedEl) dedEl.innerText = '₹0';
    const taxableCell = document.getElementById('taxableIncomeCell');
    const taxCell = document.getElementById('taxCell');
    if(taxableCell) taxableCell.innerText = '—';
    if(taxCell) taxCell.innerText = '—';
    const effBadge = document.getElementById('effectiveBadge');
    if(effBadge) effBadge.innerText = 'Effective Rate: —';
    if(taxBarChart){ taxBarChart.data.datasets[0].data = [0]; taxBarChart.update(); }
  });
}

// ------- GST wiring -------
const categoryMap = { '5':5, '12':12, '18':18, '28':28 };
const categoryEl = document.getElementById('category');
const gstRateEl = document.getElementById('gstRate');
const baseEl = document.getElementById('basePrice');
const mrpEl = document.getElementById('mrpInput');

function setCategoryDefaults(){
  if(!categoryEl) return;
  const v = categoryEl.value;
  if(v in categoryMap && gstRateEl) gstRateEl.value = categoryMap[v];
  else if(gstRateEl) gstRateEl.value = '';
  const badge = document.getElementById('gstBadge');
  if(badge) badge.innerText = categoryEl.options[categoryEl.selectedIndex]?.text || 'Category Rate';
}
if(categoryEl) {
  categoryEl.addEventListener('change', setCategoryDefaults);
  setCategoryDefaults();
}

const calcGstBtn = document.getElementById('calcGstBtn');
if(calcGstBtn){
  calcGstBtn.addEventListener('click', ()=>{
    const base = Number(baseEl?.value || 0);
    let gst = Number(gstRateEl?.value || 0);
    if(isNaN(base) || base <= 0){ alert('Please enter a valid base price'); return; }
    if(isNaN(gst) || gst < 0) gst = 0;
    const gstAmt = base * gst / 100;
    const newMrp = base + gstAmt;
    const tableGstRate = document.getElementById('tableGstRate');
    const tableGstResult = document.getElementById('tableGstResult');
    if(tableGstRate) tableGstRate.innerText = gst + '%';
    if(tableGstResult) tableGstResult.innerText = toINR(newMrp.toFixed(2));
    const gstResultValue = document.getElementById('gstResultValue');
    if(gstResultValue) gstResultValue.innerText = 'New MRP (incl. GST): ' + toINR(newMrp.toFixed(2)) + ' (' + toINR(gstAmt.toFixed(2)) + ' GST)';

    if(gstBarChart){
      gstBarChart.data.datasets[0].data = [ Number(base), Number(gstAmt), Number(newMrp) ];
      gstBarChart.update();
    }
  });
}

const reverseGstBtn = document.getElementById('reverseGstBtn');
if(reverseGstBtn){
  reverseGstBtn.addEventListener('click', ()=>{
    let mrp = Number(mrpEl?.value || 0);
    let gst = Number(gstRateEl?.value || 0);
    if(isNaN(mrp) || mrp <= 0){ alert('Please enter a valid MRP in the MRP field (for reverse)'); return; }
    if(isNaN(gst) || gst <= 0){ alert('Please enter a valid GST rate'); return; }
    const base = mrp / (1 + gst/100);
    const gstAmt = mrp - base;
    const tableGstRate = document.getElementById('tableGstRate');
    const tableGstResult = document.getElementById('tableGstResult');
    if(tableGstRate) tableGstRate.innerText = gst + '%';
    if(tableGstResult) tableGstResult.innerText = toINR(base.toFixed(2));
    const gstResultValue = document.getElementById('gstResultValue');
    if(gstResultValue) gstResultValue.innerText = 'Estimated Base Price: ' + toINR(base.toFixed(2)) + ' (' + toINR(gstAmt.toFixed(2)) + ' GST)';

    if(gstBarChart){
      gstBarChart.data.datasets[0].data = [ Number(base), Number(gstAmt), Number(mrp) ];
      gstBarChart.update();
    }
  });
}

// ------------------ Localization ------------------
const I18N = {
  en:{
    siteTitle: "Digital Bharat Consumer Portal",
    siteSubtitle: "Government of India — Consumer Assistance (Tax & GST)",
    langLabel: "Language",
    calc: "Calculate",
    reset: "Reset"
  },
  hi:{
    siteTitle: "डिजिटल भारत कंज्यूमर पोर्टल",
    siteSubtitle: "भारत सरकार — उपभोक्ता सहायता (टैक्स और GST)",
    langLabel: "भाषा",
    calc: "निकालें",
    reset: "रिसेट"
  }
};
let LANG = 'en';
function applyLang(){
  const st = document.getElementById('siteTitle');
  const ss = document.getElementById('siteSubtitle');
  const ll = document.getElementById('langLabel');
  if(st) st.innerText = I18N[LANG].siteTitle;
  if(ss) ss.innerText = I18N[LANG].siteSubtitle;
  if(ll) ll.innerText = I18N[LANG].langLabel;

  const calcTaxBtn = document.getElementById('calcTaxBtn');
  const resetTaxBtn = document.getElementById('resetTaxBtn');
  const calcGstBtn = document.getElementById('calcGstBtn');
  const reverseGstBtn = document.getElementById('reverseGstBtn');
  if(calcTaxBtn) calcTaxBtn.innerText = I18N[LANG].calc || 'Calculate';
  if(resetTaxBtn) resetTaxBtn.innerText = I18N[LANG].reset || 'Reset';
  if(calcGstBtn) calcGstBtn.innerText = I18N[LANG].calc || 'Calculate MRP';
  if(reverseGstBtn) reverseGstBtn.innerText = I18N[LANG].reset || 'Reverse MRP';
}
document.getElementById('btnEn')?.addEventListener('click', ()=>{ LANG='en'; applyLang(); });
document.getElementById('btnHi')?.addEventListener('click', ()=>{ LANG='hi'; applyLang(); });
applyLang();

// ------------------ Feedback: simple client-side handler ------------------
document.getElementById('feedbackForm')?.addEventListener('submit', function(e){
  e.preventDefault();
  // Basic validation
  const name = document.getElementById('fbName')?.value.trim();
  const msg = document.getElementById('fbMessage')?.value.trim();
  if(!name || !msg){ alert('Please provide your name and feedback message.'); return; }
  // Show thanks message and clear form (no backend in this prototype)
  const thanks = document.getElementById('fbThanks');
  if(thanks) thanks.style.display = 'block';
  this.reset();
  setTimeout(()=>{ if(thanks) thanks.style.display = 'none'; }, 5000);
});

// ------------------ Carousel ------------------
(function(){
  const slides = document.querySelectorAll(".slide");
  const track = document.querySelector(".carousel-track");
  const nextBtn = document.querySelector(".next");
  const prevBtn = document.querySelector(".prev");
  if(!slides.length || !track) return;

  let index = 0;
  function showSlide(i){
    index = (i + slides.length) % slides.length;
    if(track) track.style.transform = `translateX(-${index * 100}%)`;
  }

  nextBtn?.addEventListener('click', ()=> showSlide(index + 1));
  prevBtn?.addEventListener('click', ()=> showSlide(index - 1));

  // Auto slide every 4 seconds
  let auto = setInterval(()=> showSlide(index + 1), 4000);

  // Pause on hover (optional)
  const carousel = document.querySelector('.carousel');
  if(carousel){
    carousel.addEventListener('mouseenter', ()=> { clearInterval(auto); });
    carousel.addEventListener('mouseleave', ()=> { auto = setInterval(()=> showSlide(index + 1), 4000); });
  }

  // expose
  window.__digitalBharat_showSlide = showSlide;
})();

// ------------------ End of script.js ------------------