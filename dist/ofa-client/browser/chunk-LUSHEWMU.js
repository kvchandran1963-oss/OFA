import{a as W}from"./chunk-ZCE654L7.js";import{R as Q,X as U,a as T,b as O}from"./chunk-KZY67BF5.js";function Y(m,h="CODE128",t){let i=(h||"CODE128").trim().toUpperCase(),a=(m||"OFA000001").trim(),s=t?.color??"#0f172a",n=t?.heightPx??34;return i==="QR"?G(a,n*1.4,s):i==="EAN13"?rt(a,n,s,t?.showText??!0):i==="CODE39"?at(a,n,s,t?.showText??!0):tt(a,n,s,t?.showText??!0)}var V=["212222","222122","222221","121223","121322","131222","122213","122312","132212","221213","221312","231212","112232","122132","122231","113222","123122","123221","223211","221132","221231","213212","223112","312131","311222","321122","321221","312212","322112","322211","212123","212321","232121","111323","131123","131321","112313","132113","132311","211313","231113","231311","112133","112331","132131","113123","113321","133121","313121","211331","231131","213113","213311","213131","311123","311321","331121","312113","312311","332111","314111","221411","431111","111224","111422","121124","121421","141122","141221","112214","112412","122114","122411","142112","142211","241211","221114","413111","241112","134111","111242","121142","121241","114212","124112","124211","411212","421112","421211","212141","214121","412121","111143","111341","131141","114113","114311","411113","411311","113141","114131","311141","411131","211412","211214","211232","2331112"];function tt(m,h,t,i){let a=m.replace(/[^\x20-\x7e]/g,"?")||"OFA",s=[104],n=104;for(let v=0;v<a.length;v++){let g=Math.max(0,Math.min(94,a.charCodeAt(v)-32));s.push(g),n+=g*(v+1)}s.push(n%103),s.push(106);let o=[],$=4;for(let v of s){let g=V[v]??V[0];for(let p=0;p<g.length;p++){let C=Number(g[p]);p%2===0&&o.push(`<rect x="${$}" y="0" width="${C}" height="${h}"/>`),$+=C}}let y=$+4,x=i?11:0,c=h+x;return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${y} ${c}" width="100%" height="${h+x}" preserveAspectRatio="none" shape-rendering="crispEdges">
    <g fill="${t}">${o.join("")}</g>
    ${i?`<text x="${y/2}" y="${h+9}" font-family="monospace" font-size="8.5" text-anchor="middle" fill="${t}">${J(a)}</text>`:""}
  </svg>`}var et=["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"],st=["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"],ot=["0100111","0110011","0011011","0100001","0011101","0111001","0000101","0010001","0001001","0010111"],it=["1110010","1100110","1101100","1000010","1011100","1001110","1010000","1000100","1001000","1110100"];function nt(m){let h=m.replace(/\D/g,"");if(h.length===13)return h;let t=(h||"890000000001").padStart(12,"0").slice(-12),i=0;for(let s=0;s<12;s++)i+=Number(t[s])*(s%2===0?1:3);let a=(10-i%10)%10;return t+String(a)}function rt(m,h,t,i){let a=nt(m),s=Number(a[0]),n=et[s],o="101";for(let g=1;g<=6;g++){let p=Number(a[g]);o+=n[g-1]==="L"?st[p]:ot[p]}o+="01010";for(let g=7;g<=12;g++)o+=it[Number(a[g])];o+="101";let $=new Set([0,1,2,45,46,47,48,49,92,93,94]),y=[],x=8;for(let g=0;g<o.length;g++)if(o[g]==="1"){let p=$.has(g)?h+4:h;y.push(`<rect x="${x+g}" y="0" width="1" height="${p}"/>`)}let c=o.length+12,v=h+(i?12:4);return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c} ${v}" width="100%" height="${v}" preserveAspectRatio="none" shape-rendering="crispEdges">
    <g fill="${t}">${y.join("")}</g>
    ${i?`<text x="${c/2}" y="${h+10}" font-family="monospace" font-size="8.5" text-anchor="middle" fill="${t}">${a}</text>`:""}
  </svg>`}var q={0:"101001101101",1:"110100101011",2:"101100101011",3:"110110010101",4:"101001101011",5:"110100110101",6:"101100110101",7:"101001011011",8:"110100101101",9:"101100101101",A:"110101001011",B:"101101001011",C:"110110100101",D:"101011001011",E:"110101100101",F:"101101100101",G:"101010011011",H:"110101001101",I:"101101001101",J:"101011001101",K:"110101010011",L:"101101010011",M:"110110101001",N:"101011010011",O:"110101101001",P:"101101101001",Q:"101010110011",R:"110101011001",S:"101101011001",T:"101011011001",U:"110010101011",V:"100110101011",W:"110011010101",X:"100101101011",Y:"110010110101",Z:"100110110101","-":"100101011011",".":"110010101101"," ":"100110101101",$:"100100100101","/":"100100101001","+":"100101001001","%":"101001001001","*":"100101101101"};function at(m,h,t,i){let a=m.toUpperCase().replace(/[^0-9A-Z\-. $/+%]/g,"-")||"OFA",s=`*${a}*`,n="";for(let c=0;c<s.length;c++)n+=(q[s[c]]??q["-"])+"0";let o=[],$=5;for(let c=0;c<n.length;c++)n[c]==="1"&&o.push(`<rect x="${$+c}" y="0" width="1" height="${h}"/>`);let y=n.length+10,x=h+(i?11:0);return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${y} ${x}" width="100%" height="${x}" preserveAspectRatio="none" shape-rendering="crispEdges">
    <g fill="${t}">${o.join("")}</g>
    ${i?`<text x="${y/2}" y="${h+9}" font-family="monospace" font-size="8.5" text-anchor="middle" fill="${t}">*${J(a)}*</text>`:""}
  </svg>`}var P=[{ver:1,totalCw:26,dataCw:16,ecCwPerBlock:10,blocks:1},{ver:2,totalCw:44,dataCw:28,ecCwPerBlock:16,blocks:1},{ver:3,totalCw:70,dataCw:44,ecCwPerBlock:26,blocks:1},{ver:4,totalCw:100,dataCw:64,ecCwPerBlock:18,blocks:2},{ver:5,totalCw:134,dataCw:86,ecCwPerBlock:24,blocks:2},{ver:6,totalCw:172,dataCw:108,ecCwPerBlock:16,blocks:4}],lt={1:[],2:[6,18],3:[6,22],4:[6,26],5:[6,30],6:[6,34]};function _(m,h){let t=0;for(let i=0;i<8;i++){h&1&&(t^=m);let a=m&128;m=m<<1&255,a!==0&&(m^=29),h>>=1}return t}function dt(m){let h=[1],t=1;for(let i=0;i<m;i++){let a=new Array(h.length+1).fill(0);for(let s=0;s<h.length;s++)a[s]^=h[s],a[s+1]^=_(h[s],t);h=a,t=_(t,2)}return h}function ct(m,h){let t=dt(h),i=new Array(h).fill(0);for(let a of m){let s=a^i.shift();i.push(0);for(let n=0;n<h;n++)i[n]^=_(t[n+1],s)}return i}function G(m,h=56,t="#0f172a"){let i=Array.from(new TextEncoder().encode(m||"OFA")).slice(0,105),a=P.find(e=>e.dataCw>=i.length+2)??P[P.length-1],s=a.ver*4+17,n=[0,1,0,0],o=(e,d)=>{for(let w=d-1;w>=0;w--)n.push(e>>w&1)};o(i.length,8);for(let e of i)o(e,8);let $=a.dataCw*8;for(let e=0;e<4&&n.length<$;e++)n.push(0);for(;n.length%8!==0;)n.push(0);let y=!0;for(;n.length<$;)o(y?236:17,8),y=!y;let x=[];for(let e=0;e<n.length;e+=8){let d=0;for(let w=0;w<8;w++)d=d<<1|n[e+w];x.push(d)}let c=Math.floor(a.dataCw/a.blocks),v=[],g=[],p=0;for(let e=0;e<a.blocks;e++){let d=x.slice(p,p+c);p+=c,v.push(d),g.push(ct(d,a.ecCwPerBlock))}let C=[];for(let e=0;e<c;e++)for(let d of v)C.push(d[e]);for(let e=0;e<a.ecCwPerBlock;e++)for(let d of g)C.push(d[e]);let u=Array.from({length:s},()=>new Array(s).fill(0)),r=Array.from({length:s},()=>new Array(s).fill(!1)),l=(e,d,w)=>{e>=0&&d>=0&&e<s&&d<s&&(u[d][e]=w,r[d][e]=!0)},f=(e,d)=>{for(let w=-4;w<=4;w++)for(let S=-4;S<=4;S++){let R=Math.max(Math.abs(S),Math.abs(w));l(e+S,d+w,R!==2&&R!==4?1:0)}};f(3,3),f(s-4,3),f(3,s-4);for(let e=8;e<s-8;e++)l(e,6,e%2===0?1:0),l(6,e,e%2===0?1:0);l(8,s-8,1);let A=lt[a.ver];for(let e of A)for(let d of A)if(!(d===6&&e===6||d===6&&e===s-7||d===s-7&&e===6))for(let w=-2;w<=2;w++)for(let S=-2;S<=2;S++)l(d+S,e+w,Math.max(Math.abs(S),Math.abs(w))!==1?1:0);for(let e=0;e<=8;e++)e!==6&&(r[8][e]=!0,r[e][8]=!0);for(let e=s-8;e<s;e++)r[8][e]=!0,r[e][8]=!0;let N=[];for(let e of C)for(let d=7;d>=0;d--)N.push(e>>d&1);let L=0;for(let e=s-1;e>=1;e-=2){e===6&&(e=5);for(let d=0;d<s;d++)for(let w=0;w<2;w++){let S=e-w,D=(e+1&2)===0?s-1-d:d;if(!r[D][S]){let b=L<N.length?N[L++]:0;u[D][S]=b^((S+D)%2===0?1:0)}}}let I=0,k=21522;for(let e=0;e<=5;e++){let d=k>>e&1;u[8][e]=d,u[s-1-e][8]=d}u[8][7]=k>>6&1,u[8][8]=k>>7&1,u[7][8]=k>>8&1;for(let e=9;e<15;e++){let d=k>>e&1;u[14-e][8]=d,u[8][s-15+e]=d}let B=[];for(let e=0;e<s;e++)for(let d=0;d<s;d++)u[e][d]===1&&B.push(`<rect x="${d+2}" y="${e+2}" width="1" height="1"/>`);let M=s+4;return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${M} ${M}" width="${h}" height="${h}" shape-rendering="crispEdges">
    <rect width="${M}" height="${M}" fill="#ffffff"/>
    <g fill="${t}">${B.join("")}</g>
  </svg>`}function J(m){return m.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;")}var z={headerTitle:"TAX INVOICE",showLogo:!0,logoText:"OFA",showCompanyAddress:!0,showGstin:!0,showCustomerGstin:!0,showCustomerAddress:!0,showCustomerPhone:!0,showItemCode:!0,showHsn:!0,showBatchNo:!0,showExpiry:!1,showMrp:!0,showDiscount:!0,showTaxable:!0,showTaxSplit:!0,showCess:!0,showCigCess:!0,showFreeQty:!0,showDescription:!1,showBankDetails:!0,showUpiQr:!0,upiId:"",showAmountInWords:!0,showTerms:!0,showDeclaration:!0,showSignature:!0,footerNote:"Thank you for your business!"},E={printMode:"ONE_SIDE",showBorder:!0,fontScale:1,barcodeHeightMm:8,side1:{showCompany:!0,showItemName:!0,showItemCode:!1,showBarcode:!0,showQr:!1,showMrp:!0,showSalesRate:!0,showBatch:!0,showExpiry:!1,showVariant:!1,customText:""},side2:{showCompany:!1,showItemName:!1,showItemCode:!1,showBarcode:!1,showQr:!1,showMrp:!1,showSalesRate:!1,showBatch:!1,showExpiry:!1,showVariant:!1,customText:""}},wt=(()=>{class m{constructor(){this.settings=U(W)}parseBillConfig(t){if(!t||t==="{}")return T({},z);try{return T(T({},z),JSON.parse(t))}catch{return T({},z)}}parseBarcodeConfig(t){if(!t||t==="{}")return O(T({},E),{side1:T({},E.side1),side2:T({},E.side2)});try{let i=JSON.parse(t);return O(T(T({},E),i),{side1:T(T({},E.side1),i.side1??{}),side2:T(T({},E.side2),i.side2??{})})}catch{return O(T({},E),{side1:T({},E.side1),side2:T({},E.side2)})}}printInvoice(t,i="INVOICE",a){let s=this.buildInvoiceHtml(t,{kind:"Sales",mode:i,template:a});this.openPrintWindow(s)}printPurchase(t,i){let a=this.buildInvoiceHtml(t,{kind:"Purchase",mode:"INVOICE",template:i});this.openPrintWindow(a)}buildInvoiceHtml(t,i){let a=i?.kind??"Sales",s=i?.mode??"INVOICE",n=i?.template,o=this.parseBillConfig(n?.layoutConfigJson),$=n?.paperSize??this.settings.getString("documents.defaultPaperSize","A4"),y=n?.orientation??this.settings.getString("documents.paperOrientation","P"),x=n?.layoutStyle??"CLASSIC",c=n?.accentColor||"#1e293b",v=n?.fontSizePx??($==="THERMAL_80"||$==="THERMAL_58"?10:12),g=n?o.showItemCode:this.settings.getBool("documents.showItemCode",o.showItemCode),p=$==="THERMAL_80"||$==="THERMAL_58",C=$==="THERMAL_58"?"56mm":$==="THERMAL_80"?"78mm":"100%",u=this.esc(t.currencySymbol||"\u20B9"),r=a==="Sales",l=t,f=t,A=r?l.invoiceNumber:f.billNumber,N=r?l.invoiceDate:f.billDate,L=r?"Bill To (Customer)":"Supplier (Vendor)",I=r?l.customerName:f.supplierName,k=r?l.customerAddress:f.supplierAddress,B=r?l.customerGstin:f.supplierGstin,M=r?l.customerStateCode:f.supplierStateCode,e=r?l.customerPhone:f.supplierPhone,d=s==="PACKAGE_LIST"?"PACKING LIST":s==="CARTON_SLIP"?"CARTON SLIP":t.isReturn?r?"CREDIT NOTE / SALES RETURN":"DEBIT NOTE / PURCHASE RETURN":o.headerTitle||t.documentTypeName.toUpperCase(),w=t.lines.map((b,K)=>{let X=r?b.unitPrice:b.purchaseRate,H=r?null:b.expiryDate,j=r?0:b.mrp,Z=b.cgstAmount+b.sgstAmount+b.igstAmount,F=[];return o.showHsn&&b.hsnCode&&F.push(`HSN: ${this.esc(b.hsnCode)}`),o.showBatchNo&&b.batchNo&&F.push(`Batch: ${this.esc(b.batchNo)}`),o.showExpiry&&H&&F.push(`Exp: ${this.esc(H)}`),o.showMrp&&j>0&&F.push(`MRP: ${u}${j.toFixed(2)}`),`
        <tr>
          <td>${K+1}</td>
          <td>
            ${g?`<small style="color:#64748b;">[${this.esc(b.itemCode)}]</small> `:""}
            <strong>${this.esc(b.itemName)}</strong>
            ${F.length>0?`<br><small style="color:#475569;">${F.join(" \xB7 ")}</small>`:""}
          </td>
          <td class="num">${b.quantity}${o.showFreeQty&&b.freeQuantity>0?` (+${b.freeQuantity})`:""}</td>
          ${s==="INVOICE"?`
            <td class="num">${X.toFixed(2)}</td>
            ${!p&&o.showDiscount?`<td class="num">${b.discountAmount.toFixed(2)}</td>`:""}
            ${!p&&o.showTaxable?`<td class="num">${b.taxableValue.toFixed(2)}</td>`:""}
            ${o.showTaxSplit?`<td class="num">${b.gstPercent.toFixed(1)}%${p?"":`<br><small>${Z.toFixed(2)}</small>`}</td>`:""}
            <td class="num"><strong>${b.lineTotal.toFixed(2)}</strong></td>
          `:""}
        </tr>
      `}).join(""),S=o.showUpiQr&&r?`upi://pay?pa=${encodeURIComponent(o.upiId||"merchant@upi")}&pn=${encodeURIComponent(t.companyName)}&am=${t.grandTotal.toFixed(2)}&tn=${encodeURIComponent(A)}&cu=INR`:"",R=S?G(S,p?64:74,c):"",D=x==="MODERN"?`background:${c};color:#fff;padding:12px 14px;border-radius:6px;text-align:left;display:flex;justify-content:space-between;align-items:center;`:x==="TALLY"?`border:1.5px solid ${c};padding:8px;text-align:center;`:`border-bottom:2px solid ${c};padding-bottom:8px;text-align:center;`;return`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${this.esc(A)}</title>
  <style>
    @page { size: ${p?`${C} auto`:`${$} ${y==="L"?"landscape":"portrait"}`}; margin: ${p?"2mm":"10mm"}; }
    body { font-family: ${x==="TALLY"?"'Courier New', monospace":"'Segoe UI', Arial, sans-serif"}; color: #111827; margin: 0; font-size: ${v}px; width: ${C}; background: #fff; }
    .wrap { ${x==="TALLY"&&!p?`border:1px solid ${c};padding:10px;`:""} }
    .hdr { ${D} margin-bottom: 10px; }
    .hdr h1 { margin: 0; font-size: ${p?v+2:v+6}px; }
    .logo-pill { display:inline-flex;align-items:center;justify-content:center;padding:4px 10px;border-radius:6px;font-weight:800;letter-spacing:1px;border:1.5px solid currentColor;margin-bottom:4px;font-size:${v}px; }
    .title-tag { display:inline-block;margin-top:4px;padding:2px 8px;border-radius:4px;font-weight:700;font-size:${v-1}px;background:${x==="MODERN"?"rgba(255,255,255,0.2)":c};color:#fff; }
    .meta { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 10px; flex-wrap: wrap; border: ${x==="TALLY"?`1px solid ${c}`:"none"}; padding: ${x==="TALLY"?"6px":"0"}; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: ${p?"3px 2px":"5px 6px"}; text-align: left; vertical-align: top; }
    th { background: ${x==="MODERN"?"#eff6ff":"#f1f5f9"}; color: #0f172a; border-top: 1px solid ${c}; border-bottom: 1.5px solid ${c}; font-weight: 700; }
    .num { text-align: right; white-space: nowrap; }
    .bottom-grid { display: flex; justify-content: space-between; gap: 14px; flex-wrap: wrap; align-items: flex-start; border-top: 1.5px solid ${c}; padding-top: 8px; }
    .words-box { flex: 1; min-width: 180px; font-size: ${Math.max(9,v-1)}px; }
    .totals { margin-left: auto; width: ${p?"100%":"265px"}; }
    .tot-row { display: flex; justify-content: space-between; padding: 2px 0; }
    .grand { font-weight: 800; font-size: ${v+2}px; color: ${c}; border-top: 1.5px dashed ${c}; margin-top: 4px; padding-top: 4px; }
    .ftr { margin-top: 12px; font-size: ${Math.max(9,v-1)}px; color: #334155; border-top: 1px solid #cbd5e1; padding-top: 8px; display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .sign-box { text-align: right; min-width: 150px; margin-top: 14px; }
    .sign-line { border-top: 1px solid #334155; padding-top: 3px; font-weight: 600; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hdr">
      <div>
        ${o.showLogo&&o.logoText?`<div class="logo-pill">${this.esc(o.logoText)}</div>`:""}
        <h1>${this.esc(t.companyName)}</h1>
        ${o.showCompanyAddress?`<div>${this.esc(t.branchName)} (State: ${this.esc(t.branchStateCode)})</div>`:""}
        ${o.showGstin&&t.branchGstin?`<div><strong>GSTIN:</strong> ${this.esc(t.branchGstin)}</div>`:""}
      </div>
      <div>
        <span class="title-tag">${this.esc(d)}</span>
      </div>
    </div>

    <div class="meta">
      <div>
        <div><strong>${L}:</strong> ${this.esc(I)}</div>
        ${o.showCustomerAddress&&k?`<div>${this.esc(k)}</div>`:""}
        ${o.showCustomerGstin&&B?`<div>GSTIN: ${this.esc(B)} (State: ${this.esc(M)})</div>`:""}
        ${o.showCustomerPhone&&e?`<div>Ph: ${this.esc(e)}</div>`:""}
      </div>
      <div style="text-align:right;">
        <div><strong>No:</strong> ${this.esc(A)}</div>
        ${!r&&f.supplierInvoiceNo?`<div><strong>Sup. Inv:</strong> ${this.esc(f.supplierInvoiceNo)}</div>`:""}
        <div><strong>Date:</strong> ${this.esc(N)}</div>
        <div><strong>Godown:</strong> ${this.esc(t.godownName)}</div>
        <div><strong>Mode:</strong> ${this.esc(t.paymentMode)}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Item Description</th>
          <th class="num">Qty</th>
          ${s==="INVOICE"?`
            <th class="num">Rate</th>
            ${!p&&o.showDiscount?'<th class="num">Disc</th>':""}
            ${!p&&o.showTaxable?'<th class="num">Taxable</th>':""}
            ${o.showTaxSplit?'<th class="num">GST</th>':""}
            <th class="num">Total</th>
          `:""}
        </tr>
      </thead>
      <tbody>${w}</tbody>
    </table>

    ${s==="INVOICE"?`
      <div class="bottom-grid">
        <div class="words-box">
          ${o.showAmountInWords?`<div><strong>Amount in Words:</strong><br>${this.esc(this.amountToWords(t.grandTotal))}</div>`:""}
          ${t.narration?`<div style="margin-top:4px;"><strong>Note:</strong> ${this.esc(t.narration)}</div>`:""}
          ${R?`<div style="margin-top:8px;display:flex;align-items:center;gap:8px;">${R}<div><small><strong>Scan &amp; Pay (UPI)</strong><br>${this.esc(o.upiId||"Instant UPI")}</small></div></div>`:""}
        </div>
        <div class="totals">
          <div class="tot-row"><span>Taxable Value</span><span>${u}${t.taxableTotal.toFixed(2)}</span></div>
          ${o.showTaxSplit&&t.cgstTotal>0?`<div class="tot-row"><span>CGST</span><span>${u}${t.cgstTotal.toFixed(2)}</span></div>`:""}
          ${o.showTaxSplit&&t.sgstTotal>0?`<div class="tot-row"><span>SGST</span><span>${u}${t.sgstTotal.toFixed(2)}</span></div>`:""}
          ${o.showTaxSplit&&t.igstTotal>0?`<div class="tot-row"><span>IGST</span><span>${u}${t.igstTotal.toFixed(2)}</span></div>`:""}
          ${!o.showTaxSplit&&t.cgstTotal+t.sgstTotal+t.igstTotal>0?`<div class="tot-row"><span>Total GST</span><span>${u}${(t.cgstTotal+t.sgstTotal+t.igstTotal).toFixed(2)}</span></div>`:""}
          ${o.showCess&&t.cessTotal>0?`<div class="tot-row"><span>Cess</span><span>${u}${t.cessTotal.toFixed(2)}</span></div>`:""}
          ${o.showCigCess&&t.cigaretteCessTotal>0?`<div class="tot-row"><span>Cigarette Cess</span><span>${u}${t.cigaretteCessTotal.toFixed(2)}</span></div>`:""}
          ${t.otherCharges!==0?`<div class="tot-row"><span>Other Charges</span><span>${u}${t.otherCharges.toFixed(2)}</span></div>`:""}
          ${t.roundOff!==0?`<div class="tot-row"><span>Round Off</span><span>${t.roundOff.toFixed(2)}</span></div>`:""}
          <div class="tot-row grand"><span>Grand Total</span><span>${u}${t.grandTotal.toFixed(2)}</span></div>
        </div>
      </div>
    `:""}

    <div class="ftr">
      <div style="flex:1;min-width:200px;">
        ${r&&o.showBankDetails&&l.bankName?`<div><strong>Bank:</strong> ${this.esc(l.bankName)} \xB7 A/C: ${this.esc(l.bankAccountNo||"")} \xB7 IFSC: ${this.esc(l.bankIfscCode||"")}</div>`:""}
        ${o.showTerms&&t.companyTerms?`<div><strong>Terms:</strong> ${this.esc(t.companyTerms)}</div>`:""}
        ${o.showDeclaration&&t.companyDeclaration?`<div>${this.esc(t.companyDeclaration)}</div>`:""}
        ${o.footerNote?`<div style="margin-top:4px;font-style:italic;">${this.esc(o.footerNote)}</div>`:""}
      </div>
      ${o.showSignature&&!p?`
        <div class="sign-box">
          <div style="height:26px;"></div>
          <div class="sign-line">For ${this.esc(t.companyName)}<br><small>Authorised Signatory</small></div>
        </div>
      `:""}
    </div>
  </div>
  ${i?.embedPreview?"":"<script>window.onload = function(){ window.print(); };<\/script>"}
</body>
</html>`}printBarcodeStickers(t,i="OFA Retail",a){let s=this.buildBarcodeSheetHtml(t,{companyName:i,template:a});this.openPrintWindow(s)}buildBarcodeSheetHtml(t,i){let a=i?.companyName||"OFA Retail",s=i?.template,n=this.parseBarcodeConfig(s?.layoutConfigJson),o=Math.max(1,Math.min(6,s?.labelsPerRow??3)),$=s?.widthMm??38,y=s?.heightMm??25,x=s?.symbology??"CODE128",c=n.fontScale||1,v=Math.max(18,Math.round((n.barcodeHeightMm||8)*3.4)),g=n.showBorder?"1px dashed #94a3b8":"1px solid transparent",p=[];for(let r of t.items){let l=Math.max(1,Math.min(200,r.quantity));for(let f=0;f<l;f++)p.push(r)}let C=(r,l)=>{let f=(r.symbology||x).toUpperCase(),A=f==="CODE128+QR"||l.showQr,N=f==="CODE128+QR"?"CODE128":f==="QR"&&!l.showBarcode?"QR":f,L=`${r.barcodeValue}|${r.itemName}|MRP:${r.mrp}|RATE:${r.salesRate}${r.batchNo?`|B:${r.batchNo}`:""}`;return`
        <div class="face">
          ${l.showCompany?`<div class="comp">${this.esc(a)}</div>`:""}
          ${l.showItemName?`<div class="name">${this.esc(r.itemName)}</div>`:""}
          ${l.showItemCode?`<div class="meta">Code: ${this.esc(r.itemCode)}</div>`:""}
          ${l.showVariant&&r.variantText?`<div class="meta">${this.esc(r.variantText)}</div>`:""}
          <div class="code-zone">
            ${l.showBarcode?`<div class="bar-wrap">${Y(r.barcodeValue,N==="QR"?"CODE128":N,{heightPx:v,showText:!0})}</div>`:""}
            ${A?`<div class="qr-wrap">${G(L,Math.max(26,v+4))}</div>`:""}
          </div>
          ${l.showMrp||l.showSalesRate?`
            <div class="price-row">
              ${l.showMrp?`<span>MRP: \u20B9${r.mrp.toFixed(2)}</span>`:"<span></span>"}
              ${l.showSalesRate?`<strong>Sale: \u20B9${r.salesRate.toFixed(2)}</strong>`:""}
            </div>
          `:""}
          ${l.showBatch&&r.batchNo||l.showExpiry&&r.expiryDate?`<div class="meta">${l.showBatch&&r.batchNo?`B:${this.esc(r.batchNo)} `:""}${l.showExpiry&&r.expiryDate?`Exp:${this.esc(r.expiryDate)}`:""}</div>`:""}
          ${l.customText?`<div class="meta">${this.esc(l.customText)}</div>`:""}
        </div>
      `},u="";if(n.printMode==="TWO_SIDE_DUPLEX"){let r=p.map(f=>`<div class="sticker">${C(f,n.side1)}</div>`),l=[];for(let f=0;f<p.length;f+=o){let A=p.slice(f,f+o);for(;A.length<o;)A.push(A[A.length-1]);let N=[...p.slice(f,f+o)],L=o-N.length;for(let I=0;I<L;I++)l.push('<div class="sticker empty"></div>');for(let I=N.length-1;I>=0;I--)l.push(`<div class="sticker">${C(N[I],n.side2)}</div>`)}u=`
        <div class="duplex-hdr">SIDE 1 \u2014 FRONT FACES (${p.length} tags)</div>
        <div class="sheet">${r.join("")}</div>
        <div class="page-break"></div>
        <div class="duplex-hdr">SIDE 2 \u2014 BACK FACES (Mirrored Horizontally for Duplex Alignment)</div>
        <div class="sheet">${l.join("")}</div>
      `}else n.printMode==="TWO_SIDE_FOLD_V"?u=`<div class="sheet">${p.map(l=>`
        <div class="sticker fold-v">
          <div class="fold-half">${C(l,n.side1)}</div>
          <div class="crease-v"></div>
          <div class="fold-half">${C(l,n.side2)}</div>
        </div>
      `).join("")}</div>`:n.printMode==="TWO_SIDE_FOLD_H"?u=`<div class="sheet">${p.map(l=>`
        <div class="sticker fold-h">
          <div class="fold-half">${C(l,n.side1)}</div>
          <div class="crease-h"><span>\u2702 FOLD</span></div>
          <div class="fold-half">${C(l,n.side2)}</div>
        </div>
      `).join("")}</div>`:u=`<div class="sheet">${p.map(l=>`<div class="sticker">${C(l,n.side1)}</div>`).join("")}</div>`;return`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Barcode Batch ${this.esc(t.batchNumber)}</title>
  <style>
    @page { margin: 4mm; }
    body { font-family: 'Segoe UI', Arial, sans-serif; margin: 0; background: #fff; color: #0f172a; }
    .sheet { display: grid; grid-template-columns: repeat(${o}, ${$}mm); gap: 2mm; }
    .sticker { width: ${$}mm; height: ${y}mm; border: ${g}; padding: 1.4mm; box-sizing: border-box; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; page-break-inside: avoid; background: #fff; }
    .sticker.empty { border-color: transparent; }
    .sticker.fold-v { flex-direction: row; align-items: stretch; gap: 1mm; }
    .sticker.fold-h { flex-direction: column; align-items: stretch; }
    .fold-half { flex: 1; display: flex; min-width: 0; min-height: 0; }
    .crease-v { border-left: 1px dashed #64748b; width: 0; }
    .crease-h { border-top: 1px dashed #64748b; text-align: center; line-height: 1; font-size: 6px; color: #64748b; margin: 0.4mm 0; }
    .face { width: 100%; display: flex; flex-direction: column; justify-content: space-between; text-align: center; gap: 0.5mm; }
    .comp { font-size: ${(7*c).toFixed(1)}px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.3px; }
    .name { font-size: ${(8.5*c).toFixed(1)}px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .code-zone { display: flex; align-items: center; justify-content: center; gap: 1.5mm; min-height: ${Math.max(12,n.barcodeHeightMm||8)}mm; }
    .bar-wrap { flex: 1; min-width: 0; }
    .qr-wrap { flex-shrink: 0; }
    .price-row { display: flex; justify-content: space-between; font-size: ${(8*c).toFixed(1)}px; padding: 0 1mm; }
    .meta { font-size: ${(6.5*c).toFixed(1)}px; color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .duplex-hdr { font-size: 10px; font-weight: 700; color: #475569; margin: 4px 0; }
    .page-break { page-break-before: always; border-top: 2px dashed #cbd5e1; margin: 10px 0; }
    @media print {
      .duplex-hdr { display: none; }
      .page-break { border: none; margin: 0; }
    }
  </style>
</head>
<body>
  ${u}
  ${i?.embedPreview?"":"<script>window.onload = function(){ window.print(); };<\/script>"}
</body>
</html>`}amountToWords(t){let i=Math.floor(Math.max(0,t)),a=Math.round((Math.max(0,t)-i)*100),s=this.indianNumberWords(i);return a>0?`Rupees ${s} and ${this.indianNumberWords(a)} Paise Only`:`Rupees ${s} Only`}indianNumberWords(t){if(t===0)return"Zero";let i=["","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"],a=["","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"],s=c=>c<20?i[c]:`${a[Math.floor(c/10)]}${c%10?" "+i[c%10]:""}`.trim(),n=[],o=Math.floor(t/1e7);t%=1e7;let $=Math.floor(t/1e5);t%=1e5;let y=Math.floor(t/1e3);t%=1e3;let x=Math.floor(t/100);return t%=100,o&&n.push(`${this.indianNumberWords(o)} Crore`),$&&n.push(`${s($)} Lakh`),y&&n.push(`${s(y)} Thousand`),x&&n.push(`${i[x]} Hundred`),t&&n.push(s(t)),n.join(" ")}openPrintWindow(t){let i=window.open("","_blank","width=980,height=760");i&&(i.document.open(),i.document.write(t),i.document.close())}esc(t){return String(t??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;")}static{this.\u0275fac=function(i){return new(i||m)}}static{this.\u0275prov=Q({token:m,factory:m.\u0275fac,providedIn:"root"})}}return m})();export{z as a,E as b,wt as c};
